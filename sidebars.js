// @ts-check

// Information architecture:
//
//   Fundamentals
//   React Containers           the families of FEATURES under react/containers/
//   React Components & Modals  the families of FEATURES under react/components/
//   React Common Types
//   Guides
//   Meta
//
// The sidebar is at most two levels deep: section → page. A family (Stack, Tabs, …) is ONE
// page, `<dir>/index.mdx`, assembled from partials — hand-written `_*.md` parts (Overview,
// when it has one) and the generated `api-reference/` folder (`yarn gen:api`). The page's table of contents
// (h2/h3: Overview, API Reference → Host / Screen / … / Types) is its navigation; props and
// types sit at h4 and below, so they are linkable anchors but never navigation entries.
//
// The two family sections come from `sidebar-families.json`, which `yarn gen:api` writes from
// FEATURES (plugins/typedoc-rns/feature-map.mts), so a new family needs no change here.

const families = require('./sidebar-families.json');

/** @type {import('@docusaurus/plugin-content-docs').SidebarsConfig} */
const sidebars = {
  tutorialSidebar: [
    {
      type: 'category',
      label: 'Fundamentals',
      items: ['fundamentals/intro'],
    },
    {
      type: 'category',
      label: 'React Containers',
      items: families.containers,
    },
    {
      type: 'category',
      label: 'React Components & Modals',
      items: families.components,
    },
    // A single page, not a section: a plain link with nothing nested under it, styled
    // like the section labels around it (src/css/overrides.css).
    {
      type: 'doc',
      id: 'react/common-types/index',
      label: 'React Common Types',
      className: 'sidebar-section-link',
    },
    {
      type: 'category',
      label: 'Guides',
      items: ['guides/how-to-build-a-navigator'],
    },
    {
      type: 'category',
      label: 'Meta',
      items: ['meta/contributing/index', 'meta/architecture/index'],
    },
  ],
};

module.exports = sidebars;
