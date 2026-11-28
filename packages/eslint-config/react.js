import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { base } from './base.js';

/**
 * React application configuration (browser environment, hooks and Fast Refresh rules).
 *
 * TypeScript project-specific overrides belong in the consuming package's
 * own `eslint.config.js`, not here.
 */
export default [
  ...base,
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.browser },
    },
  },
  reactHooks.configs.flat.recommended,
  reactRefresh.configs.vite,
];
