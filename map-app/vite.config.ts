import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const googlePlacesKey = env.VITE_GOOGLE_PLACES_KEY || env.VITE_GOOGLE_PLACES_API_KEY

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api/restaurants': {
          target: 'http://localhost:3001',
          changeOrigin: true,
          secure: false,
        },
        '/api/places-nearby': {
          target: 'https://places.googleapis.com',
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/api\/places-nearby/, '/v1/places:searchNearby'),
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq) => {
              if (googlePlacesKey) {
                proxyReq.setHeader('X-Goog-Api-Key', googlePlacesKey)
              }
            })
          },
        },
      },
    },
  }
})
