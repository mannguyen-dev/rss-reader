import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'coverage', 'playwright-report', 'test-results', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'no-restricted-syntax': [
        'error',
        { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: 'Chỉ dùng qua component SafeHtml (nội dung đã sanitize).' }
      ]
    }
  },
  {
    // Migration chạy trong JSVM của PocketBase (goja), các hàm này do PocketBase cung cấp.
    files: ['pocketbase/pb_migrations/**/*.js', 'pocketbase/pb_hooks/**/*.js'],
    languageOptions: { globals: { migrate: 'readonly', Collection: 'readonly', Record: 'readonly', $os: 'readonly', $app: 'readonly', onBootstrap: 'readonly', routerUse: 'readonly', unmarshal: 'readonly', TextField: 'readonly', BoolField: 'readonly', JSONField: 'readonly' } }
  }
);
