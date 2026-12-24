export const repository = 'https://github.com/nulz-org/studio'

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
