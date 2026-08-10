// Standalone config: the main vite.config.ts pulls in the Lovable TanStack Start
// plugin stack, which is unnecessary (and fragile) for pure unit tests.
import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
