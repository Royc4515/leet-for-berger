/**
 * The site's sitemap.xml (docs/GAP_PLAN.md part 2), written on deploy by build-share-pages.mjs.
 *
 * Only real documents are listed. Views behind a hash (#/map, #/problems/two-sum) are one URL to a
 * crawler, and the share pages under s/ redirect to them at once, so neither is a page of its own.
 * The topic guides' static pages (guide-pages.mjs, part 3) are added by build-share-pages.mjs, which writes them.
 *
 * There is no robots.txt on purpose: on a project site (user.github.io/repo/) crawlers read it only
 * at the host root, which this repository does not own. Search Console takes the sitemap instead.
 */

/** Paths under the site URL, the app itself first. */
export const SITEMAP_PATHS = Object.freeze(['', 'accessibility.html', 'privacy.html']);

const escapeXml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/**
 * The sitemap document for a site.
 * @param {string} siteUrl the public site, absolute (a missing trailing slash is added)
 * @param {ReadonlyArray<string>} [paths] relative paths, no leading slash
 * @returns {string}
 */
export function sitemapXml(siteUrl, paths = SITEMAP_PATHS) {
  const base = new URL(siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`);
  if (!/^https?:$/.test(base.protocol)) throw new Error(`sitemap: not a web address: ${siteUrl}`);
  const urls = [...new Set(paths)].map((p) => {
    if (p.startsWith('/') || p.includes('#')) throw new Error(`sitemap: ${p} is not a page path`);
    return `  <url><loc>${escapeXml(new URL(p, base).href)}</loc></url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}
