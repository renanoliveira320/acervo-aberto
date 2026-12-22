// Desenha a imagem que aparece quando alguém compartilha um link do site (PNG de 1200 x 630).
// Uso: node scripts/cartoes.mjs   (depois de montar.mjs, porque lê e grava em dist/)
// Usa o Chrome, o Edge ou o Chromium que já existe na máquina. NAVEGADOR=caminho escolhe outro.
import { readFile, writeFile, mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import '../src/comum.js';
import '../src/azulejos.js';
import { arte, dataLonga } from './revista.mjs';

const { esc, NIVEIS, porExtenso } = globalThis.Acervo;
const { moldes, peca, areas: modulos } = globalThis.Azulejos;
const RAIZ = new URL('../', import.meta.url);
const DIST = new URL('dist/', RAIZ);
if (!existsSync(new URL('index.html', DIST))) throw new Error('Rode node scripts/montar.mjs antes: dist/ está vazio.');

const [inicio, edicoes, site, { areas }, guia, avatares] = await Promise.all([
  readFile(new URL('index.html', DIST), 'utf8'),
  readFile(new URL('edicoes.json', DIST), 'utf8').then(JSON.parse),
  readFile(new URL('site.json', RAIZ), 'utf8').then(JSON.parse),
  readFile(new URL('dados/areas.json', RAIZ), 'utf8').then(JSON.parse),
  readFile(new URL('dados/guia.json', RAIZ), 'utf8').then(JSON.parse),
  readdir(new URL('avatares/', DIST)),
]);
const { projetos, programas, kits } = JSON.parse(inicio.match(/<script type="application\/json" id="dados">([\s\S]*?)<\/script>/)[1]);
const porSlug = new Map(projetos.map((r) => [r.slug, r]));
const fixos = projetos.filter((r) => !r.novidade);

/* o desenho de cada cartão */
const arquivoDe = new Map(avatares.map((a) => [a.replace(/\.\w+$/, ''), new URL(`avatares/${a}`, DIST).href]));
const foto = (r) => (arquivoDe.has(r.dono) ? `<img src="${esc(arquivoDe.get(r.dono))}" alt="">` : '');
const marca = `<p class="marca"><span>${[0, 1, 3, 2].map((g) => peca('ia', g)).join('')}</span>${esc(site.nome)}</p>`;
const cartao = (titulo, texto, pe, lado) => `<div class="fala">${marca}<div class="meio"><h1>${esc(titulo)}</h1><p>${esc(texto)}</p></div><p class="pe">${esc(pe)}</p></div>${lado}`;
const blocos = (colunas, itens) => `<div class="blocos" style="--n:${colunas}">${itens.join('')}</div>`;
const logoGrande = (r) => `<div class="branco">${foto(r)}</div>`;

const cartoes = [
  ['inicio', cartao('O melhor do GitHub, explicado em português', `${fixos.length} projetos em ${areas.length} áreas, com edição nova toda segunda-feira.`, '',
    blocos(4, Array.from({ length: 24 }, (_, i) => peca(modulos[(i * 5 + Math.floor(i / 4)) % modulos.length], (i * 3 + Math.floor(i / 4)) % 4))))],
  ['trocar', `<div class="trocar">${marca}<h1>O que você quer parar de pagar?</h1><p class="riscos">${programas.slice(0, 13).map((p, i) => `<span${[0, 2, 5, 7, 10].includes(i) ? ' class="sim"' : ''}>${esc(p.nome)}</span>`).join(' ')}</p></div>`],
  ['comecar', cartao(guia.titulo, 'Do que é um repositório até enviar sua primeira melhoria a um projeto.', `Guia em ${guia.trilhas.reduce((s, t) => s + t.passos.length, 0)} passos, em português`,
    blocos(3, guia.trilhas.flatMap((t, n) => t.passos.map((_, i) => peca(t.area, (i + n) % 4)))))],
  ...edicoes.map((e) => [`edicao-${e.numero}`, cartao(e.titulo, e.frase, `Edição ${e.numero}, ${dataLonga(e.data)}`, arte(e, 3, 4))]),
  ...areas.map((a) => [`area-${a.id}`, cartao(a.nome, a.sobre, `${fixos.filter((r) => r.area === a.id).length} projetos explicados em português`, blocos(2, [0, 1, 3, 2, 0, 1].map((g) => peca(a.id, g))))]),
  ...kits.map((k) => [`kit-${k.id}`, cartao(k.titulo, k.frase, k.itens.map((i) => porSlug.get(i.slug).nome).join(', '),
    blocos(3, k.itens.flatMap((i, n) => { const r = porSlug.get(i.slug); return [peca(r.area, n % 4), logoGrande(r), peca(r.area, (n + 2) % 4)]; })))]),
  ...projetos.map((r) => [`repo-${r.slug}`, cartao(r.nome, r.resumo, `${NIVEIS[r.nivel]}. ${porExtenso(r.estrelas)} estrelas no GitHub.`,
    blocos(2, [peca(r.area, 0), peca(r.area, 1), logoGrande(r), peca(r.area, 2), peca(r.area, 3), peca(r.area, 0)]))]),
];

const css = `
:root { --t-azul: #1a3a8f; --t-branco: #fff; --t-claro: #bccbe8; --t-grafite: #14171f }
* { box-sizing: border-box; margin: 0; min-width: 0 }
body { width: 1200px; height: 630px; overflow: hidden; background: #fff; color: #14171f; font: 32px/1.35 "Mona Sans", "Segoe UI", "Noto Sans", sans-serif }
#cartao { display: grid; grid-template-columns: minmax(0, 1fr) auto; width: 1200px; height: 630px }
.peca { display: block; width: 100%; aspect-ratio: 1; rotate: calc(var(--g) * 90deg) }
.fala { display: flex; flex-direction: column; height: 630px; padding: 52px 56px 48px 64px }
.marca { display: flex; align-items: center; gap: 16px; font-size: 27px; font-stretch: 112%; font-weight: 600 }
.marca span { display: grid; grid-template-columns: 19px 19px }
.meio { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; margin-block: 34px 24px; overflow: hidden }
h1 { font-size: var(--t, 92px); font-stretch: 112%; font-weight: 600; line-height: 1.06; letter-spacing: -.025em; text-wrap: balance; padding-bottom: .1em }
.meio p { margin-top: 14px; color: #454b59; font-size: 35px; line-height: 1.32; text-wrap: pretty }
.pe { font-size: 25px; font-weight: 600 }
.blocos { display: grid; grid-template-columns: repeat(var(--n), calc(630px / (var(--linhas)))); height: 630px }
.arte { display: grid; grid-template: repeat(var(--r), 1fr) / repeat(var(--c), 1fr); height: 630px; aspect-ratio: var(--c) / var(--r) }
.branco { display: grid; place-items: center; background: #fff }
.branco img { width: 68%; aspect-ratio: 1; object-fit: cover }
.trocar { --t: 74px; grid-column: 1 / -1; padding: 52px 64px; background: #14171f; color: #fff; overflow: hidden }
.trocar h1 { margin-top: 46px }
.riscos { display: flex; flex-wrap: wrap; gap: 8px 34px; margin-top: 30px; font-size: 44px; font-stretch: 112%; font-weight: 500; letter-spacing: -.02em }
.riscos span { position: relative; white-space: nowrap }
.riscos .sim { color: #98a2b8 }
.riscos .sim::after { content: ""; position: absolute; inset: 54% -5px auto; height: 5px; background: #9db8f5 }`;

// Mostra um cartão por vez, espera as imagens e diminui o título até tudo caber.
const mostrar = `async (html, linhas) => {
  const c = document.getElementById('cartao');
  c.innerHTML = html; c.style.setProperty('--linhas', linhas);
  await Promise.all([...c.querySelectorAll('img')].map((i) => i.decode().catch(() => i.remove())));
  const meio = c.querySelector('.meio'), h = c.querySelector('h1');
  if (meio) for (let t = 92; t > 40; t -= 4) {
    h.style.setProperty('--t', t + 'px');
    if (meio.scrollHeight <= meio.clientHeight && h.scrollWidth <= h.clientWidth) break;
  }
  return !meio || meio.scrollHeight <= meio.clientHeight;
}`;

/* navegador sem janela, comandado pelo protocolo de depuração */
const candidatos = [process.env.NAVEGADOR,
  ...['PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA'].filter((v) => process.env[v]).flatMap((v) => [join(process.env[v], 'Google/Chrome/Application/chrome.exe'), join(process.env[v], 'Microsoft/Edge/Application/msedge.exe')]),
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'];
const navegador = candidatos.find((c) => c && existsSync(c));
if (!navegador) throw new Error('Não achei Chrome, Edge nem Chromium. Indique o caminho na variável NAVEGADOR.');

const pasta = await mkdtemp(join(tmpdir(), 'cartoes-'));
const processo = spawn(navegador, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${pasta}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--allow-file-access-from-files',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  // A máquina do GitHub Actions não permite a proteção interna do Chrome. O HTML aberto é só o nosso.
  ...(process.env.CI && process.platform === 'linux' ? ['--no-sandbox'] : []), 'about:blank'], { stdio: 'ignore' });
const saiu = new Promise((ok) => processo.once('exit', ok));
processo.once('error', (e) => { console.error(e.message); });

async function conectar() {
  const porta = join(pasta, 'DevToolsActivePort');
  for (let n = 0; ; n++) {
    const [numero, caminho] = existsSync(porta) ? (await readFile(porta, 'utf8')).split('\n') : [];
    if (caminho) {
      const ws = new WebSocket(`ws://127.0.0.1:${numero}${caminho}`);
      await new Promise((ok, erro) => { ws.onopen = ok; ws.onerror = () => erro(new Error('O navegador não aceitou a conexão.')); });
      return ws;
    }
    if (n > 200 || processo.exitCode !== null) throw new Error('O navegador não abriu.');
    await new Promise((ok) => setTimeout(ok, 100));
  }
}

try {
  const ws = await conectar();
  const espera = new Map(), eventos = [];
  let numero = 0;
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const { ok, erro } = espera.get(m.id) ?? {}; if (!espera.delete(m.id)) return; return m.error ? erro(new Error(m.error.message)) : ok(m.result); }
    for (const o of eventos.filter((o) => o.metodo === m.method && o.sessao === m.sessionId)) { eventos.splice(eventos.indexOf(o), 1); o.ok(m.params); }
  };
  ws.onclose = () => { for (const { erro } of espera.values()) erro(new Error('O navegador fechou no meio do trabalho.')); };
  // Nenhum pedido espera para sempre: se o navegador travar, a montagem falha com uma mensagem clara.
  const comLimite = (promessa, oque) => {
    let alarme;
    return Promise.race([promessa, new Promise((_, erro) => { alarme = setTimeout(() => erro(new Error(`O navegador não respondeu a ${oque} em 20 segundos.`)), 20000); })]).finally(() => clearTimeout(alarme));
  };
  const pedir = (method, params = {}, sessionId) => comLimite(new Promise((ok, erro) => { espera.set(++numero, { ok, erro }); ws.send(JSON.stringify({ id: numero, method, params, sessionId })); }), method);
  const aguardar = (metodo, sessao) => comLimite(new Promise((ok) => eventos.push({ metodo, sessao, ok })), metodo);

  const pagina = join(pasta, 'cartao.html');
  await writeFile(pagina, `<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Mona+Sans:wdth,wght@75..125,200..900&display=block"><style>${css}</style>${moldes()}<div id="cartao"></div><script>window.mostrar = ${mostrar}</script></html>`);
  await rm(new URL('cartoes/', DIST), { recursive: true, force: true });
  await mkdir(new URL('cartoes/', DIST), { recursive: true });

  const fila = [...cartoes], apertados = [];
  let bytes = 0, comFonte = true;
  await Promise.all(Array.from({ length: 3 }, async () => {
    const { targetId } = await pedir('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await pedir('Target.attachToTarget', { targetId, flatten: true });
    const avaliar = async (expression) => {
      const r = await pedir('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    await pedir('Page.enable', {}, sessionId);
    await pedir('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false }, sessionId);
    const carregou = aguardar('Page.loadEventFired', sessionId);
    await pedir('Page.navigate', { url: pathToFileURL(pagina).href }, sessionId);
    await carregou;
    comFonte &&= await avaliar(`Promise.all(['600 92px "Mona Sans"', '400 35px "Mona Sans"']).then((f) => Promise.all(f.map((x) => document.fonts.load(x)))).then((f) => f.every((x) => x.length > 0)).catch(() => false)`);
    for (let par; (par = fila.shift()); ) {
      const [nome, html] = par;
      const linhas = nome === 'inicio' ? 6 : nome === 'comecar' || nome.startsWith('kit-') ? 5 : 3;
      if (!await avaliar(`mostrar(${JSON.stringify(html)}, ${linhas})`)) apertados.push(nome);
      const { data } = await pedir('Page.captureScreenshot', { format: 'png' }, sessionId);
      const png = Buffer.from(data, 'base64');
      bytes += png.length;
      await writeFile(new URL(`cartoes/${nome}.png`, DIST), png);
    }
  }));
  if (!comFonte) console.warn('  a fonte Mona Sans não carregou: as imagens saíram com a fonte do sistema.');
  if (apertados.length) console.warn(`  texto cortado em: ${apertados.join(', ')}`);
  console.log(`${cartoes.length} imagens de compartilhamento, ${Math.round(bytes / cartoes.length / 1024)} KB cada em média.`);
  pedir('Browser.close').catch(() => {});
  await Promise.race([saiu, new Promise((ok) => setTimeout(ok, 5000))]);
} finally {
  if (processo.exitCode === null) { processo.kill(); await Promise.race([saiu, new Promise((ok) => setTimeout(ok, 3000))]); }
  await rm(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => console.warn(`  sobrou uma pasta temporária: ${pasta}`));
}
