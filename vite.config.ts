import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

/**
 * Plain Vite config. This used to be `@lovable.dev/vite-tanstack-config`, which hid the plugin
 * list, the port and the build target behind one import; the project now builds and runs on its
 * own, with nothing from Lovable in the chain.
 *
 * Plugin order matters: tsConfigPaths and tailwind before tanstackStart, and react last, because
 * TanStack Start generates the route tree that React then compiles.
 */
export default defineConfig({
  plugins: [
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tailwindcss(),
    tanstackStart({
      // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
      server: { entry: "server" },
    }),
    react(),
  ],
  server: {
    port: 8080,
    strictPort: true,
    host: true,
  },
  preview: {
    port: 8080,
    strictPort: true,
  },
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
    // React must resolve to one copy, or hooks break across the TanStack packages.
    dedupe: ["react", "react-dom", "@tanstack/react-router", "@tanstack/react-query"],
  },
});
