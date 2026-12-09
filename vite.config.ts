import path from 'path';
import { fileURLToPath } from 'url';
import type { IncomingMessage, ServerResponse } from 'http';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { GET as handleReplaysIndex } from './api/replays/index';
import { GET as handleReplaysResolve } from './api/replays/resolve';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function replaysDevApiPlugin(): Plugin {
  return {
    name: 'metime-replays-dev-api',
    configureServer(server) {
      server.middlewares.use(
        async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
          const rawUrl = req.url || '';
          const pathname = rawUrl.split('?')[0];

          if (pathname !== '/api/replays/index' && pathname !== '/api/replays/resolve') {
            next();
            return;
          }

          try {
            const host = req.headers.host || 'localhost:5173';
            const fullUrl = `http://${host}${rawUrl}`;
            const webRequest = new Request(fullUrl, {
              method: req.method || 'GET',
            });

            const webResponse =
              pathname === '/api/replays/index'
                ? await handleReplaysIndex(webRequest)
                : await handleReplaysResolve(webRequest);

            res.statusCode = webResponse.status;
            webResponse.headers.forEach((value, key) => {
              res.setHeader(key, value);
            });

            const bodyText = await webResponse.text();
            res.end(bodyText);
          } catch (err) {
            const message =
              err instanceof Error ? err.message : 'Internal dev middleware error';
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: message }));
          }
        }
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), replaysDevApiPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
});