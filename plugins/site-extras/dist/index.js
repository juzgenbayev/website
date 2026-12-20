// Local Quartz emitter plugin for alisher.site (see docs/advanced/making plugins.md).
// Plain JavaScript with no dependencies, so it needs no build step: Quartz loads this file.
//
// - redirects: old address -> current page, as redirect pages in the same format as
//   AliasRedirects. Frontmatter aliases are lowercased, and GitHub Pages paths are
//   case-sensitive, so mixed-case URLs from the Hugo and Quartz 3/4 sites need this.
// - analyticsOptOut: ?notrack on any page sets Google Analytics' documented
//   `ga-disable-<ID>` flag in that browser from then on; ?track clears it.

import fs from "node:fs/promises"
import path from "node:path"

/** Slug without leading/trailing slashes or a trailing `index` ("" is the home page). */
const normalize = (slug) =>
  slug
    .replace(/^\/+|\/+$/g, "")
    .replace(/\.html$/, "")
    .replace(/(^|\/)index$/, "")

/** "a/b/c" -> "../.." : from the page at that slug up to the site root. */
const pathToRoot = (slug) =>
  slug
    .split("/")
    .slice(1)
    .map(() => "..")
    .join("/") || "."

const escapeAttr = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;")

// Same markup as AliasRedirects: instant redirect, canonical link, kept out of search results.
const redirectHtml = (title, url) => `<!DOCTYPE html>
<html lang="en-us">
<head>
<title>${escapeAttr(title)}</title>
<link rel="canonical" href="${escapeAttr(url)}">
<meta name="robots" content="noindex">
<meta charset="utf-8">
<script>location.replace(${JSON.stringify(url).replace(/</g, "\\u003c")} + location.hash)</script>
<meta http-equiv="refresh" content="0; url=${escapeAttr(url)}">
</head>
</html>
`

const optOutScript = (flag) => `try {
  var q = location.search, key = "analytics-optout"
  if (/[?&]notrack\\b/.test(q)) localStorage.setItem(key, "1")
  if (/[?&]track\\b/.test(q)) localStorage.removeItem(key)
  if (localStorage.getItem(key)) window[${JSON.stringify(flag)}] = true
} catch (e) {}`

export default function SiteExtras(userOpts) {
  const opts = { redirects: {}, analyticsOptOut: true, ...userOpts }

  return {
    name: "SiteExtras",

    async *emit(ctx, content) {
      // Every published page, folder and tag pages included: normalized slug -> is a folder page
      const pages = new Map()
      // The files those pages are written to ("<slug>.html"), lowercased
      const pageFiles = new Set()
      for (const [, file] of content) {
        const slug = file.data.slug
        if (!slug) continue
        pages.set(normalize(slug), slug === "index" || slug.endsWith("/index"))
        pageFiles.add(slug.toLowerCase())
      }

      for (const [rawFrom, rawTo] of Object.entries(opts.redirects ?? {})) {
        const from = normalize(String(rawFrom))
        const to = normalize(String(rawTo))
        if (!pages.has(to)) {
          console.warn(`[SiteExtras] Redirect /${from} -> /${to}: no such page; skipping it.`)
          continue
        }
        // Never replace a page (on macOS/Windows disks, differing case is the same file).
        if (pageFiles.has(from.toLowerCase())) {
          console.warn(`[SiteExtras] Redirect /${from} is an existing page; skipping it.`)
          continue
        }
        const url = `${pathToRoot(from)}/${to}${pages.get(to) && to !== "" ? "/" : ""}`
        const file = path.join(ctx.argv.output, `${from}.html`)
        await fs.mkdir(path.dirname(file), { recursive: true })
        await fs.writeFile(file, redirectHtml(to, url))
        yield file
      }
    },

    externalResources(ctx) {
      const analytics = ctx.cfg.configuration.analytics
      if (!opts.analyticsOptOut || analytics?.provider !== "google" || !analytics.tagId) return {}
      return {
        js: [
          {
            loadTime: "beforeDOMReady",
            contentType: "inline",
            spaPreserve: true,
            script: optOutScript(`ga-disable-${analytics.tagId}`),
          },
        ],
      }
    },
  }
}
