import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    exclude: [
      "**/node_modules/**",
      "**/.next/**",
      "**/.open-next/**",
      "**/dist/**",
      "**/tmp*/**",
      "**/artifacts/**",
      "**/archives/**",
      "**/.agents/**",
      // Claude Code's own folder, including other sessions' git worktrees (copies of the repo).
      "**/.claude/**"
    ]
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url))
    }
  }
});
