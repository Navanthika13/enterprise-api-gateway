/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#162235',
        muted: '#718096',
        canvas: '#f4f7fb',
        accent: '#315efb',
      },
      boxShadow: {
        panel: '0 12px 40px rgba(27, 46, 80, 0.07)',
      },
    },
  },
  plugins: [],
};
