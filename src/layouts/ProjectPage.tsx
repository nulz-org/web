import { useEffect, useState, type ReactNode, type RefObject } from 'react'
import { home, organization, type Project } from '../projects'
import { Icon } from '../components/Icon'
import { ProjectMenu } from '../components/ProjectMenu'

export interface Chapter {
  id: string
  label: string
  title: ReactNode
  description: ReactNode
  demo: ReactNode
}

interface Props {
  project: Project
  brand?: ReactNode
  backdrop?: ReactNode
  children: ReactNode
  preview?: ReactNode
  credit?: ReactNode
  chapters: Chapter[]
  rootRef?: RefObject<HTMLDivElement | null>
  reelRef?: RefObject<HTMLDivElement | null>
}

export function ProjectPage({ project, brand, backdrop, children, preview, credit, chapters, rootRef, reelRef }: Props) {
  const [active, setActive] = useState('')
  useEffect(() => {
    const reel = reelRef?.current ?? null
    const scope = reel ?? document
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) setActive(entry.target.id)
      }
    }, { root: reel, rootMargin: '-38% 0px -55% 0px' })
    scope.querySelectorAll('main > section').forEach(section => observer.observe(section))
    return () => observer.disconnect()
  }, [reelRef])
  return <div className={project.slug} ref={rootRef}>
    {backdrop}
    <header className="masthead">
      <i className="scroll-progress" aria-hidden="true" />
      <a href="#top" className="brand" aria-label={project.name}>{brand ?? project.name}</a>
      <nav aria-label="Main">
        <ProjectMenu current={project.slug} />
        {project.docs && <a href={project.docs} target="_blank" rel="noopener noreferrer">Docs <Icon name="external" size={13} /></a>}
        <a href={project.repository ?? organization} target="_blank" rel="noopener noreferrer" aria-label="GitHub"><Icon name="github" size={20} /></a>
      </nav>
    </header>
    <nav className="index" aria-label="Features" data-visible={!!active}>
      {chapters.map(({ id, label }, i) =>
        <a key={id} href={`#${id}`} aria-current={active === id ? 'location' : undefined}>
          <span>{label}</span>{String(i + 1).padStart(2, '0')}
        </a>)}
    </nav>
    <div className="reel" tabIndex={-1} ref={reelRef}>
      <main id="top">
        <section className="hero">{children}</section>
        {preview && <section id="workspace" aria-label={`${project.name} preview`}>{preview}</section>}
        {chapters.map(({ id, label, title, description, demo }, i) =>
          <section key={id} id={id} className="chapter" aria-labelledby={`${id}-heading`}>
            <div className="intro">
              <div className="kicker"><b>{String(i + 1).padStart(2, '0')}</b>{label}</div>
              <h2 id={`${id}-heading`}>{title}</h2>
              <p className="description">{description}</p>
            </div>
            {demo}
          </section>)}
      </main>
      <footer>
        <a href={home}>nulz</a>
        {credit && <p className="credit">{credit}</p>}
        {project.license && <a href={project.license} target="_blank" rel="noopener noreferrer">License</a>}
        <a href="#top">Back to top</a>
      </footer>
    </div>
  </div>
}
