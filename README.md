# nulz web

Static multi-project website for [nulz.org](https://nulz.org). The root route (`/`) serves the project index, linking to `/studio/`, `/vq/`, `/kb/`, and `/08it/`. React prerenders every page (including `404.html`), Open Graph metadata, JSON-LD structured data, `sitemap.xml`, and `robots.txt` at build time, then hydrates in the browser. Fonts and media assets are served locally.

## Local development

Use Node.js 22.13+ or a current LTS release and npm.

```sh
npm ci
npm run dev
```

Run `npm run build && npm test` before shipping. Use `npm run preview` to inspect the prerendered site. Serve `dist/` at the domain root with directory indexes enabled. No server-side JavaScript or SPA rewrite is required.

## Project structure

- `src/projects/index.ts` defines the project registry, shared site metadata, and URL matching.
- `src/projects/seo.ts` defines canonical URLs, Open Graph / Twitter metadata, and Schema.org JSON-LD graphs for every route.
- `src/pages/` owns the root project hub (`Home.tsx`) and `NotFound.tsx`.
- `src/layouts/ProjectPage.tsx` renders the shared Studio page navigation, chapters, and footer.
- `src/projects/studio/` owns the Studio product page, dynamic GitHub release loader, WebGL backdrop, interactive replay, and chapter demos.
- `scripts/prerender.tsx` generates static HTML for `/`, each registered project, `404.html`, `sitemap.xml`, and `robots.txt`.

To add a product, create its directory under `src/projects/`, export a default React page, add its wordmark and Open Graph card under `public/`, and register it in `src/projects/index.ts`.

## Studio releases

`src/projects/studio/product.ts` fetches the latest non-draft GitHub release from `nulz-org/studio` that includes both macOS (`.zip`) and Windows (`.exe`) desktop installers, caching the result in `sessionStorage` for 10 minutes. Until a release resolves (or if offline), the download button omits the version label and links to the GitHub releases page.

## Interactive examples

The WebGL 2 background and workbench on `/studio/` share an 18-second synthetic recording at 30 Hz. Visitors can pause playback, seek through the log at 0.75x speed, and rotate the VE surface. A gradient replaces the background on devices without WebGL 2. With reduced motion enabled, the workbench starts paused and the chapters show static states.

The examples run entirely in the browser and never connect to an ECU, an MCP server, or an AI service.

## Deployment

`.github/workflows/deploy.yml` builds, tests, and deploys `dist/` to GitHub Pages on pushes to `master`. `public/CNAME` binds the deployment to `nulz.org`.

## License

Website source code is licensed under the [MIT License](LICENSE). Third-party font notices and brand asset terms are listed in [public/NOTICE.txt](public/NOTICE.txt).
