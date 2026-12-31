import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const port = Number(process.argv[2] || 4173);
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
const root = fileURLToPath(new URL('.', import.meta.url));
createServer(async (req, res) => {
  const route = req.url.split('?')[0];
  const path = route === '/' ? '/index.html' : route;
  if (!/^\/(index\.html|js\/[a-z-]+\.js|css\/[a-z-]+\.css)$/.test(path)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(root + path.slice(1));
    res.writeHead(200, { 'Content-Type': types[path.split('.').pop()] + '; charset=utf-8',
      'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(body);
  } catch { res.writeHead(404).end(); }
}).listen(port, '127.0.0.1', () => console.log('OpenStock at http://127.0.0.1:' + port));
