/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          bg: '#f4faf8',
          surface: '#ffffff',
          mint: '#e6f4f0',
          mintHover: '#d7ede7',
          border: '#dcebe6',
          primary: '#0f6b63',
          primaryDark: '#0b524c',
          teal: '#0d9488',
          bright: '#14b8a6',
          text: '#0f2926',
          muted: '#5b7370',
        },
      },
      fontFamily: {
        serif: ['Newsreader', 'Georgia', 'Cambria', '"Times New Roman"', 'Times', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 4px 20px -2px rgba(15, 107, 99, 0.06)',
        card: '0 2px 12px -2px rgba(15, 41, 38, 0.05)',
      },
    },
  },
  plugins: [],
};
