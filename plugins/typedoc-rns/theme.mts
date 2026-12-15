import { posix } from 'node:path';
import {
  ReflectionKind,
  type Comment,
  type DeclarationReflection,
  type Options,
  type Reflection,
  type RouterTarget,
} from 'typedoc';
import {
  MarkdownTheme,
  MarkdownThemeContext,
  type MarkdownPageEvent,
} from 'typedoc-plugin-markdown';

import {
  type CodeLinks,
  definitions,
  inCode,
  recordReference,
  typeEntryNames,
  unlinkedNames,
} from './code-links.mts';
import {
  type CommentChanges,
  escapeModuleSyntax,
  renderComment,
  withCommentChanges,
} from './comment.mts';
import { declarationPartials, withoutOptionalFlag } from './declaration.mts';
import {
  commentOf,
  membersOf,
  outputRoot,
  platformEntriesOf,
} from './feature-map.mts';
import type { Commands, Layout, RnsRouter, Section } from './router.mts';
import { signaturePartials } from './signature.mts';
import { typePartials } from './types.mts';

/** The parts of a family page, parked on it by `renderFeaturePage` for index.mts to write. */
export interface RnsParts {
  root: string;
  parts: { path: string; body: string }[];
  imports: string[];
}

declare module 'typedoc-plugin-markdown' {
  interface MarkdownPageEvent<out Model extends RouterTarget = RouterTarget> {
    rnsParts?: RnsParts;
  }
}

/** Docusaurus's MDX `a`, imported where a part needs an anchor without a heading. */
const ANCHOR_IMPORT = "import Anchor from '@theme/MDXComponents/A';";

// The level of a page's component sections and its `### Types` heading, under the hand-written
// `## API Reference`; the types sit one below. The table of contents lists down to this level, so
// it shows the sections and Types but not each type. A page without components (Common Types)
// has no Types heading, as its API Reference holds nothing else, but its types keep the same
// level. A member is one level below its entry.
const TOP_LEVEL = 3;
const TYPE_LEVEL = TOP_LEVEL + 1;
const TYPES_HEADING = `${'#'.repeat(TOP_LEVEL)} Types {#types}`;

/**
 * A heading in a `<ReferenceHeading>`, with a chip per platform of the `@platform` tag of
 * `platformsFrom` (the reflection itself unless given) and a link to the reflection's
 * declaration where they exist. Every declaration heading gets the row, so the page's CSS can
 * rely on it.
 */
function referenceHeading(
  reflection: DeclarationReflection,
  heading: string,
  {
    platformsFrom = reflection,
    section = false,
  }: { platformsFrom?: DeclarationReflection; section?: boolean } = {},
): string {
  const platforms = platformEntriesOf(platformsFrom);
  // Not a full URL, only the file and line, e.g. `src/components/tabs/TabsHost.tsx#L12`
  // (sourceLinkTemplate in typedoc.config.mjs). ReferenceHeading prepends the repository and
  // the commit from api-reference.lock.json.
  const source = reflection.sources?.[0]?.url;
  const props = [
    // A component's section, which the page's CSS sets apart from a type.
    section && 'section',
    platforms.length > 0 && `platforms={${JSON.stringify(platforms)}}`,
    source && `source={${JSON.stringify(source)}}`,
  ].filter(Boolean);
  return `<ReferenceHeading${props.map(prop => ` ${prop}`).join('')}>\n${heading}\n</ReferenceHeading>`;
}

/**
 * Renders the body under a `referenceHeading` heading. The chips show the reflection's
 * `@platform` tag, so its comment leaves the tag out while the body renders.
 */
function withoutPlatformTag(
  ctx: RnsThemeContext,
  reflection: DeclarationReflection,
  render: () => string,
): string {
  return platformEntriesOf(reflection).length > 0
    ? withCommentChanges(
        ctx,
        commentOf(reflection),
        { omitPlatform: true },
        render,
      )
    : render();
}

/**
 * A member heading carries the anchor the router gave it (`### title {#header-config-title}`).
 * Docusaurus would otherwise slug the heading text, and `title` of one section would take the
 * `#title` that the next section's `title` needs too — every cross-link to a member breaks.
 */
function renderMemberContainer(
  ctx: RnsThemeContext,
  model: DeclarationReflection,
  options: { headingLevel: number; nested?: boolean; titlePrefix?: string },
): string {
  // An `ios` / `android` prop, or such a key of a commands type, renders nothing here: what it
  // holds follows as `ios.x` (below, and in `renderCommands`).
  if (ctx.router.isFlattenedProp(model)) {
    return '';
  }
  const md = [];
  const titled =
    !ctx.router.hasOwnDocument(model) &&
    model.kind !== ReflectionKind.Constructor;
  if (titled) {
    const anchor = ctx.router.hasUrl(model)
      ? ctx.router.getAnchor(model)
      : undefined;
    const title = `${options.titlePrefix ?? ''}${ctx.partials.memberTitle(model)}`;
    // Markdown has no heading below h6; a deeper member stays at h6.
    const heading = `${'#'.repeat(Math.min(options.headingLevel, 6))} ${anchor ? `${title} {#${anchor}}` : title}`;
    md.push(referenceHeading(model, heading));
  }
  const member = () =>
    ctx.partials.member(model, {
      headingLevel: options.headingLevel,
      nested: options.nested,
    });
  md.push(titled ? withoutPlatformTag(ctx, model, member) : member());
  return md.join('\n\n');
}

/**
 * A component's Commands block, one level below its section heading: the type's comment, its
 * own commands, then the commands of its `ios` / `android` keys as `ios.x`, each group opening
 * with an empty anchor (`#header-config-commands-ios`), the target of links to that key and its
 * type. The heading does not name the type, which users need to type the ref
 * (`useRef<StackHeaderConfigRef>(null)`), so a `Type` line names it; unlinked, as a link would only
 * lead back here.
 */
function renderCommands(
  ctx: RnsThemeContext,
  commands: Commands,
  level: number,
): string {
  const comment = commentOf(commands.model);
  const typeLine = `**Type:** \`${commands.model.name}\``;
  const description = comment
    ? withoutPlatformTag(ctx, commands.model, () =>
        withCommentChanges(ctx, comment, { lead: typeLine }, () =>
          ctx.partials.comment(comment, { headingLevel: level }),
        ),
      )
    : typeLine;
  const commandsOf = (
    model: DeclarationReflection,
    titlePrefix?: string,
  ): string[] =>
    membersOf(model).map(member =>
      renderMemberContainer(ctx, member, {
        headingLevel: level + 1,
        titlePrefix,
      }),
    );
  return (
    [
      ...(commands.platforms.length > 0 ? [ANCHOR_IMPORT] : []),
      referenceHeading(
        commands.model,
        `${'#'.repeat(level)} Commands {#${ctx.router.getAnchor(commands.model)}}`,
      ),
      description,
      ...commandsOf(commands.model),
      ...commands.platforms.flatMap(platform => [
        `<Anchor id="${ctx.router.getAnchor(platform.model)}" />`,
        ...commandsOf(platform.model, `${platform.key}.`),
      ]),
    ]
      // The flattened `ios` / `android` keys of the type render as '' among its own commands.
      .filter(Boolean)
      .join('\n\n')
  );
}

/**
 * An entry's content under its heading, in a `reference-entry` block: the page's CSS hangs it
 * off a line, so what belongs to which entry shows without rules between its members. A
 * section's `ios.*` / `android.*` props are `continued`: their block carries on the section's.
 */
function entryBody(md: string, { continued = false } = {}): string {
  const className = continued
    ? 'reference-entry reference-entry--continued'
    : 'reference-entry';
  return `<div className="${className}">\n\n${md}\n\n</div>`;
}

/** A section's name, struck through when it is deprecated, as a member's name is. */
function sectionTitle(section: Section): string {
  return section.model.isDeprecated() ? `~~${section.title}~~` : section.title;
}

/**
 * Reports a part whose ```ts blocks would link a name to two places, or show a documented type
 * without a link. An error logged while rendering fails the run.
 */
function reportCodeLinks(
  ctx: RnsThemeContext,
  file: string,
  body: string,
  codeLinks: CodeLinks,
): void {
  const logger = ctx.theme.application.logger;
  if (codeLinks.conflicts.size > 0) {
    logger.error(
      `[typedoc-rns] ${file}: the code blocks name two types called ` +
        `${[...codeLinks.conflicts].join(', ')}; one link per part cannot tell them apart.`,
    );
  }
  const unlinked = unlinkedNames(body, codeLinks, ctx.rnsTypeEntryNames);
  if (unlinked.length > 0) {
    logger.error(
      `[typedoc-rns] ${file}: a code block shows ${unlinked.join(', ')} without a link. ` +
        'In a declaration, render the type through partials.someType or record it with ' +
        'recordReferencesIn; in an @example, write it as ```tsx.',
    );
  }
}

/** A part's path doubles as its MDX component name: `types/_BlurEffect` → `TypeBlurEffect`. */
function partName(section: Section): string {
  return section.kind === 'component'
    ? section.title.replace(/[^A-Za-z0-9]+(.)?/g, (_, char?: string) =>
        char ? char.toUpperCase() : '',
      )
    : `Type${section.model.name}`;
}

/**
 * Renders a family into one file per section, and returns the file that assembles them: an
 * import per part, then the parts in page order. The parts are parked on the page for
 * index.mts to write — a template can only return the one file TypeDoc asked for.
 *
 * A component's `ios.x` / `android.x` props get a part each, and its commands one more, right
 * after the section's own and with no separator between them, so they read as the rest of that
 * section. Each platform part opens with an empty anchor (`#host-ios`), the target of links to
 * the platform props type and to the `ios` prop. The anchor is Docusaurus's MDX `a` component,
 * which registers the id with the build's broken-anchor check and offsets the scroll target
 * under the navbar; MDX renders a literal `<a id>` without either.
 */
function renderFeaturePage(ctx: RnsThemeContext, layout: Layout): string {
  const root = outputRoot(layout.feature);
  const parts: RnsParts['parts'] = [];
  const imports: string[] = [];

  /**
   * Renders one part file. Its ```ts blocks' links follow its content as definitions
   * (code-links.mts); a documented type a block shows without one is reported.
   */
  const part = (
    path: string,
    name: string,
    entry: DeclarationReflection,
    render: () => string,
  ): string => {
    // Links are relative to the file they are written into, so a part resolves them from its
    // own folder while a link to this family's own page stays a bare anchor (`urlTo` below).
    ctx.rnsPartFile = `${root}/${path}${ctx.router.extension}`;
    const codeLinks: CodeLinks = {
      entry,
      links: new Map(),
      conflicts: new Set(),
    };
    ctx.rnsCodeLinks = codeLinks;
    try {
      const body = render();
      reportCodeLinks(ctx, `${root}/${path}`, body, codeLinks);
      const links = definitions(codeLinks);
      parts.push({ path, body: links ? `${body}\n\n${links}` : body });
    } finally {
      ctx.rnsPartFile = undefined;
      ctx.rnsCodeLinks = undefined;
    }
    imports.push(`import ${name} from './${path}${ctx.router.extension}';`);
    return `<${name} />`;
  };

  const components = layout.sections.filter(
    section => section.kind === 'component',
  );
  const types = layout.sections.filter(section => section.kind === 'type');

  const render = (section: Section): string => {
    const name = partName(section);
    const level = section.kind === 'component' ? TOP_LEVEL : TYPE_LEVEL;
    const usages = [
      part(section.part!, name, section.model, () =>
        [
          // A component section's chips are its component's: the props type has no `@platform`.
          referenceHeading(
            section.model,
            `${'#'.repeat(level)} ${sectionTitle(section)} {#${section.anchor}}`,
            {
              platformsFrom: section.components[0],
              section: section.kind === 'component',
            },
          ),
          entryBody(
            withoutPlatformTag(ctx, section.model, () =>
              ctx.partials.member(section.model, { headingLevel: level }),
            ),
          ),
        ].join('\n\n'),
      ),
    ];
    for (const platform of section.platforms) {
      // `host/_ios` → `HostIos`
      const platformName = `${name}${platform.key[0]!.toUpperCase()}${platform.key.slice(1)}`;
      usages.push(
        part(platform.part, platformName, platform.model, () =>
          [
            ANCHOR_IMPORT,
            `<Anchor id="${ctx.router.getAnchor(platform.model)}" />`,
            entryBody(
              membersOf(platform.model)
                .map(member =>
                  renderMemberContainer(ctx, member, {
                    headingLevel: level + 1,
                    titlePrefix: `${platform.key}.`,
                  }),
                )
                .join('\n\n'),
              { continued: true },
            ),
          ].join('\n\n'),
        ),
      );
    }
    const commands = section.commands;
    if (commands) {
      usages.push(
        part(commands.part, `${name}Commands`, commands.model, () =>
          renderCommands(ctx, commands, level + 1),
        ),
      );
    }
    return usages.join('\n\n');
  };

  // No rules between the blocks: where an entry's line ends and the next heading starts shows
  // where one ends and the next begins.
  const blocks = [
    ...components.map(render),
    ...(components.length > 0 && types.length > 0 ? [TYPES_HEADING] : []),
    ...types.map(render),
  ];

  ctx.page.rnsParts = { root, parts, imports };
  return blocks.join('\n\n');
}

class RnsThemeContext extends MarkdownThemeContext {
  /** The part file `renderFeaturePage` is rendering now, `undefined` otherwise (see `urlTo`). */
  declare rnsPartFile: string | undefined;
  /** The comment changes of the render calls in progress (`withCommentChanges`). */
  readonly rnsCommentChanges = new Map<Comment, CommentChanges>();
  /** Above 0 while a type renders into a line of text (`inlineType`). */
  rnsInlineDepth = 0;
  /** Above 0 while a ```ts block renders (code-links.mts `inCode`). */
  rnsCodeDepth = 0;
  /** The links of the part `renderFeaturePage` is rendering now, `undefined` otherwise. */
  declare rnsCodeLinks: CodeLinks | undefined;
  /** The router is always ours here — `typedoc.config.mjs` sets `router: 'rns'`. */
  declare router: RnsRouter;

  #typeEntryNames: Set<string> | undefined;

  /** The names of the documented types (code-links.mts `typeEntryNames`). */
  get rnsTypeEntryNames(): Set<string> {
    this.#typeEntryNames ??= typeEntryNames(this);
    return this.#typeEntryNames;
  }

  override urlTo(reflection: Reflection): string {
    const [targetFile, fragment] = this.router
      .getFullUrl(reflection)
      .split('#') as [string, string | undefined];
    const pageFile =
      this.router.linkFileFor?.(this.page.model) ?? this.page.url;
    if (targetFile === pageFile) {
      return fragment ? `#${fragment}` : '';
    }
    const from = this.rnsPartFile ?? pageFile;
    const relative = posix.relative(posix.dirname(from), targetFile);
    return encodeURI(`${relative}${fragment ? `#${fragment}` : ''}`);
  }

  constructor(
    theme: MarkdownTheme,
    page: MarkdownPageEvent<Reflection>,
    options: Options,
  ) {
    super(theme, page, options);
    const basePartials = this.partials;
    const signatures = signaturePartials(this, basePartials);
    const declarations = declarationPartials(this, {
      ...basePartials,
      ...signatures,
    });
    this.partials = {
      ...this.partials,
      ...signatures,
      ...typePartials(this, basePartials),
      ...declarations,
      // The partials that write a declaration as a ```ts block; the types they name are recorded
      // for the block's links (code-links.mts). A ```ts block another stock partial writes would
      // show its types unlinked, which `reportCodeLinks` reports.
      declarationTitle: model =>
        inCode(this, () => declarations.declarationTitle(model)),
      signatureTitle: (model, options) =>
        inCode(this, () => basePartials.signatureTitle(model, options)),
      referenceType: model => {
        recordReference(this, model);
        return basePartials.referenceType(model);
      },
      // Every comment's text comes through the stock partial here, so it is escaped once.
      comment: (model, options) =>
        renderComment(
          this,
          (text, textOptions) =>
            escapeModuleSyntax(basePartials.comment(text, textOptions)),
          model,
          options,
        ),
      memberContainer: (model, options) =>
        renderMemberContainer(this, model, options),
      // Optional shows in the declaration below the heading (`colorScheme?: …`).
      memberTitle: model =>
        basePartials.memberTitle(model).replace(/\?(~~)?$/, '$1'),
      // A section lists its members under its own heading, one level below it, without a
      // `Properties` / `Methods` heading per group. Groups split into categories are left to the
      // stock partial. A group's `@groupDescription` and the stock index of members with pages
      // of their own are not rendered; the reference has neither.
      groups: (model, options) => {
        const groups = model.groups ?? [];
        if (groups.some(group => group.categories)) {
          return basePartials.groups(model, options);
        }
        return groups
          .map(group =>
            this.partials.members(
              group.children.filter(child => child.isDeclaration()),
              {
                headingLevel: options.headingLevel,
                groupTitle: group.title,
              },
            ),
          )
          .join('\n\n');
      },
    };
    this.helpers = {
      ...this.helpers,
      getReflectionFlags: withoutOptionalFlag(this.helpers.getReflectionFlags),
    };
    const baseTemplates = { ...this.templates };
    this.templates = {
      ...baseTemplates,
      reflection: event => {
        const layout = this.router.pageLayout?.(event.model);
        return layout
          ? renderFeaturePage(this, layout)
          : baseTemplates.reflection(event);
      },
    };
  }
}

export class RnsTheme extends MarkdownTheme {
  override getRenderContext(
    page: MarkdownPageEvent<Reflection>,
  ): MarkdownThemeContext {
    return new RnsThemeContext(this, page, this.application.options);
  }
}
