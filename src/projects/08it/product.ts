export const project08it = {
  slug: '08it',
  name: 'nulz 08it',
  summary:
    'Custom firmware platform that extends and transforms the Nissan/Infiniti 08IT GT-R Multi-Function Display into an in-car CAN telemetry, 50 Hz logging, and ECU control instrument.',
  title: 'nulz 08it · Custom GT-R MFD telemetry & ECU control',
  description:
    'Custom firmware platform transforming the Nissan/Infiniti 08IT GT-R Multi-Function Display into a 50 Hz CAN telemetry logger and ECU control instrument.',
  icon: '/nulz.svg',
  favicon32: '/icons/favicon-32.png',
  appleIcon: '/icons/apple-touch-icon.png',
  ogImage: '/og/08it.png',
  ogImageAlt:
    'nulz 08it – custom firmware platform transforming the GT-R Multi-Function Display into a 50 Hz CAN telemetry and ECU control instrument',
  themeColor: '#0d0f13',
  keywords: [
    'nulz 08it',
    '08IT',
    'GT-R MFD',
    'Nissan Multi-Function Display',
    'Infiniti MFD firmware',
    'in-car CAN telemetry',
    '50 Hz datalogging',
    'ECU control instrument',
  ],
  logo: '/marks/08it-night.svg',
  accent: '#1647DB',
  repository: 'https://github.com/nulz-org/08it',
  load: () => import('./08it'),
}
