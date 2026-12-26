import { describe, it, expect } from "vitest";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkMdx from "remark-mdx";
import remarkRehype from "remark-rehype";
import { VFile } from "vfile";
import type { Element, Root } from "hast";

import rehypeFlexibleToc, { type FlexibleTocOptions, type TocItem } from "../src/index.js";

// gives an ID to each heading in order, as "id-0", "id-1"
const addIds = () => (tree: Root) => {
  tree.children
    .filter((node): node is Element => node.type === "element")
    .forEach((node, i) => {
      node.properties.id = `id-${i}`;
    });
};

async function getToc(source: string, options?: FlexibleTocOptions) {
  const processor = unified()
    .use(remarkParse)
    .use(remarkMdx)
    .use(remarkRehype, { passThrough: ["mdxTextExpression", "mdxJsxTextElement"] })
    .use(addIds)
    .use(rehypeFlexibleToc, options);

  const file = new VFile(source);
  await processor.run(processor.parse(file), file);

  return file.data.toc as TocItem[];
}

const keepExpressionsAsText = true;

describe("keepExpressionsAsText", () => {
  // ******************************************
  it.each([
    ["## Hi {name}", "Hi", "Hi {name}"],
    ["## {frontmatter.title}", "", "{frontmatter.title}"],
    ["## **{a}** and _{b}_", "and", "{a} and {b}"],
    ["## Hi {/* comment */}", "Hi", "Hi"],
    ["## Hi {}", "Hi", "Hi"],
    ["## Plain", "Plain", "Plain"],
    ["## Hi <Comp />", "Hi", "Hi"],
    ["## <Comp /> Hi", "Hi", "Hi"],
  ])("%s", async (source, byDefault, withOption) => {
    const values = async (options?: FlexibleTocOptions) =>
      (await getToc(source, options)).map((item) => item.value);

    expect(await values()).toEqual([byDefault]);
    expect(await values({ keepExpressionsAsText: false })).toEqual([byDefault]);
    expect(await values({ keepExpressionsAsText })).toEqual([withOption]);
  });

  // ******************************************
  it("does not change the href and the content", async () => {
    const [item] = await getToc("## Hi {name}");
    const [itemWithOption] = await getToc("## Hi {name}", { keepExpressionsAsText });

    expect(itemWithOption).toEqual({ ...item, value: "Hi {name}" });
    expect(itemWithOption.href).toBe("#id-0");
    expect(itemWithOption.content.map((node) => node.type as string)).toEqual([
      "text",
      "mdxTextExpression",
    ]);
  });

  // ******************************************
  it("the option exclude matches the text of the expression", async () => {
    const toc = await getToc("## Hi {name}\n\n## Plain", {
      keepExpressionsAsText,
      exclude: "Hi \\{name\\}",
    });

    expect(toc.map((item) => item.value)).toEqual(["Plain"]);
  });
});
