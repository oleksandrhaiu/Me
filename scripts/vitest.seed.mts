import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Запуск scripts/seed-demo.ts: npm run seed:demo. Обычный npm test его не трогает. */
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } },
  plugins: [
    {
      // Серверные модули импортируют server-only, вне Next он бросает ошибку.
      name: "server-only",
      enforce: "pre",
      resolveId: (id) => (id === "server-only" ? "\0server-only" : null),
      load: (id) => (id === "\0server-only" ? "export {};" : null),
    },
  ],
  test: {
    include: ["scripts/seed-demo.ts"],
    environment: "node",
    reporters: ["dot"],
  },
});
