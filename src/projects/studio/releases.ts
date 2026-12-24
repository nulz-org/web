import { repository } from './product'

const releasesApi = 'https://api.github.com/repos/nulz-org/studio/releases?per_page=5'
const releaseDownloadPrefix = `${repository}/releases/download/`

interface DownloadAsset {
  platform: string
  arch: string
  url: string
}

export interface ReleaseInfo {
  version: string
  downloads: DownloadAsset[]
}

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
    if (!/^v[0-9][0-9A-Za-z.-]*$/.test(tag)) continue
    const mac = installer(item.assets, tag, 'macos-arm64.zip')
    const win = installer(item.assets, tag, 'windows-x64-setup.exe')
    if (!mac || !win) continue
    return {
      version: tag.slice(1),
      downloads: [
        { platform: 'macOS', arch: 'Apple silicon', url: mac },
        { platform: 'Windows', arch: 'x64', url: win },
      ],
    }
  }
}

export async function fetchLatestRelease(signal: AbortSignal): Promise<ReleaseInfo | undefined> {
  try {
    const response = await fetch(releasesApi, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
      signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    })
    if (response.ok) return parseRelease(await response.json())
  } catch {
    // The releases page remains available if the API is unreachable.
  }
}
