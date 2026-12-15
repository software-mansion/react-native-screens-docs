import MDXComponents from '@theme-original/MDXComponents';
import Details from '@site/src/theme/MDXComponents/Details';
import ReferenceHeading from '@site/src/components/ReferenceHeading';
import CollapsibleDeclaration from '@site/src/components/CollapsibleDeclaration';

// An element or a prop the API reference's generator writes must also be allowed in
// plugins/check-api-reference.mts.
export default {
  ...MDXComponents,
  details: Details,
  ReferenceHeading,
  CollapsibleDeclaration,
};
