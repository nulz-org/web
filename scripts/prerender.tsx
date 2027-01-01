import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  absoluteUrl,
  homeSeo,
  notFoundSeo,
  projectSeo,
  serializeJsonLd,
  siteOrigin,
  supportSeo,
  timelineSeo,
  type PageSeo,
} from '../src/projects/seo'
import type { Project } from '../src/projects'

interface ManifestEntry {
  file: string
  src?: string
  css?: string[]
  imports?: string[]
}

const ssrModule = (await import(pathToFileURL(resolve('.ssr/entry-server.js')).href)) as {
  organization: string
  projects: Project[]
  site: Parameters<typeof homeSeo>[0]
  renderHome: () => string
  renderTimeline: () => string
  renderSupport: () => string
  renderNotFound: () => string
  renderProject: (slug: string) => Promise<string>
}

const template = await readFile('dist/index.html', 'utf8')
const manifest = JSON.parse(await readFile('dist/.vite/manifest.json', 'utf8')) as Record<
  string,
  ManifestEntry
>
const assets = await readdir('dist/assets')
const fonts = assets.filter(file => file.endsWith('.woff2')).sort()

const baseScripts = new Set(Array.from(template.matchAll(/<script[^>]+src="([^"]+)"/g), m => m[1]))

function collectEntryAssets(entryKey?: string) {
  if (!entryKey || !manifest[entryKey]) return { preloads: [] as string[], css: [] as string[] }
  const visited = new Set<string>()
  const preloads = new Set<string>()
  const css = new Set<string>()
  const visit = (key: string) => {
    if (visited.has(key)) return
    visited.add(key)
    const entry = manifest[key]
    if (!entry) return
    const href = `/${entry.file}`
    if (!baseScripts.has(href)) preloads.add(href)
    for (const file of entry.css ?? []) css.add(`/${file}`)
    for (const dep of entry.imports ?? []) visit(dep)
  }
  visit(entryKey)
  return { preloads: [...preloads], css: [...css] }
}

const baseCss = new Set(
  Array.from(template.matchAll(/<link rel="stylesheet"[^>]*href="([^"]+)"/g), m => m[1]),
)

function renderDocument(seo: PageSeo, bodyHtml: string, entryKey?: string) {
  const { preloads, css } = collectEntryAssets(entryKey)
  const extraCss = css.filter(href => !baseCss.has(href))
  const ogImageUrl = absoluteUrl(seo.ogImage)
  const head = renderToStaticMarkup(
    <>
      <title>{seo.title}</title>
      <meta name="description" content={seo.description} />
      {seo.keywords && seo.keywords.length > 0 && (
        <meta name="keywords" content={seo.keywords.join(', ')} />
      )}
      <meta name="author" content="nulz" />
      {seo.robots && <meta name="robots" content={seo.robots} />}
      {seo.canonical && <link rel="canonical" href={seo.canonical} />}
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={ssrModule.site.name} />
      <meta property="og:locale" content="en_US" />
      <meta property="og:title" content={seo.title} />
      <meta property="og:description" content={seo.description} />
      {seo.canonical && <meta property="og:url" content={seo.canonical} />}
      <meta property="og:image" content={ogImageUrl} />
      <meta property="og:image:type" content="image/png" />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={seo.ogImageAlt} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={seo.title} />
      <meta name="twitter:description" content={seo.description} />
      <meta name="twitter:image" content={ogImageUrl} />
      <meta name="twitter:image:alt" content={seo.ogImageAlt} />
      <link rel="icon" type="image/svg+xml" href={seo.icon} />
      <link rel="icon" type="image/png" sizes="32x32" href={seo.favicon32} />
      <link rel="icon" href="/favicon.ico" sizes="any" />
      <link rel="apple-touch-icon" sizes="180x180" href={seo.appleIcon} />
      {preloads.map(href => (
        <link key={href} rel="modulepreload" href={href} />
      ))}
      {fonts.map(font => (
        <link
          key={font}
          rel="preload"
          as="font"
          type="font/woff2"
          href={`/assets/${font}`}
          crossOrigin="anonymous"
        />
      ))}
    </>,
  )
  const extraCssTags = renderToStaticMarkup(
    <>
      {extraCss.map(href => (
        <link key={href} rel="stylesheet" href={href} />
      ))}
    </>,
  )
  const ldScript = seo.jsonLd
    ? `<script type="application/ld+json">${serializeJsonLd(seo.jsonLd)}</script>`
    : ''
  return template
    .replaceAll('#0d0f13', seo.themeColor)
    .replace(/<link rel="icon"[^>]*>\s*/, '')
    .replace('<title>nulz</title>', () => head + ldScript)
    .replace('</head>', () => `${extraCssTags}</head>`)
    .replace('<div id="root"></div>', () => `<div id="root">${bodyHtml}</div>`)
}

function buildSitemap() {
  const lastmod = new Date().toISOString().slice(0, 10)
  const urls = [
    { loc: `${siteOrigin}/`, changefreq: 'weekly', priority: '1.0' },
    { loc: absoluteUrl('/timeline/'), changefreq: 'weekly', priority: '0.8' },
    { loc: absoluteUrl('/support/'), changefreq: 'monthly', priority: '0.6' },
    ...ssrModule.projects.map(project => ({
      loc: absoluteUrl(`/${project.slug}/`),
      changefreq: project.slug === 'studio' ? 'weekly' : 'monthly',
      priority: project.slug === 'studio' ? '0.9' : '0.7',
    })),
  ]
  const entries = urls
    .map(
      ({ loc, changefreq, priority }) =>
        `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`,
    )
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`
}

const robotsTxt = `User-agent: *\nAllow: /\n\nSitemap: ${siteOrigin}/sitemap.xml\n`

const projectEntryKey = (slug: string) =>
  Object.keys(manifest).find(key => key.toLowerCase() === `src/projects/${slug}/${slug}.tsx`)

for (const project of ssrModule.projects) {
  const html = renderDocument(
    projectSeo(project, ssrModule.organization),
    await ssrModule.renderProject(project.slug),
    projectEntryKey(project.slug),
  )
  await mkdir(`dist/${project.slug}`, { recursive: true })
  await writeFile(`dist/${project.slug}/index.html`, html)
}

await mkdir('dist/timeline', { recursive: true })
await writeFile(
  'dist/timeline/index.html',
  renderDocument(
    timelineSeo(ssrModule.site, ssrModule.organization),
    ssrModule.renderTimeline(),
    'src/pages/Timeline.tsx',
  ),
)
await mkdir('dist/support', { recursive: true })
await writeFile(
  'dist/support/index.html',
  renderDocument(
    supportSeo(ssrModule.site, ssrModule.organization),
    ssrModule.renderSupport(),
    'src/pages/Support.tsx',
  ),
)
await writeFile(
  'dist/index.html',
  renderDocument(
    homeSeo(ssrModule.site, ssrModule.projects, ssrModule.organization),
    ssrModule.renderHome(),
    'src/pages/Home.tsx',
  ),
)
await writeFile(
  'dist/404.html',
  renderDocument(notFoundSeo(ssrModule.site), ssrModule.renderNotFound()),
)
await writeFile('dist/sitemap.xml', buildSitemap())
await writeFile('dist/robots.txt', robotsTxt)
await rm('dist/.vite', { recursive: true, force: true })
await rm('.ssr', { recursive: true, force: true })
