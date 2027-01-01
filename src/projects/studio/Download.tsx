import { useEffect, useRef, useState } from 'react'
import { trackEvent } from '../../analytics'
import { Icon } from '../../components/Icon'
import { repository } from './product'
import {
  downloadOptions,
  fetchLatestRelease,
  getCachedReleaseState,
  type ReleaseInfo,
} from './releases'
import styles from './Download.module.css'

export function Download() {
  const ref = useRef<HTMLDetailsElement>(null)
  const packagesRef = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'error' | ReleaseInfo>('idle')
  const release = typeof state === 'object' ? state : undefined

  useEffect(() => {
    const menu = ref.current!
    let session: AbortController | undefined
    const outside = (e: Event) => {
      if (!menu.contains(e.target as Node)) menu.open = false
    }
    const escape = (e: KeyboardEvent) => {
      if (menu.open && e.key === 'Escape') {
        menu.open = false
        menu.querySelector('summary')!.focus()
      }
    }
    const onToggle = () => {
      session?.abort()
      if (!menu.open) {
        setState('idle')
        return
      }
      trackEvent('studio_download_menu_open')
      session = new AbortController()
      const { signal } = session
      document.addEventListener('pointerdown', outside, { signal })
      document.addEventListener('focusin', outside, { signal })
      document.addEventListener('keydown', escape, { signal })
      const cached = getCachedReleaseState()
      if (cached.status === 'hit') {
        setState(cached.release)
        return
      }
      if (cached.status === 'cooldown') {
        setState(cached.release ?? 'error')
        return
      }
      setState('loading')
      fetchLatestRelease(signal).then(latest => {
        if (!signal.aborted) setState(latest ?? 'error')
      })
    }
    menu.addEventListener('toggle', onToggle)
    if (menu.open) onToggle()
    return () => {
      session?.abort()
      menu.removeEventListener('toggle', onToggle)
    }
  }, [])

  useEffect(() => {
    const panel = packagesRef.current
    if (
      state !== 'idle' &&
      panel &&
      panel.getBoundingClientRect().bottom > window.innerHeight - 16
    ) {
      panel.scrollIntoView({ block: 'nearest' })
    }
  }, [state])

  const trackDownload = (option: { platform: string; arch: string; url: string }) => {
    if (!release) return
    trackEvent('studio_download', {
      platform: option.platform,
      arch: option.arch,
      version: release.version,
      file: option.url.split('/').pop(),
    })
  }

  const trackReleases = () => {
    trackEvent('studio_releases_click', { version: release?.version })
  }

  return (
    <details className={styles.download} ref={ref}>
      <summary>
        <Icon name="download" size={18} /> Download Studio
        <Icon name="down" />
      </summary>
      <div className={styles.packages} ref={packagesRef}>
        {state === 'loading' && (
          <div className={styles.skeleton} role="status" aria-label="Loading downloads">
            <i />
            <i />
            <i />
          </div>
        )}
        {state === 'error' && (
          <div className={styles.status} role="status">
            <strong>Latest version unknown</strong>
            <span className={styles.statusNote}>
              Download the latest build directly from GitHub Releases.
            </span>
            <a
              href={`${repository}/releases`}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.statusAction}
              onClick={trackReleases}
              onAuxClick={event => {
                if (event.button === 1) trackReleases()
              }}
            >
              Open GitHub Releases <Icon name="external" size={13} />
            </a>
          </div>
        )}
        {release &&
          downloadOptions(release.downloads, navigator.userAgent).map(option =>
            'url' in option ? (
              <a
                key={option.platform}
                href={option.url}
                onClick={() => trackDownload(option)}
                onAuxClick={event => {
                  if (event.button === 1) trackDownload(option)
                }}
              >
                <strong>{option.platform}</strong>
                {option.arch}
                <Icon name="download" />
              </a>
            ) : (
              <div key={option.platform} className={styles.upcoming}>
                <strong>{option.platform}</strong>
                Coming soon
              </div>
            ),
          )}
        {state !== 'error' && (
          <div className={styles.footer}>
            {release && <strong>v{release.version}</strong>}
            <a
              href={`${repository}/releases`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={trackReleases}
              onAuxClick={event => {
                if (event.button === 1) trackReleases()
              }}
            >
              All releases <Icon name="external" size={13} />
            </a>
          </div>
        )}
      </div>
    </details>
  )
}
