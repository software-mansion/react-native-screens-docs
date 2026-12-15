// Lays out the API reference's long declarations as Prettier would write them.
//
// TypeDoc writes a declaration on one line, however long: `setMenuItemOptions: (menuElementId:
// string, options: StackHeaderMenuItemOptionsIOS) => void;` runs past the edge of its code block
// and has to be scrolled to be read. scripts/gen-api.mjs runs the generated pages through
// `formatSignatures`, which breaks such a block's lines the way Prettier breaks code:
//
//   setMenuItemOptions: (
//     menuElementId: string,
//     options: StackHeaderMenuItemOptionsIOS,
//   ) => void;
//
// A block that fits is left as TypeDoc wrote it. A long block Prettier cannot read, or that it
// would change beyond its layout, is left as well, and reported.

import { format } from 'prettier';
import ts from 'typescript';

/**
 * The longest line a ```ts block keeps: Prettier's default, which this repository's own code
 * uses. A block shows 84 characters on a 1366px-wide window and 91 at 1440px, so from 1366px up
 * no line that can be broken is cut.
 */
export const PRINT_WIDTH = 80;

/**
 * A ```ts block as the generator writes it, its code in the group; ```tsx and blocks with a title
 * are not its. An empty block matches too, so its end is not taken for the next block's.
 */
export const TS_BLOCK = /^```ts\n([\s\S]*?)\n?```$/gm;

/**
 * A declaration TypeDoc writes as a statement, `type X = …;` or `interface X { … }`; the rest of
 * its blocks hold a member, `name?: T;` or `name(a: T): R;`, which is TypeScript only inside an
 * interface. `type: "color";` is a member.
 */
const STATEMENT = /^(?:type|interface) [A-Za-z_$]/;

/** A collapsed interface's body, `interface X { … }`, which is not TypeScript. */
const COLLAPSED_BODY = /\{ … \}$/;

/** A block's code as TypeScript code: a member inside an interface, a collapsed body empty. */
function asTypeScript(code: string): string {
  return STATEMENT.test(code)
    ? code.replace(COLLAPSED_BODY, '{}')
    : `interface _ {\n${code}\n}`;
}

const printer = ts.createPrinter({ removeComments: true });

/**
 * `code` as TypeScript reads it, printed again without its layout: two layouts of one declaration
 * give the same text, and a change Prettier makes beyond the layout (dropped parentheses,
 * `0x8C40` written `0x8c40`) does not.
 */
function syntax(code: string): string {
  const file = ts.createSourceFile(
    'signature.ts',
    asTypeScript(code),
    ts.ScriptTarget.Latest,
    // With parents set the printer writes a literal as the code has it, so `0x8c40` is not `0x8C40`.
    true,
  );
  return printer.printFile(file).replace(/\s+/g, ' ');
}

/** `code` printed by Prettier; `undefined` when Prettier cannot read it. */
async function prettierLayout(code: string): Promise<string | undefined> {
  const statement = STATEMENT.test(code);
  let printed: string;
  try {
    printed = await format(asTypeScript(code), {
      parser: 'typescript',
      trailingComma: 'all',
      // Quoted keys stay quoted: TypeDoc writes `"aria-label": string` and `"a": T` alike.
      quoteProps: 'preserve',
      // A member's line is indented in the interface, so it gets two more columns.
      printWidth: statement ? PRINT_WIDTH : PRINT_WIDTH + 2,
    });
  } catch {
    return undefined;
  }
  if (statement) {
    return COLLAPSED_BODY.test(code)
      ? printed.trimEnd().replace(/\{\}$/, '{ … }')
      : printed.trimEnd();
  }
  return printed
    .trimEnd()
    .split('\n')
    .slice(1, -1)
    .map(line => line.slice(2))
    .join('\n');
}

/**
 * One ```ts block's code, laid out by Prettier when one of its lines is longer than
 * `PRINT_WIDTH`; `undefined` for a long block it cannot lay out without changing what it says.
 */
export async function formatSignature(
  code: string,
): Promise<string | undefined> {
  if (code.split('\n').every(line => line.length <= PRINT_WIDTH)) return code;
  const formatted = await prettierLayout(code);
  return formatted !== undefined && syntax(formatted) === syntax(code)
    ? formatted
    : undefined;
}

/**
 * A generated page with its ```ts blocks laid out (`formatSignature`), and the blocks left as they
 * were though they are long.
 */
export async function formatSignatures(
  page: string,
): Promise<{ page: string; unformatted: string[] }> {
  const unformatted: string[] = [];
  const blocks = new Map<string, string>();
  for (const [, code] of page.matchAll(TS_BLOCK)) {
    if (code === undefined || blocks.has(code)) continue;
    const formatted = await formatSignature(code);
    if (formatted === undefined) unformatted.push(code);
    blocks.set(code, formatted ?? code);
  }
  return {
    page: page.replace(TS_BLOCK, (block, code: string) => {
      const formatted = blocks.get(code);
      return formatted === undefined || formatted === code
        ? block
        : `\`\`\`ts\n${formatted}\n\`\`\``;
    }),
    unformatted,
  };
}
