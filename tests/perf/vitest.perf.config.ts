import { defineConfig } from "vitest/config";

// Зөвхөн хурдны тестийн өгөгдөл үүсгэгч (npm test-д орохгүй)
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/perf/**/*.perf.ts"],
    testTimeout: 600000,
  },
});
