import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { fetchLatestRelease, repository, type ReleaseInfo } from './product'
import styles from './Download.module.css'

export function Download() {
  const ref = useRef<HTMLDetailsElement>(null)
  const packagesRef = useRef<HTMLDivElement>(null)
  const [release, setRelease] = useState<ReleaseInfo>()
  useEffect(() => {
    let active = true
    fetchLatestRelease().then(latest => {
      if (active && latest) setRelease(latest)
    })
    return () => {
      active = false
    }
  }, [])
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
    const detach = () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
    const onToggle = () => {
      if (menu.open) {
        document.addEventListener('pointerdown', outside)
        document.addEventListener('focusin', outside)
        document.addEventListener('keydown', escape)
        const panel = packagesRef.current
        if (panel && panel.getBoundingClientRect().bottom > window.innerHeight - 16) {
          panel.scrollIntoView({ block: 'nearest' })
        }
      } else {
        detach()
      }
    }
    menu.addEventListener('toggle', onToggle)
    if (menu.open) onToggle()
    return () => {
      menu.removeEventListener('toggle', onToggle)
      detach()
    }
  }, [])

  return (
    <details className={styles.download} ref={ref}>
      <summary>
        <Icon name="download" size={18} /> Download Studio
        {release && <span>v{release.version}</span>}
        <Icon name="down" />
      </summary>
      <div className={styles.packages} ref={packagesRef}>
        {release?.downloads.map(({ platform, arch, file, url }) => (
          <a key={platform} href={url}>
            <strong>{platform}</strong>
            {arch}
            <span>{file}</span>
            <Icon name="download" />
          </a>
        ))}
        <div>
          <a href={`${repository}/releases`} target="_blank" rel="noopener noreferrer">
            All releases <Icon name="external" size={13} />
          </a>
        </div>
      </div>
    </details>
  )
}
