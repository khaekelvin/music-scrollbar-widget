/** @type {import('tailwindcss').Config} */
export default {
  content: ["./src/**/*.{ts,tsx}"],
  // Every utility is prefixed with "rsw-" so the shipped CSS can never
  // collide with the consumer's own classes (no global pollution).
  prefix: "rsw-",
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
