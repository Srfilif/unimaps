import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

/**
 * Shared base configuration.
 *
 * - Ignores build artifacts, dependencies and the preserved legacy prototype.
 * - Applies ESLint's recommended JavaScript rules.
 * - Applies typescript-eslint's recommended rules (non type-aware) to TS files.
 * - Disables stylistic rules that conflict with Prettier.
 */
export const sharedIgnores = {
  ignores: ['**/dist/**', '**/coverage/**', '**/node_modules/**', '**/*.tsbuildinfo', 'legacy/**'],
};

export const base = [
  sharedIgnores,
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          caughtErrors: 'none',
          varsIgnorePattern: '^_',
        },
      ],
    },
  },
  {
    files: ['**/*.{js,jsx}'],
    rules: {
      'no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          caughtErrors: 'none',
          varsIgnorePattern: '^_',
        },
      ],
    },
  },
];

export default base;
