import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import type { ReactElement } from 'react'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import Home from '../src/pages/Home'
import { NotFound } from '../src/pages/NotFound'
import { organization, projects, site } from '../src/projects'
import {
  absoluteUrl,
  homeSeo,
  notFoundSeo,
  projectSeo,
  serializeJsonLd,
  siteOrigin,
  type PageSeo,
} from '../src/projects/seo'

const template = await readFile('dist/index.html', 'utf8')
const assets = await readdir('dist/assets')
const fonts = assets.filter(file => file.endsWith('.woff2')).sort()

function renderDocument(seo: PageSeo, page: ReactElement, chunkPrefix?: string) {
  const chunk = chunkPrefix
    ? assets.find(file => file.toLowerCase().startsWith(`${chunkPrefix}-`) && file.endsWith('.js'))
    : undefined
  const ogImageUrl = absoluteUrl(seo.ogImage)
  const head = renderToStaticMarkup(<>
    <title>{seo.title}</title>
    <meta name="description" content={seo.description} />
    {seo.keywords && seo.keywords.length > 0 && <meta name="keywords" content={seo.keywords.join(', ')} />}
    <meta name="author" content="nulz" />
    {seo.robots && <meta name="robots" content={seo.robots} />}
    {seo.canonical && <link rel="canonical" href={seo.canonical} />}
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content={site.name} />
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
    {chunk && <link rel="modulepreload" href={`/assets/${chunk}`} />}
    {fonts.map(font => <link key={font} rel="preload" as="font" type="font/woff2" href={`/assets/${font}`} crossOrigin="anonymous" />)}
  </>)
  const ldScript = seo.jsonLd
    ? `<script type="application/ld+json">${serializeJsonLd(seo.jsonLd)}</script>`
    : ''
  return template
    .replaceAll('#0d0f13', seo.themeColor)
    .replace(/<link rel="icon"[^>]*>\s*/, '')
    .replace('<title>nulz</title>', () => head + ldScript)
    .replace('<div id="root"></div>', () => `<div id="root">${renderToString(page)}</div>`)
}

function buildSitemap() {
  const lastmod = new Date().toISOString().slice(0, 10)
  const urls = [
    { loc: `${siteOrigin}/`, changefreq: 'weekly', priority: '1.0' },
    ...projects.map(project => ({
      loc: absoluteUrl(`/${project.slug}/`),
      changefreq: project.slug === 'studio' ? 'weekly' : 'monthly',
      priority: project.slug === 'studio' ? '0.9' : '0.7',
    })),
  ]
  const entries = urls.map(({ loc, changefreq, priority }) =>
    `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`,
  ).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`
}

const robotsTxt = `User-agent: *\nAllow: /\n\nSitemap: ${siteOrigin}/sitemap.xml\n`

for (const project of projects) {
  const { default: Page } = await project.load()
  const html = renderDocument(projectSeo(project, organization), <Page />, project.slug)
  await mkdir(`dist/${project.slug}`, { recursive: true })
  await writeFile(`dist/${project.slug}/index.html`, html)
}

await writeFile('dist/index.html', renderDocument(homeSeo(site, projects, organization), <Home />, 'home'))
await writeFile('dist/404.html', renderDocument(notFoundSeo(site), <NotFound />))
await writeFile('dist/sitemap.xml', buildSitemap())
await writeFile('dist/robots.txt', robotsTxt)
