import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev the API base is empty (see src/api/client.js), so requests are relative
// and this proxy forwards them to the local API server — making `npm run dev`
// behave like production's split origin without CORS pain. Point the proxy at
// wherever the API dev server runs (default 3001).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3001',
      '/uploads': 'http://localhost:3001',
    },
  },
});
