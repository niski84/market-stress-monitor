/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        // Bloomberg-style terminal font stack
        mono: ['"Space Mono"', '"JetBrains Mono"', '"Courier New"', 'monospace'],
      },
      colors: {
        terminal: {
          bg:      '#080810',   // near-black deep blue
          surface: '#0e0e1a',   // card background
          card:    '#12121f',   // elevated card
          border:  '#1e1e35',   // subtle borders
          muted:   '#2a2a45',   // inactive / placeholder
          text:    '#d4d4e8',   // primary text
          dim:     '#5a5a7a',   // secondary / metadata
          amber:   '#f5c842',   // Bloomberg primary accent
          green:   '#3ddc84',   // positive / gain
          red:     '#ff4d6a',   // negative / loss / stress
          blue:    '#7aa2f7',   // moving average / neutral
          orange:  '#ff9e64',   // warning tier
          teal:    '#73daca',   // info accent
        },
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
}
