# nulz web

Static product pages for nulz. The root opens `/studio/`. React renders the HTML at build time and hydrates the current project in the browser. Fonts and product media are served locally.

## Local development

Use Node.js 22.13+ or a current LTS release and npm.

```sh
npm ci
npm run dev
```

Run `npm test` and `npm run build` before shipping. Use `npm run preview` to check the generated site. Serve `dist/` at the domain root with directory indexes enabled. No server-side JavaScript or SPA rewrite is required.

## Project structure

- `src/projects/index.ts` defines the project registry, default route and URL matching.
- `src/layouts/ProjectPage.tsx` renders navigation, chapters and the footer. Each chapter needs a unique anchor ID.
- `src/styles/base.css` defines shared typography, spacing, motion and responsive behavior.
- `src/projects/studio/` owns the product metadata, downloads, background, interactive replay and page content.

To add a product, create its directory under `src/projects/`, export a default React page and register its metadata and dynamic import in the registry. Import its scoped stylesheet in `src/main.tsx`. The build generates the directory index for each registered slug. The header links to the other registered products automatically.

## Studio releases

Set `version` in `src/projects/studio/product.ts` to a published release after checking its installer filenames and SHA256SUMS.txt on GitHub. Version selection is explicit so a pre-release can be featured. The replay uses synthetic samples and never connects to hardware.

The icon and wordmark symbol in `public/` come from [nulz studio](https://github.com/nulz-org/studio/tree/master/docs/assets) under the [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0). Required Notice: Copyright 2026 Ivan Rudoy

## Interactive examples

The WebGL 2 background and workbench share an 18-second synthetic recording at 30 Hz. Visitors can pause playback, seek through the log at 0.75x speed and rotate the VE surface. The map, surface, channel values and plots all follow the same sample. A gradient replaces the background on devices without WebGL 2.

Each chapter runs its own timeline while visible. With reduced motion enabled, the workbench starts paused and the chapters show static states. The CAN example still requires a click to confirm.

- ECU flashing follows identification, preflight, simulated operator confirmation, backup, changed block writes and readback.
- Live tuning tracks a simulated operating point on the ignition map. The spark advance widget interpolates the active table before and after RAM synchronization.
- Workspace customization adds a gauge, resizes a plot and saves a layout.
- AI examples build a dashboard, correlate a throttle lift with map cells, review a ROM diff and simulate a CAN request to switch on parking lights. Denying the request leaves both channels off. Approving it once adds a transmit event and two lamp responses to the monitor.
- The adapter list groups devices by connection type and cycles through a shared telemetry demo.
- The feature overview links to the corresponding chapters and product documentation.

The examples run entirely in the browser. They never connect to an ECU, an MCP server or an AI service.
