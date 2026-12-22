import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { home, projects } from '../src/projects'

const template = await readFile('dist/index.html', 'utf8')
const assets = await readdir('dist/assets')
const fonts = assets.filter(file => file.endsWith('.woff2')).sort()
for (const project of projects) {
  const { default: Page } = await project.load()
  const chunk = assets.find(file => file.toLowerCase().startsWith(`${project.slug}-`) && file.endsWith('.js'))
  const head = renderToStaticMarkup(<>
    <title>{project.title}</title>
    <meta name="description" content={project.description} />
    <link rel="icon" href={project.icon} />
    {chunk && <link rel="modulepreload" href={`/assets/${chunk}`} />}
    {fonts.map(font => <link key={font} rel="preload" as="font" type="font/woff2" href={`/assets/${font}`} crossOrigin="anonymous" />)}
  </>)
  const html = template
    .replace('<title>nulz</title>', () => head)
    .replace('<div id="root"></div>', () => `<div id="root">${renderToString(<Page />)}</div>`)
  await mkdir(`dist/${project.slug}`, { recursive: true })
  await writeFile(`dist/${project.slug}/index.html`, html)
}

await writeFile('dist/index.html', template
  .replace('</head>', `<noscript><meta http-equiv="refresh" content="0;url=${home}"></noscript></head>`)
  .replace('<div id="root"></div>', `<a href="${home}">Open nulz</a>`))
