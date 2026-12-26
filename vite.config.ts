import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { buildGtagHeadTags, resolveMeasurementId } from './src/analytics'

function ga4Plugin(): Plugin {
  return {
    name: 'nulz-ga4',
    apply: 'build',
    transformIndexHtml() {
      const measurementId = resolveMeasurementId(process.env.VITE_GA_MEASUREMENT_ID)
      return measurementId ? buildGtagHeadTags(measurementId) : []
    },
  }
}

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), ga4Plugin()],
  css: {
    modules: {
      localsConvention: 'camelCaseOnly',
    },
  },
  build: {
    manifest: !isSsrBuild,
  },
}))
