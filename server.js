import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const TARGET = (process.env.TARGET_DOMAIN || '').replace(/\/$/, '');

const server = createServer(async (req, res) => {
  if (!TARGET) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    return res.end('TARGET_DOMAIN environment variable is not set');
  }

  try {
    const targetUrl = TARGET + req.url;

    const headers = {};
    for (const [key, value] of Object.entries(req.headers)) {
      const k = key.toLowerCase();
      if (['host', 'connection', 'keep-alive', 'proxy-', 'te', 'trailer', 'upgrade'].some(h => k.includes(h))) continue;
      headers[k] = value;
    }

    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : Readable.toWeb(req),
      duplex: 'half',
      redirect: 'manual'
    });

    res.writeHead(upstream.status, Object.fromEntries(upstream.headers));
    if (upstream.body) {
      await pipeline(Readable.fromWeb(upstream.body), res);
    } else {
      res.end();
    }
  } catch (e) {
    console.error('Proxy error:', e);
    if (!res.headersSent) {
      res.writeHead(502);
      res.end('Bad Gateway');
    }
  }
});

const port = process.env.PORT || 8080;
server.listen(port, '0.0.0.0', () => {
  console.log(`🚀 XHTTP Relay listening on http://0.0.0.0:${port}`);
});
