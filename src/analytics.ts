/**
 * Default Google Tag Manager / GA4 container ID.
 * Can be overridden at build time via `VITE_GA_MEASUREMENT_ID`.
 */
export const DEFAULT_GA_MEASUREMENT_ID = 'GTM-PSX52559'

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
  if (normalized.startsWith('GTM-')) {
    return [
      {
        tag: 'script',
        children:
          `window.dataLayer = window.dataLayer || [];\n` +
          `window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });\n` +
          `function gtag(){dataLayer.push(arguments);}\n` +
          `gtag('js', new Date());`,
        injectTo: 'head',
      },
      {
        tag: 'script',
        attrs: {
          async: true,
          src: `https://www.googletagmanager.com/gtm.js?id=${normalized}`,
        },
        injectTo: 'head',
      },
    ]
  }
  return [
    {
      tag: 'script',
      attrs: {
        async: true,
        src: `https://www.googletagmanager.com/gtag/js?id=${normalized}`,
      },
      injectTo: 'head',
    },
    {
      tag: 'script',
      children:
        `window.dataLayer = window.dataLayer || [];\n` +
        `function gtag(){dataLayer.push(arguments);}\n` +
        `gtag('js', new Date());\n` +
        `gtag('config', '${normalized}');`,
      injectTo: 'head',
    },
  ]
}

export function trackEvent(name: string, params?: AnalyticsParams): void {
  if (typeof window === 'undefined') return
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
