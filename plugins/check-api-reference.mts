// Keeps code out of the generated API reference.
//
// The reference is made from the library's comments and merged without a review (.github/
// workflows/api-reference.yml), and MDX runs the code it holds: in the build and in the reader's
// browser. So a file under `api-reference/` may hold only text and what the generator writes
// (plugins/typedoc-rns/theme.mts, declaration.mts); anything else fails the build. An element the
// generator starts to write is added here.
//
// The check runs inside Docusaurus, on the tree it compiles and before its own plugins change it.
// A separate parser would read some files differently: Docusaurus unwraps ```mdx-code-block
// fences, and the `:::` that closes a note also ends a code block inside it.

import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { ParseFrontMatter } from '@docusaurus/types';

/** What the check reads of a node of the Markdown tree. */
interface MarkdownNode {
  type: string;
  name?: string | null;
  value?: string;
  url?: string;
  label?: string | null;
  lang?: string | null;
  /** A list on an element, an object on a directive. */
  attributes?: Attribute[] | Record<string, string>;
  children?: MarkdownNode[];
}

interface Attribute {
  /** Missing on a spread attribute. */
  name?: string;
  value?: string | null | { value: string };
}

/** The file Docusaurus compiles; `fail` throws. */
interface MarkdownFile {
  path: string;
  fail(reason: string, node: MarkdownNode): never;
}

const SITE = fileURLToPath(new URL('..', import.meta.url));

/** The Markdown that is only text. No images: Docusaurus makes a `require` of a local one. */
const TEXT = new Set([
  'blockquote',
  'break',
  'code',
  'containerDirective',
  'definition',
  'delete',
  'emphasis',
  'heading',
  'inlineCode',
  'leafDirective',
  'link',
  'linkReference',
  'list',
  'listItem',
  'paragraph',
  'root',
  'strong',
  'table',
  'tableCell',
  'tableRow',
  'text',
  'textDirective',
  'thematicBreak',
]);

/**
 * What a heading may hold. Docusaurus also puts headings in the table of contents, as HTML, and
 * escapes the text of these nodes only.
 */
const HEADING_TEXT = new Set([
  'delete',
  'emphasis',
  'inlineCode',
  'link',
  'strong',
  'text',
]);

/**
 * A web or mail address (`react-native@0.79.x` reads as one), a page or an anchor. Docusaurus
 * publishes any other file a link names, and `!` or `?` in a path runs a loader on it.
 */
const LINK = /^(https?:\/\/\S*|mailto:\S*|([\w./-]+\.mdx)?(#[\w-]+)?)$/;

/**
 * An import of a part of the page or of `Anchor`. The name starts with a capital: `<script>` is an
 * HTML element, also when imported.
 */
const IMPORT =
  /^import ([A-Z]\w*) from '(\.\/[\w./-]+\.mdx|@theme\/MDXComponents\/A)';$/;

/** An element's attributes, each with a check of its value. */
type AttributeChecks = Record<string, (value: Attribute['value']) => boolean>;

/** The elements the generator writes besides a page's parts. */
const ELEMENTS: Record<string, AttributeChecks> = {
  Anchor: { id: value => typeof value === 'string' },
  CollapsibleDeclaration: {},
  ReferenceHeading: { platforms: isJson, source: isJson },
};

/** Whether an attribute's value is `{…}` around JSON, so data and not code. */
function isJson(value: Attribute['value']): boolean {
  if (typeof value !== 'object' || value === null) return false;
  try {
    JSON.parse(value.value);
    return true;
  } catch {
    return false;
  }
}

/** Whether `filePath` is in an `api-reference/` folder of the site, in any version. */
function isApiReference(filePath: string): boolean {
  return /[\\/]api-reference[\\/]/.test(relative(SITE, filePath));
}

function isText(node: MarkdownNode, inHeading: boolean): boolean {
  return (
    (inHeading ? HEADING_TEXT : TEXT).has(node.type) &&
    // The mermaid theme draws it as a diagram.
    node.lang !== 'mermaid' &&
    LINK.test(node.url ?? '') &&
    // A directive's attributes become the element's.
    Object.keys(node.attributes ?? {}).length === 0
  );
}

/** A remark plugin that fails on an API reference file with anything but text and `ELEMENTS`. */
export function checkApiReference() {
  return (root: MarkdownNode, file: MarkdownFile): void => {
    if (!isApiReference(file.path)) return;

    const allowedElements = new Map(Object.entries(ELEMENTS));

    /** Whether `line` imports a part; the file may then show it, without attributes. */
    function isImport(line: string): boolean {
      const part = IMPORT.exec(line)?.[1];
      if (part && !allowedElements.has(part)) allowedElements.set(part, {});
      return part !== undefined;
    }

    function isElement(node: MarkdownNode): boolean {
      const checks = allowedElements.get(node.name ?? '');
      return (
        checks !== undefined &&
        (node.attributes as Attribute[]).every(
          ({ name = '', value }) =>
            Object.hasOwn(checks, name) && checks[name]!(value),
        )
      );
    }

    function isAllowed(node: MarkdownNode, inHeading: boolean): boolean {
      if (node.type === 'mdxjsEsm')
        return node.value!.split('\n').every(isImport);
      if (node.type === 'mdxJsxFlowElement') return isElement(node);
      return isText(node, inHeading);
    }

    function visit(node: MarkdownNode, inHeading: boolean): void {
      if (!isAllowed(node, inHeading)) {
        const what = node.name ?? node.url ?? node.label ?? node.value ?? '';
        file.fail(
          `The API reference may hold only text and what the generator writes, not this ${node.type}${inHeading ? ' in a heading' : ''}: ${what}\nChange the comment in the library, or allow it in plugins/check-api-reference.mts.`,
          node,
        );
      }
      for (const child of node.children ?? []) {
        visit(child, inHeading || node.type === 'heading');
      }
    }
    visit(root, false);
  };
}

/**
 * Docusaurus' `markdown.parseFrontMatter` that refuses front matter in the API reference: the
 * generator writes none, and one that opens with `---js` is run as code, before any plugin.
 */
export const parseFrontMatter: ParseFrontMatter = async params => {
  // A byte order mark before it is skipped by the parser.
  if (
    isApiReference(params.filePath) &&
    /^\uFEFF?---/.test(params.fileContent)
  ) {
    throw new Error(
      `The API reference may not have front matter: ${params.filePath}`,
    );
  }
  return params.defaultParseFrontMatter(params);
};
