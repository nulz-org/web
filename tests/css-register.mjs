import * as nodeModule from 'node:module'

if (typeof nodeModule.registerHooks === 'function') {
  nodeModule.registerHooks({
    load(url, context, nextLoad) {
      if (url.endsWith('.css')) {
        return {
          format: 'module',
          shortCircuit: true,
          source: 'export default new Proxy({}, { get: (_, prop) => String(prop) })',
        }
      }
      return nextLoad(url, context)
    },
  })
} else {
  nodeModule.register('./css-loader.mjs', import.meta.url)
}
