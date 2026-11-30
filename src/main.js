import { config } from './config/index.js';
import { createApp } from './http/server.js';

const app = createApp();
app.listen(config.port, config.host, () => {
  console.log(`${config.name} v${config.version} listening on http://${config.host}:${config.port}`);
  console.log(`  prefix: ${config.apiPrefix}  ·  auth: JWT (Baerer, RS256)`);
});
