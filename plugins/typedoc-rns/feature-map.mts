// Which library module becomes which docs page, and which of its types are components.
// The single source of truth for the generator: the TypeDoc config reads the entry points
// from here, and the router and the theme read everything else.

import type {
  Comment,
  DeclarationReflection,
  Reflection,
  ReflectionType,
  SignatureReflection,
} from 'typedoc';

/** A component of a family: one section of its API reference. */
export interface Component {
  /** The section's anchor and the folder of its part: `host` → `#host`, `host/_host.mdx`. */
  id: string;
  /** The section heading: `Host`, `Column`. */
  label: string;
  /** The component's public props type; its members are the section. */
  props: string;
  /**
   * Reflections documented as part of this section rather than on their own: the
   * `XPropsBase` interface the props type extends, and the namespace member users write
   * (`Tabs.Host`).
   */
  merged: string[];
  /**
   * The type of the component's commands, which its `ref` prop holds as `Ref<…>`
   * (`ref?: Ref<StackHeaderConfigRef>` → `'StackHeaderConfigRef'`). They render under
   * `Commands` after the section's props, and the type leaves the Types list. Left out for a
   * component without commands, also when its `ref` holds a native view.
   */
  commands?: string;
}

/** A component family: one docs page. */
export interface Feature {
  /** The family's barrel in the library, passed to TypeDoc as an entry point. */
  entryPoint: string;
  /**
   * The family's name: the title of the page `yarn gen:api` writes for it, and used in error
   * messages.
   */
  label: string;
  /**
   * The docs folder; its API reference is generated into `<dir>/api-reference` and
   * imported by the page at `<dir>/index.mdx`, which `yarn gen:api` writes when it is missing.
   * A family with components has its dir under `react/containers/` or `react/components/`, the
   * sidebar sections that list it (scripts/family-pages.mjs).
   */
  dir: string;
  /** The sections of its API reference, in page order; empty for Common Types. */
  components: Component[];
}

/**
 * The keys of a component's flattened props (`ios`, `android`). Not the platforms a
 * `@platform` tag names (`TagPlatform`).
 */
export type PageGroup = 'android' | 'ios';

/**
 * The library checkout the reference is generated from: the sibling checkout, unless
 * `yarn gen:api --ref` / `--lib` names another one (scripts/gen-api.mjs).
 */
export const LIB_REPO = process.env.RNS_LIB_REPO || '../react-native-screens';
const LIB = `${LIB_REPO}/src`;

/**
 * The families, keyed by TypeDoc module name — the entry point's path relative to the
 * library's `src` (`displayBasePath` in typedoc.config.mjs), so `src/components/tabs/index.ts`
 * is the module `components/tabs`.
 */
export const FEATURES: Record<string, Feature> = {
  'components/stack': {
    entryPoint: `${LIB}/components/stack/index.ts`,
    label: 'Stack',
    dir: 'react/containers/stack',
    components: [
      { id: 'host', label: 'Host', props: 'StackHostProps', merged: ['Host'] },
      {
        id: 'screen',
        label: 'Screen',
        props: 'StackScreenProps',
        merged: ['Screen'],
      },
      {
        id: 'header-config',
        label: 'HeaderConfig',
        props: 'StackHeaderConfigProps',
        merged: ['StackHeaderConfigPropsBase', 'HeaderConfig'],
        commands: 'StackHeaderConfigRef',
      },
    ],
  },
  'components/tabs': {
    entryPoint: `${LIB}/components/tabs/index.ts`,
    label: 'Tabs',
    dir: 'react/containers/tabs',
    components: [
      {
        id: 'host',
        label: 'Host',
        props: 'TabsHostProps',
        merged: ['TabsHostPropsBase', 'Host'],
      },
      {
        id: 'screen',
        label: 'Screen',
        props: 'TabsScreenProps',
        merged: ['TabsScreenPropsBase', 'Screen'],
      },
    ],
  },
  'components/split': {
    entryPoint: `${LIB}/components/split/index.ts`,
    label: 'Split',
    dir: 'react/containers/split',
    components: [
      {
        id: 'host',
        label: 'Host',
        props: 'SplitHostProps',
        merged: ['Host'],
        commands: 'SplitHostCommands',
      },
      {
        id: 'column',
        label: 'Column',
        props: 'SplitColumnProps',
        merged: ['Column'],
      },
      {
        id: 'inspector',
        label: 'Inspector',
        props: 'SplitInspectorProps',
        merged: ['Inspector'],
      },
    ],
  },
  'components/scroll-to-top-guard': {
    entryPoint: `${LIB}/components/scroll-to-top-guard/index.ts`,
    label: 'ScrollToTopGuard',
    dir: 'react/components/scroll-to-top-guard',
    components: [
      {
        id: 'scroll-to-top-guard',
        label: 'ScrollToTopGuard',
        props: 'ScrollToTopGuardProps',
        merged: ['ScrollToTopGuard'],
      },
    ],
  },
  'components/safe-area': {
    entryPoint: `${LIB}/components/safe-area/index.ts`,
    label: 'SafeAreaView',
    dir: 'react/components/safe-area-view',
    components: [
      {
        id: 'safe-area-view',
        label: 'SafeAreaView',
        props: 'SafeAreaViewProps',
        merged: ['SafeAreaView'],
      },
    ],
  },
  'components/modals/form-sheet': {
    entryPoint: `${LIB}/components/modals/form-sheet/index.ts`,
    label: 'FormSheet',
    dir: 'react/components/form-sheet',
    components: [
      {
        id: 'form-sheet',
        label: 'FormSheet',
        props: 'FormSheetProps',
        merged: ['FormSheetPropsBase', 'FormSheet'],
      },
    ],
  },
  'components/modals/page-sheet': {
    entryPoint: `${LIB}/components/modals/page-sheet/index.ts`,
    label: 'PageSheet',
    dir: 'react/components/page-sheet',
    components: [
      {
        id: 'page-sheet',
        label: 'PageSheet',
        props: 'PageSheetProps',
        merged: ['PageSheetPropsBase', 'PageSheet'],
      },
    ],
  },
  'components/modals/modal': {
    entryPoint: `${LIB}/components/modals/modal/index.ts`,
    label: 'Modal',
    dir: 'react/components/modal',
    components: [
      {
        id: 'modal',
        label: 'Modal',
        props: 'ModalProps',
        merged: ['ModalPropsBase', 'Modal'],
      },
    ],
  },
  'components/modals/sheet-source-view': {
    entryPoint: `${LIB}/components/modals/sheet-source-view/index.ts`,
    label: 'SheetSourceView',
    dir: 'react/components/sheet-source-view',
    components: [
      {
        id: 'sheet-source-view',
        label: 'SheetSourceView',
        props: 'SheetSourceViewProps',
        merged: ['SheetSourceView'],
      },
    ],
  },
  'components/modals/contained-modal': {
    entryPoint: `${LIB}/components/modals/contained-modal/index.ts`,
    label: 'ContainedModal',
    dir: 'react/components/contained-modal',
    components: [
      {
        id: 'provider',
        label: 'ContainedModalProvider',
        props: 'ContainedModalProviderProps',
        merged: ['ContainedModalProvider'],
      },
      {
        id: 'over-content',
        label: 'ContainedModalOverContent',
        props: 'ContainedModalOverContentProps',
        merged: ['ContainedModalOverContent'],
      },
      {
        id: 'replacing-content',
        label: 'ContainedModalReplacingContent',
        props: 'ContainedModalReplacingContentProps',
        merged: ['ContainedModalReplacingContent'],
      },
    ],
  },
  'components/modals/full-screen-modal': {
    entryPoint: `${LIB}/components/modals/full-screen-modal/index.ts`,
    label: 'FullScreenModal',
    dir: 'react/components/full-screen-modal',
    components: [
      {
        id: 'over-content',
        label: 'FullScreenModalOverContent',
        props: 'FullScreenModalOverContentProps',
        merged: ['FullScreenModalOverContent'],
      },
      {
        id: 'replacing-content',
        label: 'FullScreenModalReplacingContent',
        props: 'FullScreenModalReplacingContentProps',
        merged: ['FullScreenModalReplacingContent'],
      },
    ],
  },
  'components/scroll-view-marker': {
    entryPoint: `${LIB}/components/scroll-view-marker/index.ts`,
    label: 'ScrollViewMarker',
    dir: 'react/components/scroll-view-marker',
    components: [
      {
        id: 'scroll-view-marker',
        label: 'ScrollViewMarker',
        props: 'ScrollViewMarkerProps',
        merged: ['ScrollViewMarkerPropsBase', 'ScrollViewMarker'],
      },
    ],
  },
  // The shared vocabulary (ColorScheme, the PlatformIcon* family, …): no components, so its
  // page is a list of types.
  types: {
    entryPoint: `${LIB}/types.ts`,
    label: 'Common Types',
    dir: 'react/common-types',
    components: [],
  },
};

export const entryPoints = Object.values(FEATURES).map(
  feature => feature.entryPoint,
);

/** The component a reflection documents as part of: its props type, or one of its `merged`. */
export function componentFor(
  feature: Feature,
  reflection: Reflection,
): Component | undefined {
  return feature.components.find(
    component =>
      reflection.name === component.props ||
      component.merged.includes(reflection.name),
  );
}

/**
 * The page groups, in the order the docs list them — alphabetical, the same everywhere: a
 * component's flattened props after its shared props (`<Tabs.Host ios={{ bottomAccessory }} />`
 * documents as `ios.bottomAccessory`).
 */
export const PAGE_GROUPS: readonly PageGroup[] = ['android', 'ios'];

/** The platforms a `@platform` tag may name. */
// A new platform also needs its chip: a label in src/components/ReferenceHeading/index.tsx, a
// `.chip[data-platform=…]` rule in its styles.module.css and the badge tokens in
// src/css/colors.css, in both themes.
export const TAG_PLATFORMS = [
  'android',
  'ios',
  'tvos',
  'visionos',
  'web',
  'windows',
] as const;

export type TagPlatform = (typeof TAG_PLATFORMS)[number];

/**
 * One entry of a `@platform` tag: `ios` → `{ platform: 'ios' }`,
 * `ios >= 18` → `{ platform: 'ios', from: '18' }`,
 * `ios <= 18` → `{ platform: 'ios', to: '18' }`,
 * `ios 16 - 18` → `{ platform: 'ios', from: '16', to: '18' }`.
 */
export interface PlatformEntry {
  platform: TagPlatform;
  /** The first version the symbol works on; without it, the library's minimum. */
  from?: string;
  /**
   * The last version the symbol works on, inclusive: `ios <= 18` covers every 18.x; without
   * it, the newest one.
   */
  to?: string;
}

const VERSION = String.raw`\d+(?:\.\d+)*`;

// `web`, `ios >= 18`, `ios <= 18`, `ios 16 - 18`, `windows >= 10.0.17763`: lower case, one
// space on each side of the operator, `>=`, `<=` or `-`.
const PLATFORM_ENTRY = new RegExp(
  `^([a-z]+)(?: >= (${VERSION})| <= (${VERSION})| (${VERSION}) - (${VERSION}))?$`,
);

/** Compares dotted versions part by part: `15.1` comes after `15`, `10.0.17763` after `10`. */
function compareVersions(a: string, b: string): number {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

/**
 * Splits a `@platform` tag into entries and lists what is malformed. Checks the shape of each
 * entry, not whether it has a version or the order of the entries.
 */
export function parsePlatformTag(text: string): {
  entries: PlatformEntry[];
  errors: string[];
} {
  const entries: PlatformEntry[] = [];
  const errors: string[] = [];
  if (text.trim() === '') {
    return { entries, errors: ['no platforms listed'] };
  }
  for (const raw of text.split(',')) {
    const entry = raw.trim();
    if (entry === '') {
      errors.push('empty entry (a trailing or doubled comma?)');
      continue;
    }
    const match = PLATFORM_ENTRY.exec(entry);
    if (!match) {
      errors.push(
        `"${entry}" is not \`<platform>\`, \`<platform> >= <version>\`, \`<platform> <= <version>\` or \`<platform> <version> - <version>\``,
      );
      continue;
    }
    const [, name, since, until, rangeFrom, rangeTo] = match;
    const from = since ?? rangeFrom;
    const to = until ?? rangeTo;
    if (!TAG_PLATFORMS.includes(name as TagPlatform)) {
      errors.push(`"${name}" is not a platform (${TAG_PLATFORMS.join(', ')})`);
    } else if (entries.some(known => known.platform === name)) {
      errors.push(`"${name}" is listed twice`);
    } else if (
      rangeFrom &&
      rangeTo &&
      compareVersions(rangeFrom, rangeTo) >= 0
    ) {
      errors.push(`"${entry}": the first version is not below the last`);
    } else {
      entries.push({
        platform: name as TagPlatform,
        ...(from && { from }),
        ...(to && { to }),
      });
    }
  }
  return { entries, errors };
}

/**
 * TypeDoc parks a function-type alias's comment on its signature (`type F = (x) => y`), not
 * on the alias, so `reflection.comment` alone misses those.
 */
export function commentOf(reflection: Reflection): Comment | undefined {
  return (
    reflection.comment ??
    (reflection as DeclarationReflection).signatures?.[0]?.comment ??
    ((reflection as DeclarationReflection).type as ReflectionType | undefined)
      ?.declaration?.signatures?.[0]?.comment
  );
}

/**
 * `file:line` of a reflection's declaration, for error reports. Only declarations and
 * signatures carry sources, so a parameter or type parameter reports its owner's; a
 * reflection with no source anywhere above it is named by its id.
 */
export function sourceLocation(reflection: Reflection): string {
  for (
    let current: Reflection | undefined = reflection;
    current;
    current = current.parent
  ) {
    const source = (current as DeclarationReflection | SignatureReflection)
      .sources?.[0];
    if (source) return `${source.fileName}:${source.line}`;
  }
  return `reflection ${reflection.id}, no source`;
}

/** A props type's own props — an interface's children, or those of an object type. */
export function membersOf(
  model: DeclarationReflection,
): DeclarationReflection[] {
  if (model.children?.length) return model.children;
  return model.type?.type === 'reflection'
    ? (model.type.declaration.children ?? [])
    : [];
}

/** A block tag's text (`blockTagText(r, '@since')` → `'5.0'`), `undefined` when absent. */
export function blockTagText(
  reflection: Reflection,
  tagName: `@${string}`,
): string | undefined {
  const tag = commentOf(reflection)?.getTag(tagName);
  return tag
    ? tag.content
        .map(part => part.text)
        .join('')
        .trim()
    : undefined;
}

/**
 * A symbol's `@platform` entries in the tag's order; `[]` when untagged. Throws on a malformed
 * tag.
 */
export function platformEntriesOf(reflection: Reflection): PlatformEntry[] {
  const text = blockTagText(reflection, '@platform');
  if (text === undefined) return [];
  const { entries, errors } = parsePlatformTag(text);
  if (errors.length > 0) {
    throw new Error(`Malformed @platform: ${errors.join('; ')}`);
  }
  return entries;
}

/** The generator-owned folder of a family (relative to docs/) — wiped on every run. */
export function outputRoot(feature: Feature): string {
  return `${feature.dir}/api-reference`;
}

/** The file that assembles a family's generated parts (relative to docs/, no extension). */
export function outputFile(feature: Feature): string {
  return `${outputRoot(feature)}/_api-reference`;
}

/** `StackHeaderItemIOS` → `stackheaderitemios`, `android.icon` → `android-icon`. */
export function anchorSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** The doc that links to a family's reflections resolve to (relative to docs/, no extension). */
export function linkTarget(feature: Feature): string {
  return `${feature.dir}/index`;
}
