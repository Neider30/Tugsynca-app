import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        baru: "#facc15",
        tesoro: "#d946ef",
        rosario: "#7e22ce",
        anibal: "#22c55e",
      },
      boxShadow: {
        panel: "0 18px 60px rgba(15, 23, 42, 0.16)",
      },
      backgroundImage: {
        harbor: "radial-gradient(circle at 15% 20%, rgba(250, 204, 21, 0.20), transparent 35%), radial-gradient(circle at 80% 10%, rgba(217, 70, 239, 0.16), transparent 40%), radial-gradient(circle at 70% 75%, rgba(34, 197, 94, 0.14), transparent 38%), linear-gradient(180deg, #ecfeff 0%, #ffffff 65%)",
      },
    },
  },
  plugins: [],
};

export default config;
