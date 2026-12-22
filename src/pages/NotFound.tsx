import { Icon } from '../components/Icon'
import { ProjectMenu } from '../components/ProjectMenu'
import { home, organization, site } from '../projects'

export function NotFound() {
  return <div className="site-shell">
    <header className="site-header">
      <a className="site-logo" href={home} aria-label={site.name}>
        <img src={site.logo} alt={site.name} width="684" height="141" />
      </a>
      <nav aria-label="Main">
        <ProjectMenu current={null} />
        <a href={organization} target="_blank" rel="noopener noreferrer" aria-label="GitHub"><Icon name="github" size={19} /></a>
      </nav>
    </header>
    <main className="site-main stub-main">
      <div className="stub-content">
        <p className="not-found-code">404</p>
        <h1 className="not-found-title">Page not found</h1>
        <p className="stub-summary">The requested route does not exist.</p>
        <a className="stub-repo" href={home}>Back to nulz</a>
      </div>
    </main>
  </div>
}
