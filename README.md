# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
# mahjong-frontend

[Frontend execution plan](docs/backend-integration-plan.md) · [Completed plans](../mahjong-backend/docs/execution-plans/completed-plans.md)

## Connect to the backend

The Axios client defaults to `http://localhost:3000/api/v1`. Set `VITE_API_URL` for another API base, such as `http://localhost:5089/api/v1`. SuperAdmins land at `/platform-portal`. Staff land at `/:storeSlug/bookings` for an authorized store. The switcher updates the URL, and Axios sends the matching tenant UUID headers. [Frontend architecture](docs/frontend-architecture.md#6-multi-tenancy-auth--rbac-alignment-with-backend)

## Frontend visibility flags

- `VITE_FUTURE_SCOPE` shows UI reserved for future releases.
- `VITE_SHOW_FEATURE` shows a selected feature box.

Each flag is off by default and enables its own UI when set to `true`. For local development, set it in `.env.local` and restart Vite. For a deployment, set it before building the frontend.

```tsx
{import.meta.env.VITE_FUTURE_SCOPE === 'true' && <FutureScopeSection />}
{import.meta.env.VITE_SHOW_FEATURE === 'true' && <FeatureBox />}
```

Use these flags for visibility only. Keep access checks on the underlying actions.
