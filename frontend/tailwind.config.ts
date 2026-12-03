import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/providers/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // CareerPilot design tokens: one blue accent, ink, semantic tones.
        brand: {
          50: '#e7edfd',
          100: '#d9e2fc',
          200: '#8faaff',
          500: '#4a73f0',
          600: '#1e4fd8',
          700: '#163ba8',
          900: '#1e3a8a',
        },
        ink: '#0e1726',
        // design's warm « paper » neutrals replace Tailwind's cool slate, so every page follows the design
        slate: {
          50: '#fbfaf7',
          100: '#f5f4ef',
          200: '#e4e2da',
          300: '#d6d2c6',
          400: '#aeb6c4',
          500: '#5a6372',
          600: '#3b4556',
          700: '#34425c',
          800: '#1f2a3b',
          900: '#0e1726',
          950: '#080d17',
        },
        // design's semantic tones (ok #DDF3E4/#14532D, warn #FCEFD9/#7A4208, danger #FDE3E1/#8A1C1C)
        emerald: {
          50: '#ecf8f0', 100: '#ddf3e4', 200: '#b9e6c8', 300: '#86d0a2', 400: '#4fb67a', 500: '#1f9d55',
          600: '#1a8549', 700: '#166b3c', 800: '#14532d', 900: '#0f3d22', 950: '#082414',
        },
        amber: {
          50: '#fdf5e8', 100: '#fcefd9', 200: '#f6d9a8', 300: '#ecb96b', 400: '#d9822b', 500: '#c06f1c',
          600: '#a35a00', 700: '#8a4b05', 800: '#7a4208', 900: '#5c3106', 950: '#3a1e03',
        },
        red: {
          50: '#fdf1ef', 100: '#fde3e1', 200: '#f3c1bc', 300: '#e99a92', 400: '#e03131', 500: '#c62828',
          600: '#b42318', 700: '#9b1c1c', 800: '#8a1c1c', 900: '#5f1414', 950: '#3a0b0b',
        },
      },
      fontFamily: {
        sans: ['var(--font-geist)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'var(--font-geist)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-geist-mono)', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
