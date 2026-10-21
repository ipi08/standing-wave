import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    passWithNoTests: true,
    // Every test runs against fixed constants, never the live constants.ts.
    setupFiles: ["src/test-support/setup.ts"],
  },
});
