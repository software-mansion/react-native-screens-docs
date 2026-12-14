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

const { relative, resolve } = require('node:path');

const SITE = resolve(__dirname, '..');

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
 * The text a heading may hold: what the table of contents escapes. It shows a heading's text as
 * HTML, and takes any other node's as it is.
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
 * A web or mail address (`react-native@0.79` reads as one), a page or an anchor. Docusaurus
 * publishes any other file a link names, and `!` or `?` in a path runs a loader on it.
 */
const LINK = /^(https?:\/\/\S*|mailto:\S*|([\w./-]+\.mdx)?(#[\w-]+)?)$/;

/** A part's name starts with a capital: `<script>` is an HTML element, also when imported. */
const PART_IMPORT = /^import ([A-Z]\w*) from '\.\/[\w./-]+\.mdx';$/;
const ANCHOR_IMPORT = "import Anchor from '@theme/MDXComponents/A';";

/** The elements the generator writes besides a file's parts, with a check of each attribute. */
const ELEMENTS = {
  Anchor: { id: value => typeof value === 'string' },
  CollapsibleDeclaration: {},
  ReferenceHeading: { platforms: isJson, source: isJson },
};

/** Whether an attribute's value is `{…}` around JSON, so data and not code. */
function isJson(value) {
  if (value?.type !== 'mdxJsxAttributeValueExpression') return false;
  try {
    JSON.parse(value.value);
    return true;
  } catch {
    return false;
  }
}

/** Whether `filePath` is in an `api-reference/` folder of the site, in any version. */
function isApiReference(filePath) {
  return /[\\/]api-reference[\\/]/.test(relative(SITE, filePath));
}

function isText(node, inHeading) {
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
function checkApiReference() {
  return (root, file) => {
    if (!isApiReference(file.path)) return;

    /** The parts the file imports, which it shows without attributes. */
    const parts = new Set();

    function isImport(line) {
      const part = PART_IMPORT.exec(line)?.[1];
      if (part) parts.add(part);
      return part !== undefined || line === ANCHOR_IMPORT;
    }

    function isElement({ name, attributes }) {
      const checks = Object.hasOwn(ELEMENTS, name ?? '')
        ? ELEMENTS[name]
        : parts.has(name) && {};
      return (
        Boolean(checks) &&
        attributes.every(
          attribute =>
            // A spread attribute has no name.
            Object.hasOwn(checks, attribute.name ?? '') &&
            checks[attribute.name](attribute.value),
        )
      );
    }

    function isAllowed(node, inHeading) {
      if (node.type === 'mdxjsEsm')
        return node.value.split('\n').every(isImport);
      if (node.type === 'mdxJsxFlowElement') return isElement(node);
      return isText(node, inHeading);
    }

    function visit(node, inHeading) {
      if (!isAllowed(node, inHeading)) {
        const what = node.name ?? node.url ?? node.label ?? node.value ?? '';
        file.fail(
          `The API reference may hold only text and what the generator writes, not this ${node.type}${inHeading ? ' in a heading' : ''}: ${what}\nChange the comment in the library, or allow it in plugins/check-api-reference.js.`,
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
async function parseFrontMatter(params) {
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
}

module.exports = { checkApiReference, parseFrontMatter };
