import { Icon } from '../components/Icon'
import { ProjectMenu } from '../components/ProjectMenu'
import styles from '../layouts/SiteShell.module.css'
import { home, organization, site } from '../projects'

export function NotFound() {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <a className={styles.logo} href={home} aria-label={site.name}>
          <img src={site.logo} alt={site.name} width="684" height="141" />
        </a>
        <nav aria-label="Main">
          <ProjectMenu current={null} />
          <a href={organization} target="_blank" rel="noopener noreferrer" aria-label="GitHub">
            <Icon name="github" size={19} />
          </a>
        </nav>
      </header>
      <main className={styles.main}>
        <div className={styles.stubContent}>
          <p className={styles.notFoundCode}>404</p>
          <h1 className={styles.notFoundTitle}>Page not found</h1>
          <p className={styles.stubSummary}>The requested route does not exist.</p>
          <a className={styles.stubRepo} href={home}>
            Back to nulz
          </a>
        </div>
      </main>
    </div>
  )
}
