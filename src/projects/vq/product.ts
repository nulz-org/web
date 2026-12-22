export const vq = {
  slug: 'vq',
  name: 'nulz vq',
  summary:
    'Open-source reverse-engineering platform, custom firmware patches, telemetry, and calibration tooling for Nissan/Infiniti Hitachi CAN ECUs (VQ25HR, VQ35HR, VQ37VHR).',
  title: 'nulz vq · Hitachi CAN ECU reverse engineering & firmware',
  description:
    'Open-source reverse-engineering platform, custom firmware patches, and calibration tooling for Nissan/Infiniti Hitachi CAN ECUs (VQ25HR, VQ35HR, VQ37VHR).',
  icon: '/nulz.svg',
  favicon32: '/icons/favicon-32.png',
  appleIcon: '/icons/apple-touch-icon.png',
  ogImage: '/og/vq.png',
  ogImageAlt:
    'nulz vq – open-source reverse-engineering platform, custom firmware patches, telemetry, and calibration tooling for Hitachi CAN ECUs',
  themeColor: '#0d0f13',
  keywords: [
    'nulz vq',
    'Hitachi ECU',
    'SH7058',
    'SH7059',
    'VQ35HR',
    'VQ37VHR',
    'VQ25HR',
    'Nissan ECU reverse engineering',
    'Infiniti ECU firmware patches',
    'CAN ECU calibration',
  ],
  logo: '/marks/vq-night.svg',
  accent: '#1647DB',
  repository: 'https://github.com/nulz-org/vq',
  load: () => import('./Vq'),
}
