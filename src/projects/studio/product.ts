export const repository = 'https://github.com/nulz-org/studio'

export const studio = {
  slug: 'studio',
  name: 'nulz studio',
  summary:
    'Extensible desktop ECU workbench for macOS, Windows, and Linux – edit ROMs, tune live, log and replay vehicle buses, and support any ECU via external plugins.',
  title: 'nulz studio · Extensible ECU workbench for tuning & flashing',
  description:
    'Extensible desktop ECU workbench for macOS, Windows, and Linux. Edit ROMs, tune live, log vehicle buses, run diagnostics, and flash any ECU via external plugins.',
  icon: '/studio.svg',
  favicon32: '/icons/studio-favicon-32.png',
  appleIcon: '/icons/studio-apple-touch-icon.png',
  ogImage: '/og/studio.png',
  ogImageAlt:
    'nulz studio – extensible desktop ECU workbench for ROM calibration, live tuning, telemetry, diagnostics, and flashing',
  themeColor: '#030407',
  keywords: [
    'nulz studio',
    'ECU tuning software',
    'ECU flashing',
    'live tuning',
    'ROM editor',
    'CAN telemetry',
    'UDS diagnostics',
    'ECU plugin SDK',
    'ECU reverse engineering',
    'cross-platform ECU software',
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
