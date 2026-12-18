import { cwd } from "node:process";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const backend = "http://localhost:3000";

export default defineConfig(({ mode }) => {
  const { VITE_BACKEND_URL } = loadEnv(mode, cwd());
  // Stored image paths already include /uploads/. Older deployments set /upload here.
  const backendUrl = VITE_BACKEND_URL?.replace(/\/$/, "").replace(/\/uploads?$/, "");

  return {
    define: {
      "import.meta.env.VITE_BACKEND_URL": backendUrl
        ? JSON.stringify(backendUrl)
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
