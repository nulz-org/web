import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { trackEvent } from '../analytics'
import { Icon } from '../components/Icon'
import { ProjectMenu } from '../components/ProjectMenu'
import shellStyles from '../layouts/SiteShell.module.css'
import { home, organization, site } from '../projects'
import { CryptoLogo, ProviderLogo } from '../support/BrandIcons'
import {
  cryptoAddresses,
  detectBrowserSupportRegion,
  orderedRails,
  parseSupportSource,
  supportPath,
  type CryptoAddress,
  type SupportProvider,
  type SupportRegion,
} from '../support/config'
import { qrSvgPath } from '../support/qr'
import styles from './Support.module.css'

const noopSubscribe = () => () => {}
const getServerRegion = (): SupportRegion => 'global'
const getServerSource = (): string | undefined => undefined
const getBrowserSource = () =>
  typeof window === 'undefined' ? undefined : parseSupportSource(window.location.search)

const QR_BY_ID = Object.fromEntries(
  cryptoAddresses.map(item => [item.id, qrSvgPath(item.qrPayload)]),
) as Record<CryptoAddress['id'], { size: number; path: string }>

async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall through to textarea fallback.
    }
  }
  if (typeof document === 'undefined') return false
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.append(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  } catch {
    return false
  }
}

export default function Support() {
  const activeRegion = useSyncExternalStore(
    noopSubscribe,
    detectBrowserSupportRegion,
    getServerRegion,
  )
  const source = useSyncExternalStore(noopSubscribe, getBrowserSource, getServerSource)
  const [copiedId, setCopiedId] = useState<CryptoAddress['id'] | null>(null)
  const [openQrId, setOpenQrId] = useState<CryptoAddress['id'] | null>(null)
  const copyTimerRef = useRef<number | null>(null)
  const qrTriggerRef = useRef<HTMLButtonElement | null>(null)
  const qrDialogRef = useRef<HTMLDivElement | null>(null)
  const qrCloseRef = useRef<HTMLButtonElement | null>(null)

  const rails = orderedRails(activeRegion)

  const activeQrItem = openQrId
    ? (cryptoAddresses.find(item => item.id === openQrId) ?? null)
    : null

  useEffect(() => {
    trackEvent('support_view', {
      detected_region: activeRegion,
      source,
    })
  }, [activeRegion, source])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!openQrId) return
    qrCloseRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpenQrId(null)
        return
      }
      if (event.key === 'Tab') {
        const dialog = qrDialogRef.current
        if (!dialog) return
        const focusable = Array.from(
          dialog.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
          ),
        )
        if (focusable.length === 0) {
          event.preventDefault()
          return
        }
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        const active = document.activeElement
        if (event.shiftKey) {
          if (active === first || !dialog.contains(active)) {
            event.preventDefault()
            last.focus()
          }
        } else if (active === last || !dialog.contains(active)) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
      const trigger = qrTriggerRef.current
      if (trigger?.isConnected) trigger.focus()
    }
  }, [openQrId])

  const trackProviderClick = (
    provider: SupportProvider,
    kind: 'one_time' | 'monthly',
    rail: SupportRegion,
  ) => {
    trackEvent('support_click', {
      provider,
      kind,
      rail,
      active_region: activeRegion,
      source,
    })
  }

  const handleCopy = async (item: CryptoAddress) => {
    const ok = await copyText(item.address)
    if (!ok) return
    setCopiedId(item.id)
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 2000)
    trackEvent('support_crypto_copy', {
      network: item.id,
      active_region: activeRegion,
      source,
    })
  }

  const handleToggleQr = (item: CryptoAddress, trigger: HTMLButtonElement) => {
    const next = openQrId === item.id ? null : item.id
    if (next) qrTriggerRef.current = trigger
    setOpenQrId(next)
    if (next) {
      trackEvent('support_crypto_qr', {
        network: item.id,
        active_region: activeRegion,
        source,
      })
    }
  }

  return (
    <div className={shellStyles.shell}>
      <header className={shellStyles.header}>
        <a className={shellStyles.logo} href={home} aria-label={site.name}>
          <img src={site.logo} alt={site.name} width="684" height="141" />
        </a>
        <nav aria-label="Main">
          <a href="/timeline/" className={shellStyles.timelineLink}>
            <svg
              className={shellStyles.timelineGlyph}
              viewBox="0 0 14 11"
              width="14"
              height="11"
              aria-hidden="true"
              shapeRendering="crispEdges"
            >
              <defs>
                <clipPath id="tl-wf-clip-support">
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
              <g clipPath="url(#tl-wf-clip-support)">
                <rect className={shellStyles.wfFallA} x="12" y="0" width="2" height="3" />
                <rect className={shellStyles.wfFallB} x="8" y="2" width="2" height="3" />
                <rect className={shellStyles.wfFallC} x="4" y="4" width="2" height="3" />
                <rect className={shellStyles.wfFallD} x="0" y="6" width="2" height="2" />
              </g>
            </svg>
            <span className={shellStyles.timelineText}>
              T<span className={shellStyles.heatCharA}>i</span>mel
              <span className={shellStyles.heatCharB}>i</span>ne
            </span>
          </a>
          <a href={supportPath} aria-current="page" className={shellStyles.activeNavLink}>
            Donate
          </a>
          <ProjectMenu current={null} />
          <a href={organization} target="_blank" rel="noopener noreferrer" aria-label="GitHub">
            <Icon name="github" size={19} />
          </a>
        </nav>
      </header>

      <main className={styles.main}>
        <section className={styles.intro}>
          <h1 className={styles.title}>Support the project</h1>
          <p className={styles.lead}>
            Everything in nulz is free and open-source, with no paywalls or license keys. Ongoing
            work requires real bench hardware – donor ECUs, adapters, harnesses – along with AI
            compute, infrastructure, and engineering time. One-time contributions fund this
            directly.
          </p>
        </section>

        <div className={styles.stack}>
          {rails.map((rail, index) => {
            const isPrimary = index === 0
            const hasPair = rail.buttons.length > 1
            return (
              <section
                key={rail.id}
                className={styles.railCard}
                data-primary={isPrimary ? 'true' : undefined}
                data-rail={rail.id}
                aria-labelledby={`rail-${rail.id}`}
              >
                <div className={styles.railInfo}>
                  <h2 id={`rail-${rail.id}`} className={styles.railTitle}>
                    {rail.label}
                  </h2>
                  <p className={styles.railMethods}>{rail.methodsSummary}</p>
                  <p className={styles.railFootnote}>
                    {rail.notePrefix && (
                      <>
                        <span>{rail.notePrefix}</span>
                        <span className={styles.sep}>·</span>
                      </>
                    )}
                    <span>{rail.monthlyPrefix}</span>
                    <a
                      href={rail.monthly.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.monthlyInlineLink}
                      onClick={() => trackProviderClick(rail.monthly.provider, 'monthly', rail.id)}
                      onAuxClick={event => {
                        if (event.button === 1) {
                          trackProviderClick(rail.monthly.provider, 'monthly', rail.id)
                        }
                      }}
                    >
                      {rail.monthly.label}
                      <Icon name="external" size={11} />
                    </a>
                  </p>
                </div>

                <div className={styles.railActions} data-pair={hasPair ? 'true' : undefined}>
                  {rail.buttons.map(btn => (
                    <a
                      key={btn.provider}
                      href={btn.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={btn.ariaLabel}
                      className={isPrimary ? styles.primaryCta : styles.secondaryCta}
                      data-compact={hasPair ? 'true' : undefined}
                      onClick={() => trackProviderClick(btn.provider, 'one_time', rail.id)}
                      onAuxClick={event => {
                        if (event.button === 1) {
                          trackProviderClick(btn.provider, 'one_time', rail.id)
                        }
                      }}
                    >
                      <span className={styles.ctaIdentity}>
                        <span className={styles.logoTile}>
                          <ProviderLogo provider={btn.provider} size={18} />
                        </span>
                        <span>{btn.label}</span>
                      </span>
                      <Icon name="external" size={14} />
                    </a>
                  ))}
                </div>
              </section>
            )
          })}

          <section className={styles.cryptoCard} aria-labelledby="crypto-heading">
            <div className={styles.railHeader}>
              <h2 id="crypto-heading" className={styles.railTitle}>
                Crypto
              </h2>
              <p className={styles.railMethods}>0% platform fee · one-time transfer · worldwide</p>
            </div>

            <div className={styles.cryptoList}>
              {cryptoAddresses.map(item => {
                const copied = copiedId === item.id
                const qrOpen = openQrId === item.id
                return (
                  <div key={item.id} className={styles.cryptoItem}>
                    <div className={styles.cryptoRow}>
                      <div className={styles.cryptoIdentity}>
                        <span className={styles.cryptoLogoWrap}>
                          <CryptoLogo network={item.id} size={24} />
                        </span>
                        <div className={styles.cryptoMeta}>
                          <span className={styles.cryptoNetwork}>
                            {item.network}
                            <span className={styles.cryptoAssets}>{item.assets}</span>
                          </span>
                          <span className={styles.cryptoNote}>{item.note}</span>
                        </div>
                      </div>

                      <div className={styles.cryptoActions}>
                        {item.walletUri && (
                          <a
                            href={item.walletUri}
                            className={styles.actionButton}
                            aria-label={`Open ${item.network} wallet`}
                            onClick={() =>
                              trackEvent('support_crypto_wallet', {
                                network: item.id,
                                active_region: activeRegion,
                                source,
                              })
                            }
                          >
                            <span>Wallet</span>
                            <Icon name="external" size={12} />
                          </a>
                        )}
                        <button
                          type="button"
                          className={styles.actionButton}
                          data-active={qrOpen ? 'true' : undefined}
                          aria-haspopup="dialog"
                          aria-label={`Show ${item.network} QR code`}
                          onClick={event => handleToggleQr(item, event.currentTarget)}
                        >
                          <Icon name="qr" size={14} />
                          <span>QR</span>
                        </button>
                        <button
                          type="button"
                          className={styles.actionButton}
                          data-copied={copied ? 'true' : undefined}
                          aria-label={`Copy ${item.network} address`}
                          onClick={() => void handleCopy(item)}
                        >
                          <Icon name={copied ? 'check' : 'copy'} size={14} />
                          <span>{copied ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>

                      <code className={styles.cryptoAddress}>{item.address}</code>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      </main>

      {activeQrItem && (
        <div
          className={styles.qrBackdrop}
          onClick={event => {
            if (event.target === event.currentTarget) setOpenQrId(null)
          }}
        >
          <div
            ref={qrDialogRef}
            className={styles.qrDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="qr-dialog-title"
          >
            <div className={styles.qrDialogHeader}>
              <div className={styles.cryptoIdentity}>
                <span className={styles.cryptoLogoWrap}>
                  <CryptoLogo network={activeQrItem.id} size={24} />
                </span>
                <div className={styles.cryptoMeta}>
                  <h3 id="qr-dialog-title" className={styles.cryptoNetwork}>
                    {activeQrItem.network}
                  </h3>
                  <span className={styles.cryptoAssets}>{activeQrItem.assets}</span>
                </div>
              </div>
              <button
                ref={qrCloseRef}
                type="button"
                className={styles.qrClose}
                aria-label="Close QR dialog"
                onClick={() => setOpenQrId(null)}
              >
                <Icon name="close" size={16} />
              </button>
            </div>

            <div className={styles.qrFrame}>
              <svg
                viewBox={`-4 -4 ${QR_BY_ID[activeQrItem.id].size + 8} ${QR_BY_ID[activeQrItem.id].size + 8}`}
                width="224"
                height="224"
                role="img"
                aria-label={`${activeQrItem.network} payment QR code`}
                shapeRendering="crispEdges"
              >
                <rect
                  x="-4"
                  y="-4"
                  width={QR_BY_ID[activeQrItem.id].size + 8}
                  height={QR_BY_ID[activeQrItem.id].size + 8}
                  fill="#f8f9ff"
                />
                <path d={QR_BY_ID[activeQrItem.id].path} fill="#0d0f13" />
              </svg>
            </div>

            <p className={styles.qrDialogNote}>{activeQrItem.note}</p>
            <code className={styles.qrDialogAddress}>{activeQrItem.address}</code>

            <div className={styles.qrDialogActions}>
              <button
                type="button"
                className={styles.actionButton}
                data-copied={copiedId === activeQrItem.id ? 'true' : undefined}
                onClick={() => void handleCopy(activeQrItem)}
              >
                <Icon name={copiedId === activeQrItem.id ? 'check' : 'copy'} size={14} />
                <span>{copiedId === activeQrItem.id ? 'Copied' : 'Copy address'}</span>
              </button>
              {activeQrItem.walletUri && (
                <a
                  href={activeQrItem.walletUri}
                  className={styles.actionButton}
                  onClick={() =>
                    trackEvent('support_crypto_wallet', {
                      network: activeQrItem.id,
                      active_region: activeRegion,
                      source,
                    })
                  }
                >
                  <span>Open wallet</span>
                  <Icon name="external" size={12} />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
