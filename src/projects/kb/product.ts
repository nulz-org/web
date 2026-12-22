export const kb = {
  slug: 'kb',
  name: 'nulz kb',
  summary:
    'Zero-dependency, graph-compiled internal combustion engine & ECU calibration knowledge base with FTS5 + PageRank search, symptom diagnosis, engineering calculators, and a local MCP server.',
  title: 'nulz kb · ICE & ECU calibration knowledge base + MCP',
  description:
    'Zero-dependency, graph-compiled internal combustion engine and ECU calibration knowledge base with FTS5 search, symptom diagnosis, calculators, and MCP server.',
  icon: '/nulz.svg',
  favicon32: '/icons/favicon-32.png',
  appleIcon: '/icons/apple-touch-icon.png',
  ogImage: '/og/kb.png',
  ogImageAlt:
    'nulz kb – zero-dependency, graph-compiled ICE and ECU calibration knowledge base with symptom diagnosis, calculators, and MCP server',
  themeColor: '#0d0f13',
  keywords: [
    'nulz kb',
    'engine calibration knowledge base',
    'ECU tuning reference',
    'EFI calibration',
    'spark advance MBT',
    'knock diagnosis',
    'fuel trims',
    'MCP server',
    'SQLite FTS5',
  ],
  logo: '/marks/kb-night.svg',
  accent: '#1647DB',
  repository: 'https://github.com/nulz-org/kb',
  load: () => import('./Kb'),
}
