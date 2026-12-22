import type { ComponentType } from 'react'
import { studio } from './studio/product'
import { vq } from './vq/product'
import { kb } from './kb/product'
import { project08it } from './08it/product'

export interface Project {
  slug: string
  name: string
  summary: string
  title: string
  description: string
  icon: string
  favicon32: string
  appleIcon: string
  ogImage: string
  ogImageAlt: string
  themeColor: string
  keywords: string[]
  logo: string
  accent: string
  repository: string
  docs?: string
  license?: string
  load: () => Promise<{ default: ComponentType }>
}

export const organization = 'https://github.com/nulz-org'

export const site = {
  name: 'nulz',
  logo: '/marks/nulz-night.svg',
  title: 'nulz · Open-source ECU tuning, telemetry & automotive tools',
  description:
    'Open-source automotive engineering tools: nulz studio for ECU calibration and telemetry, VQ firmware reverse engineering, calibration KB, and GT-R 08IT MFD.',
  icon: '/nulz.svg',
  favicon32: '/icons/favicon-32.png',
  appleIcon: '/icons/apple-touch-icon.png',
  ogImage: '/og/home.png',
  ogImageAlt:
    'nulz – open-source ECU tuning, firmware reverse engineering, calibration knowledge base, and in-car MFD tooling',
  themeColor: '#0d0f13',
  keywords: [
    'nulz',
    'ECU tuning',
    'automotive telemetry',
    'ROM calibration',
    'ECU flashing',
    'CAN bus logging',
    'Hitachi ECU reverse engineering',
    'Nissan GT-R 08IT MFD',
    'engine calibration knowledge base',
  ],
}

export const projects: Project[] = [studio, vq, kb, project08it]
export const home = '/'

export function resolveProject(path: string) {
  return projects.find(({ slug }) => path === `/${slug}` || path === `/${slug}/`)
}
