import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import prettierConfig from 'eslint-config-prettier';
import globals from 'globals';

export default [
  // `dist/**` chỉ khớp thư mục build ở gốc; các service con cũng có dist riêng
  // (services/auth/dist) — git đã ignore, nhưng eslint thì không, nên 11 lỗi
  // `'process' is not defined` của code đã biên dịch cứ nổi lên mỗi lần lint.
  {
    ignores: ['**/dist/**', 'node_modules/**', '**/node_modules/**', '*.min.js', '.npm-cache/**', '.claude/**'],
  },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      // Script chạy bằng Node: URL, Buffer, fetch… đều là global sẵn có.
      globals: globals.node,
    },
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  prettierConfig,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        ecmaFeatures: { jsx: true },
      },
      globals: {
        ...globals.browser,
        ...globals.node,
        React: 'readonly',
        JSX: 'readonly',
      },
    },
    plugins: {
      react,
      'react-hooks': reactHooks,
      'jsx-a11y': jsxA11y,
    },
    settings: {
      react: { version: '19.0' },
    },
    rules: {
      ...react.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      ...Object.fromEntries(
        Object.entries(jsxA11y.configs.recommended.rules || {}).map(([k, v]) => [k, v === 'error' ? 'warn' : v])
      ),
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      'react/display-name': 'off',
      'no-useless-assignment': 'warn',
      'prefer-const': 'warn',
      'no-case-declarations': 'warn',
      // rules-of-hooks chặn thật (0 vi phạm hiện tại — giữ nguyên mức
      // 'error' mà react.configs.recommended.rules đã set ở trên).
      // Các rule react-hooks/* khác giữ 'warn' vì có hàng chục vi phạm
      // có từ trước (exhaustive-deps: 82, set-state-in-effect: 88,
      // static-components: 61...) — nâng lên 'error' ngay bây giờ sẽ
      // làm `npm run lint` luôn đỏ mà không ai sửa nổi trong 1 lần.
      // Ngưỡng --max-warnings ở package.json chặn KHÔNG cho tăng thêm;
      // hạ dần các rule này về 'error' khi dọn hết vi phạm của rule đó.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/exhaustive-deps': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
      'react-hooks/static-components': 'warn',
      'react-hooks/incompatible-library': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/purity': 'warn',
      'jsx-a11y/no-static-element-interactions': 'warn',
      'jsx-a11y/click-events-have-key-events': 'warn',
      'jsx-a11y/label-has-associated-control': 'warn',
      'jsx-a11y/no-autofocus': 'warn',
      'jsx-a11y/anchor-is-valid': 'warn',
      'jsx-a11y/no-noninteractive-element-interactions': 'warn',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-require-imports': 'warn',
    },
  },
  // Định dạng ngày ở features/ đi qua formatter của lib/utils.ts (formatDate, formatDateTime,
  // formatTime, getTodayISO…) — chúng đổi theo múi giờ cài đặt. toLocale*String theo múi giờ
  // TRÌNH DUYỆT và mỗi chỗ một kiểu ("6/12/2026" vs "06/12/2026"); new Date().toISOString()
  // lấy ngày UTC nên từ 0h–7h sáng giờ VN ra ngày hôm qua. Số vẫn dùng toLocaleString được
  // (rule chỉ bắt `new Date(...).toLocaleString`, còn biến kiểu Date thì không soi được kiểu).
  {
    files: ['features/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.property.name=/^toLocale(Date|Time)String$/]",
          message: 'Dùng formatDate / formatTime / formatDateTime / getTodayISO từ lib/utils thay cho toLocaleDateString/toLocaleTimeString.',
        },
        {
          selector:
            "CallExpression[callee.property.name='toLocaleString'][callee.object.type='NewExpression'][callee.object.callee.name='Date']",
          message: 'Dùng formatDateTime / formatDate từ lib/utils thay cho new Date(...).toLocaleString().',
        },
        {
          selector:
            "CallExpression[callee.property.name=/^(slice|substring)$/][callee.object.callee.property.name='toISOString'][callee.object.callee.object.type='NewExpression'][callee.object.callee.object.arguments.length=0]",
          message: 'new Date().toISOString() là ngày UTC (sai từ 0h–7h giờ VN) — dùng getTodayISO() từ lib/utils.',
        },
        {
          selector: "NewExpression[callee.object.name='Intl'][callee.property.name='DateTimeFormat']",
          message: 'Dùng formatter ngày trong lib/utils thay cho Intl.DateTimeFormat.',
        },
      ],
    },
  },
  // Chuỗi hiển thị phải qua i18n. Trang in / Preview / xuất file giữ chữ cứng (bố cục giấy cố định).
  // Block features/**/*.tsx ghi đè no-restricted-syntax của block trên nên lặp lại luật ngày.
  {
    files: ['features/**/*.tsx'],
    ignores: [
      '**/*.test.tsx',
      '**/*Preview*.tsx',
      'components/shared/phieu-in/**',
      'features/**/in-hang-loat*',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXText[value=/[ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝàáâãèéêìíòóôõùúýĂăĐđĨĩŨũƠơƯư\u1EA0-\u1EF9]/]',
          message: 'Không hardcode chuỗi tiếng Việt trong JSX — dùng t(...) và thêm khoá vào locales/vi/*.json hoặc features/<nhóm>/<module>/locales/vi.json.',
        },
        {
          selector: "CallExpression[callee.property.name=/^toLocale(Date|Time)String$/]",
          message: 'Dùng formatDate / formatTime / formatDateTime / getTodayISO từ lib/utils thay cho toLocaleDateString/toLocaleTimeString.',
        },
        {
          selector:
            "CallExpression[callee.property.name='toLocaleString'][callee.object.type='NewExpression'][callee.object.callee.name='Date']",
          message: 'Dùng formatDateTime / formatDate từ lib/utils thay cho new Date(...).toLocaleString().',
        },
        {
          selector:
            "CallExpression[callee.property.name=/^(slice|substring)$/][callee.object.callee.property.name='toISOString'][callee.object.callee.object.type='NewExpression'][callee.object.callee.object.arguments.length=0]",
          message: 'new Date().toISOString() là ngày UTC (sai từ 0h–7h giờ VN) — dùng getTodayISO() từ lib/utils.',
        },
        {
          selector: "NewExpression[callee.object.name='Intl'][callee.property.name='DateTimeFormat']",
          message: 'Dùng formatter ngày trong lib/utils thay cho Intl.DateTimeFormat.',
        },
      ],
    },
  },
  {
    files: ['components/**/*.tsx', 'pages/**/*.tsx'],
    ignores: [
      '**/*.test.tsx',
      '**/*Preview*.tsx',
      'components/shared/phieu-in/**',
      'features/**/in-hang-loat*',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXText[value=/[ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝàáâãèéêìíòóôõùúýĂăĐđĨĩŨũƠơƯư\u1EA0-\u1EF9]/]',
          message: 'Không hardcode chuỗi tiếng Việt trong JSX — dùng t(...) và thêm khoá vào locales/vi/*.json hoặc features/<nhóm>/<module>/locales/vi.json.',
        },
      ],
    },
  },
];
