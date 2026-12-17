// Live demo server: serves the built app (dist/) and the live room API on your Wi-Fi.
//   npm run demo   (builds, then starts this)  ->  open the printed Network address
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApi, lanUrls } from './api.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const port = Number(process.env.PORT) || 4173;
const host = process.env.HOST || '0.0.0.0';
const api = createApi();
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.ico': 'image/x-icon' };

if (!fs.existsSync(path.join(root, 'index.html'))) {
  console.error('No build found. Run "npm run build" first (or use "npm run demo").');
  process.exit(1);
}

const server = http.createServer(async (req, res) => {
  if (req.url.startsWith('/api/')) return api(req, res);
  const urlPath = decodeURIComponent(new URL(req.url, 'http://local').pathname);
  let file = path.join(root, urlPath);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, 'index.html');
  res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});

server.listen(port, host, () => {
  console.log('\n  SplitCart live demo is running\n');
  console.log(`  This computer:  http://localhost:${port}/`);
  for (const u of lanUrls(port)) console.log(`  Network:        ${u}   <- open this one so phones can scan the QR`);
  console.log('\n  Phones must be on the same Wi-Fi. Press Ctrl+C to stop.\n');
});
