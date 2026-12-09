import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleCreateStaff, handleLogin, handleLoginStatus } from './authApi.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export async function createServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/auth/login-status', (req, res) => {
    void handleLoginStatus(req, res);
  });
  app.post('/api/auth/login', (req, res) => {
    void handleLogin(req, res);
  });
  app.post('/api/auth/create-staff', (req, res) => {
    void handleCreateStaff(req, res);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

export async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const app = await createServer();
  app.listen(port, '0.0.0.0', () => {
    console.log(`Pantau PIP server listening on http://0.0.0.0:${port}`);
  });
}
