// Abre o site montado em http://localhost:4173 para você ver antes de publicar.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const pasta = fileURLToPath(new URL('../dist/', import.meta.url));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.xml': 'application/xml' };
const porta = Number(process.env.PORT) || 4173;

createServer(async (req, res) => {
  try {
    let caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (caminho.endsWith('/')) caminho += 'index.html';
    const alvo = normalize(join(pasta, caminho));
    if (!alvo.startsWith(pasta.endsWith(sep) ? pasta : pasta + sep)) throw new Error('fora da pasta');
    const corpo = await readFile(alvo);
    res.writeHead(200, { 'content-type': TIPOS[extname(alvo)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(corpo);
  } catch { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Página não encontrada'); }
}).listen(porta, '127.0.0.1', () => console.log(`http://localhost:${porta}`));
