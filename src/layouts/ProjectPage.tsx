import { useEffect, useState, type ReactNode, type RefObject } from 'react'
import { Icon } from '../components/Icon'
import { ProjectMenu } from '../components/ProjectMenu'
import { home, organization, type Project } from '../projects'
import styles from './ProjectPage.module.css'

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
  chapters: Chapter[]
  rootRef?: RefObject<HTMLDivElement | null>
  reelRef?: RefObject<HTMLDivElement | null>
}

export function ProjectPage({
  project,
  brand,
  backdrop,
  children,
  preview,
  chapters,
  rootRef,
  reelRef,
}: Props) {
  const [active, setActive] = useState('')
  useEffect(() => {
    const reel = reelRef?.current ?? null
    const scope = reel ?? document
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id)
        }
      },
      { root: reel, rootMargin: '-38% 0px -55% 0px' },
    )
    scope.querySelectorAll('main > section').forEach(section => observer.observe(section))
    return () => observer.disconnect()
  }, [reelRef])
  return (
    <div className={styles.root} data-theme={project.slug} ref={rootRef}>
      {backdrop}
      <header className={styles.masthead}>
        <i className={styles.scrollProgress} data-scroll-progress aria-hidden="true" />
        <a href="#top" className={styles.brand} aria-label={project.name}>
          {brand ?? project.name}
        </a>
        <nav aria-label="Main">
          {project.docs && (
            <a href={project.docs} target="_blank" rel="noopener noreferrer">
              Docs <Icon name="external" size={13} />
            </a>
          )}
          <a href={`/support/?from=${project.slug}`}>Donate</a>
          <ProjectMenu current={project.slug} surface="studio" />
          <a
            href={project.repository ?? organization}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
          >
            <Icon name="github" size={20} />
          </a>
        </nav>
      </header>
      <nav className={styles.index} aria-label="Features" data-visible={!!active}>
        {chapters.map(({ id, label }, i) => (
          <a key={id} href={`#${id}`} aria-current={active === id ? 'location' : undefined}>
            <span>{label}</span>
            {String(i + 1).padStart(2, '0')}
          </a>
        ))}
      </nav>
      <div className={styles.reel} tabIndex={-1} ref={reelRef}>
        <main id="top">
          <section className={styles.hero} data-section="hero">
            {children}
          </section>
          {preview && (
            <section
              id="workspace"
              className={styles.workspace}
              aria-label={`${project.name} preview`}
            >
              {preview}
            </section>
          )}
          {chapters.map(({ id, label, title, description, demo }, i) => (
            <section
              key={id}
              id={id}
              className={styles.chapter}
              data-chapter={id}
              aria-labelledby={`${id}-heading`}
            >
              <div className={styles.intro}>
                <div className={styles.kicker}>
                  <b>{String(i + 1).padStart(2, '0')}</b>
                  {label}
                </div>
                <h2 id={`${id}-heading`}>{title}</h2>
                <p className={styles.description}>{description}</p>
              </div>
              {demo}
            </section>
          ))}
        </main>
        <footer className={styles.footer}>
          <a href={home}>nulz</a>
          <a href={`/support/?from=${project.slug}`}>Donate</a>
          {project.license && (
            <a href={project.license} target="_blank" rel="noopener noreferrer">
              License
            </a>
          )}
          <a href="#top">Back to top</a>
        </footer>
      </div>
    </div>
  )
}
