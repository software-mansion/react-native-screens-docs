// Tests of format-signatures.mts: `yarn test`, from the repository's root, as the paths below are
// relative to it.
//
// Besides the cases below, every declaration of TypeScript's own libraries (the DOM's included) and
// of Node's types goes through `formatSignature` written on one line, as TypeDoc writes it, so a
// kind of declaration the library does not use yet is already covered when it starts to. An update
// of `prettier`, `typescript` or `@types/node` can fail these tests on purpose: a change in how
// Prettier lays out code shows here before it reaches the reference.

import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import ts from 'typescript';

import { isKeyOrParameter } from './code-links.mts';
import {
  formatSignature,
  formatSignatures,
  PRINT_WIDTH,
} from './format-signatures.mts';

const longest = (code: string) =>
  Math.max(...code.split('\n').map(line => line.length));

describe('formatSignature', () => {
  const cases: [string, string, string][] = [
    [
      'a command',
      'setMenuItemOptions: (menuElementId: string, options: StackHeaderMenuItemOptionsIOS) => void;',
      `setMenuItemOptions: (
  menuElementId: string,
  options: StackHeaderMenuItemOptionsIOS,
) => void;`,
    ],
    [
      'a union of strings',
      'type StackHeaderToolbarMenuItemShowAsActionAndroid = "always" | "alwaysWithText" | "ifRoom" | "ifRoomWithText" | "never";',
      `type StackHeaderToolbarMenuItemShowAsActionAndroid =
  | "always"
  | "alwaysWithText"
  | "ifRoom"
  | "ifRoomWithText"
  | "never";`,
    ],
    [
      'a union of types',
      'type StackHeaderToolbarMenuElementAndroid = StackHeaderToolbarMenuItemAndroid | StackHeaderToolbarMenuAndroid;',
      `type StackHeaderToolbarMenuElementAndroid =
  | StackHeaderToolbarMenuItemAndroid
  | StackHeaderToolbarMenuAndroid;`,
    ],
    [
      'a member named `type`',
      'type: "drawableResource" | "imageSource" | "sfSymbol" | "templateSource" | "xcasset";',
      `type:
  | "drawableResource"
  | "imageSource"
  | "sfSymbol"
  | "templateSource"
  | "xcasset";`,
    ],
    [
      'a method',
      'show(column: SplitColumnName, options: { animated: boolean; reason: SplitShowReason }): void;',
      `show(
  column: SplitColumnName,
  options: { animated: boolean; reason: SplitShowReason },
): void;`,
    ],
    [
      'a function type',
      'type StackHeaderMenuSelectionHandler = (selectedMenuElementIds: string[], changedMenuElementId: string) => void;',
      `type StackHeaderMenuSelectionHandler = (
  selectedMenuElementIds: string[],
  changedMenuElementId: string,
) => void;`,
    ],
    [
      'a generic type',
      'type StackHeaderToolbarMenuElementOptions = Partial<Omit<StackHeaderToolbarMenuItemBaseAndroid, "id" | "type">>;',
      `type StackHeaderToolbarMenuElementOptions = Partial<
  Omit<StackHeaderToolbarMenuItemBaseAndroid, "id" | "type">
>;`,
    ],
    [
      'a collapsed interface',
      'interface StackHeaderToolbarMenuElementOptionsAndroid extends Partial<Omit<StackHeaderToolbarMenuItemBaseAndroid, "id">> { … }',
      `interface StackHeaderToolbarMenuElementOptionsAndroid extends Partial<
  Omit<StackHeaderToolbarMenuItemBaseAndroid, "id">
> { … }`,
    ],
    [
      'an interface with a long field',
      `interface TabsScreenItemStateAppearanceIOS {
  tabBarItemTitlePositionAdjustment?: { horizontal?: number; vertical?: number };
}`,
      `interface TabsScreenItemStateAppearanceIOS {
  tabBarItemTitlePositionAdjustment?: {
    horizontal?: number;
    vertical?: number;
  };
}`,
    ],
  ];
  for (const [name, code, expected] of cases) {
    test(`lays out ${name}`, async () => {
      assert.equal(await formatSignature(code), expected);
    });
  }

  test('leaves a block that fits as TypeDoc wrote it', async () => {
    // Prettier would write `"a" | "b"` with single spaces; a block that fits is not printed again.
    const wide = `type Wide = "a"  |  "${'x'.repeat(PRINT_WIDTH - 23)}";`;
    assert.equal(wide.length, PRINT_WIDTH);
    assert.equal(await formatSignature(wide), wide);
    const wider = `type Wide = "a"  |  "${'x'.repeat(PRINT_WIDTH - 22)}";`;
    assert.notEqual(await formatSignature(wider), wider);
  });

  test('lays out a union after `=>` and in a conditional type', async () => {
    assert.equal(
      await formatSignature(
        'type Factory = () => "alphaaaaaaaaaa" | "betaaaaaaaaaaa" | "gammaaaaaaaaaaaa" | "deltaaa";',
      ),
      `type Factory = () =>
  | "alphaaaaaaaaaa"
  | "betaaaaaaaaaaa"
  | "gammaaaaaaaaaaaa"
  | "deltaaa";`,
    );
    assert.equal(
      await formatSignature(
        'type Pick<T> = T extends string ? "alphaaaaaaaaaa" | "betaaaaaaaaaaa" | "gammaaaaaaa" : never;',
      ),
      `type Pick<T> = T extends string
  ? "alphaaaaaaaaaa" | "betaaaaaaaaaaa" | "gammaaaaaaa"
  : never;`,
    );
  });

  test('leaves a line it cannot break', async () => {
    const code =
      'collapsedTitleHorizontalGravity?: StackHeaderTitleHorizontalGravityAndroidLonger;';
    assert.ok(code.length > PRINT_WIDTH);
    assert.equal(await formatSignature(code), code);
  });

  test('returns undefined for a long block that is not TypeScript', async () => {
    const jsx = `<Tabs.Screen screenKey="favorites" title="Favorites" android={{ icon: { type: 'drawableResource' } }} />`;
    assert.equal(await formatSignature(jsx), undefined);
    assert.equal(
      await formatSignature(`not ${'TypeScript '.repeat(10)}at all`),
      undefined,
    );
    // An object, as an @example could hold: Prettier reads it as blocks of labelled statements.
    assert.equal(
      await formatSignature(
        '{ headerConfig: { backButtonDisplayMode: "minimal-with-a-very-long-made-up-value-here" } }',
      ),
      undefined,
    );
  });

  test('returns undefined when Prettier would change more than the layout', async () => {
    // Prettier drops the parentheses and writes hex digits in lower case.
    assert.equal(
      await formatSignature(
        `type Parenthesized = (${'Alpha | Beta | Gamma | Delta | Epsilon | Zeta | Eta | Theta | Iota'});`,
      ),
      undefined,
    );
    assert.equal(
      await formatSignature(
        'interface EXT_sRGB { readonly SRGB_EXT: 0x8C40; readonly SRGB_ALPHA_EXT: 0x8C42; readonly SRGB8: 0x8C43; }',
      ),
      undefined,
    );
  });
});

describe('formatSignatures', () => {
  const long =
    'setMenuOptions: (menuElementId: string, options: StackHeaderMenuOptionsIOS) => void;';
  const laidOut = `setMenuOptions: (
  menuElementId: string,
  options: StackHeaderMenuOptionsIOS,
) => void;`;

  test('changes only the ```ts blocks', async () => {
    const page = [
      '#### setMenuOptions',
      '',
      '```ts',
      long,
      '```',
      '',
      `Text with \`${long}\` inline is left.`,
      '',
      '```tsx',
      long,
      '```',
      '',
      '```ts title="example.ts"',
      long,
      '```',
      '',
      '```ts',
      long,
      '```',
      '',
      '[type:StackHeaderMenuOptionsIOS]: #stackheadermenuoptionsios',
      '',
    ].join('\n');
    const { page: formatted, unformatted } = await formatSignatures(page);
    assert.equal(
      formatted,
      page.replace(/```ts\n[^\n]+/g, `\`\`\`ts\n${laidOut}`),
    );
    assert.equal(formatted.split(laidOut).length - 1, 2);
    assert.deepEqual(unformatted, []);
  });

  test('reports a long block it leaves', async () => {
    const jsx = `<Tabs.Screen screenKey="favorites" title="Favorites" android={{ icon: { type: 'drawableResource' } }} />`;
    const page = `\`\`\`ts\n${jsx}\n\`\`\`\n`;
    assert.deepEqual(await formatSignatures(page), {
      page,
      unformatted: [jsx],
    });
  });

  test('keeps an empty block apart from the next', async () => {
    const page = `\`\`\`ts\n\`\`\`\n\ntext\n\n\`\`\`ts\n${long}\n\`\`\`\n`;
    assert.deepEqual(await formatSignatures(page), {
      page: page.replace(long, laidOut),
      unformatted: [],
    });
  });

  test('leaves a page it has laid out unchanged', async () => {
    const page = `\`\`\`ts\n${long}\n\`\`\`\n`;
    const once = (await formatSignatures(page)).page;
    assert.equal((await formatSignatures(once)).page, once);
  });

  test('has laid out the generated reference', async () => {
    // `yarn gen:api` writes the pages through `formatSignatures`; a page it would change was
    // generated without it or edited by hand.
    const pages = globSync('docs/**/api-reference/**/*.mdx');
    assert.ok(pages.length > 0);
    for (const file of pages) {
      const page = readFileSync(file, 'utf8');
      const { page: formatted } = await formatSignatures(page);
      assert.equal(formatted, page, file);
    }
  });
});

/**
 * Declarations of TypeScript's libraries and of Node's types, each on one line as TypeDoc writes
 * it: type aliases, interfaces (whole, and collapsed to `{ … }`) and the members of interfaces and
 * type literals. Both packages are the repository's own dependencies.
 */
function corpus(): string[] {
  const files = [
    ...globSync('node_modules/typescript/lib/lib.*.d.ts'),
    ...globSync('node_modules/@types/node/**/*.d.ts'),
  ];
  const printer = ts.createPrinter({ removeComments: true });
  const oneLine = (node: ts.Node, file: ts.SourceFile) =>
    printer
      .printNode(ts.EmitHint.Unspecified, node, file)
      .replace(/\s+/g, ' ')
      .trim();
  const declarations = new Set<string>();
  for (const path of files) {
    const file = ts.createSourceFile(
      path,
      readFileSync(path, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );
    const visit = (node: ts.Node) => {
      if (ts.isTypeAliasDeclaration(node)) {
        declarations.add(
          oneLine(node, file).replace(/^(export |declare )+/, ''),
        );
      } else if (ts.isInterfaceDeclaration(node)) {
        const whole = oneLine(node, file).replace(/^(export |declare )+/, '');
        declarations.add(whole);
        declarations.add(whole.replace(/\{.*\}$/, '{ … }'));
      } else if (ts.isTypeElement(node)) {
        declarations.add(oneLine(node, file));
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
  }
  return [...declarations];
}

/** Each identifier of `code` and whether the reference's code blocks would link it (code-links.mts). */
function identifiers(code: string): string[] {
  return [...code.matchAll(/[A-Za-z_$][\w$]*/g)].map(
    match =>
      `${match[0]}${isKeyOrParameter(code, match.index, match[0].length) ? ':key' : ''}`,
  );
}

describe('formatSignature on declarations beyond the library', () => {
  const declarations = corpus();
  const long = declarations.filter(code => code.length > PRINT_WIDTH);

  test('the corpus is large and has long declarations', () => {
    assert.ok(declarations.length > 10_000, `${declarations.length}`);
    assert.ok(long.length > 1_000, `${long.length}`);
  });

  test('keeps every declaration, and lays out nearly every long one', async () => {
    const failures: string[] = [];
    let left = 0;
    let longLines = 0;
    for (const code of declarations) {
      let formatted: string | undefined;
      try {
        formatted = await formatSignature(code);
      } catch (error) {
        failures.push(`threw ${(error as Error).message}: ${code}`);
        continue;
      }
      if (code.length <= PRINT_WIDTH) {
        if (formatted !== code) failures.push(`changed a short one: ${code}`);
      } else if (formatted === undefined) {
        // Prettier cannot lay it out as it is (format-signatures.mts checks that); it stays long.
        left++;
      } else if ((await formatSignature(formatted)) !== formatted) {
        failures.push(`lays it out again differently: ${code}`);
      } else if (identifiers(formatted).join() !== identifiers(code).join()) {
        failures.push(`links other names: ${code}\n${formatted}`);
      } else if (longest(formatted) > PRINT_WIDTH) {
        longLines++;
      }
    }
    assert.deepEqual(failures.slice(0, 10), [], `${failures.length} failures`);
    // A declaration left on one line, or with a line Prettier cannot break (a long name), is
    // still readable, scrolled; these bounds catch a change that leaves many of them.
    assert.ok(left / long.length < 0.01, `${left} of ${long.length} left`);
    assert.ok(
      longLines / long.length < 0.05,
      `${longLines} of ${long.length} still long`,
    );
  });
});

test('the code blocks and the generator link the same names', () => {
  // src/theme/CodeBlock/Line/Token links a block's names by the rule code-links.mts checks them by.
  const rule = (path: string) =>
    readFileSync(path, 'utf8').match(/^const (BEFORE|AFTER)_KEY = .*$/gm);
  assert.deepEqual(
    rule('src/theme/CodeBlock/Line/Token/index.js'),
    rule('plugins/typedoc-rns/code-links.mts'),
  );
  assert.equal(rule('plugins/typedoc-rns/code-links.mts')?.length, 2);
});
