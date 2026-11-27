/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#050810',
          900: '#070B14',
          850: '#0A0F1D',
          800: '#0D1322',
          700: '#131C31',
          600: '#1B2742',
        },
        luminous: {
          indigo: '#6366F1',
          cyan: '#06B6D4',
          emerald: '#10B981',
          rose: '#F43F5E',
          amber: '#F59E0B',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        glass: '0 8px 32px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        glowIndigo: '0 0 40px -10px rgba(99, 102, 241, 0.45)',
        glowCyan: '0 0 40px -10px rgba(6, 182, 212, 0.4)',
        glowEmerald: '0 0 36px -10px rgba(16, 185, 129, 0.4)',
        glowRose: '0 0 36px -10px rgba(244, 63, 94, 0.4)',
      },
      animation: {
        'float-slow': 'floatSlow 6s ease-in-out infinite',
        'float-delayed': 'floatSlow 7.5s ease-in-out 1.5s infinite',
        'pulse-subtle': 'pulseSubtle 3s ease-in-out infinite',
        'beam-flow': 'beamFlow 1.8s linear infinite',
      },
      keyframes: {
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        pulseSubtle: {
          '0%, 100%': { opacity: '0.65' },
          '50%': { opacity: '1' },
        },
        beamFlow: {
          '0%': { strokeDashoffset: '24' },
          '100%': { strokeDashoffset: '0' },
        },
      },
    },
  },
  plugins: [],
};
