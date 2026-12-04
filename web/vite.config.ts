import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api/yahoo': {
        target: 'https://query1.finance.yahoo.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/yahoo/, ''),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        },
      },
      '/api/twse-mis': {
        target: 'https://mis.twse.com.tw',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api\/twse-mis/, ''),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
          Referer: 'https://mis.twse.com.tw/stock/fibest.jsp',
        },
      },
      '/api/twse-open': {
        target: 'https://openapi.twse.com.tw',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/twse-open/, ''),
      },
      '/api/tpex-open': {
        target: 'https://www.tpex.org.tw/openapi',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/tpex-open/, ''),
      },
      '/api/cnyes-ws': {
        target: 'https://ws.api.cnyes.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/cnyes-ws/, ''),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
          Referer: 'https://www.cnyes.com/',
        },
      },
      '/api/finmind': {
        target: 'https://api.finmindtrade.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/finmind/, ''),
      },
    },
  },
})
