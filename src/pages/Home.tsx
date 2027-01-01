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
          <a href="/timeline/" className={styles.timelineLink}>
            <svg
              className={styles.timelineGlyph}
              viewBox="0 0 14 11"
              width="14"
              height="11"
              aria-hidden="true"
              shapeRendering="crispEdges"
            >
              <defs>
                <clipPath id="tl-wf-clip">
                  <polygon points="0,6 4,6 4,4 8,4 8,2 12,2 12,0 14,0 14,11 0,11" />
                </clipPath>
              </defs>
              <line x1="13" y1="0" x2="13" y2="11" stroke="#4d2f14" strokeWidth="1" />
              <line x1="9" y1="2" x2="9" y2="11" stroke="#4d2f14" strokeWidth="1" />
              <line x1="5" y1="4" x2="5" y2="11" stroke="#4d2f14" strokeWidth="1" />
              <line x1="1" y1="6" x2="1" y2="11" stroke="#4d2f14" strokeWidth="1" />
              <line x1="9" y1="2" x2="13" y2="2" stroke="#75461b" strokeWidth="1" />
              <line x1="5" y1="4" x2="9" y2="4" stroke="#75461b" strokeWidth="1" />
              <line x1="1" y1="6" x2="5" y2="6" stroke="#75461b" strokeWidth="1" />
              <g clipPath="url(#tl-wf-clip)">
                <rect className={styles.wfFallA} x="12" y="0" width="2" height="3" />
                <rect className={styles.wfFallB} x="8" y="2" width="2" height="3" />
                <rect className={styles.wfFallC} x="4" y="4" width="2" height="3" />
                <rect className={styles.wfFallD} x="0" y="6" width="2" height="2" />
              </g>
            </svg>
            <span className={styles.timelineText}>
              T<span className={styles.heatCharA}>i</span>mel
              <span className={styles.heatCharB}>i</span>ne
            </span>
          </a>
          <a href="/support/">Donate</a>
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
