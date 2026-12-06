import forms from '@tailwindcss/forms';

/** Theme-aware colours read CSS variables (see src/index.css) so light/dark mode flips automatically. */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const scale = (prefix, shades) => Object.fromEntries(shades.map((s) => [s, v(`${prefix}-${s}`)]));

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['"Fraunces"', 'Georgia', 'serif'],
      },
      colors: {
        // ink = text / borders / page background — flips in dark mode
        ink: { DEFAULT: v('ink-900'), ...scale('ink', [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]) },
        // navy = always-dark brand surfaces (sidebar, hero, footer)
        navy: { DEFAULT: '#0b1f3a', 50: '#f3f6fb', 100: '#e4eaf3', 200: '#c9d4e5', 300: '#9fb1cc', 400: '#6b82a6', 500: '#46608a', 600: '#2f4a73', 700: '#1f385d', 800: '#142a4a', 900: '#0b1f3a', 950: '#06142a' },
        surface: v('surface'),
        brand: { DEFAULT: '#0e7c66', 50: v('brand-50'), 100: v('brand-100'), 200: '#a6f2da', 300: '#6be3c3', 400: '#30c9a6', 500: '#10ad8c', 600: v('brand-600'), 700: v('brand-700'), 800: v('brand-800'), 900: '#0a463c' },
        sun: { DEFAULT: '#f5c542', 50: v('sun-50'), 100: v('sun-100'), 200: '#fde68a', 300: '#fbd65a', 400: '#f5c542', 500: '#e0a91c', 600: v('sun-600'), 700: v('sun-700') },
      },
      boxShadow: {
        soft: '0 1px 2px rgba(11,31,58,.04), 0 8px 24px -8px rgba(11,31,58,.10)',
        lift: '0 12px 40px -12px rgba(11,31,58,.28)',
      },
      keyframes: {
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: { float: 'float 6s ease-in-out infinite', shimmer: 'shimmer 1.6s infinite' },
    },
  },
  plugins: [forms],
};
