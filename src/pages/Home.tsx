import type { CSSProperties } from 'react'
import { Icon } from '../components/Icon'
import { ProjectMenu } from '../components/ProjectMenu'
import styles from '../layouts/SiteShell.module.css'
import { home, organization, projects, site } from '../projects'

export default function Home() {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <a className={styles.logo} href={home} aria-label={site.name}>
          <img src={site.logo} alt={site.name} width="684" height="141" />
        </a>
        <nav aria-label="Main">
          <ProjectMenu />
          <a href={organization} target="_blank" rel="noopener noreferrer" aria-label="GitHub">
            <Icon name="github" size={19} />
          </a>
        </nav>
      </header>
      <main className={styles.main}>
        <h1 className={styles.hubTitle}>Projects</h1>
        <nav className={styles.projectGrid} aria-label="Projects">
          {projects.map(project => (
            <a
              key={project.slug}
              href={`/${project.slug}/`}
              className={styles.projectCard}
              style={{ '--accent': project.accent } as CSSProperties}
            >
              <div className={styles.projectCardTop}>
                <img
                  className={styles.projectLogo}
                  data-descender={project.slug === 'vq' ? 'true' : undefined}
                  src={project.logo}
                  alt={project.name}
                />
                <span className={styles.projectRoute}>/{project.slug}</span>
              </div>
              <p className={styles.projectSummary}>{project.summary}</p>
            </a>
          ))}
        </nav>
      </main>
    </div>
  )
}
