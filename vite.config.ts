import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    fs: {
      strict: true,
      allow: ["web", "public", "node_modules", "index.html"],
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/.e2e/**",
        "**/data/**",
        "**/*.{db,sqlite,sqlite3}*",
      ],
    },
    proxy: { "/api": "http://127.0.0.1:8000" },
  },
  test: { environment: "jsdom", include: ["web/**/*.test.{ts,tsx}"] },
});
