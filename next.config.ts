import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Значок разработки стоял поверх корзины в углу колонки. Ошибки показываются и без него.
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        // Обновления service worker должны доходить до устройств сразу.
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
