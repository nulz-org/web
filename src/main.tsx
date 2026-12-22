import { createRoot, hydrateRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './styles/base.css'
import './projects/studio/studio.css'
import './projects/studio/hero.css'
import './projects/studio/showcase.css'
import { home, resolveProject } from './projects'

async function start() {
  const root = document.getElementById('root')!
  const project = resolveProject(location.pathname)
  if (location.pathname === '/') {
    location.replace(home + location.search + location.hash)
  } else if (project) {
    const { default: Page } = await project.load()
    document.title = project.title
    if (root.hasChildNodes()) hydrateRoot(root, <Page />)
    else createRoot(root).render(<Page />)
  } else {
    createRoot(root).render(<main><h1>Page not found</h1><a href={home}>Back to nulz</a></main>)
  }
}

void start()
