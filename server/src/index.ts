import { createApp } from './app.js';

const PORT = Number(process.env.LLMSELFIE_PORT || 4310);
const HOST = '127.0.0.1';

const app = createApp();
const server = app.listen(PORT, HOST, () => {
  console.log(`\n  LLMSelfie Setup Wizard running at http://${HOST}:${PORT}\n`);
});

function shutdown() {
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
