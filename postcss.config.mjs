// Tailwind entra por PostCSS para que ande igual con webpack (build) y con Turbopack (dev).
// El build usa --webpack porque el servidor de Hostinger tiene una glibc vieja y no puede
// cargar los binarios nativos de Next que Turbopack necesita.
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
