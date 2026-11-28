import globals from 'globals';
import { base } from './base.js';

/**
 * Node.js configuration for tooling scripts, test runners and config files.
 */
export default [
  ...base,
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.node },
    },
  },
];
