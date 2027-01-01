import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import Home from './pages/Home'
import { NotFound } from './pages/NotFound'
import Support from './pages/Support'
import Timeline from './pages/Timeline'
import { organization, projects, site } from './projects'

export { organization, projects, site }

export function renderHome() {
  return renderToString(createElement(Home))
}

export function renderTimeline() {
  return renderToString(createElement(Timeline))
}

export function renderSupport() {
  return renderToString(createElement(Support))
}

export function renderNotFound() {
  return renderToString(createElement(NotFound))
}

export async function renderProject(slug: string) {
  const project = projects.find(p => p.slug === slug)
  if (!project) throw new Error(`Unknown project: ${slug}`)
  const { default: Page } = await project.load()
  return renderToString(createElement(Page))
}
