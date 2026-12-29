/** SpeakMate AI design tokens: warm coral, peach, cream, green & charcoal editorial theme. */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        coral: { DEFAULT: "#FF6F4E", deep: "#E65838", soft: "#FF8A65", tint: "#FFF0EA" },
        peach: { DEFAULT: "#FFB199", light: "#FFE0D6" },
        cream: "#FFF7F2",
        ivory: { DEFAULT: "#FFF7F2", raised: "#FFFFFF", sunk: "#FFF0EA" },
        charcoal: { DEFAULT: "#1F2937", soft: "#4B5563", muted: "#6B7280" },
        line: "#F2DDD4",
        emerald: { DEFAULT: "#2ECC71", deep: "#1C8E4C", tint: "#E9FBF0" },
        green: { DEFAULT: "#2ECC71", deep: "#1C8E4C", tint: "#E9FBF0" },
        amber: { DEFAULT: "#D97706", tint: "#FEF3E2" },
        rose: { DEFAULT: "#DC4C3E", tint: "#FDECE9" },
      },
      backgroundImage: {
        "peach-canvas": "linear-gradient(110deg, #FFF7F2, #FFE0D6)",
        "coral-btn": "linear-gradient(90deg, #FF6F4E, #FF8A65)",
        "peach-accent": "linear-gradient(135deg, #FFB199, #FF6F4E)",
      },
      fontFamily: {
        sans: ['"Manrope"', "system-ui", "sans-serif"],
        display: ['"Newsreader"', "Georgia", "serif"],
      },
      borderRadius: { card: "20px", panel: "26px" },
      boxShadow: {
        card: "0 2px 6px rgba(31,41,55,.04), 0 10px 28px -12px rgba(255,111,78,.12)",
        lift: "0 6px 16px rgba(31,41,55,.06), 0 22px 44px -16px rgba(255,111,78,.20)",
        coral: "0 8px 20px -8px rgba(255,111,78,.55)",
      },
    },
  },
  plugins: [],
};
