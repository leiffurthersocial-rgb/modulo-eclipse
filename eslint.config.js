import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist', 'test-results', 'playwright-report', 'e2e/artifacts'] },
  js.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node, screen: 'off' } },
    rules: {
      'no-unused-vars': ['error', { args: 'none', varsIgnorePattern: '^_' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-console': ['warn', { allow: ['warn', 'error', 'info'] }],
    },
  },
  { files: ['e2e/**'], rules: { 'no-console': 'off' } },
];
