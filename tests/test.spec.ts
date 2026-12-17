import { describe, expect, it, vi } from "vitest";
import { unified } from "unified";
import rehypeParse from "rehype-parse";
import rehypeStringify from "rehype-stringify";
import { VFile } from "vfile";
import type { Element, Root } from "hast";
import rehypeFlexibleToc, { generateTocItemsFromHast, type TocItem } from "../src/index.js";

function parse(html: string): Root {
  return unified().use(rehypeParse, { fragment: true }).parse(html);
}

function heading(id: string, value: string, tagName = "h2"): Element {
  return {
    type: "element",
    tagName,
    properties: { id },
    children: [{ type: "text", value }],
  };
}

describe("generateTocItemsFromHast", () => {
  it("collects all six heading levels, skips h1 by default and preserves document order", () => {
    const tree = parse(
      '<h1 id="one">One</h1><h2 id="two">Two</h2><h3 id="three">Three</h3>' +
        '<h4 id="four">Four</h4><h5 id="five">Five</h5><h6 id="six">Six</h6>',
    );
    const actual = generateTocItemsFromHast(tree);
    expect(actual.map(({ depth }) => depth)).toEqual([2, 3, 4, 5, 6]);
    expect(actual.map(({ href }) => href)).toEqual([
      "#two",
      "#three",
      "#four",
      "#five",
      "#six",
    ]);
    expect(
      generateTocItemsFromHast(tree, { skipLevels: [] }).map(({ depth }) => depth),
    ).toEqual([1, 2, 3, 4, 5, 6]);
    expect(generateTocItemsFromHast(tree, { maxDepth: 3 }).map(({ depth }) => depth)).toEqual([
      2, 3,
    ]);
    expect(
      generateTocItemsFromHast(tree, { skipLevels: [1, 2, 4, 5, 6] }).map(({ depth }) => depth),
    ).toEqual([3]);
  });

  it("recognizes headings regardless of casing but not other tags", () => {
    const tree: Root = {
      type: "root",
      children: [
        ...["H1", "h2", "H3", "h4", "H5", "H6", "h7", "h01", "hgroup", "div"].map((tagName) =>
          heading(tagName, tagName, tagName),
        ),
      ],
    };
    expect(
      generateTocItemsFromHast(tree, { skipLevels: [] }).map(({ depth }) => depth),
    ).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("returns an empty array for empty trees, non-heading trees and excluded headings", () => {
    expect(generateTocItemsFromHast(parse(""))).toEqual([]);
    expect(generateTocItemsFromHast(parse("<p>Not a heading</p>"))).toEqual([]);
    expect(generateTocItemsFromHast(parse('<h2 id="a">A</h2>'), { maxDepth: 1 })).toEqual([]);
  });

  it("preserves existing IDs exactly, including duplicates and non-ASCII IDs", () => {
    const tree: Root = {
      type: "root",
      children: [
        heading("Custom-ID", "Unrelated heading text"),
        heading("Custom-ID", "Duplicate"),
        heading("kaynak-İçerik", "Unicode"),
        heading(" ID with spaces ", "Unnormalized"),
        heading("x%20y", "Encoded"),
        heading("#raw", "Hash"),
      ],
    };
    const snapshot = structuredClone(tree);
    expect(generateTocItemsFromHast(tree).map(({ href }) => href)).toEqual([
      "#Custom-ID",
      "#Custom-ID",
      "#kaynak-İçerik",
      "# ID with spaces ",
      "#x%20y",
      "##raw",
    ]);
    expect(tree).toEqual(snapshot);
  });

  it("excludes headings without usable IDs and numbers only emitted entries", () => {
    const invalid = heading("invalid", "Numeric");
    Object.assign(invalid.properties, { id: 42 });
    const tree = parse(
      '<h2 id="first">First</h2><h2>No ID</h2><h3 id="">Empty ID</h3>' +
        '<h2 id="   ">Whitespace</h2><h2 id="last">Last</h2>',
    );
    tree.children.splice(3, 0, invalid);
    const snapshot = structuredClone(tree);
    expect(
      generateTocItemsFromHast(tree).map(({ href, numbering }) => [href, numbering]),
    ).toEqual([
      ["#first", [1, 1]],
      ["#last", [1, 2]],
    ]);
    expect(tree).toEqual(snapshot);
  });

  it("retains flat numbering across equal depths, deeper levels, shallower levels and filters", () => {
    const tree = parse(
      '<h2 id="a">A</h2><h4 id="b">B</h4><h4 id="c">C</h4><h3 id="d">D</h3>' +
        '<h2 id="e">E</h2><h2 id="f">F</h2><h1 id="g">G</h1><h3 id="h">H</h3>',
    );
    expect(
      generateTocItemsFromHast(tree, { skipLevels: [], exclude: "e" }).map(
        ({ numbering }) => numbering,
      ),
    ).toEqual([[1, 1], [1, 1, 1, 1], [1, 1, 1, 2], [1, 1, 2], [1, 2], [2], [2, 1, 1]]);
  });

  it("uses original child indexes for the immediate parent and honors parent tests", () => {
    const tree = parse(
      '<p>Before</p>\n<section><h2 id="a">A</h2>\n<div><h3 id="b">B</h3></div>' +
        '<blockquote><h2 id="c">C</h2></blockquote><h2 id="d">D</h2></section><h2 id="e">E</h2>',
    );
    expect(
      generateTocItemsFromHast(tree).map(({ parent, parentPath }) => [parent, parentPath]),
    ).toEqual([
      ["section", [2]],
      ["div", [2, 2]],
      ["blockquote", [2, 3]],
      ["section", [2]],
      ["root", []],
    ]);
    const section = { type: "element", tagName: "section" };
    expect(
      generateTocItemsFromHast(tree, {
        includeParents: ["root", section],
        skipParents: section,
      }).map(({ href }) => href),
    ).toEqual(["#e"]);
    expect(
      generateTocItemsFromHast(tree, {
        includeParents: (node) =>
          node.type === "element" && "tagName" in node && node.tagName === "div",
      }).map(({ href, parentPath }) => [href, parentPath]),
    ).toEqual([["#b", [2, 2]]]);
    expect(
      generateTocItemsFromHast(tree, { skipParents: "root" }).map(({ href }) => href),
    ).toEqual(["#a", "#b", "#c", "#d"]);
    expect(generateTocItemsFromHast(tree, { includeParents: [] })).toEqual([]);
  });

  it("supports case-insensitive anchored exclude patterns and arrays", () => {
    const tree = parse(
      '<h2 id="intro">Introduction</h2><h2 id="guide">Introduction guide</h2>' +
        '<h2 id="start">Getting started</h2><h2 id="other">Other</h2><h2 id="empty"></h2>',
    );
    expect(
      generateTocItemsFromHast(tree, { exclude: "introduction" }).map(({ href }) => href),
    ).toEqual(["#guide", "#start", "#other", "#empty"]);
    expect(
      generateTocItemsFromHast(tree, { exclude: ["introduction", "getting.*"] }).map(
        ({ href }) => href,
      ),
    ).toEqual(["#guide", "#other", "#empty"]);
    expect(generateTocItemsFromHast(tree, { exclude: [] }).map(({ href }) => href)).toEqual([
      "#intro",
      "#guide",
      "#start",
      "#other",
    ]);
  });

  it("finds the after section before ID, level and exclude filters, and respects parent filters", () => {
    const tree = parse(
      '<h2 id="before">Before</h2><blockquote><h2 id="wrong">TOC</h2></blockquote>' +
        '<h2>tOc</h2><h3 id="inside">Inside</h3><blockquote><h2 id="skip">Skip</h2></blockquote>' +
        '<h4 id="still-inside">Still inside</h4><h2>Boundary without ID</h2>' +
        '<h3 id="next">Next</h3><h2 id="later">Later</h2><h2 id="again">TOC</h2>' +
        '<h3 id="last">Last</h3>',
    );
    expect(
      generateTocItemsFromHast(tree, {
        after: "toc",
        skipParents: { type: "element", tagName: "blockquote" },
        skipLevels: [1, 2],
        exclude: "toc",
      }).map(({ href, numbering }) => [href, numbering]),
    ).toEqual([
      ["#next", [1, 1, 1]],
      ["#last", [1, 1, 2]],
    ]);
    expect(generateTocItemsFromHast(tree, { after: "missing" })).toEqual([]);
    expect(
      generateTocItemsFromHast(parse('<h2 id="toc">TOC</h2><h3 id="inside">Inside</h3>'), {
        after: "TOC",
      }),
    ).toEqual([]);
    const onlyRoot = generateTocItemsFromHast(tree, { after: "toc", includeParents: "root" });
    expect(onlyRoot.map(({ href }) => href)).toEqual(["#next", "#later", "#again", "#last"]);
  });

  it("recognizes a shallower after boundary even when filtered by maxDepth", () => {
    const tree = parse(
      '<h3>TOC</h3><h4 id="inside">Inside</h4><h2 id="next">Next</h2><h3 id="skip">Skip</h3>',
    );
    expect(
      generateTocItemsFromHast(tree, { after: "toc", maxDepth: 2 }).map(({ href }) => href),
    ).toEqual(["#next"]);
  });

  it("clones and normalizes the complete rich content and heading properties", () => {
    const tree = parse(
      '<h2 id="rich" class="first second" data-source="intro">Çalışma <strong>bold <em>italic</em></strong>' +
        ' <code>x</code> <a href="/ordinary"><span>linked</span><img alt="image alt" src="/a.png"></a>' +
        '<!--comment--><sup><a data-footnote-ref href="#fn"><span>1</span></a></sup>' +
        '<template><a href="/hidden">hidden</a></template></h2>',
    );
    const original = tree.children[0] as Element;
    const snapshot = structuredClone(tree);
    const [item] = generateTocItemsFromHast(tree);
    expect(item).toEqual({
      value: "Çalışma bold italic x linked",
      content: [
        { type: "text", value: "Çalışma " },
        {
          type: "element",
          tagName: "strong",
          properties: {},
          children: [
            { type: "text", value: "bold " },
            {
              type: "element",
              tagName: "em",
              properties: {},
              children: [{ type: "text", value: "italic" }],
            },
          ],
        },
        { type: "text", value: " " },
        {
          type: "element",
          tagName: "code",
          properties: {},
          children: [{ type: "text", value: "x" }],
        },
        { type: "text", value: " " },
        {
          type: "element",
          tagName: "span",
          properties: {},
          children: [{ type: "text", value: "linked" }],
        },
        {
          type: "element",
          tagName: "img",
          properties: { alt: "image alt", src: "/a.png" },
          children: [],
        },
        { type: "comment", value: "comment" },
        { type: "element", tagName: "sup", properties: {}, children: [] },
        {
          type: "element",
          tagName: "template",
          properties: {},
          children: [],
          content: {
            type: "root",
            data: { quirksMode: false },
            children: [{ type: "text", value: "hidden" }],
          },
        },
      ],
      href: "#rich",
      depth: 2,
      numbering: [1, 1],
      parent: "root",
      parentPath: [],
      data: { id: "rich", className: ["first", "second"], dataSource: "intro" },
    });
    // Neither rich content nor property arrays may alias the input HAST.
    expect(item.data).not.toBe(original.properties);
    item.data?.className?.push("changed");
    (item.content[0] as { type: "text"; value: string }).value = "changed";
    const strong = item.content[1] as Element;
    strong.children.length = 0;
    expect(tree).toEqual(snapshot);
  });

  it("supports empty headings and existing permalink markup without guessing its purpose", () => {
    const tree = parse(
      '<h2 id="empty"></h2><h2 id="permalink">Heading<a href="#permalink" aria-hidden="true"><span>¶</span></a></h2>',
    );
    const [empty, permalink] = generateTocItemsFromHast(tree);
    expect(empty.content).toEqual([]);
    expect(empty.value).toBe("");
    expect(permalink.value).toBe("Heading¶");
    expect(permalink.content).toEqual([
      { type: "text", value: "Heading" },
      {
        type: "element",
        tagName: "span",
        properties: {},
        children: [{ type: "text", value: "¶" }],
      },
    ]);
  });
});

describe("rehype-flexible-toc", () => {
  it("exposes the TOC in VFile data without mutating the tree", async () => {
    const processor = unified().use(rehypeParse, { fragment: true }).use(rehypeFlexibleToc);
    const tree = processor.parse('<h2 id="heading">Heading</h2>');
    const file = new VFile({ data: { existing: "preserve" } });
    const snapshot = structuredClone(tree);
    expect(await processor.run(tree, file)).toBe(tree);
    expect(file.data.toc).toEqual(generateTocItemsFromHast(tree));
    expect(file.data.existing).toBe("preserve");
    expect(tree).toEqual(snapshot);
  });

  it("uses a custom data key, callback and reference array, and refreshes them on repeated runs", () => {
    const tocRef: TocItem[] = generateTocItemsFromHast(parse('<h2 id="old">Old</h2>'));
    const callback = vi.fn((toc: TocItem[]): undefined => {
      toc.reverse();
      if (toc[0]) toc[0].value = "Changed";
    });
    const transform = rehypeFlexibleToc({ tocName: "customToc", tocRef, callback });
    const tree = parse('<h2 id="a">A</h2><h2 id="b">B</h2>');
    const file = new VFile({ data: { toc: "untouched" } });
    const snapshot = structuredClone(tree);
    expect(transform(tree, file)).toBeUndefined();
    expect(callback).toHaveBeenCalledTimes(1);
    expect(tocRef.map(({ href, value }) => [href, value])).toEqual([
      ["#b", "Changed"],
      ["#a", "A"],
    ]);
    expect(file.data.customToc).toEqual(tocRef);
    expect(file.data.customToc).not.toBe(tocRef);
    const firstToc = file.data.customToc;
    expect(file.data.toc).toBe("untouched");
    expect(tree).toEqual(snapshot);
    transform(parse(""), file);
    expect(callback).toHaveBeenCalledTimes(2);
    expect(tocRef).toEqual([]);
    expect(file.data.customToc).toEqual([]);
    expect(firstToc).not.toBe(file.data.customToc);
  });

  it("runs directly without a processor or options", () => {
    const tree = parse('<h2 id="a">A</h2>');
    const file = new VFile();
    expect(rehypeFlexibleToc()(tree, file)).toBeUndefined();
    expect(file.data.toc).toEqual(generateTocItemsFromHast(tree));
  });

  it("does not insert markup or generate IDs when used without an ID plugin", async () => {
    const file = await unified()
      .use(rehypeParse, { fragment: true })
      .use(rehypeFlexibleToc)
      .use(rehypeStringify)
      .process('<h2>Heading</h2><h2 id="custom">Custom</h2>');
    expect(String(file)).toBe('<h2>Heading</h2><h2 id="custom">Custom</h2>');
    expect(file.data.toc).toEqual(generateTocItemsFromHast(parse(String(file))));
  });
});
