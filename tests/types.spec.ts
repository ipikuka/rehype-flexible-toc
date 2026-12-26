import { describe, expect, expectTypeOf, it } from "vitest";
import type { Root, Element, ElementContent, Properties, Parent } from "hast";
import type { Plugin } from "unified";
import type { Test } from "unist-util-is";
import { VFile } from "vfile";
import rehypeFlexibleToc, {
  generateTocItemsFromHast,
  type FlexibleTocOptions,
  type GenerateTocItemsOptions,
  type HeadingDepth,
  type HeadingParent,
  type TocItem,
  type Prettify,
  type PartiallyRequired,
} from "../src/index.js";

// Test ordinary heading elements inside a registered HAST extension parent,
// without teaching the production code anything about this extension.
interface Region extends Parent {
  type: "region";
  children: ElementContent[];
}

declare module "hast" {
  interface RootContentMap {
    region: Region;
  }

  interface ElementContentMap {
    region: Region;
  }
}

describe("public types", () => {
  it("preserves the sibling option and item conventions with HAST types", () => {
    expect(rehypeFlexibleToc()).toBeTypeOf("function");
    expectTypeOf<HeadingDepth>().toEqualTypeOf<1 | 2 | 3 | 4 | 5 | 6>();
    expectTypeOf<HeadingParent>().toEqualTypeOf<string>();
    expectTypeOf<TocItem["content"]>().toEqualTypeOf<ElementContent[]>();
    expectTypeOf<TocItem["data"]>().toEqualTypeOf<Properties | undefined>();
    expectTypeOf<TocItem["parentPath"]>().toEqualTypeOf<number[]>();
    expectTypeOf<FlexibleTocOptions["includeParents"]>().toEqualTypeOf<Test>();
    expectTypeOf<FlexibleTocOptions["skipParents"]>().toEqualTypeOf<Test>();
    expectTypeOf<FlexibleTocOptions["callback"]>().toEqualTypeOf<
      ((toc: TocItem[]) => undefined) | undefined
    >();
    expectTypeOf<keyof FlexibleTocOptions>().toEqualTypeOf<
      | "tocName"
      | "tocRef"
      | "maxDepth"
      | "skipLevels"
      | "includeParents"
      | "skipParents"
      | "exclude"
      | "after"
      | "keepExpressionsAsText"
      | "callback"
    >();
    expectTypeOf<keyof GenerateTocItemsOptions>().toEqualTypeOf<
      | "maxDepth"
      | "skipLevels"
      | "includeParents"
      | "skipParents"
      | "exclude"
      | "after"
      | "keepExpressionsAsText"
    >();
    expectTypeOf<Prettify<PartiallyRequired<{ a?: string; b?: number }, "a">>>().toEqualTypeOf<{
      a: string;
      b?: number;
    }>();
    expectTypeOf(rehypeFlexibleToc).toExtend<Plugin<[FlexibleTocOptions?], Root>>();
    expectTypeOf(rehypeFlexibleToc()).toEqualTypeOf<(tree: Root, file: VFile) => undefined>();
    expectTypeOf(generateTocItemsFromHast).toEqualTypeOf<
      (tree: Root, options?: GenerateTocItemsOptions) => TocItem[]
    >();
  });

  it("supports registered extension parents and nested rich content without special handling", () => {
    const child: Element = {
      type: "element",
      tagName: "h2",
      properties: { id: "section" },
      children: [
        {
          type: "region",
          children: [
            {
              type: "element",
              tagName: "a",
              properties: { href: "/a" },
              children: [{ type: "text", value: "Section" }],
            },
          ],
        },
      ],
    };
    const tree: Root = {
      type: "root",
      children: [
        { type: "comment", value: "before" },
        { type: "region", children: [child] },
      ],
    };
    expect(generateTocItemsFromHast(tree, { includeParents: "region" })).toEqual([
      {
        value: "Section",
        content: [{ type: "region", children: [{ type: "text", value: "Section" }] }],
        href: "#section",
        depth: 2,
        numbering: [1, 1],
        parent: "region",
        parentPath: [1],
        data: { id: "section" },
      },
    ]);
  });
});
