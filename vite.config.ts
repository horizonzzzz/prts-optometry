import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';

const rootDir = dirname(fileURLToPath(import.meta.url));

const MPA_ROUTES: Readonly<Record<string, string>> = {
  '/index': '/index.html',
  '/index/': '/index.html',
  '/optometry': '/optometry.html',
  '/optometry/': '/optometry.html',
  '/m3': '/m3.html',
  '/m3/': '/m3.html',
  '/legacy-dom': '/legacy-dom.html',
  '/legacy-dom/': '/legacy-dom.html',
};

function mpaDevRewrite(): Plugin {
  return {
    name: 'mpa-dev-rewrite',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (!req.url) return next();
        const [pathname, search = ''] = req.url.split('?');
        const target = MPA_ROUTES[pathname];
        if (target) req.url = search ? `${target}?${search}` : target;
        next();
      });
    },
  };
}

export default defineConfig({
  base: '/',
  plugins: [mpaDevRewrite(), react(), cloudflare()],
  build: {
    rollupOptions: {
      input: {
        index: resolve(rootDir, 'index.html'),
        optometry: resolve(rootDir, 'optometry.html'),
        m3: resolve(rootDir, 'm3.html'),
        'legacy-dom': resolve(rootDir, 'legacy-dom.html'),
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 15173,
    open: true,
  },
});
