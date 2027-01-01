import { trackEvent } from '../../analytics'
import { repository } from './product'

const releasesApi = 'https://api.github.com/repos/nulz-org/studio/releases?per_page=5'
const releaseDownloadPrefix = `${repository}/releases/download/`
const versionPattern = /^[0-9][0-9A-Za-z.-]*$/
const fetchTimeoutMs = 10_000

export const RELEASE_CACHE_KEY = 'nulz:studio:latest-release:v1'
export const RELEASE_CACHE_TTL_MS = 5 * 60 * 1000
export const RELEASE_STALE_MAX_AGE_MS = 60 * 60 * 1000
export const RELEASE_COOLDOWN_MIN_MS = 60 * 1000
export const RELEASE_COOLDOWN_MAX_MS = 30 * 60 * 1000

export interface DownloadAsset {
  platform: string
  arch: string
  url: string
}

export interface ReleaseInfo {
  version: string
  downloads: DownloadAsset[]
}

export type ReleaseFallbackReason =
  'rate_limited' | 'http_error' | 'timeout' | 'network_error' | 'invalid_payload'

export type ReleaseFallbackSource = 'cache' | 'releases_page'

export type CachedReleaseState =
  | { status: 'hit'; release: ReleaseInfo }
  | { status: 'cooldown'; release?: ReleaseInfo }
  | { status: 'miss' }

export interface FetchLatestReleaseOptions {
  timeoutMs?: number
  now?: () => number
}

interface CachedRelease {
  release: ReleaseInfo
  fetchedAt: number
}

interface StoredCachePayload {
  version?: unknown
  fetchedAt?: unknown
  retryAt?: unknown
}

interface ReleaseState {
  cached?: CachedRelease
  retryAt?: number
}

function releaseFromVersion(version: string): ReleaseInfo {
  const tag = `v${version}`
  return {
    version,
    downloads: [
      {
        platform: 'macOS',
        arch: 'Apple silicon',
        url: `${releaseDownloadPrefix}${tag}/nulz-${tag}-macos-arm64.zip`,
      },
      {
        platform: 'Windows',
        arch: 'x64',
        url: `${releaseDownloadPrefix}${tag}/nulz-${tag}-windows-x64-setup.exe`,
      },
    ],
  }
}

function cloneRelease(release: ReleaseInfo): ReleaseInfo {
  return {
    version: release.version,
    downloads: release.downloads.map(asset => ({ ...asset })),
  }
}

let memoryCache: CachedRelease | undefined
let memoryRetryAt: number | undefined

export function downloadOptions(downloads: DownloadAsset[], userAgent: string) {
  const options = [...downloads, { platform: 'Linux' }]
  if (/Android|iPhone|iPad|Mobile|CrOS/i.test(userAgent)) return options
  const preferred = /Windows/i.test(userAgent)
    ? 'Windows'
    : /Linux/i.test(userAgent)
      ? 'Linux'
      : 'macOS'
  return options.sort((a, b) => Number(b.platform === preferred) - Number(a.platform === preferred))
}

interface GitHubAsset {
  name?: string
  browser_download_url?: string
}

interface GitHubRelease {
  draft?: boolean
  tag_name?: string
  assets?: GitHubAsset[]
}

// Match the packages produced by Studio's release workflow, including their architecture.
function installer(assets: GitHubAsset[], tag: string, suffix: string) {
  const name = `nulz-${tag}-${suffix}`
  const url = `${releaseDownloadPrefix}${tag}/${name}`
  return assets.some(asset => asset?.name === name && asset.browser_download_url === url)
    ? url
    : undefined
}

export function parseRelease(releases: unknown): ReleaseInfo | undefined {
  if (!Array.isArray(releases)) return
  for (const item of releases as GitHubRelease[]) {
    if (!item || item.draft || typeof item.tag_name !== 'string' || !Array.isArray(item.assets))
      continue
    const tag = item.tag_name
    if (!tag.startsWith('v')) continue
    const version = tag.slice(1)
    if (!versionPattern.test(version)) continue
    const mac = installer(item.assets, tag, 'macos-arm64.zip')
    const win = installer(item.assets, tag, 'windows-x64-setup.exe')
    if (!mac || !win) continue
    return releaseFromVersion(version)
  }
}

function getStorage(): Storage | undefined {
  if (typeof window === 'undefined') return undefined
  try {
    const storage = window.localStorage
    if (storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function') {
      return storage
    }
  } catch {
    // Ignore restricted storage access in private browsing or embedded WebViews.
  }
  return undefined
}

function isCacheFresh(entry: CachedRelease, now: number): boolean {
  const age = now - entry.fetchedAt
  return age >= 0 && age < RELEASE_CACHE_TTL_MS
}

function isStaleUsable(entry: CachedRelease, now: number): boolean {
  const age = now - entry.fetchedAt
  return age >= 0 && age < RELEASE_STALE_MAX_AGE_MS
}

function isCooldownActive(retryAt: number | undefined, now: number): boolean {
  if (retryAt === undefined || !Number.isFinite(retryAt)) return false
  const remaining = retryAt - now
  return remaining > 0 && remaining <= RELEASE_COOLDOWN_MAX_MS
}

function readStorageState(): ReleaseState {
  const storage = getStorage()
  if (!storage) return {}
  try {
    const raw = storage.getItem(RELEASE_CACHE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as StoredCachePayload
    if (!parsed || typeof parsed !== 'object') return {}

    let cached: CachedRelease | undefined
    if (
      typeof parsed.version === 'string' &&
      versionPattern.test(parsed.version) &&
      typeof parsed.fetchedAt === 'number' &&
      Number.isFinite(parsed.fetchedAt) &&
      parsed.fetchedAt > 0
    ) {
      cached = {
        release: releaseFromVersion(parsed.version),
        fetchedAt: parsed.fetchedAt,
      }
    }

    const retryAt =
      typeof parsed.retryAt === 'number' && Number.isFinite(parsed.retryAt) && parsed.retryAt > 0
        ? parsed.retryAt
        : undefined

    return { cached, retryAt }
  } catch {
    return {}
  }
}

function readReleaseState(now: number): ReleaseState {
  const stored = readStorageState()

  let cached = memoryCache
  let replacedFromStorage = false
  if (!cached) {
    if (stored.cached) {
      memoryCache = stored.cached
      cached = stored.cached
      replacedFromStorage = true
    }
  } else if (stored.cached) {
    const storedFuture = stored.cached.fetchedAt > now
    const memoryFuture = cached.fetchedAt > now
    if (!storedFuture && (memoryFuture || stored.cached.fetchedAt > cached.fetchedAt)) {
      memoryCache = stored.cached
      cached = stored.cached
      replacedFromStorage = true
    }
  }

  if (replacedFromStorage && stored.retryAt === undefined) {
    memoryRetryAt = undefined
  }

  let retryAt = isCooldownActive(memoryRetryAt, now) ? memoryRetryAt : undefined
  if (retryAt === undefined) memoryRetryAt = undefined

  const storedRetryAt = isCooldownActive(stored.retryAt, now) ? stored.retryAt : undefined
  if (storedRetryAt !== undefined && (retryAt === undefined || storedRetryAt > retryAt)) {
    retryAt = storedRetryAt
    memoryRetryAt = storedRetryAt
  }

  return { cached, retryAt }
}

function persistState(cached: CachedRelease | undefined, retryAt: number | undefined): void {
  const storage = getStorage()
  if (!storage) return
  const payload: Record<string, string | number> = {}
  if (cached) {
    payload.version = cached.release.version
    payload.fetchedAt = cached.fetchedAt
  }
  if (retryAt !== undefined) {
    payload.retryAt = retryAt
  }
  try {
    if (Object.keys(payload).length === 0) {
      storage.removeItem?.(RELEASE_CACHE_KEY)
    } else {
      storage.setItem(RELEASE_CACHE_KEY, JSON.stringify(payload))
    }
  } catch {
    // Ignore storage quota or privacy restrictions.
  }
}

function writeCachedRelease(release: ReleaseInfo, fetchedAt: number): void {
  const entry: CachedRelease = {
    release: cloneRelease(release),
    fetchedAt,
  }
  memoryCache = entry
  memoryRetryAt = undefined
  persistState(entry, undefined)
}

function writeCooldown(retryAt: number, cached: CachedRelease | undefined): void {
  memoryRetryAt = retryAt
  persistState(cached, retryAt)
}

export function getCachedReleaseState(now = Date.now()): CachedReleaseState {
  const { cached, retryAt } = readReleaseState(now)
  if (cached && isCacheFresh(cached, now)) {
    return { status: 'hit', release: cloneRelease(cached.release) }
  }
  if (isCooldownActive(retryAt, now)) {
    return {
      status: 'cooldown',
      release: cached && isStaleUsable(cached, now) ? cloneRelease(cached.release) : undefined,
    }
  }
  return { status: 'miss' }
}

export function clearReleaseCache(options?: { memoryOnly?: boolean }): void {
  memoryCache = undefined
  memoryRetryAt = undefined
  if (options?.memoryOnly) return
  const storage = getStorage()
  if (!storage) return
  try {
    storage.removeItem?.(RELEASE_CACHE_KEY)
  } catch {
    // Ignore storage restrictions.
  }
}

interface LinkedAbort {
  signal: AbortSignal
  didTimeout: () => boolean
  cleanup: () => void
}

// Manual AbortController + setTimeout avoids AbortSignal.any() and AbortSignal.timeout(),
// keeping release fetches working on Safari < 17.4 and older embedded WebViews.
function createFetchSignal(parent: AbortSignal | undefined, timeoutMs: number): LinkedAbort {
  const controller = new AbortController()
  let timedOut = false
  const onParentAbort = () => {
    controller.abort(parent?.reason)
  }

  if (parent?.aborted) {
    controller.abort(parent.reason)
  } else if (parent) {
    parent.addEventListener('abort', onParentAbort, { once: true })
  }

  const timer = parent?.aborted
    ? undefined
    : setTimeout(() => {
        timedOut = true
        controller.abort()
      }, timeoutMs)

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      if (timer !== undefined) clearTimeout(timer)
      if (parent) parent.removeEventListener('abort', onParentAbort)
    },
  }
}

function isRateLimitedResponse(response: Response): boolean {
  if (response.status === 429) return true
  if (response.status !== 403) return false
  const remaining = response.headers?.get?.('x-ratelimit-remaining')
  if (remaining === '0') return true
  const retryAfter = response.headers?.get?.('retry-after')
  return Boolean(retryAfter)
}

function computeCooldownMs(
  reason: ReleaseFallbackReason,
  response: Response | undefined,
  now: number,
): number {
  if (reason !== 'rate_limited' || !response) return RELEASE_COOLDOWN_MIN_MS
  const clamp = (ms: number) =>
    Math.min(RELEASE_COOLDOWN_MAX_MS, Math.max(RELEASE_COOLDOWN_MIN_MS, ms))
  const retryAfter = response.headers?.get?.('retry-after')?.trim()
  if (retryAfter) {
    if (/^\d+$/.test(retryAfter)) {
      return clamp(Number(retryAfter) * 1000)
    }
    const parsedDate = Date.parse(retryAfter)
    if (Number.isFinite(parsedDate)) {
      return clamp(parsedDate - now)
    }
  }
  const reset = response.headers?.get?.('x-ratelimit-reset')?.trim()
  if (reset && /^\d+$/.test(reset)) {
    return clamp(Number(reset) * 1000 - now)
  }
  return RELEASE_COOLDOWN_MIN_MS
}

function fallbackWithTelemetry(
  reason: ReleaseFallbackReason,
  response: Response | undefined,
  cached: CachedRelease | undefined,
  now: number,
): ReleaseInfo | undefined {
  const reusable = cached && isStaleUsable(cached, now) ? cached : undefined
  writeCooldown(now + computeCooldownMs(reason, response, now), reusable)
  const release = reusable ? cloneRelease(reusable.release) : undefined
  const fallback: ReleaseFallbackSource = release ? 'cache' : 'releases_page'
  trackEvent('studio_release_fetch_fallback', {
    reason,
    fallback,
    http_status: response?.status,
    version: release?.version,
  })
  return release
}

export async function fetchLatestRelease(
  signal?: AbortSignal,
  options?: FetchLatestReleaseOptions,
): Promise<ReleaseInfo | undefined> {
  if (signal?.aborted) return undefined

  const nowFn = options?.now ?? Date.now
  const now = nowFn()
  const { cached, retryAt } = readReleaseState(now)
  if (cached && isCacheFresh(cached, now)) {
    return cloneRelease(cached.release)
  }
  if (isCooldownActive(retryAt, now)) {
    return cached && isStaleUsable(cached, now) ? cloneRelease(cached.release) : undefined
  }

  const timeoutMs = options?.timeoutMs ?? fetchTimeoutMs
  const linked = createFetchSignal(signal, timeoutMs)
  try {
    const response = await fetch(releasesApi, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'default',
      signal: linked.signal,
    })
    if (signal?.aborted) return undefined

    if (!response.ok) {
      return fallbackWithTelemetry(
        isRateLimitedResponse(response) ? 'rate_limited' : 'http_error',
        response,
        cached,
        nowFn(),
      )
    }

    let payload: unknown
    try {
      payload = await response.json()
    } catch {
      if (signal?.aborted) return undefined
      const timedOut = linked.didTimeout()
      return fallbackWithTelemetry(
        timedOut ? 'timeout' : 'invalid_payload',
        timedOut ? undefined : response,
        cached,
        nowFn(),
      )
    }
    if (signal?.aborted) return undefined

    const parsed = parseRelease(payload)
    if (parsed) {
      writeCachedRelease(parsed, nowFn())
      return cloneRelease(parsed)
    }
    return fallbackWithTelemetry('invalid_payload', response, cached, nowFn())
  } catch {
    if (signal?.aborted) return undefined
    return fallbackWithTelemetry(
      linked.didTimeout() ? 'timeout' : 'network_error',
      undefined,
      cached,
      nowFn(),
    )
  } finally {
    linked.cleanup()
  }
}
