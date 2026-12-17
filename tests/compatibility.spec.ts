import { describe, expect, it } from "vitest";
import { unified } from "unified";
import { VFile } from "vfile";
import rehypeParse from "rehype-parse";
import rehypeStringify from "rehype-stringify";
import rehypeFlexibleSlug from "rehype-flexible-slug";
import rehypeSlug from "rehype-slug";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkFlexibleToc, { type TocItem as MdastTocItem } from "remark-flexible-toc";
import remarkRehype from "remark-rehype";
import type { Element } from "hast";
import { visit } from "unist-util-visit";
import rehypeFlexibleToc, { generateTocItemsFromHast, type TocItem } from "../src/index.js";

describe("compatibility", () => {
  it("uses real rehype-flexible-slug IDs, including dynamic prefixes, before autolinking", async () => {
    const toc: TocItem[] = [];
    const processor = unified()
      .use(rehypeParse, { fragment: true })
      .use(rehypeFlexibleSlug, {
        prefix: (node: Element) =>
          node.properties.dataSource ? String(node.properties.dataSource) + "-" : "",
      })
      .use(rehypeFlexibleToc, { tocRef: toc, skipLevels: [] })
      .use(rehypeAutolinkHeadings, {
        behavior: "append",
        content: { type: "text", value: "¶" },
      })
      .use(rehypeStringify);
    const html =
      '<h1>Article</h1><h2 data-source="Chapter A">Installation</h2>' +
      '<h2 data-source="Chapter A">Installation</h2><h2 data-source="Chapter B">Installation</h2>' +
      '<h2 id="Manual-ID" data-source="Chapter A">Installation</h2>';
    const file = await processor.process(html);
    expect(toc.map(({ href }) => href)).toEqual([
      "#article",
      "#chapter-a-installation",
      "#chapter-a-installation-1",
      "#chapter-b-installation",
      "#Manual-ID",
    ]);
    expect(toc.map(({ value }) => value)).toEqual([
      "Article",
      "Installation",
      "Installation",
      "Installation",
      "Installation",
    ]);
    expect(file.data.toc).toEqual(toc);
    const parsed = unified().use(rehypeParse, { fragment: true }).parse(String(file));
    const actualIds: string[] = [];
    visit(parsed, "element", (node) => {
      if (/^h[1-6]$/.test(node.tagName)) actualIds.push("#" + node.properties.id);
    });
    expect(actualIds).toEqual(toc.map(({ href }) => href));
    expect(String(file)).toContain("¶");
    // The TOC is a snapshot from before the subsequent autolink transformer.
    expect(generateTocItemsFromHast(parsed, { skipLevels: [] })[0].value).toBe("Article¶");
  });

  it("works with rehype-slug and ignores the prefix algorithm used to assign IDs", async () => {
    const toc: TocItem[] = [];
    const file = await unified()
      .use(rehypeParse, { fragment: true })
      .use(rehypeSlug, { prefix: "Prefix-" })
      .use(rehypeFlexibleToc, { tocRef: toc })
      .use(rehypeStringify)
      .process(
        '<h1>Title</h1><h2>Hello</h2><h2>Hello</h2><h2 id="Custom">Hello</h2><h2>İçerik</h2>',
      );
    expect(toc.map(({ href }) => href)).toEqual([
      "#Prefix-hello",
      "#Prefix-hello-1",
      "#Custom",
      "#Prefix-i\u0307çerik",
    ]);
    expect(file.data.toc).toEqual(toc);
  });

  it("matches remark-flexible-toc text, IDs, filtering and numbering for ordinary Markdown", async () => {
    const remarkToc: MdastTocItem[] = [];
    const rehypeToc: TocItem[] = [];
    const source = [
      "# Article",
      "## Table of Contents",
      "### Omit this section",
      "## Installation **guide**",
      "### Use `npm` and [docs](https://example.org)",
      "### Hidden heading",
      "## Installation **guide**",
      "### Açıklama",
    ].join("\n\n");
    const options = {
      after: "table of contents",
      exclude: "hidden heading",
      maxDepth: 3 as const,
    };
    await unified()
      .use(remarkParse)
      .use(remarkFlexibleToc, { ...options, tocRef: remarkToc, prefix: "docs-" })
      .use(remarkRehype)
      .use(rehypeFlexibleSlug, { prefix: "docs-" })
      .use(rehypeFlexibleToc, { ...options, tocRef: rehypeToc })
      .use(rehypeStringify)
      .process(source);
    expect(
      rehypeToc.map(({ value, href, depth, numbering }) => ({ value, href, depth, numbering })),
    ).toEqual(
      remarkToc.map(({ value, href, depth, numbering }) => ({ value, href, depth, numbering })),
    );
    expect(rehypeToc.map(({ parentPath }) => parentPath)).toEqual([[], [], [], []]);
  });

  it("omits generated GFM footnote labels and preserves their assigned heading IDs", async () => {
    const processor = unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkRehype)
      .use(rehypeFlexibleSlug)
      .use(rehypeFlexibleToc, { exclude: "footnotes" });
    const tree = processor.parse("## Heading[^a]\n\n[^a]: The note");
    const file = new VFile();
    const hast = await processor.run(tree, file);
    expect(file.data.toc).toEqual([
      {
        value: "Heading",
        href: "#heading",
        depth: 2,
        numbering: [1, 1],
        content: [
          { type: "text", value: "Heading" },
          { type: "element", tagName: "sup", properties: {}, children: [] },
        ],
        parent: "root",
        parentPath: [],
        data: { id: "heading" },
      },
    ]);
    // The generated footnotes heading is a real HTML heading and is included unless filtered.
    expect(
      generateTocItemsFromHast(hast as import("hast").Root).map(({ href }) => href),
    ).toEqual(["#heading", "#footnote-label"]);
  });
});
