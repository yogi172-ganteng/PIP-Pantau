import dotenv from 'dotenv';
dotenv.config({ path: '.env.local', override: true });
import { startServer } from './server/index.ts';

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
