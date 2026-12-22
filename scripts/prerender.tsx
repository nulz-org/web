import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import type { ReactElement } from 'react'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import Home from '../src/pages/Home'
import { projects, site } from '../src/projects'

const template = await readFile('dist/index.html', 'utf8')
const assets = await readdir('dist/assets')
const fonts = assets.filter(file => file.endsWith('.woff2')).sort()

function renderDocument(
  meta: { title: string; description: string; icon: string },
  page: ReactElement,
  chunkPrefix: string,
  background = '#0d0f13',
) {
  const chunk = assets.find(file => file.toLowerCase().startsWith(`${chunkPrefix}-`) && file.endsWith('.js'))
  const head = renderToStaticMarkup(<>
    <title>{meta.title}</title>
    <meta name="description" content={meta.description} />
    <link rel="icon" type="image/svg+xml" href={meta.icon} />
    {chunk && <link rel="modulepreload" href={`/assets/${chunk}`} />}
    {fonts.map(font => <link key={font} rel="preload" as="font" type="font/woff2" href={`/assets/${font}`} crossOrigin="anonymous" />)}
  </>)
  return template
    .replaceAll('#0d0f13', background)
    .replace(/<link rel="icon"[^>]*>\s*/, '')
    .replace('<title>nulz</title>', () => head)
    .replace('<div id="root"></div>', () => `<div id="root">${renderToString(page)}</div>`)
}

for (const project of projects) {
  const { default: Page } = await project.load()
  const html = renderDocument(project, <Page />, project.slug, project.slug === 'studio' ? '#030407' : '#0d0f13')
  await mkdir(`dist/${project.slug}`, { recursive: true })
  await writeFile(`dist/${project.slug}/index.html`, html)
}

await writeFile('dist/index.html', renderDocument(site, <Home />, 'home'))
