// UAE market variant: page dates are kept in src/data/lastmod.json (overlay), edited by hand when a page's content changes.
// The staged copy has no git history of its own, so the India script (which reads git) is replaced by this stub.
// Exports keep the same names so validate-content.mjs and indexnow.mjs still import cleanly.
export const SOURCES = {};
export function fileDate() {
  return null;
}
if (import.meta.url === `file://${process.argv[1]}`) console.log('lastmod: UAE variant, using src/data/lastmod.json');
