/** @type {import('tailwindcss').Config} */
export default {
  content: ["./src/**/*.{ts,tsx}"],
  // Preflight is disabled: the shipped CSS only contains the utilities the
  // component actually uses, so it never resets/alters the consumer's styles.
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {
      transitionDuration: {
        400: "400ms",
      },
    },
  },
  plugins: [],
};
