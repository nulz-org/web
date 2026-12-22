export const repository = 'https://github.com/nulz-org/studio'
export const version = '1.0.0-rc.4'
const assets = `${repository}/releases/download/v${version}`
const base = `${assets}/nulz-v${version}`

export const downloads = [
  { platform: 'macOS', arch: 'Apple silicon', file: '.zip', url: `${base}-macos-arm64.zip` },
  { platform: 'Windows', arch: 'x64', file: '.exe', url: `${base}-windows-x64-setup.exe` },
]
export const checksums = `${assets}/SHA256SUMS.txt`

export const studio = {
  slug: 'studio',
  name: 'nulz studio',
  summary: 'Record and replay ECU telemetry, compare ROM maps, and flash supported control units in one desktop app for macOS and Windows.',
  title: 'nulz studio · ECU tuning, telemetry and ROM calibration',
  description: 'Record and replay ECU telemetry, compare ROM maps and flash supported control units in one desktop app for macOS and Windows.',
  icon: '/studio.svg',
  logo: '/marks/studio-night.svg',
  accent: '#1647DB',
  repository,
  docs: `${repository}/tree/master/docs`,
  license: `${repository}/blob/master/LICENSE`,
  load: () => import('./Studio'),
}
