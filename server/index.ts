import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { LoginAttemptStore, normalizeLoginEmail } from './loginLockout.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function loadFirebaseProjectId(): string | undefined {
  const configPath = path.join(ROOT_DIR, 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    return undefined;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
    if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
      return parsed.projectId;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

const projectId = loadFirebaseProjectId();
const adminApp = projectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId })
  : null;

const loginAttemptStore = new LoginAttemptStore();

export async function createServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/auth/login-status', (req, res) => {
    const email = normalizeLoginEmail(req.body?.email);
    if (!email) {
      res.status(400).json({ error: 'Format email tidak valid.' });
      return;
    }
    const status = loginAttemptStore.getStatus(email);
    if (status.locked) {
      res.status(423).json(status);
      return;
    }
    res.status(200).json(status);
  });

  app.post('/api/auth/login-failure', (req, res) => {
    const email = normalizeLoginEmail(req.body?.email);
    if (!email) {
      res.status(400).json({ error: 'Format email tidak valid.' });
      return;
    }
    const status = loginAttemptStore.recordFailure(email);
    if (status.locked) {
      res.status(423).json(status);
      return;
    }
    res.status(200).json(status);
  });

  app.post('/api/auth/login-success', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Token otorisasi tidak ditemukan.' });
      return;
    }

    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken || !adminApp) {
      res.status(401).json({ error: 'Konfigurasi verifikasi token tidak tersedia.' });
      return;
    }

    try {
      const decoded = await getAdminAuth(adminApp).verifyIdToken(idToken);
      const tokenEmail = normalizeLoginEmail(decoded.email);
      const bodyEmail = normalizeLoginEmail(req.body?.email);
      if (tokenEmail) {
        loginAttemptStore.clear(tokenEmail);
      }
      if (bodyEmail && bodyEmail === tokenEmail) {
        loginAttemptStore.clear(bodyEmail);
      }
      res.status(200).json({ ok: true });
    } catch {
      res.status(401).json({ error: 'Token masuk tidak valid atau kedaluwarsa.' });
    }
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
