import { createRoot, hydrateRoot } from 'react-dom/client'
import './styles/base.css'
import { resolveProject, site } from './projects'
import { NotFound } from './pages/NotFound'

function setIcon(href: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.append(link)
  }
  link.type = 'image/svg+xml'
  link.href = href
}

async function start() {
  const root = document.getElementById('root')!
  const path = location.pathname
  const render = (element: React.ReactElement) => {
    if (root.hasChildNodes()) hydrateRoot(root, element)
    else createRoot(root).render(element)
  }

  if (path === '/' || path === '/index.html') {
    const { default: Home } = await import('./pages/Home')
    document.title = site.title
    setIcon(site.icon)
    render(<Home />)
    return
  }

  if (path === '/timeline' || path === '/timeline/') {
    const [{ default: Timeline }, { timelineTitle }] = await Promise.all([
      import('./pages/Timeline'),
      import('./timeline/data'),
    ])
    document.title = timelineTitle
    setIcon(site.icon)
    render(<Timeline />)
    return
  }

  if (path === '/support' || path === '/support/') {
    const [{ default: Support }, { supportTitle }] = await Promise.all([
      import('./pages/Support'),
      import('./support/config'),
    ])
    document.title = supportTitle
    setIcon(site.icon)
    render(<Support />)
    return
  }

  const project = resolveProject(path)
  if (project) {
    const { default: Page } = await project.load()
    document.title = project.title
    setIcon(project.icon)
    render(<Page />)
    return
  }

  document.title = 'Page not found · nulz'
  setIcon(site.icon)
  render(<NotFound />)
}

void start().catch(err => {
  delete document.documentElement.dataset.js
  console.error(err)
})
