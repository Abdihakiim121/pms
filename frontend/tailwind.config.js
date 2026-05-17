/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef4ff',
          100: '#dbe6ff',
          200: '#b9ccff',
          300: '#8aabff',
          400: '#5b88ff',
          500: '#2563eb',
          600: '#1d4ed8',
          700: '#1e40af',
          800: '#1e3a8a',
          900: '#172554',
        },
        ink: {
          DEFAULT: '#0f172a',
          muted: '#475569',
          subtle: '#64748b',
          faint: '#94a3b8',
        },
        surface: {
          DEFAULT: '#ffffff',
          alt: '#f7f8fb',
          sunken: '#f1f4f9',
        },
        line: {
          DEFAULT: '#e3e7ef',
          strong: '#cbd2df',
        },
        success: { DEFAULT: '#16a34a', soft: '#dcfce7' },
        warning: { DEFAULT: '#d97706', soft: '#fef3c7' },
        danger: { DEFAULT: '#dc2626', soft: '#fee2e2' },
        info: { DEFAULT: '#0284c7', soft: '#e0f2fe' },
      },
      borderRadius: {
        sm: '6px',
        DEFAULT: '10px',
        lg: '14px',
        xl: '18px',
      },
      boxShadow: {
        'elev-1': '0 1px 2px rgb(15 23 42 / 0.06), 0 1px 3px rgb(15 23 42 / 0.08)',
        'elev-2': '0 4px 10px -4px rgb(15 23 42 / 0.12), 0 10px 25px -10px rgb(15 23 42 / 0.18)',
        'elev-3': '0 12px 32px -12px rgb(15 23 42 / 0.30)',
        'focus-ring': '0 0 0 3px rgb(37 99 235 / 0.30)',
      },
      fontFamily: {
        sans: [
          'Inter',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Ubuntu',
          'sans-serif',
        ],
      },
      transitionTimingFunction: {
        'out-expo': 'cubic-bezier(0.2, 0.7, 0.2, 1)',
      },
    },
  },
  plugins: [],
};
