/**
 * Default Google Tag Manager / GA4 container ID.
 * Can be overridden at build time via `VITE_GA_MEASUREMENT_ID`.
 */
export const DEFAULT_GA_MEASUREMENT_ID = 'GTM-PSX52559'

/**
 * Production hostnames allowed to load GTM/GA4 and emit analytics events.
 * Local dev/preview servers, LAN IPs, forks, and file:// URLs are excluded at runtime.
 */
export const ANALYTICS_ALLOWED_HOSTS: readonly string[] = ['nulz.org', 'www.nulz.org']

const MEASUREMENT_ID_PATTERN = /^(?:G|GTM)-[A-Z0-9]{6,20}$/i
const DISABLED_VALUES = new Set(['off', 'false', '0', 'none', 'disabled'])

export type AnalyticsParams = Record<string, string | number | boolean | undefined>

type GtagFn = (command: 'event', name: string, params?: Record<string, unknown>) => void

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown> | IArguments>
    gtag?: GtagFn
  }
}

export function isAnalyticsHost(hostname: string | undefined, protocol?: string): boolean {
  const host = (hostname ?? '').trim().toLowerCase()
  if (!ANALYTICS_ALLOWED_HOSTS.includes(host)) return false
  if (protocol !== undefined && protocol.toLowerCase() !== 'https:') return false
  return true
}

export function normalizeMeasurementId(raw: string | undefined): string | undefined {
  const value = (raw ?? '').trim()
  if (!value || !MEASUREMENT_ID_PATTERN.test(value)) return undefined
  return value.toUpperCase()
}

export function resolveMeasurementId(envId?: string): string | undefined {
  if (envId !== undefined) {
    const trimmed = envId.trim()
    if (trimmed && DISABLED_VALUES.has(trimmed.toLowerCase())) return undefined
    const normalized = normalizeMeasurementId(trimmed)
    if (normalized) return normalized
  }
  return normalizeMeasurementId(DEFAULT_GA_MEASUREMENT_ID)
}

export function buildGtagHeadTags(measurementId: string): Array<{
  tag: 'script'
  attrs?: Record<string, string | boolean>
  children?: string
  injectTo: 'head'
}> {
  const normalized = normalizeMeasurementId(measurementId)
  if (!normalized) return []
  const allowedHosts = JSON.stringify(ANALYTICS_ALLOWED_HOSTS)
  const isGtm = normalized.startsWith('GTM-')
  const scriptBase = isGtm
    ? 'https://www.googletagmanager.com/gtm.js?id='
    : 'https://www.googletagmanager.com/gtag/js?id='
  const initBody = isGtm
    ? `w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});` +
      `w.gtag=w.gtag||function(){w[l].push(arguments);};` +
      `w.gtag('js',new Date());`
    : `w.gtag=w.gtag||function(){w[l].push(arguments);};` +
      `w.gtag('js',new Date());` +
      `w.gtag('config',i);`

  return [
    {
      tag: 'script',
      children:
        `(function(w,d,s,l,i,a){` +
        `var loc=w.location;` +
        `var h=loc&&loc.hostname?String(loc.hostname).toLowerCase():'';` +
        `if(a.indexOf(h)===-1||!loc||loc.protocol!=='https:')return;` +
        `w[l]=w[l]||[];` +
        initBody +
        `var j=d.createElement(s);j.async=true;j.src='${scriptBase}'+i;` +
        `var f=d.getElementsByTagName(s)[0];` +
        `if(f&&f.parentNode)f.parentNode.insertBefore(j,f);` +
        `else if(d.head)d.head.appendChild(j);` +
        `})(window,document,'script','dataLayer','${normalized}',${allowedHosts});`,
      injectTo: 'head',
    },
  ]
}

export function trackEvent(name: string, params?: AnalyticsParams): void {
  if (typeof window === 'undefined') return
  if (!isAnalyticsHost(window.location?.hostname, window.location?.protocol)) return
  const clean: Record<string, string | number | boolean> = {}
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) clean[key] = value
    }
  }
  try {
    if (typeof window.gtag === 'function') {
      window.gtag('event', name, Object.keys(clean).length > 0 ? clean : undefined)
    } else if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push({ event: name, ...clean })
    }
  } catch {
    // Analytics must never interrupt user navigation.
  }
}
