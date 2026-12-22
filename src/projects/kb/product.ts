export const kb = {
  slug: 'kb',
  name: 'nulz kb',
  summary: 'Zero-dependency, graph-compiled internal combustion engine & ECU calibration knowledge base with FTS5 + PageRank search, symptom diagnosis, engineering calculators, and a local MCP server.',
  title: 'nulz kb · ICE & ECU calibration knowledge base',
  description: 'Zero-dependency, graph-compiled internal combustion engine & ECU calibration knowledge base with FTS5 + PageRank search, symptom diagnosis, engineering calculators, and a local MCP server.',
  icon: '/nulz.svg',
  logo: '/marks/kb-night.svg',
  accent: '#1647DB',
  repository: 'https://github.com/nulz-org/kb',
  load: () => import('./Kb'),
}
