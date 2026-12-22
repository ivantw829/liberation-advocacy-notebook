/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        ink: {
          950: "#15131A",
          900: "#1A1722",
          850: "#211D2A",
          800: "#272231",
          700: "#322C3E",
          600: "#413A50",
        },
        amber: {
          DEFAULT: "rgb(var(--accent) / <alpha-value>)",
          dim: "rgb(var(--accent-dim) / <alpha-value>)",
          deep: "rgb(var(--accent-deep) / <alpha-value>)",
          glow: "rgb(var(--accent-glow) / <alpha-value>)",
        },
        mist: "#C9A9A6",
        moss: "#4A5D5A",
        cream: "#EDE7E0",
        // 在最亮的卡片底色上仍有 4.5:1 以上的對比
        muted: "#9C95A5",
        line: "#2A2630",
      },
      fontFamily: {
        // 不載入任何線上字型：裝置已安裝則使用，否則退回系統字型
        display: ['"Cormorant Garamond"', "Georgia", '"Times New Roman"', "serif"],
        sans: ["system-ui", '"PingFang TC"', '"PingFang SC"', '"Noto Sans CJK TC"', '"Noto Sans SC"', '"Microsoft JhengHei"', "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        glow: "0 0 24px -6px rgb(var(--accent) / 0.45)",
        card: "0 18px 40px -24px rgba(0,0,0,0.7)",
      },
      keyframes: {
        riseIn: {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        flicker: {
          "0%,100%": { opacity: "0.85" },
          "50%": { opacity: "1" },
        },
        slideInLeft: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(0)" },
        },
        slideInRight: {
          "0%": { transform: "translateX(100%)" },
          "100%": { transform: "translateX(0)" },
        },
        slideUp: {
          "0%": { transform: "translateY(100%)" },
          "100%": { transform: "translateY(0)" },
        },
        splashShake: {
          "0%,100%": { transform: "rotate(0deg)" },
          "15%": { transform: "rotate(-5.5deg)" },
          "30%": { transform: "rotate(5.5deg)" },
          "45%": { transform: "rotate(-4deg)" },
          "60%": { transform: "rotate(4deg)" },
          "75%": { transform: "rotate(-1.5deg)" },
        },
        drawLine: {
          "0%": { strokeDashoffset: "1" },
          "100%": { strokeDashoffset: "0" },
        },
        ribbonDrop: {
          "0%": { transform: "scaleY(0)", opacity: "0" },
          "70%": { transform: "scaleY(1.08)", opacity: "1" },
          "100%": { transform: "scaleY(1)", opacity: "1" },
        },
        dotPop: {
          "0%": { transform: "scale(0)", opacity: "0" },
          "60%": { transform: "scale(1.4)", opacity: "1" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        splashRipple: {
          "0%": { transform: "scale(1)", opacity: "0" },
          "10%": { transform: "scale(1.2)", opacity: "0.8" },
          "100%": { transform: "scale(3.4)", opacity: "0" },
        },
        splashFade: {
          "0%,82%": { opacity: "1" },
          "100%": { opacity: "0" },
        },
      },
      animation: {
        riseIn: "riseIn 0.5s cubic-bezier(0.22,1,0.36,1) both",
        fadeIn: "fadeIn 0.4s ease both",
        flicker: "flicker 4s ease-in-out infinite",
        slideInLeft: "slideInLeft 0.32s cubic-bezier(0.22,1,0.36,1) both",
        slideInRight: "slideInRight 0.32s cubic-bezier(0.22,1,0.36,1) both",
        slideUp: "slideUp 0.36s cubic-bezier(0.22,1,0.36,1) both",
        splashShake: "splashShake 0.7s ease-in-out both",
        drawLine: "drawLine 0.8s cubic-bezier(0.65,0,0.35,1) both",
        ribbonDrop: "ribbonDrop 0.45s cubic-bezier(0.22,1,0.36,1) both",
        dotPop: "dotPop 0.45s cubic-bezier(0.22,1,0.36,1) both",
        splashRipple: "splashRipple 0.9s ease-out both",
        splashFade: "splashFade 2.7s ease-in-out both",
      },
    },
  },
  plugins: [],
};
