// `node scripts/family-pages.mjs` — writes what follows from FEATURES besides the API reference
// itself: the page of a family that has none, and the sidebar's family sections. `yarn gen:api`
// does it after generating the reference; the bot (api-reference.yml) runs this on `main` to check
// that a patch brings in exactly these files.
//
// A family without `docs/<dir>/index.mdx` gets a page that shows only its API reference. An
// overview, or anything else, is added to that page by hand, and the page is not written again.
// Nothing is deleted: a family taken out of FEATURES leaves the sidebar, and its folder is removed
// by hand.
//
// The families under `react/containers/` and `react/components/` make the sidebar's two sections
// of the same names, in FEATURES order, in `sidebar-families.json`; `sidebars.js` reads them.

import { existsSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SIDEBAR_FAMILIES = 'sidebar-families.json';

/** The sidebar sections that list families, by the folder their families' pages are in. */
const SECTIONS = {
  containers: 'react/containers/',
  components: 'react/components/',
};

/** The page of a family that has none yet. */
function familyPage(feature) {
  return `---
title: ${/^[\w ]+$/.test(feature.label) ? feature.label : JSON.stringify(feature.label)}
# Only the parts (h2) and their sections (h3) are page navigation; props and types sit lower.
toc_max_heading_level: 3
---

import ApiReference from './api-reference/_api-reference.mdx';

## API Reference

<ApiReference />
`;
}

/**
 * The sidebar's family sections: each family's page, in FEATURES order. Throws for a dir the bot
 * would refuse, and for a family with components outside both sections, which no section would
 * list; Common Types, which has none, is linked by `sidebars.js` itself.
 */
export function sidebarFamilies(features) {
  // The bot takes only these paths (api-reference.yml).
  const unnamed = features.filter(
    feature => !/^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(feature.dir),
  );
  if (unnamed.length > 0) {
    throw new Error(
      `The dir of ${unnamed.map(feature => feature.label).join(', ')} in plugins/typedoc-rns/feature-map.mts may hold only lowercase letters, digits, - and /.`,
    );
  }
  const outside = features.filter(
    feature =>
      feature.components.length > 0 &&
      !Object.values(SECTIONS).some(folder => feature.dir.startsWith(folder)),
  );
  if (outside.length > 0) {
    throw new Error(
      `No sidebar section lists ${outside.map(feature => feature.label).join(', ')}: put the dir in plugins/typedoc-rns/feature-map.mts under ${Object.values(SECTIONS).join(' or ')}.`,
    );
  }
  return Object.fromEntries(
    Object.entries(SECTIONS).map(([section, folder]) => [
      section,
      features
        .filter(feature => feature.dir.startsWith(folder))
        .map(feature => `${feature.dir}/index`),
    ]),
  );
}

/**
 * Writes the pages families do not have and the sidebar's family sections; returns the new
 * pages.
 */
export function writeFamilyFiles(features) {
  const sidebar = sidebarFamilies(features);
  const written = [];
  for (const feature of features) {
    const page = join('docs', feature.dir, 'index.mdx');
    // A hand-written page may be plain markdown.
    if (existsSync(page) || existsSync(join('docs', feature.dir, 'index.md'))) {
      continue;
    }
    mkdirSync(dirname(page), { recursive: true });
    writeFileSync(page, familyPage(feature));
    written.push(page);
  }
  writeFileSync(SIDEBAR_FAMILIES, `${JSON.stringify(sidebar, null, 2)}\n`);
  return written;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  // The same root when run with `node` from another folder.
  process.chdir(fileURLToPath(new URL('..', import.meta.url)));
  const { FEATURES } = await import('../plugins/typedoc-rns/feature-map.mts');
  try {
    for (const page of writeFamilyFiles(Object.values(FEATURES))) {
      console.log(`[family-pages] Wrote ${page}.`);
    }
  } catch (error) {
    console.error(`[family-pages] ${error.message}`);
    process.exit(1);
  }
}
