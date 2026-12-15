import React from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import { useDocsVersion } from '@docusaurus/plugin-content-docs/client';
import styles from './styles.module.css';

// The entries the API reference generator writes; Babel drops the type-only import.
import type {
  PlatformEntry,
  TagPlatform,
} from '../../../plugins/typedoc-rns/feature-map.mts';

type ReferenceHeadingProps = {
  children: React.ReactNode;
  platforms?: PlatformEntry[];
  /**
   * The declaration's path in the library and its line, `src/…#L12`; the link opens it at the
   * library commit the page's version is generated from, so the line matches the code the
   * reference describes.
   */
  source?: string;
  /** A component's section, as opposed to a type or a member: `reference-heading--section`. */
  section?: boolean;
};

const PLATFORM_LABELS: Record<TagPlatform, string> = {
  android: 'Android',
  ios: 'iOS',
  tvos: 'tvOS',
  visionos: 'visionOS',
  web: 'Web',
  windows: 'Windows',
};

/** `≥ 18` from the first version alone, `≤ 18` from the last one alone, `16–18` from both. */
function versions({ from, to }: PlatformEntry): string | undefined {
  if (from && to) return `${from}–${to}`;
  if (from) return `≥ ${from}`;
  if (to) return `≤ ${to}`;
  return undefined;
}

function PlatformChip(entry: PlatformEntry) {
  const range = versions(entry);
  return (
    <span className={styles.chip} data-platform={entry.platform}>
      <span className={styles.platform}>{PLATFORM_LABELS[entry.platform]}</span>
      {range && <span className={styles.version}>{range}</span>}
    </span>
  );
}

type Lock = { repository: string; commit: string };

/** The `api-reference.lock.json` of the version the page belongs to (docusaurus.config.js). */
function useVersionLock(): Lock {
  const { version } = useDocsVersion();
  const { customFields } = useDocusaurusContext().siteConfig;
  return (customFields.apiReferenceLocks as Record<string, Lock>)[version];
}

/** `</>`: a link to the declaration, opened in a new tab. */
function SourceLink({ source }: { source: string }) {
  const lock = useVersionLock();
  const href = `${lock.repository}/blob/${lock.commit}/${source}`;
  return (
    <a
      className={styles.source}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title="View source on GitHub"
      aria-label="View source on GitHub">
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true">
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
      </svg>
    </a>
  );
}

/**
 * A heading in a generated API reference — a component section, a type, or a prop, field or
 * method — followed by a chip for each platform of its `@platform` tag (`android >= 33` →
 * **Android** ≥ 33, `ios <= 18` → **iOS** ≤ 18, `ios 16 - 18` → **iOS** 16–18), in the tag's
 * order, and a link to its declaration in the library repository. The heading stays a
 * Markdown heading, so its anchor and the table of contents keep working. Registered as an MDX
 * component (src/theme/MDXComponents.js).
 */
export default function ReferenceHeading({
  children,
  platforms = [],
  source,
  section = false,
}: ReferenceHeadingProps) {
  const className = section
    ? 'reference-heading reference-heading--section'
    : 'reference-heading';
  return (
    <div className={`${className} ${styles.row}`}>
      {children}
      {platforms.map(entry => (
        <PlatformChip key={entry.platform} {...entry} />
      ))}
      {source && <SourceLink source={source} />}
    </div>
  );
}
