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
  title: 'nulz · studio, vq, kb, 08it',
  description: 'Open-source ECU tuning, firmware reverse engineering, calibration knowledge base, and in-car MFD tooling.',
  icon: '/nulz.svg',
}

export const projects: Project[] = [studio, vq, kb, project08it]
export const home = '/'

export function resolveProject(path: string) {
  return projects.find(({ slug }) => path === `/${slug}` || path === `/${slug}/`)
}
