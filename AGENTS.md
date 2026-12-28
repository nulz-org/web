# nulz web - Contributor and Agent Rules

Repository: `nulz-org/web`
Product: **`nulz.org`** static website (React 19, TypeScript, Vite 8, SSR prerender).

- If `AGENTS.local.md` exists in the repository root, read and apply it as machine-local rules alongside this file (re-read it after context compaction).

---

## Required Verification Gates

Run `npm run check` locally before committing (mirrors `.github/workflows/verify.yml`):

| Gate              | Command                | Scope                                                                       |
| ----------------- | ---------------------- | --------------------------------------------------------------------------- |
| Format            | `npm run format:check` | Prettier formatting across tracked files                                    |
| Lint              | `npm run lint`         | ESLint rules across TypeScript and React sources                            |
| Typecheck         | `npm run typecheck`    | `tsc --noEmit`                                                              |
| Build & Prerender | `npm run build`        | Client bundle, SSR bundle, and static prerender via `scripts/prerender.tsx` |
| Tests             | `npm test`             | All tests under `tests/*.test.ts`                                           |

Requires Node.js `>=22.13`.

---

## Code Style & Git Conventions

- Write repository code, comments, documentation, and commit messages in clean, neutral, professional English.
- Never commit or push directly to `master` (`master` is branch-protected). Create a dedicated branch (for example, `feat/...`, `fix/...`, `chore/...`) and merge changes via a pull request.
- Use Conventional Commits: `type(scope): concise present-tense description`.
- Do not include AI, model, or tool attribution trailers or footers in commits, code, or documentation.
- Keep pull requests focused on a single coherent change with targeted tests.
