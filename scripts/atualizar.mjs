// Busca no GitHub os números da semana: estrelas, licença, última atualização e tendências.
// Uso: node scripts/atualizar.mjs
// Funciona sem senha. Com a variável GITHUB_TOKEN, o limite de consultas é maior.
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fecharEdicao, restam } from './edicao.mjs';

const DADOS = new URL('../dados/', import.meta.url);
const AVATARES = new URL('avatares/', DADOS);
const ler = async (nome, padrao) => {
  const url = new URL(nome, DADOS);
  return existsSync(url) ? JSON.parse(await readFile(url, 'utf8')) : padrao;
};
const gravar = (nome, valor) => writeFile(new URL(nome, DADOS), JSON.stringify(valor, null, 1) + '\n');
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function buscar(url, opcoes = {}, tentativas = 5) {
  for (let n = 1; ; n++) {
    let espera = 1000 * 2 ** n;
    try {
      const r = await fetch(url, { ...opcoes, signal: AbortSignal.timeout(20000) });
      if (r.ok || r.status === 404) return r;
      if (![403, 429, 500, 502, 503, 504].includes(r.status) || n >= tentativas) {
        throw Object.assign(new Error(`${r.status} em ${url}`), { definitivo: true });
      }
      const pedido = Number(r.headers.get('retry-after')) * 1000;
      if (pedido) espera = Math.min(pedido, 60000);
    } catch (erro) {
      if (erro.definitivo || n >= tentativas) throw erro;
    }
    await esperar(espera);
  }
}

const cabecalhos = {
  accept: 'application/vnd.github+json',
  'user-agent': 'feira-livre',
  ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
};

// Roda a tarefa em vários itens ao mesmo tempo, com um teto para não sobrecarregar o GitHub.
async function emParalelo(itens, teto, tarefa) {
  const fila = [...itens.entries()];
  const saida = [];
  await Promise.all(Array.from({ length: teto }, async () => {
    for (let par; (par = fila.shift()); ) saida[par[0]] = await tarefa(par[1]);
  }));
  return saida;
}

const resumir = (r) => ({
  repo: r.full_name,
  estrelas: r.stargazers_count,
  forks: r.forks_count,
  linguagem: r.language,
  licenca: r.license?.spdx_id && r.license.spdx_id !== 'NOASSERTION' ? r.license.spdx_id : null,
  atualizado: r.pushed_at,
  arquivado: r.archived,
  site: /^https?:\/\//.test(r.homepage ?? '') ? r.homepage : null,
  descricao: r.description,
  dono: r.owner.login,
  avatar: r.owner.avatar_url,
});

async function metricas(repos) {
  const lotes = [];
  for (let i = 0; i < repos.length; i += 20) lotes.push(repos.slice(i, i + 20));
  const achados = new Map();
  await emParalelo(lotes, 3, async (lote) => {
    const q = encodeURIComponent(lote.map((r) => `repo:${r}`).join(' '));
    const r = await buscar(`https://api.github.com/search/repositories?per_page=100&q=${q}`, { headers: cabecalhos });
    for (const item of (await r.json()).items ?? []) achados.set(item.full_name.toLowerCase(), resumir(item));
  });
  // Quem não apareceu na busca pode ter mudado de nome: a consulta direta segue o redirecionamento.
  const faltam = repos.filter((r) => !achados.has(r.toLowerCase()));
  await emParalelo(faltam, 4, async (nome) => {
    const r = await buscar(`https://api.github.com/repos/${nome}`, { headers: cabecalhos });
    if (r.status === 404) return console.warn(`  não existe mais: ${nome}`);
    const dados = resumir(await r.json());
    if (dados.repo.toLowerCase() !== nome.toLowerCase()) console.warn(`  mudou de nome: ${nome} agora é ${dados.repo}`);
    achados.set(nome.toLowerCase(), dados);
  });
  return Object.fromEntries(repos.filter((r) => achados.has(r.toLowerCase())).map((r) => [r, achados.get(r.toLowerCase())]));
}

const limpar = (html) => html.replace(/<[^>]+>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();

async function tendencias() {
  const r = await buscar('https://github.com/trending?since=weekly', { headers: { 'user-agent': 'feira-livre' } });
  const html = await r.text();
  return [...html.matchAll(/<article class="Box-row">([\s\S]*?)<\/article>/g)].map(([, bloco]) => ({
    repo: bloco.match(/<h2[\s\S]*?href="\/([^"]+)"/)?.[1],
    ganho: Number(bloco.match(/([\d,]+)\s+stars this week/)?.[1]?.replace(/,/g, '') ?? 0),
    descricao: limpar(bloco.match(/<p class="col-9[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? ''),
  })).filter((t) => t.repo && t.ganho);
}

async function baixarAvatares(lista) {
  await mkdir(AVATARES, { recursive: true });
  const prontos = new Set((await readdir(AVATARES)).map((f) => f.replace(/\.\w+$/, '')));
  const donos = new Map(lista.map((m) => [m.dono.toLowerCase(), m.avatar]));
  const novos = [...donos].filter(([dono]) => !prontos.has(dono));
  await emParalelo(novos, 8, async ([dono, url]) => {
    try {
      const r = await buscar(`${url}${url.includes('?') ? '&' : '?'}s=96`, {}, 3);
      const tipo = r.headers.get('content-type') ?? '';
      const ext = tipo.includes('png') ? 'png' : tipo.includes('jpeg') ? 'jpg' : tipo.includes('gif') ? 'gif' : tipo.includes('webp') ? 'webp' : null;
      if (ext) await writeFile(new URL(`${dono}.${ext}`, AVATARES), Buffer.from(await r.arrayBuffer()));
    } catch (erro) { console.warn(`  sem imagem para ${dono}: ${erro.message}`); }
  });
  return novos.length;
}

const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const [repos, novidades, bloqueados, antigas, historico, edicoes, kits, materias] = await Promise.all([
  ler('repos.json', []), ler('novidades.json', []), ler('bloqueados.json', []), ler('metricas.json', null), ler('historico.json', {}),
  ler('edicoes.json', []), ler('kits.json', []), ler('materias.json', []),
]);

// Se a página de tendências falhar, a edição sai com as da semana anterior.
const emAlta = await tendencias().catch((e) => (console.warn(`  tendências falharam: ${e.message}`), []));
const alta = emAlta.length ? emAlta : antigas?.emAlta ?? [];

const barrados = new Set(bloqueados.map((b) => b.repo.toLowerCase()));
const explicados = new Set([...repos, ...novidades].map((r) => r.repo.toLowerCase()));
// Os que ainda esperam explicação também entram, para já terem números quando a explicação chegar.
const fila = alta.filter((t) => !explicados.has(t.repo.toLowerCase()) && !barrados.has(t.repo.toLowerCase()));
const nomes = [...new Set([...repos, ...novidades, ...fila].map((r) => r.repo))];
const numeros = await metricas(nomes);
if (Object.keys(numeros).length < nomes.length * 0.8) {
  throw new Error(`O GitHub só respondeu ${Object.keys(numeros).length} de ${nomes.length}. Nada foi gravado.`);
}

const baixados = await baixarAvatares(Object.values(numeros));
historico[hoje] = Object.fromEntries(Object.entries(numeros).map(([k, v]) => [k, v.estrelas]));
for (const dia of Object.keys(historico).sort().slice(0, -13)) delete historico[dia];

// Projeto que sumiu ou foi arquivado não vira capa.
const vivos = repos.filter((r) => numeros[r.repo] && !numeros[r.repo].arquivado);
const fechadas = fecharEdicao({ edicoes, dia: hoje, repos: vivos, kits, materias, emAlta: alta });

await Promise.all([
  gravar('edicoes.json', fechadas),
  gravar('metricas.json', { edicao: hoje, emAlta: alta, repos: numeros }),
  gravar('historico.json', historico),
  gravar('fila.json', fila),
]);
const sobram = restam(fechadas, materias);
// No GitHub, o aviso aparece no resumo da execução.
if (sobram < 3) console.log(`${process.env.GITHUB_ACTIONS ? '::warning::' : ''}Matérias escritas para as próximas semanas: ${sobram}. Sem matéria nova em dados/materias.json, a capa usa o texto do catálogo.`);
console.log(`Edição ${fechadas.at(-1).numero}, ${hoje}: ${Object.keys(numeros).length} de ${nomes.length} projetos, ${alta.length} em alta, ${fila.length} esperando explicação, ${baixados} imagens novas.`);
