export const repository = 'https://github.com/nulz-org/studio'
const releasesApi = 'https://api.github.com/repos/nulz-org/studio/releases?per_page=5'
const releaseDownloadPrefix = `${repository}/releases/download/`

export interface DownloadAsset {
  platform: string
  arch: string
  file: string
  url: string
}

export interface ReleaseInfo {
  version: string
  downloads: DownloadAsset[]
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

export function parseRelease(releases: unknown): ReleaseInfo | undefined {
  if (!Array.isArray(releases)) return
  for (const item of releases as GitHubRelease[]) {
    if (!item || item.draft || typeof item.tag_name !== 'string' || !Array.isArray(item.assets))
      continue
    const tag = item.tag_name.trim().replace(/^v/i, '')
    if (!tag) continue
    const valid = (a: GitHubAsset) =>
      typeof a.name === 'string' &&
      typeof a.browser_download_url === 'string' &&
      a.browser_download_url.startsWith(releaseDownloadPrefix)
    const mac = item.assets.find(a => valid(a) && /macos.*\.zip$/i.test(a.name!))
    const win = item.assets.find(a => valid(a) && /windows.*\.exe$/i.test(a.name!))
    if (!mac || !win) continue
    return {
      version: tag,
      downloads: [
        { platform: 'macOS', arch: 'Apple silicon', file: '.zip', url: mac.browser_download_url! },
        { platform: 'Windows', arch: 'x64', file: '.exe', url: win.browser_download_url! },
      ],
    }
  }
}

const cacheKey = 'nulz:studio-release'
const cacheTtlMs = 10 * 60 * 1000
let pendingRelease: Promise<ReleaseInfo | undefined> | undefined

export function fetchLatestRelease(): Promise<ReleaseInfo | undefined> {
  if (pendingRelease) return pendingRelease
  pendingRelease = (async () => {
    try {
      const cached = sessionStorage.getItem(cacheKey)
      if (cached) {
        const parsed = JSON.parse(cached) as { at?: number; release?: ReleaseInfo }
        if (
          parsed.at &&
          Date.now() - parsed.at < cacheTtlMs &&
          parsed.release?.version &&
          parsed.release.downloads?.length
        ) {
          return parsed.release
        }
      }
    } catch {
      // Ignore storage errors (private mode / SSR).
    }
    try {
      const response = await fetch(releasesApi, {
        headers: { Accept: 'application/vnd.github+json' },
      })
      if (!response.ok) return
      const release = parseRelease(await response.json())
      if (release) {
        try {
          sessionStorage.setItem(cacheKey, JSON.stringify({ at: Date.now(), release }))
        } catch {
          // Ignore storage quota / disabled storage.
        }
      }
      return release
    } catch {
      return
    }
  })()
  return pendingRelease
}

export const studio = {
  slug: 'studio',
  name: 'nulz studio',
  summary:
    'Record and replay ECU telemetry, compare ROM maps, and flash supported control units in one desktop app for macOS and Windows.',
  title: 'nulz studio · Free ECU tuning, flashing & telemetry app',
  description:
    'Free, extensible desktop app for editing ECU calibrations, live tuning, flashing ECUs, and recording and exploring CAN/UDS logs on macOS and Windows.',
  icon: '/studio.svg',
  favicon32: '/icons/studio-favicon-32.png',
  appleIcon: '/icons/studio-apple-touch-icon.png',
  ogImage: '/og/studio.png',
  ogImageAlt:
    'nulz studio – free, extensible, universal tool for editing calibrations, flashing ECUs, and recording and exploring logs',
  themeColor: '#030407',
  keywords: [
    'nulz studio',
    'ECU tuning software',
    'ECU flashing',
    'live tuning',
    'ROM editor',
    'CAN telemetry',
    'UDS diagnostics',
    'J2534',
    'OpenPort 2.0',
    'Scanmatik',
    'SocketCAN',
    'K-Line',
    'automotive datalogging',
    'MCP server ECU',
  ],
  logo: '/marks/studio-night.svg',
  accent: '#1647DB',
  repository,
  docs: `${repository}/tree/master/docs`,
  license: `${repository}/blob/master/LICENSE`,
  load: () => import('./Studio'),
}
