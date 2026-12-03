import { httpServerHandler } from 'cloudflare:node';
import { createServer } from 'node:http';
import app from './app.js';

const server = createServer(app);
server.listen(8787);

export default httpServerHandler({ port: 8787 });
