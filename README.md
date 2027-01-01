# rehype-flexible-toc

**A robust Next.js newsletter `Next.js Weekly` is sponsoring me** 💖
[![NextjsWeekly banner](https://raw.githubusercontent.com/ipikuka/next-mdx-remote-client/main/assets/next-js-weekly.png)](https://nextjsweekly.com/)

A warm thanks 🙌 to [@ErfanEbrahimnia](https://github.com/ErfanEbrahimnia), [@avitorio](https://github.com/avitorio), [@recepkyk](https://github.com/recepkyk), and [@LSeaburg](https://github.com/LSeaburg) for the [support](https://github.com/sponsors/ipikuka) 💖

---

[![npm version][badge-npm-version]][url-npm-package]
[![npm downloads][badge-npm-download]][url-npm-package]
[![publish to npm][badge-publish-to-npm]][url-publish-github-actions]
[![code-coverage][badge-codecov]][url-codecov]
[![type-coverage][badge-type-coverage]][url-github-package]
[![typescript][badge-typescript]][url-typescript]
[![license][badge-license]][url-license]

This package is a **[unified][unified]** (**[rehype][rehype]**) plugin **to expose the table of contents (TOC) via `vfile.data` or via an option reference**.

**[unified][unified]** transforms content through abstract syntax trees (ASTs). **[remark][remark]** works with Markdown using **[mdast][mdast]**, and **[rehype][rehype]** works with HTML using **[hast][hast]**. Markdown is parsed with **[micromark][micromark]**.

**`rehype-flexible-toc`** also exports `generateTocItemsFromHast` to generate TOC items directly from a HAST tree without requiring a Unified processor or a VFile.

**This plugin finds heading elements (`h1` through `h6`) in hast and generates TOC items using the IDs already assigned to the headings.** It neither generates IDs nor changes the syntax tree.

## When should I use this?

**`rehype-flexible-toc`** is useful when you want a table of contents from the HTML syntax tree, for example when rendering the TOC outside the document or when preceding rehype plugins have already changed the headings or assigned their IDs.

The TOC can be obtained via `file.data`, an option reference array, or the direct `generateTocItemsFromHast` utility.

It is the HAST-based sibling of [`remark-flexible-toc`][remark-flexible-toc]. Both plugins expose TOC items instead of inserting a TOC element into the document. They have similar options, item structures and numbering rules.

## Installation

This package is suitable for ESM only. In Node.js, install with npm:

```bash
npm install rehype-flexible-toc
```

or

```bash
yarn add rehype-flexible-toc
```

## Usage

### The first way of getting TOC via file.data

[`rehype-flexible-slug`][rehype-flexible-slug] ([npm][rehype-flexible-slug-npm]) is the recommended complementary plugin for assigning heading IDs to use with **`rehype-flexible-toc`**.

- **`rehype-flexible-slug`** assigns the heading IDs.
- **`rehype-flexible-toc`** reads the heading IDs and generates the TOC.

The two plugins have separate responsibilities. The TOC hrefs use the actual heading IDs, including IDs generated with static or dynamic prefixes. There is no slug generation algorithm to synchronize.

Say we have the following markdown file, `example.md`:

```markdown
# Article

## Installation

### Getting started

## Usage
```

And our module, `example.js`, looks as follows:

```js
import { unified } from "unified";
import { read } from "to-vfile";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import rehypeFlexibleSlug from "rehype-flexible-slug";
import rehypeFlexibleToc from "rehype-flexible-toc";
import rehypeStringify from "rehype-stringify";

main();

async function main() {
  const file = await unified()
    .use(remarkParse)
    .use(remarkRehype)
    .use(rehypeFlexibleSlug)
    .use(rehypeFlexibleToc)
    .use(rehypeStringify)
    .process(await read("example.md"));

  console.log(String(file));
  console.log(file.data.toc);
}
```

Now, running `node example.js` you see the following HTML:

```html
<h1 id="article">Article</h1>
<h2 id="installation">Installation</h2>
<h3 id="getting-started">Getting started</h3>
<h2 id="usage">Usage</h2>
```

The TOC is accessible via `file.data.toc`:

```js
[
  {
    value: "Installation",
    content: [{ type: "text", value: "Installation" }],
    href: "#installation",
    depth: 2,
    numbering: [1, 1],
    parent: "root",
    parentPath: [],
    data: { id: "installation" },
  },
  {
    value: "Getting started",
    content: [{ type: "text", value: "Getting started" }],
    href: "#getting-started",
    depth: 3,
    numbering: [1, 1, 1],
    parent: "root",
    parentPath: [],
    data: { id: "getting-started" },
  },
  {
    value: "Usage",
    content: [{ type: "text", value: "Usage" }],
    href: "#usage",
    depth: 2,
    numbering: [1, 2],
    parent: "root",
    parentPath: [],
    data: { id: "usage" },
  },
];
```

By default the first level headings are skipped, as in `remark-flexible-toc`. Set `skipLevels: []` to include them.

### The second way of getting TOC via a reference array in the options

You can also provide an array reference to the plugin.

```ts
import rehypeFlexibleToc, { type TocItem } from "rehype-flexible-toc";

const toc: TocItem[] = [];

processor.use(rehypeFlexibleSlug).use(rehypeFlexibleToc, { tocRef: toc });

// After processing, the TOC is accessible via toc as well as file.data.toc.
```

The plugin empties the array and fills it with the items on each run. The array exposed via `file.data` is a fresh array each time; the two arrays contain the same TOC item objects.

### Generating TOC items directly from HAST

**`generateTocItemsFromHast`** is a named export to generate TOC items from an existing HAST root without using a Unified processor or a VFile.

```ts
import { generateTocItemsFromHast } from "rehype-flexible-toc";

const toc = generateTocItemsFromHast(tree, {
  maxDepth: 4,
});
```

It accepts the TOC generation options (`GenerateTocItemsOptions`), which are the same as the plugin options except `tocName`, `tocRef` and `callback`.

### Executing the transformer directly

The plugin does not require processor context. The initialized transformer can be executed directly on a HAST root and an existing [`VFile`][vfile], without a parser or a compiler.

```ts
import { VFile } from "vfile";
import rehypeFlexibleToc from "rehype-flexible-toc";

const file = new VFile();
const transformer = rehypeFlexibleToc({ maxDepth: 4 });

transformer(tree, file);

console.log(file.data.toc);
```

This is also suitable for use with [`unified-ast-transform`](https://www.npmjs.com/package/unified-ast-transform), which accepts initialized transformers rather than plugins.

### Using with HTML directly

Unlike a Markdown-stage TOC, **`rehype-flexible-toc`** can collect headings from an HTML document or fragment without a Markdown parser. For example:

```js
import { unified } from "unified";
import rehypeParse from "rehype-parse";
import rehypeFlexibleToc from "rehype-flexible-toc";
import rehypeStringify from "rehype-stringify";

const html = '<h2 id="intro">Introduction</h2><h2 id="usage">Usage</h2>';

const file = await unified()
  .use(rehypeParse, { fragment: true })
  .use(rehypeFlexibleToc)
  .use(rehypeStringify)
  .process(html);

console.log(file.data.toc);
```

The TOC contains the hrefs `#intro` and `#usage`. The existing IDs and the HTML remain unchanged. No heading ID plugin is needed for this example.

## Heading ID compatibility

### Compatible heading ID plugins

Unlike `remark-flexible-toc`, the plugin does not need to match a slug generation algorithm. Any preceding plugin that assigns usable IDs to HAST heading elements is compatible.

| Plugin or mechanism                              | Compatibility with `rehype-flexible-toc`                                                                                         |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| [**rehype-flexible-slug**][rehype-flexible-slug] | **Recommended.** Supports customizable string and function prefixes, duplicate heading texts and footnote-aware slug generation. |
| [rehype-slug][rehype-slug]                       | Compatible. All assigned IDs are used as they are.                                                                               |
| Custom or manually assigned IDs                  | Compatible, provided the IDs exist in the HAST before the TOC is generated.                                                      |

### Using with rehype-flexible-slug

[`rehype-flexible-slug`][rehype-flexible-slug] is recommended for assigning heading IDs, including static and dynamic prefixes and ordinary Markdown headings with footnote references. The [first usage example](#the-first-way-of-getting-toc-via-filedata) shows the two plugins together without any prefix.

#### Using a string prefix

```js
.use(rehypeFlexibleSlug, { prefix: "article-" })
.use(rehypeFlexibleToc)
```

For example, a heading assigned the ID `article-installation` gets the TOC href `#article-installation`. Only the heading ID plugin receives the prefix.

#### Using a function prefix

You can configure `rehype-flexible-slug` with a function as a prefix, for example:

```js
.use(rehypeFlexibleSlug, {
  prefix: (node) => {
    const source = node.properties.dataSource;
    return typeof source === "string" ? `${source}-` : "";
  },
})
.use(rehypeFlexibleToc)
```

Whatever ID the preceding plugin assigns, **`rehype-flexible-toc`** uses it exactly as it is. It does not need to know the prefix function or the source of the heading.

### Using with rehype-slug

`rehype-flexible-slug` is recommended but not required. You can also use [`rehype-slug`][rehype-slug] or any other plugin assigning IDs to heading elements.

```js
import rehypeSlug from "rehype-slug";
import rehypeFlexibleToc from "rehype-flexible-toc";

// In your rehype processing:
processor.use(rehypeSlug, { prefix: "article-" }).use(rehypeFlexibleToc);
```

Manually assigned IDs work without either slug plugin. Neither of these heading ID plugins is a runtime dependency of `rehype-flexible-toc`.

### Plugin ordering

Use a heading ID plugin before **`rehype-flexible-toc`**, and use [`rehype-autolink-headings`][rehype-autolink-headings] after it if you want heading permalinks:

```js
processor.use(rehypeFlexibleSlug).use(rehypeFlexibleToc).use(rehypeAutolinkHeadings);
```

The TOC describes the HAST at the moment the plugin runs. Any changes made to the heading text or IDs after that point are not reflected in the already generated TOC. In particular, if a preceding plugin adds permalink text or markup, that content is part of the heading being read. There is no special permalink detection or prediction of subsequent transformations.

### Headings with footnote references

The plugin reads the ID already assigned to a heading that contains a generated footnote reference. It does not include the reference number in the TOC label or rich content. For example, both `rehype-slug` and `rehype-flexible-slug` may assign IDs to such headings, but those IDs need not be identical. The TOC href follows the actual ID assigned by whichever plugin is used.

## Differences from remark-flexible-toc

> **remark-flexible-toc may predict heading IDs. rehype-flexible-toc reads already assigned heading IDs.**

| Feature                        | [`remark-flexible-toc`][remark-flexible-toc] | `rehype-flexible-toc`                       |
| ------------------------------ | -------------------------------------------- | ------------------------------------------- |
| AST                            | mdast                                        | hast                                        |
| Heading nodes                  | Markdown Heading nodes                       | HTML `h1`–`h6` elements                     |
| Heading IDs                    | Uses existing IDs or predicts generated IDs  | Existing IDs only                           |
| Slug generation                | For TOC hrefs                                | Not performed                               |
| Prefix option                  | String or function                           | Not applicable                              |
| Headings without IDs           | Can receive generated TOC hrefs              | Excluded from the TOC                       |
| Heading content                | mdast phrasing content                       | hast element content                        |
| Heading metadata               | `node.data.hProperties`                      | `node.properties`                           |
| Parent identification          | mdast node type                              | HAST tagName or node type                   |
| Remark transformations         | Those preceding the plugin                   | Reflected in the input HAST                 |
| Rehype transformations         | Not visible                                  | Those preceding the plugin                  |
| HTML headings                  | Only mdast Heading nodes                     | Supported when represented as HAST elements |
| Slug algorithm synchronization | May be necessary                             | Not necessary                               |

The packages are complementary, not competing alternatives. Use `remark-flexible-toc` when you need a TOC at the Markdown stage. Use `rehype-flexible-toc` when you need a TOC from the actual HTML syntax tree and its assigned heading IDs.

### Why there is no prefix option

The absence of a `prefix` option is an intentional design decision, not a missing feature. **`rehype-flexible-toc`** does not generate heading IDs. Prefixing an existing ID when creating the TOC would risk producing an href that no longer matches its heading.

For static or dynamic ID prefixes, configure `rehype-flexible-slug` or another heading ID plugin before this plugin. Separating the responsibilities makes the TOC predictable and removes the need to synchronize slug algorithms.

### Why headings without IDs are excluded

A navigable TOC item needs an existing anchor target. The plugin intentionally excludes headings without usable IDs rather than inventing hrefs, generating IDs or modifying the HAST.

For example:

```html
<h1 id="article">Article</h1>
<h2>Introduction</h2>
<h2 id="conclusion">Conclusion</h2>
```

With `skipLevels: []`, the TOC includes Article and Conclusion but excludes Introduction. With the default options it only includes Conclusion, because the first level is skipped.

Use `rehype-flexible-slug` or another heading ID plugin first if you want the Introduction heading to have a TOC entry. An ID is considered usable when it is a nonempty string with at least one non-whitespace character. Existing usable IDs are preserved exactly (including casing, Unicode, spaces and duplicate IDs); they are not normalized, encoded, prefixed or made unique. The caller is responsible for the validity and uniqueness of assigned HTML IDs.

Both plugins can be used in the same pipeline when you need TOCs at both stages. Use different `tocName` values if you want to keep both results in the same VFile.

## Options

```ts
import type { Test } from "unist-util-is";

type FlexibleTocOptions = {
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
```

All options are optional.

| Option           | Default      | Description                                    |
| ---------------- | ------------ | ---------------------------------------------- |
| `tocName`        | `"toc"`      | Key in `file.data`                             |
| `tocRef`         | Not provided | Reference array for the TOC                    |
| `maxDepth`       | `6`          | Maximum heading level (inclusive)              |
| `skipLevels`     | `[1]`        | Heading levels to skip                         |
| `includeParents` | Not provided | Allowed immediate parents                      |
| `skipParents`    | Not provided | Disallowed immediate parents                   |
| `exclude`        | Not provided | Heading text patterns to exclude               |
| `after`          | Not provided | Section after which collection starts          |
| `keepExpressionsAsText`| `false`      | Keep MDX expressions as text in the `value`    |
| `callback`       | Not provided | Callback for inspecting or modifying TOC items |

### `tocName`

It is a string option indicating the key name used to attach the TOC to `file.data`. By default it is `"toc"`.

```js
.use(rehypeFlexibleToc, { tocName: "myToc" })
```

Now the TOC is accessible via `file.data.myToc`.

### `tocRef`

It is an array of reference option for getting the TOC from the plugin. If the array is not empty, it is emptied by the plugin before filling it with the new items.

### `maxDepth`

It is a number option for indicating the max heading depth to include in the TOC. By default it is `6` (no level restriction). The option is inclusive, e.g. `maxDepth: 3` includes level three headings.

### `skipLevels`

It is an array option to indicate the heading levels to be skipped. By default it is `[1]` since the first level heading is not expected to be in the TOC.

```js
.use(rehypeFlexibleToc, { skipLevels: [1, 2, 4, 5, 6] })
```

Now the TOC consists only of third level headings.

### `includeParents`

It uses a [`unist-util-is`][unist-util-is] compatible `Test` to allow headings that are immediate children of certain nodes. The option has no default restriction.

```js
.use(rehypeFlexibleToc, {
  includeParents: ["root", { type: "element", tagName: "section" }],
})
```

Now only headings whose immediate parent is the root or a `section` element are allowed. A string test checks the actual node type (for example `"root"` or `"element"`), not the tag name. Use an object or a function to test the tag name of an element.

### `skipParents`

It uses a `unist-util-is` compatible `Test` to disallow headings that are immediate children of certain nodes. The option has no default restriction.

```js
.use(rehypeFlexibleToc, {
  skipParents: { type: "element", tagName: "blockquote" },
})
```

If `includeParents` and `skipParents` match the same parent, `skipParents` wins. The root can also be skipped. The filters receive the actual immediate parent node; indexes and ancestor arguments are not passed to their callbacks. Treat input nodes as read-only.

### `exclude`

It is a string or string[] option. The plugin wraps the string, or the alternatives joined by `|`, in `new RegExp('^(' + value + ')$', 'i')`. Headings whose extracted text matches this regular expression are excluded.

```js
.use(rehypeFlexibleToc, { exclude: ["Introduction", "Footnotes"] })
```

This excludes Introduction and Footnotes, regardless of casing, but not Introduction guide. The matching is based on text, not ID. Use regular expression escaping if you want to match literal metacharacters.

### `after`

It is a string option for indicating a heading section after which the TOC items will be generated. The first heading matching the anchored, case-insensitive regular expression within the allowed parents is used. That heading and its following deeper headings are excluded. Collection starts at the next parent-allowed heading of the same or a shallower depth and continues with subsequent headings.

```js
.use(rehypeFlexibleToc, {
  after: "(table[ -]of[ -])?contents?|toc",
})
```

The section boundaries are determined before checking the heading ID, level or exclude filter. Thus, a heading without an ID can mark the start or end of the section without itself being included in the TOC. If the matching section is not found, or no heading follows the end of the section, the TOC is empty.

### `keepExpressionsAsText`

It is a boolean option for MDX. The value of an expression in a heading, like `## Hi {name}`, is known only when the page is rendered, so it is not in the `value` of the TOC item. When the option is `true`, the expression is kept in the `value` as it is written, the same as in markdown.

```js
.use(rehypeFlexibleSlug, { keepExpressionsAsText: true })
.use(rehypeFlexibleToc, { keepExpressionsAsText: true })
```

| Heading | `value` by default | `value` with the option | `href` |
| --- | --- | --- | --- |
| `## Hi {name}` | `"Hi"` | `"Hi {name}"` | `#hi-name` |
| `## {frontmatter.title}` | `""` | `"{frontmatter.title}"` | `#frontmattertitle` |
| `## Hi {/* comment */}` | `"Hi"` | `"Hi"` | `#hi-` |

- The `href` is always the ID of the heading, so use the option of the same name in `rehype-flexible-slug` too. Without it, a heading that is only an expression may have an empty ID, and it is not in the TOC.
- It keeps the code of the expression, not its value. If you need the value, wrap both plugins with [`unified-mdx-expression-values`](https://www.npmjs.com/package/unified-mdx-expression-values).
- The `exclude` and `after` options match this text too.

### `callback`

It is a callback function `callback?: (toc: TocItem[]) => undefined;` which takes the TOC items as an argument. It is useful for logging or modifying the TOC. The callback can mutate the items before they are exposed via `file.data` and `tocRef`.

```js
.use(rehypeFlexibleToc, {
  callback: (toc) => {
    console.log(toc);
  },
})
```

## A Table of Contents (TOC) Item

```ts
import type { ElementContent, Properties } from "hast";

type HeadingDepth = 1 | 2 | 3 | 4 | 5 | 6;
type HeadingParent = string;

type TocItem = {
  value: string; // heading text
  content: ElementContent[]; // normalized rich HAST heading content
  href: string; // "#" followed by the existing heading ID
  depth: HeadingDepth;
  numbering: number[];
  parent: HeadingParent; // root, tag name, or extension parent node type
  parentPath: number[]; // child-index path from the HAST root to the immediate parent
  data?: Properties; // cloned properties of the heading element
};
```

### Rich heading content

The `value` is the concatenation of the text nodes in the heading, without normalizing whitespace except trimming the ends, including the text within strong, emphasis, inline code and links. Image alt text, comments and generated footnote reference labels are not included, as in `rehype-flexible-slug`. This is HAST text, not browser-rendered text or an accessibility name.

The `content` keeps the rich HAST content of the heading, including inline elements and images. Anchor elements are unwrapped to prevent nested links; generated footnote references (`a` elements with `dataFootnoteRef`) are omitted with their descendants. An enclosing element such as `sup` is preserved even if it becomes empty. Position information of the copied AST nodes is removed. The content is cloned, so mutating it does not mutate the heading in the HAST.

For example, the HTML heading:

```html
<h2 id="installation"><strong>Installation</strong> <a href="/guide">guide</a></h2>
```

has `value: "Installation guide"` and the following `content`:

```js
[
  {
    type: "element",
    tagName: "strong",
    properties: {},
    children: [{ type: "text", value: "Installation" }],
  },
  { type: "text", value: " " },
  { type: "text", value: "guide" },
];
```

The formatting is preserved in the copied syntax tree while the original link is unwrapped. Use `value` for a plain-text label or render `content` with an appropriate HAST renderer. This normalization is not sanitization.

The `data` contains a clone of the heading's `properties`, including its existing ID. Both the properties and the rich content are independently cloned using native `structuredClone`. The input must have structured-cloneable data in the copied content and properties.

### Regional table of contents

The `parent` identifies the immediate parent. It is `"root"` for the HAST root, the actual `tagName` for an HTML element, or the node type for a supported extension node. The `parentPath` identifies the exact structural parent by child indexes from the input HAST root. A heading whose immediate parent is the root has `parentPath: []`. For example, if a heading is inside the second root child, its parent path is `[1]`; if its parent is inside the first child of that node, the path is `[1, 0]`. All original child indexes (including text and comments) are counted. The filters do not renumber or rebase these paths.

Consider the following HTML fragment:

```html
<section>
  <h2 id="a">Section A</h2>
  <div><h3 id="b">Section B</h3></div>
</section>
```

The corresponding `parent` and `parentPath` values are `"section"` and `[0]` for Section A, and `"div"` and `[0, 3]` for Section B. The indented HTML contains whitespace text nodes, which count as child indexes. With no intervening whitespace text nodes, the div would be at `[0, 1]`.

You can collect the items belonging to the first root child, including any nested parents inside it, without changing the original numbering:

```js
const tocItems = generateTocItemsFromHast(tree);
const regionalToc = tocItems.filter(({ parentPath }) => parentPath[0] === 0);
```

This uses structural paths rather than heading text or IDs, which is useful when different regions contain headings with the same title.

### Custom and duplicate heading IDs

Say a heading ID plugin (or the author) has assigned the same ID to two headings:

```html
<h2 id="section">Section A</h2>
<h2 id="section">Section B</h2>
```

Both TOC items have `href: "#section"`. The plugin does not invent a different ID or modify the HTML to make the targets unique. If the IDs are not unique, the caller or a preceding heading-ID plugin should fix the HAST before generating the TOC. Duplicate heading texts with distinct existing IDs, on the other hand, naturally produce distinct TOC hrefs.

## Numbering for Ordered Table of Contents (TOC)

The TOC is a flat array, in document order. Just like `remark-flexible-toc`, the plugin provides a `numbering` array instead of imposing a nested TOC structure. Numbering is calculated from the included items after filtering.

| Heading | Numbering      |
| ------- | -------------- |
| h2      | `[1, 1]`       |
| h3      | `[1, 1, 1]`    |
| h3      | `[1, 1, 2]`    |
| h2      | `[1, 2]`       |
| h4      | `[1, 2, 1, 1]` |

It is up to you how to present the numbering, for example using `numbering.slice(1).join(".")` if the first level is reserved for the article heading.

### Rendering the table of contents

Both plain and numbered navigation can be derived from the flat TOC array. For example, when level one is reserved for the article heading:

```js
const links = tocItems.map(({ href, value, numbering }) => ({
  href,
  label: value,
  numberedLabel: `${numbering.slice(1).join(".")} ${value}`,
}));
```

Use these values with your application's link components, or use `content` with an appropriate syntax-tree renderer if you want to preserve inline formatting. Validate the hrefs and escape or sanitize untrusted content when rendering. The plugin does not render navigation markup.

## Syntax tree

The plugin handles ordinary HAST heading elements `h1` through `h6` (case-insensitive), including headings nested in HTML containers and in supported extension parents reached through the normal AST children. It does not interpret raw HTML strings, MDX JSX elements, template contents outside the ordinary children tree, or future rendering behavior. Process raw HTML into actual HAST elements first if you need to collect those headings.

It does not change the HAST, generate IDs, insert anchors or insert TOC markup. The ordinary heading ID plugins and `rehype-flexible-toc` can be used independently or together.

## Types

This package is fully typed with TypeScript. It exports the types `FlexibleTocOptions`, `GenerateTocItemsOptions`, `TocItem`, `HeadingDepth`, `HeadingParent`, `Prettify` and `PartiallyRequired`.

The VFile metadata key can be chosen using `tocName`. Use the exported `TocItem[]` type when accessing the TOC through a reference array or when typing application-specific VFile data.

## Compatibility

This package is ESM only and works with Unified 11, Node.js 20, 22 and 24 (the CI matrix) and modern browsers supporting native `structuredClone`. It does not import Node.js built-ins, create processors or require a DOM. The `unified` and `vfile` imports in the implementation are type-only; the runtime imports are `hast-util-heading-rank`, `unist-util-is` and `unist-util-visit`.

This package does not need `rehype-flexible-slug`, `rehype-slug`, Markdown parsers, composition utilities or HTML serialization libraries at runtime.

## Security

The plugin does not sanitize the tree or the copied rich content. Removing link wrappers and generated footnote references is normalization for TOC content, not a security boundary. If you render untrusted rich content as HTML, use an appropriate sanitizer and validate the hrefs and any properties according to your application's security requirements (for example with [`rehype-sanitize`][rehype-sanitize]). Existing IDs are read as-is. The caller is responsible for producing safe IDs, content and rendering.

## My Plugins

I like to contribute the Unified / Remark / MDX ecosystem, so I recommend you to have a look my plugins.

### Support My Work ([become a sponsor](https://github.com/sponsors/ipikuka) 🚀)

If you find **`rehype-flexible-toc`** or any of my projects is useful and helpful, please consider supporting my work. Your sponsorship means a lot to me and keeps these projects alive and updated! 💖

My sponsors are going to be featured at the very top of the page and proudly displayed on my [Sponsor Wall](https://github.com/sponsors/ipikuka).

Thank you for supporting open source! 🙌

### My Remark Plugins

- [`remark-flexible-code-titles`](https://www.npmjs.com/package/remark-flexible-code-titles)
  – Remark plugin to add titles or/and containers for the code blocks with customizable properties
- [`remark-flexible-containers`](https://www.npmjs.com/package/remark-flexible-containers)
  – Remark plugin to add custom containers with customizable properties in markdown
- [`remark-flexible-paragraphs`](https://www.npmjs.com/package/remark-flexible-paragraphs)
  – Remark plugin to add custom paragraphs with customizable properties in markdown
- [`remark-flexible-markers`](https://www.npmjs.com/package/remark-flexible-markers)
  – Remark plugin to add custom `mark` element with customizable properties in markdown
- [`remark-flexible-toc`](https://www.npmjs.com/package/remark-flexible-toc)
  – Remark plugin to expose the table of contents via `vfile.data` or via an option reference
- [`remark-ins`](https://www.npmjs.com/package/remark-ins)
  – Remark plugin to add `ins` element in markdown
- [`remark-underline-u`](https://www.npmjs.com/package/remark-underline-u)
  – Remark plugin to add `u` element in markdown
- [`remark-guillemets`](https://www.npmjs.com/package/remark-guillemets)
  – Remark plugin to turn paired `<<` `>>` into guillemets `«` `»` with a customizable inner space, the same way in markdown and MDX
- [`remark-mdx-tolerant`](https://www.npmjs.com/package/remark-mdx-tolerant)
  – Remark plugin to tolerate the `<` sequences that can never be JSX (`<<`, `<=`, `<-`, `<3`), the unclosed `<br>` and `<hr>`, and optionally the custom id `{#id}` in MDX, instead of throwing an error
- [`remark-mdx-remove-esm`](https://www.npmjs.com/package/remark-mdx-remove-esm)
  – Remark plugin to remove import and/or export statements (mdxjsEsm)
- [`remark-mdx-remove-expressions`](https://www.npmjs.com/package/remark-mdx-remove-expressions)
  – Remark plugin to remove MDX expressions within curlybraces {} in MDX content

### My Rehype Plugins

- [`rehype-pre-language`](https://www.npmjs.com/package/rehype-pre-language)
  – Rehype plugin to add language information as a property to `pre` element
- [`rehype-code-meta`](https://www.npmjs.com/package/rehype-code-meta)
  – Rehype plugin to copy `code.data.meta` to `code.properties.metastring`
- [`rehype-highlight-code-lines`](https://www.npmjs.com/package/rehype-highlight-code-lines)
  – Rehype plugin to add line numbers to code blocks and allow highlighting of desired code lines
- [`rehype-image-toolkit`](https://www.npmjs.com/package/rehype-image-toolkit)
  – Rehype plugin to enhance Markdown image syntax `![]()` and Markdown/MDX media elements (`<img>`, `<audio>`, `<video>`) by auto-linking bracketed or parenthesized image URLs, wrapping them in `<figure>` with optional captions, unwrapping images/videos/audio from paragraph, parsing directives in title for styling and adding attributes, and dynamically converting images into `<video>` or `<audio>` elements based on file extension.
- [`rehype-flexible-slug`](https://www.npmjs.com/package/rehype-flexible-slug)
  – Rehype plugin to add IDs to headings with customizable prefixes
- [`rehype-flexible-toc`](https://www.npmjs.com/package/rehype-flexible-toc)
  – Rehype plugin to expose the table of contents via `vfile.data` or via an option reference

### My Recma Plugins

- [`recma-mdx-escape-missing-components`](https://www.npmjs.com/package/recma-mdx-escape-missing-components)
  – Recma plugin to set the default value `() => null` for the Components in MDX in case of missing or not provided so as not to throw an error
- [`recma-mdx-html-override`](https://www.npmjs.com/package/recma-mdx-html-override)
  – Recma plugin to allow selected raw HTML elements to be overridden via MDX components.
- [`recma-mdx-interpolate`](https://www.npmjs.com/package/recma-mdx-interpolate)
  – Recma plugin to enable interpolation of identifiers wrapped in curly braces within the `alt`, `src`, `href`, and `title` attributes of markdown link and image syntax in MDX.
- [`recma-mdx-change-props`](https://www.npmjs.com/package/recma-mdx-change-props)
  – Recma plugin to change the `props` parameter into the `_props` in the `function _createMdxContent(props) {/* */}` in the compiled source in order to be able to use `{props.foo}` like expressions. It is useful for the `next-mdx-remote` or `next-mdx-remote-client` users in `nextjs` applications.
- [`recma-mdx-change-imports`](https://www.npmjs.com/package/recma-mdx-change-imports)
  – Recma plugin to convert import declarations for assets and media with relative links into variable declarations with string URLs, enabling direct asset URL resolution in compiled MDX.
- [`recma-mdx-import-media`](https://www.npmjs.com/package/recma-mdx-import-media)
  – Recma plugin to turn media relative paths into import declarations for both markdown and html syntax in MDX.
- [`recma-mdx-import-react`](https://www.npmjs.com/package/recma-mdx-import-react)
  – Recma plugin to ensure getting `React` instance from the arguments and to make the runtime props `{React, jsx, jsxs, jsxDEV, Fragment}` is available in the dynamically imported components in the compiled source of MDX.
- [`recma-mdx-share-react`](https://www.npmjs.com/package/recma-mdx-share-react)
  – Recma plugin to share the React instance of the page with the components that MDX imports, so that they can use hooks and JSX.

### My Utilities and Unified Plugins

I also build low-level utilities and plugins for the Unified ecosystem that can be used across Remark, Rehype, Recma, and other unist-based abstract syntax trees (ASTs).

- [`unified-log-tree`](https://www.npmjs.com/package/unified-log-tree)
  – Unified plugin to log abstract syntax trees (ASTs) for debugging without mutating.
- [`unified-ast-transform`](https://www.npmjs.com/package/unified-ast-transform)
  – Utility to transform syntax trees with Unified-compatible transformers, without a processor.
- [`unified-mdx-expression-values`](https://www.npmjs.com/package/unified-mdx-expression-values)
  – Unified plugin wrapper to show the values of MDX expressions to the remark or rehype plugin it wraps, and to restore the expressions afterwards.
- [`unist-util-find-between`](https://www.npmjs.com/package/unist-util-find-between)
  – Unist utility to find the nodes between two nodes.
- [`hast-util-compose`](https://www.npmjs.com/package/hast-util-compose)
  – Hast utility to compose multiple independent trees into a single mutable tree without mutating the original trees.
- [`mdast-util-compose`](https://www.npmjs.com/package/mdast-util-compose)
  – Mdast utility to compose multiple independent trees into a single mutable tree without mutating the original trees.
- [`mdast-util-mdx-tolerant`](https://www.npmjs.com/package/mdast-util-mdx-tolerant)
  – Mdast utility to turn the tolerated MDX tokens into text and JSX element nodes, for `micromark-extension-mdx-tolerant`.
- [`micromark-extension-mdx-tolerant`](https://www.npmjs.com/package/micromark-extension-mdx-tolerant)
  – Micromark extension to parse the `<` sequences that can never be JSX (`<<`, `<=`, `<-`, `<3`) as text, the unclosed `<br>` and `<hr>` as JSX elements, and optionally the custom id `{#id}` as text in MDX.

## License

[MIT License](./LICENSE) © ipikuka

[unified]: https://github.com/unifiedjs/unified
[micromark]: https://github.com/micromark/micromark
[remark]: https://github.com/remarkjs/remark
[mdast]: https://github.com/syntax-tree/mdast
[rehype]: https://github.com/rehypejs/rehype
[hast]: https://github.com/syntax-tree/hast
[rehype-slug]: https://github.com/rehypejs/rehype-slug
[rehype-autolink-headings]: https://github.com/rehypejs/rehype-autolink-headings
[rehype-flexible-slug]: https://github.com/ipikuka/rehype-flexible-slug
[rehype-flexible-slug-npm]: https://www.npmjs.com/package/rehype-flexible-slug
[unist-util-is]: https://github.com/syntax-tree/unist-util-is
[vfile]: https://github.com/vfile/vfile
[remark-flexible-toc]: https://github.com/ipikuka/remark-flexible-toc
[rehype-sanitize]: https://github.com/rehypejs/rehype-sanitize
[badge-npm-version]: https://img.shields.io/npm/v/rehype-flexible-toc
[badge-npm-download]: https://img.shields.io/npm/dt/rehype-flexible-toc
[url-npm-package]: https://www.npmjs.com/package/rehype-flexible-toc
[url-github-package]: https://github.com/ipikuka/rehype-flexible-toc
[badge-license]: https://img.shields.io/github/license/ipikuka/rehype-flexible-toc
[url-license]: https://github.com/ipikuka/rehype-flexible-toc/blob/main/LICENSE
[badge-publish-to-npm]: https://github.com/ipikuka/rehype-flexible-toc/actions/workflows/publish.yml/badge.svg
[url-publish-github-actions]: https://github.com/ipikuka/rehype-flexible-toc/actions/workflows/publish.yml
[badge-typescript]: https://img.shields.io/npm/types/rehype-flexible-toc
[url-typescript]: https://www.typescriptlang.org/
[badge-codecov]: https://codecov.io/gh/ipikuka/rehype-flexible-toc/graph/badge.svg
[url-codecov]: https://codecov.io/gh/ipikuka/rehype-flexible-toc
[badge-type-coverage]: https://img.shields.io/badge/dynamic/json.svg?label=type-coverage&prefix=%E2%89%A5&suffix=%&query=$.typeCoverage.atLeast&uri=https%3A%2F%2Fraw.githubusercontent.com%2Fipikuka%2Frehype-flexible-toc%2Fmain%2Fpackage.json
