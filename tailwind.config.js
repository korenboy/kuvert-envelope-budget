/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  // Light only in v1.0. 'class' (not 'media') because NativeWind's media mode throws on web.
  darkMode: 'class',
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      // Mirrors src/constants/theme.ts `colors` (checked by the theme drift test).
      colors: {
        primary: { DEFAULT: '#1F5D4C', foreground: '#FFFFFF', soft: '#DCEBE5' },
        accent: { DEFAULT: '#C89B5A', soft: '#F3E7D3' },
        background: '#FAF7F2',
        surface: { DEFAULT: '#FFFFFF', muted: '#F4EFE7' },
        border: '#E3DCD0',
        divider: '#EFE9DF',
        track: '#ECE6DB',
        text: { DEFAULT: '#1E2421', muted: '#5E6A64' },
        placeholder: '#66706B',
        success: { DEFAULT: '#2E7D4F', soft: '#DFF0E5' },
        danger: { DEFAULT: '#B3261E', soft: '#F8E1DE' },
        warning: { DEFAULT: '#9A5B00', soft: '#F6EAD5' },
        overlay: 'rgba(30,36,33,0.4)',
      },
      // Mirrors `radius`. Replaces Tailwind's sm/md/lg/xl defaults.
      borderRadius: {
        sm: '10px',
        md: '14px',
        lg: '20px',
        xl: '24px',
        full: '999px',
      },
      // Mirrors `spacing`.
      spacing: {
        screen: '20px',
        card: '16px',
        'card-loose': '18px',
        section: '20px',
      },
    },
  },
  plugins: [],
};
