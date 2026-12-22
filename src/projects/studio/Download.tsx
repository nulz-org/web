import { useEffect, useRef } from 'react'
import { Icon } from '../../components/Icon'
import { downloads, repository, version } from './product'

export function Download() {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const menu = ref.current!
    const outside = (e: Event) => {
      if (!menu.contains(e.target as Node)) menu.open = false
    }
    const escape = (e: KeyboardEvent) => {
      if (menu.open && e.key === 'Escape') {
        menu.open = false
        menu.querySelector('summary')!.focus()
      }
    }
    const reveal = () => {
      if (!menu.open) return
      const panel = menu.querySelector('.packages')!
      if (panel.getBoundingClientRect().bottom > window.innerHeight - 16) {
        panel.scrollIntoView({ block: 'nearest' })
      }
    }
    menu.addEventListener('toggle', reveal)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      menu.removeEventListener('toggle', reveal)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [])

  return <details className="download" ref={ref}>
    <summary>
      <Icon name="download" size={18} /> Download Studio <span>v{version}</span>
      <Icon name="down" />
    </summary>
    <div className="packages">
      {downloads.map(({ platform, arch, file, url }) =>
        <a key={platform} href={url}><strong>{platform}</strong>{arch}<span>{file}</span><Icon name="download" /></a>)}
      <div>
        <a href={`${repository}/releases`}>All releases <Icon name="external" size={13} /></a>
      </div>
    </div>
  </details>
}
