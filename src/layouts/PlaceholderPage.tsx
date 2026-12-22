import type { CSSProperties } from 'react'
import { Icon } from '../components/Icon'
import { ProjectMenu } from '../components/ProjectMenu'
import { home, site, type Project } from '../projects'

export function PlaceholderPage({ project }: { project: Project }) {
  const repoLabel = project.repository.replace(/^https?:\/\//, '')
  return <div className="site-shell" data-project={project.slug} style={{ '--accent': project.accent } as CSSProperties}>
    <header className="site-header">
      <a className="site-logo" href={home} aria-label={site.name}>
        <img src={site.logo} alt={site.name} width="684" height="141" />
      </a>
      <nav aria-label="Main">
        <ProjectMenu current={project.slug} />
        <a href={project.repository} target="_blank" rel="noopener noreferrer" aria-label="GitHub"><Icon name="github" size={19} /></a>
      </nav>
    </header>
    <main className="site-main stub-main">
      <div className="stub-content">
        <h1 className="stub-heading">
          <img className="stub-logo" data-descender={project.slug === 'vq' ? 'true' : undefined}
            src={project.logo} alt={project.name} />
        </h1>
        <p className="stub-summary">{project.summary}</p>
        <a className="stub-repo" href={project.repository} target="_blank" rel="noopener noreferrer">
          <Icon name="github" size={18} />
          <span>{repoLabel}</span>
          <Icon name="external" size={13} />
        </a>
      </div>
    </main>
  </div>
}
