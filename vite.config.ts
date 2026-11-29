import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // React and Vite's preload helper are shared by the landing page and
          // the lazily loaded 3D room. Pin them to their own chunk so the
          // landing page never has to fetch the three.js chunks to get them.
          if (
            id.indexOf("vite/preload-helper") !== -1 ||
            /\/node_modules\/(react|react-dom|scheduler)\//.test(id)
          ) {
            return "react";
          }
          if (id.indexOf("/node_modules/three/") !== -1) return "three-core";
          if (
            id.indexOf("/node_modules/@react-three/") !== -1 ||
            id.indexOf("/node_modules/three-stdlib/") !== -1
          ) {
            return "three-helpers";
          }
          if (
            id.indexOf("/node_modules/framer-motion/") !== -1 ||
            id.indexOf("/node_modules/motion-dom/") !== -1 ||
            id.indexOf("/node_modules/motion-utils/") !== -1
          ) {
            return "motion";
          }
          return undefined;
        },
      },
    },
  },
});
