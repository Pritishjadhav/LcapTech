/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#0B1F3A',
          light: '#132D54',
          dark: '#07162B',
        },
        brand: {
          blue: '#1D4ED8',
          secondary: '#2563EB',
          'blue-hover': '#1E40AF',
          soft: '#EFF6FF',
          cyan: '#06B6D4',
          amber: '#F59E0B',
        },
        surface: {
          white: '#FFFFFF',
          subtle: '#F8FAFC',
          alt: '#F1F5F9',
          blue: '#EFF6FF',
        },
        ink: {
          heading: '#0F172A',
          body: '#475569',
          muted: '#64748B',
        },
        line: '#E2E8F0',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        heading: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgba(15, 23, 42, 0.04)',
        soft: '0 1px 3px 0 rgba(15, 23, 42, 0.05), 0 4px 16px -2px rgba(15, 23, 42, 0.05)',
        card: '0 8px 24px -6px rgba(15, 23, 42, 0.08), 0 2px 6px -1px rgba(15, 23, 42, 0.04)',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
      animation: {
        marquee: 'marquee 28s linear infinite',
      },
    },
  },
  plugins: [],
};
