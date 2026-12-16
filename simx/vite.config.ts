import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  assetsInclude: ["**/*.glb"],
  // Relative asset URLs: the app is served from a nested same-origin path
  // (/simx/<key>/-/), never from the domain root.
  base: "./",
  server: {
    port: 5173,
    strictPort: true,
  },
})
