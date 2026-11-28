# Code style

## Language policy

The migration deliberately stopped short of rewriting working UI code.

| Area                                               | Language       | Strictness                        |
| -------------------------------------------------- | -------------- | --------------------------------- |
| Entry point, store, tests                          | TypeScript     | `strict`                          |
| `@unimaps/shared`                                  | TypeScript     | `strict`                          |
| `useCampusData`, `ErrorBoundary`, `DataErrorPanel` | TypeScript     | `strict`                          |
| Components and `useLeafletMap`                     | JavaScript/JSX | `allowJs: true`, `checkJs: false` |
| Config files                                       | TypeScript/JS  | —                                 |

New code should be TypeScript. Converting an existing component is welcome when
it is already being changed; avoid mechanical mass conversions without tests.
The remaining gap is tracked as **UNI-006**.

## Formatting

Prettier is the single source of truth (`.prettierrc.json`):

- single quotes
- semicolons
- 2-space indentation
- 100-character print width
- trailing commas

Run `pnpm format` before committing; CI enforces `pnpm format:check`.

## Linting

ESLint 9 flat config, composed from `@unimaps/eslint-config`:

- `base.js` — JS/TS rules shared by all packages
- `react.js` — React, hooks and refresh rules for the app
- `node.js` — Node globals for config files and scripts

Rules of note:

- `no-console` is off in the app (toasts are the user-facing channel, but
  `console` is used for diagnostics).
- Unused arguments prefixed with `_` are allowed.
- `react-refresh/only-export-components` warns when non-components are exported
  from component files.

## Imports

- Workspace packages use their public entry: `@unimaps/shared`.
- Type-only imports must use `import type`.
- Keep import groups ordered: external, workspace, relative, styles.

## Naming

- Components: `PascalCase.jsx`, default export.
- Hooks: `useSomething.js`.
- Store fields: nouns; actions: verbs (`setSelectedPlace`, `toggleLayer`).
- CSS custom properties: `--color-*`, `--radius-*`, `--shadow-*`.
- Test files: `<subject>.test.ts(x)`.

## Commits

Conventional Commits are recommended:

```
feat: add campus selector persistence
fix: resolve deep link before campus data loads
docs: document data contract
chore: bump vite
```

Keep commits scoped to one concern; the migration commit is intentionally large
because it is a repository restructure.

## Things to avoid

- Do not add a state management library; Zustand already covers the app.
- Do not bypass `@unimaps/shared` for geo/category logic.
- Do not introduce a CSS framework; the design system is token-based CSS.
- Do not change the tile provider or coordinate order casually — both have
  dedicated ADRs and audit findings.
