import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // The AI relay (npm run ai-server) holds model credentials; the app talks to it through this proxy in dev.
    proxy: { '/api/ai': process.env.AI_SERVER_URL ?? 'http://127.0.0.1:8787' },
  },
})
