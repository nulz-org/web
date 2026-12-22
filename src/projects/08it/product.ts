export const project08it = {
  slug: '08it',
  name: 'nulz 08it',
  summary: 'Custom firmware platform that extends and transforms the Nissan/Infiniti 08IT GT-R Multi-Function Display into an in-car CAN telemetry, 50 Hz logging, and ECU control instrument.',
  title: 'nulz 08it · Custom GT-R MFD telemetry & ECU control firmware',
  description: 'Custom firmware platform that extends and transforms the Nissan/Infiniti 08IT GT-R Multi-Function Display into an in-car CAN telemetry, 50 Hz logging, and ECU control instrument.',
  icon: '/nulz.svg',
  logo: '/marks/08it-night.svg',
  accent: '#1647DB',
  repository: 'https://github.com/nulz-org/08it',
  load: () => import('./08it'),
}
