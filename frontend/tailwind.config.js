/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'sans-serif'],
      },
      colors: {
        navy: {
          950: '#070B14',
          900: '#0B1220',
          800: '#111A2E',
          700: '#1B2845',
        },
        emerald: {
          500: '#10B981',
          600: '#059669',
        },
      },
    },
  },
  plugins: [],
};
