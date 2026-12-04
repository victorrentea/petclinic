// @ts-check
// Flat config (ESLint 9+ no longer reads .eslintrc.json); same rules as the old file.
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

module.exports = tseslint.config(
  {
    files: ['**/*.ts'],
    extends: [...angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/component-selector': ['error', {prefix: 'app', style: 'kebab-case', type: 'element'}],
      '@angular-eslint/directive-selector': ['error', {prefix: 'app', style: 'camelCase', type: 'attribute'}],
      // typescript-eslint 8 dropped its formatting rules; the core one checks TS strings the same way.
      'quotes': ['error', 'single', {allowTemplateLiterals: true}],
      '@angular-eslint/no-empty-lifecycle-method': 'off',
    },
  },
  {
    files: ['**/*.html'],
    extends: [...angular.configs.templateRecommended],
    rules: {},
  },
);
