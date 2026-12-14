import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const backend = "http://localhost:3000";

export default defineConfig(({ mode }) => {
  const { VITE_BACKEND_URL } = loadEnv(mode, process.cwd());

  return {
    define: {
      "import.meta.env.VITE_BACKEND_URL": VITE_BACKEND_URL
        ? JSON.stringify(VITE_BACKEND_URL)
        : "window.location.origin",
    },
    plugins: [
      react({
        babel: {
          plugins: [["babel-plugin-react-compiler"]],
        },
      }),
    ],
    server: {
      proxy: {
        "/api": backend,
        "/uploads": backend,
      },
    },
  };
});
