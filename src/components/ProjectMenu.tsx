import { useEffect, useRef, useState } from 'react'
import { home, projects } from '../projects'
import { Icon } from './Icon'

interface Props {
  current?: string | null
}

export function ProjectMenu({ current }: Props) {
  const ref = useRef<HTMLDetailsElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const close = () => {
      if (ref.current) ref.current.open = false
    }
    const outside = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) close()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close()
        ref.current?.querySelector('summary')?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', key)
    }
  }, [open])

  return <details ref={ref} className="project-menu" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>Projects <Icon name="down" size={12} /></summary>
    <div className="project-dropdown" role="region" aria-label="Projects">
      <a href={home} aria-current={current === undefined ? 'page' : undefined}>All</a>
      {projects.map(project =>
        <a key={project.slug} href={`/${project.slug}/`} aria-current={current === project.slug ? 'page' : undefined}>
          {project.slug}
        </a>)}
    </div>
  </details>
}
