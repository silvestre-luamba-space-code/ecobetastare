import 'dotenv/config';
import { connectDatabase } from './database.js';
import app from './app.js';

const port = Number(process.env.API_PORT) || 4000;
const host = process.env.API_HOST?.trim() || '127.0.0.1';

async function start(): Promise<void> {
  await connectDatabase();
  const server = app.listen(port, host, () => {
    console.log(`ECO BETA shared API listening at http://${host}:${port}`);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

start().catch((error: unknown) => {
  console.error('Failed to start ECO BETA API:', error);
  process.exitCode = 1;
});
