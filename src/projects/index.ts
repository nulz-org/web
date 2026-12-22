import type { ComponentType } from 'react'
import { studio } from './studio/product'

export interface Project {
  slug: string
  name: string
  title: string
  description: string
  icon: string
  repository: string
  docs: string
  license: string
  load: () => Promise<{ default: ComponentType }>
}

export const projects: Project[] = [studio]
export const home = `/${studio.slug}/`

export function resolveProject(path: string) {
  return projects.find(({ slug }) => path === `/${slug}` || path === `/${slug}/`)
}
