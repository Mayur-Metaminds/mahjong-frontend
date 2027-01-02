<!-- cos:generated -->
# ContextOS Wiki Router (Auto-Synced)

> **Read this first. Then read ONLY the page you need.**
> You are reading a persistent LLM Wiki — not scanning the whole repo from scratch.

- **Architecture:** feature-modules, monorepo
- **Frameworks:** react, vite

## Quick Route

| Task | Read |
| :--- | :--- |
| Full wiki catalog | [index.md](index.md) |
| System architecture & request flows | [architecture.md](architecture.md) |
| Engineering conventions & patterns | [conventions.md](conventions.md) |
| Decisions & commit "why" | [decisions.md](decisions.md) (or `cos why <file>`) |
| Module plain-English summaries | [summaries/_overview.md](summaries/_overview.md) |
| Find where something lives | [file-map.md](file-map.md) |
| Check cross-module imports | [dependencies.md](dependencies.md) |
| Wiki change log | [log.md](log.md) |

## Rules for This Knowledge System

1. **Load minimum context** — read only the page needed for the task.
2. **Update incrementally** — refresh only changed modules/pages via hash checks.
3. **Capture intent** — keep ADRs, commit "why", and flows next to structure.
4. **Preserve human docs** — never overwrite `context/`; link to it.
5. **Audit trail** — record sync, bootstrap, and AI updates in [log.md](log.md).

## Common Commands

| Task | Command |
| :--- | :--- |
| `build` | `tsc -b && vite build` |
| `dev` | `vite` |
| `lint` | `oxlint` |
| `preview` | `vite preview` |

## Linked Repositories

- [mahjong-backend](../../../mahjong-backend/.cos/wiki/README.md) *(ContextOS wiki)*

## Modules

| Module | Files | Role | Summary |
| :--- | ---: | :--- | :--- |
| [.](modules/root.md) | 4 | root | _(pending AI/MCP summary)_ |
| [docs](modules/docs.md) | 4 | docs/memory | _(pending AI/MCP summary)_ |
| [src](modules/src.md) | 2 | module | _(pending AI/MCP summary)_ |
| [src/app](modules/src-app.md) | 4 | module | _(pending AI/MCP summary)_ |
| [src/components](modules/src-components.md) | 34 | ui/frontend | _(pending AI/MCP summary)_ |
| [src/config](modules/src-config.md) | 1 | config | _(pending AI/MCP summary)_ |
| [src/layouts](modules/src-layouts.md) | 4 | module | _(pending AI/MCP summary)_ |
| [src/lib](modules/src-lib.md) | 8 | shared/util | _(pending AI/MCP summary)_ |
| [src/modules/access](modules/src-modules-access.md) | 7 | api/routes | _(pending AI/MCP summary)_ |
| [src/modules/analytics](modules/src-modules-analytics.md) | 1 | ui/frontend | _(pending AI/MCP summary)_ |
| [src/modules/bills](modules/src-modules-bills.md) | 6 | module | _(pending AI/MCP summary)_ |
| [src/modules/bookings](modules/src-modules-bookings.md) | 27 | api/routes | _(pending AI/MCP summary)_ |
| [src/modules/customers](modules/src-modules-customers.md) | 10 | api/routes | _(pending AI/MCP summary)_ |
| [src/modules/events](modules/src-modules-events.md) | 4 | ui/frontend | _(pending AI/MCP summary)_ |
| [src/modules/food](modules/src-modules-food.md) | 11 | api/routes | _(pending AI/MCP summary)_ |
| [src/modules/games](modules/src-modules-games.md) | 1 | data/infra | _(pending AI/MCP summary)_ |
| [src/modules/notifications](modules/src-modules-notifications.md) | 11 | api/routes | _(pending AI/MCP summary)_ |
| [src/modules/platform](modules/src-modules-platform.md) | 4 | module | _(pending AI/MCP summary)_ |
| [src/modules/reports](modules/src-modules-reports.md) | 1 | api/routes | _(pending AI/MCP summary)_ |
| [src/modules/session](modules/src-modules-session.md) | 11 | module | _(pending AI/MCP summary)_ |
| [src/modules/tables](modules/src-modules-tables.md) | 15 | api/routes | _(pending AI/MCP summary)_ |
| [src/modules/taxes](modules/src-modules-taxes.md) | 5 | module | _(pending AI/MCP summary)_ |
| [src/screens](modules/src-screens.md) | 47 | ui/frontend | _(pending AI/MCP summary)_ |
| [src/utils](modules/src-utils.md) | 14 | shared/util | _(pending AI/MCP summary)_ |
| [test](modules/test.md) | 2 | tests | _(pending AI/MCP summary)_ |
