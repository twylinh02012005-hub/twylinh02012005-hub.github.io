import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import { reactRefresh } from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist', 'docs', 'node_modules', 'test-results', 'playwright-report', '.vitest']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite(),
    ],
    rules: {
      // Tham số bắt đầu bằng "_" là cố ý không dùng.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // Khung 3D cố ý đọc/ghi ref và đo giờ khi vẽ để khỏi vẽ lại trang.
      // Chỉ cảnh báo; phải sửa hết trước khi bật React Compiler.
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/purity': 'warn',
      // Chỉ làm trang tải lại cả trang khi sửa tệp lúc phát triển, không ảnh hưởng bản build.
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true, allowCompoundComponents: true }],
    },
  },
  {
    // Chiều phụ thuộc: types ← services ← features ← hooks ← components.
    files: ['src/services/**/*.ts', 'src/types/**/*.ts', 'src/utils/**/*.ts'],
    ignores: ['src/services/__tests__/**'],
    rules: { 'no-restricted-imports': ['error', { patterns: [{
      group: ['**/features/**', '**/hooks/**', '**/components/**', '**/app/**', '**/layouts/**', '**/pages/**'],
      message: 'Phần tính toán không phụ thuộc state hay giao diện. Đưa phần dùng chung xuống services.',
    }] }] },
  },
  {
    files: ['src/features/**/*.ts'],
    ignores: ['src/features/**/*.test.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [{
      group: ['**/hooks/**', '**/components/**', '**/layouts/**', '**/pages/**', '**/app/hooks'],
      message: 'State không phụ thuộc hook hay giao diện.',
    }] }] },
  },
  {
    // `use` ở đây là hàm fixture của Playwright, không phải hook của React.
    files: ['e2e/**'],
    rules: { 'react-hooks/rules-of-hooks': 'off' },
  },
]);
