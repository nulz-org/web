import type { CSSProperties } from 'react'
import { Icon } from '../components/Icon'
import { ProjectMenu } from '../components/ProjectMenu'
import { home, organization, projects, site } from '../projects'

export default function Home() {
  return <div className="site-shell">
    <header className="site-header">
      <a className="site-logo" href={home} aria-label={site.name}>
        <img src={site.logo} alt={site.name} width="684" height="141" />
      </a>
      <nav aria-label="Main">
        <ProjectMenu />
        <a href={organization} target="_blank" rel="noopener noreferrer" aria-label="GitHub"><Icon name="github" size={19} /></a>
      </nav>
    </header>
    <main className="site-main hub-main">
      <h1>Projects</h1>
      <nav className="project-grid" aria-label="Projects">
        {projects.map(project =>
          <a key={project.slug} href={`/${project.slug}/`} className="project-card"
            style={{ '--accent': project.accent } as CSSProperties}>
            <div className="project-card-top">
              <img className="project-logo" data-descender={project.slug === 'vq' ? 'true' : undefined}
                src={project.logo} alt={project.name} />
              <span className="project-route">/{project.slug}</span>
            </div>
            <p className="project-summary">{project.summary}</p>
          </a>)}
      </nav>
    </main>
  </div>
}
