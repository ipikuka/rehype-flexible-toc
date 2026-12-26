import type { Plugin } from "unified";
import type { Element, ElementContent, Nodes, Properties, Root, RootContent } from "hast";
import type { Node } from "unist";
import type { VFile } from "vfile";
import { headingRank } from "hast-util-heading-rank";
import { convert, type Test } from "unist-util-is";
import { visit, SKIP, type VisitorResult } from "unist-util-visit";

export type Prettify<T> = { [K in keyof T]: T[K] } & {};
export type PartiallyRequired<T, K extends keyof T> = Omit<T, K> & Required<Pick<T, K>>;

export type HeadingParent = string;
export type HeadingDepth = 1 | 2 | 3 | 4 | 5 | 6;

export type TocItem = {
  value: string;
  content: ElementContent[];
  href: string;
  depth: HeadingDepth;
  numbering: number[];
  parent: HeadingParent;
  parentPath: number[];
  data?: Properties;
};

/**
 * tocName (default: "toc") — the key name which is attached into vfile.data
 * tocRef — another way of exposing the tocItems
 * maxDepth (default: 6) — max heading depth to include in the table of contents (inclusive)
 * skipLevels (default: [1]) — disallowed heading levels
 * includeParents — allow headings to be children of certain nodes; internally uses unist-util-is Test
 * skipParents — disallow headings to be children of certain nodes; internally uses unist-util-is Test
 * exclude — headings to skip, wrapped in new RegExp('^(' + value + ')$', 'i')
 * after — heading section after which the TOC items will be generated
 * keepExpressionsAsText (default: false) — in MDX, keep the code of the expressions in the headings, like {name}, as text in the value
 * callback — a callback function to take the array of toc items as an argument
 */
export type FlexibleTocOptions = {
  tocName?: string;
  tocRef?: TocItem[];
  maxDepth?: HeadingDepth;
  skipLevels?: HeadingDepth[];
  includeParents?: Test;
  skipParents?: Test;
  exclude?: string | string[];
  after?: string;
  keepExpressionsAsText?: boolean;
  callback?: (toc: TocItem[]) => undefined;
};

export type GenerateTocItemsOptions = Pick<
  FlexibleTocOptions,
  | "maxDepth"
  | "skipLevels"
  | "includeParents"
  | "skipParents"
  | "exclude"
  | "after"
  | "keepExpressionsAsText"
>;

function isFootnoteReference(node: Nodes): boolean {
  return (
    node.type === "element" &&
    node.tagName.toLowerCase() === "a" &&
    "dataFootnoteRef" in node.properties
  );
}

// the node of an MDX expression is not in the types of hast
interface MdxTextExpression extends Node {
  type: "mdxTextExpression";
  value: string;
  data?: { estree?: { body: unknown[] } };
}

const isExpression = (node: Node): node is MdxTextExpression =>
  node.type === "mdxTextExpression";

// the code of an expression as text, like "{name}"; nothing for the empty ones and the comments
const expressionText = (node: Node): string =>
  isExpression(node) && node.data?.estree?.body.length !== 0 ? `{${node.value}}` : "";

function headingText(node: Element, keepExpressionsAsText: boolean): string {
  let value = "";
  // Like rehype-flexible-slug, collect text without image alt text or footnote labels.
  visit(node, function (child): VisitorResult {
    if (isFootnoteReference(child)) return SKIP;
    if (child.type === "text") value += child.value;
    if (keepExpressionsAsText) value += expressionText(child);
    return;
  });
  // a space is left at the ends if an expression, a component or a footnote label is not in the text
  return value.trim();
}

/** Normalize already cloned content in place. Links are unwrapped, not serialized. */
function normalizeContent(nodes: ElementContent[]): ElementContent[];
function normalizeContent(nodes: RootContent[]): RootContent[];
function normalizeContent(nodes: RootContent[]): RootContent[] {
  const results: RootContent[] = [];
  for (const node of nodes) {
    if (isFootnoteReference(node)) continue;
    if (node.type === "element" && node.tagName.toLowerCase() === "a") {
      results.push(...normalizeContent(node.children));
      continue;
    }
    delete node.position;
    if ("children" in node) node.children = normalizeContent(node.children);
    // Template content is stored separately from an element's ordinary children.
    if (node.type === "element" && node.content) {
      delete node.content.position;
      node.content.children = normalizeContent(node.content.children);
    }
    results.push(node);
  }
  return results;
}

/** Add the same flat numbering used by remark-flexible-toc. */
function addNumbering(items: TocItem[]): void {
  let previous: TocItem | undefined;
  for (const item of items) {
    const depth = item.depth;
    if (!previous) {
      item.numbering = Array.from({ length: depth }, () => 1);
    } else if (depth > previous.depth) {
      item.numbering = [
        ...previous.numbering,
        ...Array.from({ length: depth - previous.depth }, () => 1),
      ];
    } else {
      item.numbering = previous.numbering.slice(0, depth);
      item.numbering[depth - 1]++;
    }
    previous = item;
  }
}

export function generateTocItemsFromHast(
  tree: Root,
  options?: GenerateTocItemsOptions,
): TocItem[] {
  const {
    maxDepth = 6,
    skipLevels = [1],
    includeParents,
    skipParents,
    exclude,
    after,
    keepExpressionsAsText = false,
  } = options ?? {};
  const excludeFilter =
    exclude &&
    new RegExp("^(" + (Array.isArray(exclude) ? exclude.join("|") : exclude) + ")$", "i");
  const afterFilter = after && new RegExp("^(" + after + ")$", "i");
  const includeParentsFilter = includeParents && convert(includeParents);
  const skipParentsFilter = skipParents && convert(skipParents);

  const paths = new WeakMap<Nodes, number[]>([[tree, []]]);
  const tocItems: TocItem[] = [];
  let afterHeadingDepth: HeadingDepth | undefined;
  let afterSectionEnded = false;

  visit(tree, function (node, index, parent): VisitorResult {
    if (!parent) return;
    // A parent has already been visited and a non-root node has a child index.
    const parentPath = paths.get(parent) as number[];
    paths.set(node, [...parentPath, index as number]);

    if (node.type !== "element") return;
    // headingRank returns only ranks from 1 to 6, or undefined.
    const depth = headingRank(node) as HeadingDepth | undefined;
    if (depth === undefined) return;

    const value = headingText(node, keepExpressionsAsText);
    const parentIncluded = !includeParentsFilter || includeParentsFilter(parent);
    const parentSkipped = !!skipParentsFilter && skipParentsFilter(parent);
    const parentAllowed = parentIncluded && !parentSkipped;

    // Section boundaries are independent of ID availability and heading filters.
    if (afterFilter) {
      if (afterHeadingDepth === undefined) {
        if (parentAllowed && afterFilter.test(value)) afterHeadingDepth = depth;
        return;
      }
      if (!afterSectionEnded) {
        if (!parentAllowed || depth > afterHeadingDepth) return;
        afterSectionEnded = true;
      }
    }

    if (depth > maxDepth) return;
    if (skipLevels.includes(depth)) return;
    if (!parentAllowed) return;
    if (excludeFilter && excludeFilter.test(value)) return;

    const id = node.properties.id;
    if (typeof id !== "string" || !id.trim()) return;

    tocItems.push({
      value,
      content: normalizeContent(structuredClone(node.children)),
      href: "#" + id,
      depth,
      numbering: [],
      parent: parent.type === "element" ? parent.tagName : parent.type,
      parentPath: [...parentPath],
      data: structuredClone(node.properties),
    });
    return;
  });

  addNumbering(tocItems);
  return tocItems;
}

const RehypeFlexibleToc = ((options?: FlexibleTocOptions) => {
  const { tocName = "toc", tocRef, callback } = options ?? {};

  return (tree: Root, file: VFile): undefined => {
    const tocItems = generateTocItemsFromHast(tree, options);
    // It is allowed to modify the TOC in the callback.
    callback?.(tocItems);
    // Expose a fresh array via vfile.data.
    file.data[tocName] = [...tocItems];
    // Prevent duplication if the transformer is called more than once.
    if (tocRef) {
      tocRef.length = 0;
      tocItems.forEach((tocItem) => tocRef.push(tocItem));
    }
  };
}) satisfies Plugin<[FlexibleTocOptions?], Root>;

export default RehypeFlexibleToc;
