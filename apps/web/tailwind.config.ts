import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Stage 1 Editorial Design System Palette
        navy: {
          DEFAULT: '#17243A',
          700: '#233B5D',
          800: '#1C2E4A',
          900: '#17243A',
          950: '#0D1522',
        },
        ivory: {
          DEFAULT: '#F8F6F1',
          100: '#F8F6F1',
          200: '#EFECE3',
        },
        sage: {
          DEFAULT: '#82978A',
          100: '#EEF2EF',
          500: '#82978A',
          700: '#5A6E62',
        },
        warmAmber: {
          DEFAULT: '#E9A23B',
          50: '#FDF6EA',
          100: '#FAE8C8',
          400: '#EEB25B',
          500: '#E9A23B',
          600: '#D18924',
        },
        ink: {
          DEFAULT: '#202938',
          secondary: '#566173',
          muted: '#687385',
        },
        hairline: '#E6E8EB',
        // Existing semantic scales preserved for unapproved secondary routes until Stages 3-5
        brand: {
          50: '#EEF2FF',
          100: '#E0E7FF',
          200: '#C7D2FE',
          300: '#A5B4FC',
          400: '#818CF8',
          500: '#6366F1',
          600: '#4F46E5',
          700: '#4338CA',
          800: '#3730A3',
          900: '#312E81',
          950: '#1E1B4B',
        },
        accent: {
          50: '#FDF6EA',
          100: '#FAE8C8',
          200: '#F5D59B',
          300: '#F1C16E',
          400: '#EEB25B',
          500: '#E9A23B',
          600: '#D18924',
          700: '#B45309',
          800: '#92400E',
          900: '#78350F',
          950: '#451A03',
        },
        darkBg: '#0D1522',
        darkCard: '#141F30',
        darkCardSubtle: '#17243A',
        darkBorder: '#233B5D',
        darkBorderSubtle: 'rgba(255, 255, 255, 0.08)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        heading: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.25rem',
        '4xl': '1.5rem',
      },
      boxShadow: {
        'elevation-1': '0 1px 3px rgba(23, 36, 58, 0.06), 0 1px 2px rgba(23, 36, 58, 0.04)',
        'elevation-2': '0 8px 24px -6px rgba(23, 36, 58, 0.08), 0 2px 6px -1px rgba(23, 36, 58, 0.04)',
        'elevation-3': '0 20px 40px -12px rgba(23, 36, 58, 0.12), 0 4px 12px -2px rgba(23, 36, 58, 0.05)',
        glass: '0 8px 24px rgba(23, 36, 58, 0.06)',
        'glow-brand': '0 4px 14px rgba(23, 36, 58, 0.16)',
        'glow-accent': '0 4px 14px rgba(233, 162, 59, 0.28)',
        'glow-sm': '0 2px 8px rgba(23, 36, 58, 0.12)',
      },
      keyframes: {
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        'pulse-subtle': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.85' },
        },
      },
      animation: {
        shimmer: 'shimmer 2s infinite linear',
        float: 'float 4s ease-in-out infinite',
        'pulse-subtle': 'pulse-subtle 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
