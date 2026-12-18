import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'path'

// https://vite.dev/config/
export default defineConfig({
    plugins: [
        react(),
        tailwindcss(),
        {
            name: 're-quote-dev-entry',
            configureServer(server) {
                server.middlewares.use((req, _res, next) => {
                    if (req.url && (req.url === '/re-quote' || req.url.startsWith('/re-quote/') || req.url.startsWith('/re-quote?'))) {
                        req.url = '/re-quote.html';
                    } else if (req.url && (req.url === '/pwa-test' || req.url.startsWith('/pwa-test/') || req.url.startsWith('/pwa-test?'))) {
                        req.url = '/pwa-test.html';
                    }
                    next();
                });
            },
        },
    ],
    build: {
        rollupOptions: {
            input: {
                main: resolve(__dirname, 'index.html'),
                requote: resolve(__dirname, 're-quote.html'),
                pwatest: resolve(__dirname, 'pwa-test.html'),
            },
        },
    },
    resolve: {
        alias: {
            '@': resolve(__dirname, 'src'),
        },
    },
    server: {
        proxy: {
            '/api': {
                target: 'http://127.0.0.1:5001',
                changeOrigin: true,
                secure: false,
            },
        },
    },
})
