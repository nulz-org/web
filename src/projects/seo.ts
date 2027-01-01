import type { Project } from './index'
import { supportDescription, supportPath, supportTitle } from '../support/config'
import { timelineData, timelineTitle } from '../timeline/data'

export const siteOrigin = 'https://nulz.org'

export interface PageSeo {
  path: string
  title: string
  description: string
  icon: string
  favicon32: string
  appleIcon: string
  ogImage: string
  ogImageAlt: string
  themeColor: string
  keywords?: string[]
  robots?: string
  canonical?: string
  jsonLd?: Record<string, unknown>
}

export function absoluteUrl(path: string) {
  return new URL(path, siteOrigin).toString()
}

export function serializeJsonLd(data: Record<string, unknown>) {
  return JSON.stringify(data).replaceAll('<', '\\u003c')
}

function organizationNode(organizationUrl: string) {
  return {
    '@type': 'Organization',
    '@id': `${siteOrigin}/#organization`,
    name: 'nulz',
    url: `${siteOrigin}/`,
    logo: {
      '@type': 'ImageObject',
      url: absoluteUrl('/icons/icon-512.png'),
      width: 512,
      height: 512,
    },
    sameAs: [organizationUrl],
  }
}

export function homeSeo(
  site: {
    name: string
    title: string
    description: string
    icon: string
    favicon32: string
    appleIcon: string
    ogImage: string
    ogImageAlt: string
    themeColor: string
    keywords: string[]
  },
  projects: Project[],
  organizationUrl: string,
): PageSeo {
  const url = `${siteOrigin}/`
  return {
    path: '/',
    title: site.title,
    description: site.description,
    icon: site.icon,
    favicon32: site.favicon32,
    appleIcon: site.appleIcon,
    ogImage: site.ogImage,
    ogImageAlt: site.ogImageAlt,
    themeColor: site.themeColor,
    keywords: site.keywords,
    canonical: url,
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        organizationNode(organizationUrl),
        {
          '@type': 'WebSite',
          '@id': `${siteOrigin}/#website`,
          url,
          name: site.name,
          description: site.description,
          inLanguage: 'en',
          publisher: { '@id': `${siteOrigin}/#organization` },
        },
        {
          '@type': 'CollectionPage',
          '@id': `${siteOrigin}/#webpage`,
          url,
          name: site.title,
          description: site.description,
          inLanguage: 'en',
          isPartOf: { '@id': `${siteOrigin}/#website` },
          about: { '@id': `${siteOrigin}/#organization` },
          mainEntity: {
            '@type': 'ItemList',
            itemListElement: projects.map((project, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: project.name,
              url: absoluteUrl(`/${project.slug}/`),
              description: project.summary,
            })),
          },
        },
      ],
    },
  }
}

export function projectSeo(project: Project, organizationUrl: string): PageSeo {
  const path = `/${project.slug}/`
  const url = absoluteUrl(path)
  const image = absoluteUrl(project.ogImage)
  const isStudio = project.slug === 'studio'

  const entity = isStudio
    ? {
        '@type': 'SoftwareApplication',
        '@id': `${url}#software`,
        name: project.name,
        url,
        description: project.description,
        applicationCategory: 'DeveloperApplication',
        applicationSubCategory: 'ECU Tuning and Automotive Telemetry',
        operatingSystem: 'macOS, Windows, Linux',
        isAccessibleForFree: true,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        downloadUrl: `${project.repository}/releases`,
        softwareHelp: project.docs,
        license: project.license,
        image,
        screenshot: image,
        keywords: project.keywords.join(', '),
        featureList: [
          'ECU flashing (read, edit, write, verify) and Serial EEPROM read/write',
          'Live RAM tuning without reflashing',
          'Multi-module DTC diagnostics, Freeze Frame, ECU ID/CVN, and LTV',
          'ROM map editing and 3D surface comparison',
          'Native SM2, gs_usb, PCAN, J2534, K-Line, and external sensor telemetry',
          'Customizable dashboards, gauges, and plots',
          'Built-in AI agent (Claude Code, Codex, Cursor, Antigravity, OpenCode, Kimi) and 41-tool local MCP server',
          'Extensible Plugin API v1.0 and standalone nulz-studio-sdk for custom OEM, proprietary, and open-source ECU integrations',
        ],
        publisher: { '@id': `${siteOrigin}/#organization` },
      }
    : {
        '@type': 'SoftwareSourceCode',
        '@id': `${url}#source`,
        name: project.name,
        url,
        description: project.description,
        codeRepository: project.repository,
        image,
        keywords: project.keywords.join(', '),
        author: { '@id': `${siteOrigin}/#organization` },
        publisher: { '@id': `${siteOrigin}/#organization` },
      }

  return {
    path,
    title: project.title,
    description: project.description,
    icon: project.icon,
    favicon32: project.favicon32,
    appleIcon: project.appleIcon,
    ogImage: project.ogImage,
    ogImageAlt: project.ogImageAlt,
    themeColor: project.themeColor,
    keywords: project.keywords,
    canonical: url,
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        organizationNode(organizationUrl),
        entity,
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'nulz',
              item: `${siteOrigin}/`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: project.name,
              item: url,
            },
          ],
        },
      ],
    },
  }
}

export function timelineSeo(
  site: {
    name: string
    icon: string
    favicon32: string
    appleIcon: string
    ogImage: string
    ogImageAlt: string
  },
  organizationUrl: string,
): PageSeo {
  const path = '/timeline/'
  const url = absoluteUrl(path)
  const title = timelineTitle
  const totalCommits = timelineData.totals.commits.toLocaleString('en-US')
  const totalTokensB = (timelineData.totals.tokensTotal / 1e9).toFixed(1)
  const description = `Interactive engineering timeline of the nulz ecosystem: ${timelineData.days} days, ${totalCommits} commits, ${totalTokensB}B AI tokens across ${timelineData.modelEras.length} model eras, and ${timelineData.tracks.length} spawning hardware/software tracks.`
  return {
    path,
    title,
    description,
    icon: site.icon,
    favicon32: site.favicon32,
    appleIcon: site.appleIcon,
    ogImage: site.ogImage,
    ogImageAlt: site.ogImageAlt,
    themeColor: '#07060a',
    keywords: [
      'nulz timeline',
      'ECU reverse engineering history',
      'Hitachi SH7058',
      'SH-4 assembly',
      'AI coding telemetry',
      'nulz studio',
      'nulz vq',
      'nulz 08it',
    ],
    canonical: url,
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        organizationNode(organizationUrl),
        {
          '@type': 'WebPage',
          '@id': `${url}#webpage`,
          url,
          name: title,
          description,
          inLanguage: 'en',
          isPartOf: { '@id': `${siteOrigin}/#website` },
          about: { '@id': `${siteOrigin}/#organization` },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'nulz',
              item: `${siteOrigin}/`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: 'Timeline',
              item: url,
            },
          ],
        },
      ],
    },
  }
}

export function supportSeo(
  site: {
    name: string
    icon: string
    favicon32: string
    appleIcon: string
    ogImage: string
    ogImageAlt: string
    themeColor: string
  },
  organizationUrl: string,
): PageSeo {
  const path = supportPath
  const url = absoluteUrl(path)
  return {
    path,
    title: supportTitle,
    description: supportDescription,
    icon: site.icon,
    favicon32: site.favicon32,
    appleIcon: site.appleIcon,
    ogImage: site.ogImage,
    ogImageAlt: site.ogImageAlt,
    themeColor: site.themeColor,
    keywords: [
      'support nulz',
      'donate nulz',
      'sponsor nulz',
      'open-source ECU tuning',
      'nulz studio',
    ],
    canonical: url,
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        organizationNode(organizationUrl),
        {
          '@type': 'WebPage',
          '@id': `${url}#webpage`,
          url,
          name: supportTitle,
          description: supportDescription,
          inLanguage: 'en',
          isPartOf: { '@id': `${siteOrigin}/#website` },
          about: { '@id': `${siteOrigin}/#organization` },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'nulz',
              item: `${siteOrigin}/`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: 'Support',
              item: url,
            },
          ],
        },
      ],
    },
  }
}

export function notFoundSeo(site: {
  icon: string
  favicon32: string
  appleIcon: string
  ogImage: string
  ogImageAlt: string
  themeColor: string
}): PageSeo {
  return {
    path: '/404.html',
    title: 'Page not found · nulz',
    description: 'This page doesn’t exist.',
    icon: site.icon,
    favicon32: site.favicon32,
    appleIcon: site.appleIcon,
    ogImage: site.ogImage,
    ogImageAlt: site.ogImageAlt,
    themeColor: site.themeColor,
    robots: 'noindex, follow',
  }
}
