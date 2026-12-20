import js from '@eslint/js';
import pluginVue from 'eslint-plugin-vue';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/*
 * Один конфиг на весь монорепозиторий: TypeScript (API, пакеты) и Vue SFC (кабинет, админка, UI).
 * Проверяем ошибки и сомнительные конструкции; оформление кода линтером не диктуем.
 */
export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      'apps/api/src/generated/**',
      // Генерируется из OpenAPI-схемы: `pnpm openapi`.
      'packages/api-client/src/schema.d.ts',
      '.playwright-mcp/**',
    ],
  },

  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],

  {
    files: ['**/*.vue'],
    languageOptions: {
      // .vue разбирает vue-eslint-parser, а <script lang="ts"> внутри — парсер TypeScript.
      parserOptions: { parser: tseslint.parser },
    },
  },

  {
    files: ['apps/client/**', 'apps/admin/**', 'packages/ui/**'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['apps/api/**', 'packages/api-client/**', '**/*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },

  {
    rules: {
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],

      // Необязательные пропсы описаны типами TypeScript: значение по умолчанию им не обязательно.
      'vue/require-default-prop': 'off',

      // Правила оформления шаблонов: переносы и отступы линтером не проверяем.
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/multiline-html-element-content-newline': 'off',
      'vue/html-indent': 'off',
      'vue/html-closing-bracket-newline': 'off',
      'vue/html-self-closing': 'off',
      'vue/first-attribute-linebreak': 'off',
    },
  },

  {
    // NestJS находит зависимости по метаданным декораторов: классы в конструкторах и DTO
    // должны импортироваться как значения, а не как типы.
    files: ['apps/api/**/*.ts'],
    rules: { '@typescript-eslint/consistent-type-imports': 'off' },
  },
);
