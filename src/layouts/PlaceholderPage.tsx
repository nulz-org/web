import type { CSSProperties } from 'react'
import { Icon } from '../components/Icon'
import { ProjectMenu } from '../components/ProjectMenu'
import { home, site, type Project } from '../projects'
import styles from './SiteShell.module.css'

export function PlaceholderPage({ project }: { project: Project }) {
  const repoLabel = project.repository.replace(/^https?:\/\//, '')
  return (
    <div
      className={styles.shell}
      data-project={project.slug}
      style={{ '--accent': project.accent } as CSSProperties}
    >
      <header className={styles.header}>
        <a className={styles.logo} href={home} aria-label={site.name}>
          <img src={site.logo} alt={site.name} width="684" height="141" />
        </a>
        <nav aria-label="Main">
          <a href={`/support/?from=${project.slug}`}>Donate</a>
          <ProjectMenu current={project.slug} />
          <a
            href={project.repository}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
          >
            <Icon name="github" size={19} />
          </a>
        </nav>
      </header>
      <main className={styles.main}>
        <div className={styles.stubContent}>
          <h1 className={styles.stubHeading}>
            <img
              className={styles.stubLogo}
              data-descender={project.slug === 'vq' ? 'true' : undefined}
              src={project.logo}
              alt={project.name}
            />
          </h1>
          <p className={styles.stubSummary}>{project.summary}</p>
          <a
            className={styles.stubRepo}
            href={project.repository}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="github" size={18} />
            <span>{repoLabel}</span>
            <Icon name="external" size={13} />
          </a>
        </div>
      </main>
    </div>
  )
}
