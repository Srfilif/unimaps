import { createApiServer } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const server = createApiServer({ dataDir: config.dataDir });

server.listen(config.port, config.host, () => {
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : config.port;
  console.log(`UniMaps API listening on http://${config.host}:${port} (data: ${config.dataDir})`);
});

function shutdown(signal: NodeJS.Signals): void {
  console.log(`Received ${signal}, shutting down`);
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
