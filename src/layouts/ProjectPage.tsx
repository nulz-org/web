import { useEffect, useState, type ReactNode } from 'react'
import { projects, type Project } from '../projects'
import { Icon } from '../components/Icon'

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
  children: ReactNode
  preview?: ReactNode
  chapters: Chapter[]
}

export function ProjectPage({ project, brand, children, preview, chapters }: Props) {
  const [active, setActive] = useState('')
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) setActive(entry.target.id)
      }
    }, { rootMargin: '-38% 0px -55% 0px' })
    document.querySelectorAll('main > section').forEach(section => observer.observe(section))
    return () => observer.disconnect()
  }, [])
  return <div id="top" className={project.slug}>
    <header className="masthead">
      <a href="#top" className="brand" aria-label={project.name}>{brand ?? project.name}</a>
      <nav aria-label="Main">
        {projects.filter(p => p !== project).map(p => <a key={p.slug} href={`/${p.slug}/`}>{p.name}</a>)}
        <a href={project.docs}>Docs <Icon name="external" size={13} /></a>
        <a href={project.repository} aria-label="GitHub"><Icon name="github" size={20} /></a>
      </nav>
    </header>
    <nav className="index" aria-label="Features" data-visible={!!active}>
      {chapters.map(({ id, label }, i) =>
        <a key={id} href={`#${id}`} aria-current={active === id ? 'location' : undefined}>
          <span>{label}</span>{String(i + 1).padStart(2, '0')}
        </a>)}
    </nav>
    <main>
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
      <a href="https://github.com/nulz-org">nulz</a>
      <a href={project.license}>License</a>
      <a href="#top">Back to top</a>
    </footer>
  </div>
}
