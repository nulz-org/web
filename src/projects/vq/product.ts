export const vq = {
  slug: 'vq',
  name: 'nulz vq',
  summary: 'Open-source reverse-engineering platform, custom firmware patches, telemetry, and calibration tooling for Nissan/Infiniti Hitachi CAN ECUs (VQ25HR, VQ35HR, VQ37VHR).',
  title: 'nulz vq · Hitachi CAN ECU reverse engineering & firmware patches',
  description: 'Open-source reverse-engineering platform, custom firmware patches, telemetry, and calibration tooling for Nissan/Infiniti Hitachi CAN ECUs (VQ25HR, VQ35HR, VQ37VHR).',
  icon: '/nulz.svg',
  logo: '/marks/vq-night.svg',
  accent: '#1647DB',
  repository: 'https://github.com/nulz-org/vq',
  load: () => import('./Vq'),
}
