// Monta o site em dist/ a partir dos arquivos de dados/ e src/. Não precisa instalar nada.
// Uso: node scripts/montar.mjs            -> dist/ (site completo)
//      node scripts/montar.mjs --previa   -> previa/index.html (uma página só, com tudo dentro)
import { readFile, writeFile, mkdir, readdir, rm, cp } from 'node:fs/promises';
import '../src/comum.js';
import '../src/azulejos.js';
import { numerar, totalDePassos, trilhas, paginaDoGuia } from './guia.mjs';
import { fecharEdicao, materiaDe } from './edicao.mjs';
import { capaDaSemana, conhecer, emAlta, kitDaSemana, guardadas, arquivo, edicaoInteira } from './revista.mjs';

const { esc, apelido, NIVEIS, logo, linha, ficha, kit, parecidos, juntar } = globalThis.Acervo;
const { moldes, peca, faixa, painel, areas: comModulo } = globalThis.Azulejos;
const RAIZ = new URL('../', import.meta.url);
const texto = (c) => readFile(new URL(c, RAIZ), 'utf8');
const json = async (c) => JSON.parse(await texto(c));
const previa = process.argv.includes('--previa');

const [{ areas, metas }, repos, novidades, bloqueados, metricas, historico, listaProgramas, listaKits, guiaEscrito, materias, edicoesFechadas, site, css, js, comum, azulejos] = await Promise.all([
  json('dados/areas.json'), json('dados/repos.json'), json('dados/novidades.json'), json('dados/bloqueados.json'),
  json('dados/metricas.json'), json('dados/historico.json'), json('dados/programas.json'), json('dados/kits.json'), json('dados/guia.json'), json('dados/materias.json'), json('dados/edicoes.json'), json('site.json'),
  texto('src/estilo.css'), texto('src/app.js'), texto('src/comum.js'), texto('src/azulejos.js'),
]);
// No GitHub, a rotina informa o endereço do site. O de site.json, se preenchido, vale mais.
const URL_SITE = (site.url || process.env.URL_SITE || '').replace(/\/$/, '');

/* junta a curadoria com os números da semana */
const dias = Object.keys(historico).sort();
const passada = dias.filter((d) => new Date(metricas.edicao) - new Date(d) >= 5 * 864e5).pop();
const area = Object.fromEntries(areas.map((a) => [a.id, a]));
for (const a of areas) if (!comModulo.includes(a.id)) throw new Error(`A área ${a.id} não tem azulejo em src/azulejos.js`);
const vistos = new Set();
const completar = (r, novidade) => {
  const m = metricas.repos[r.repo];
  if (!m) { console.warn(`  sem números, ficou de fora: ${r.repo}`); return null; }
  if (!area[r.area] || !NIVEIS[r.nivel]) throw new Error(`Área ou nível inválido em ${r.repo}`);
  // Dois projetos com o mesmo nome não podem derrubar a edição: o segundo usa o endereço completo.
  let slug = apelido(r.nome);
  if (!slug || vistos.has(slug)) slug = apelido(r.repo);
  vistos.add(slug);
  const antes = passada && historico[passada][r.repo];
  const { descricao, avatar, forks, ...numeros } = m;
  // site e licença escritos à mão em repos.json valem mais que os do GitHub.
  return { ...r, ...numeros, site: r.site ?? m.site, licenca: r.licenca ?? m.licenca, repo: m.repo, dono: m.dono.toLowerCase(), slug, novidade, areaNome: area[r.area].nome, ganho: antes ? Math.max(0, m.estrelas - antes) : 0 };
};
const fixos = repos.map((r) => completar(r, false)).filter(Boolean);
const todosNovos = novidades.map((r) => completar(r, true)).filter(Boolean);
const porRepo = new Map([...fixos, ...todosNovos].map((r) => [r.repo.toLowerCase(), r]));
const projetos = [...fixos, ...todosNovos];

/* programas pagos e kits: quem saiu do catálogo some daqui sem derrubar a edição */
const achar = (repo, onde) => porRepo.get(repo.toLowerCase()) ?? (console.warn(`  ${onde} cita um projeto fora do catálogo: ${repo}`), null);
const programas = listaProgramas.map((p) => ({ ...p, id: apelido(p.nome), por: p.por.map((x) => achar(x, 'programas.json')).filter(Boolean) })).filter((p) => p.por.length);
const kits = listaKits.map((k) => ({ ...k, itens: k.itens.map(({ repo, papel }) => ({ r: achar(repo, 'kits.json'), papel })).filter((i) => i.r) })).filter((k) => k.itens.length > 1);
const alternativaA = (r) => juntar(programas.filter((p) => !p.generico && p.por.includes(r)).map((p) => `${p.artigo ?? 'ao'} ${p.nome}`));

/* edições, da mais nova para a mais antiga. A desta semana já vem fechada pela rotina; se faltar, é montada aqui. */
const edicoes = fecharEdicao({ edicoes: edicoesFechadas, dia: metricas.edicao, repos: repos.filter((r) => metricas.repos[r.repo]), kits: listaKits, materias, emAlta: metricas.emAlta }).map((e) => {
  const r = porRepo.get(e.capa.repo.toLowerCase());
  return {
    ...e, r, materia: materiaDe(e, materias, r),
    conhecer: e.conhecer.map((n) => porRepo.get(n.toLowerCase())).filter(Boolean),
    kit: kits.find((k) => k.id === e.kit),
    alta: e.alta.map((t) => ({ ...t, r: porRepo.get(t.repo.toLowerCase()) })).filter((t) => t.r).sort((a, b) => b.ganho - a.ganho),
    barrados: e.alta.filter((t) => bloqueados.some((b) => b.repo.toLowerCase() === t.repo.toLowerCase())).length,
  };
}).sort((a, b) => b.numero - a.numero);
const atual = edicoes[0];

const daArea = (id) => fixos.filter((r) => r.area === id).sort((a, b) => b.estrelas - a.estrelas);

const [ano, mes, dia] = metricas.edicao.split('-').map(Number);
const edicao = new Date(Date.UTC(ano, mes - 1, dia)).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' });

const guia = numerar(guiaEscrito);

/* imagens dos donos dos projetos */
const arquivos = await readdir(new URL('dados/avatares/', RAIZ));
const usados = new Set(projetos.map((r) => r.dono));
const imagens = await Promise.all(arquivos.filter((a) => usados.has(a.replace(/\.\w+$/, ''))).map(async (a) => {
  const [dono, ext] = [a.replace(/\.\w+$/, ''), a.split('.').pop()];
  const url = previa ? `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${(await readFile(new URL(`dados/avatares/${a}`, RAIZ))).toString('base64')}` : `avatares/${a}`;
  return `.av-${dono}{background-image:url(${url})}`;
}));
const cssImagens = imagens.join('\n');

/* peças comuns às páginas */
const FECHAR = '<button class="fechar" type="button" aria-label="Fechar"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 2l14 14M16 2L2 16" stroke="currentColor" stroke-width="2"/></svg></button>';
const botaoSalvos = '<button class="guardados" type="button">Salvos <b data-conta>0</b></button>';
const marca = (base) => `<a class="marca" href="${previa ? '#inicio' : base || './'}"><span>${[0, 1, 3, 2].map((g) => peca('ia', g)).join('')}</span>${esc(site.nome)}</a>`;
const icone = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'%3E%3Cpath d='M0 0h60v60H0z' fill='%23fff'/%3E%3Cpath d='M0 0H60A60 60 0 0 1 0 60Z' fill='%231a3a8f'/%3E%3Cpath d='M0 0H40A40 40 0 0 1 0 40Z' fill='%23fff'/%3E%3Cpath d='M0 0H20A20 20 0 0 1 0 20Z' fill='%231a3a8f'/%3E%3C/svg%3E";

function pagina({ titulo, descricao, base = '', caminho = '', cartao = 'inicio', corpo, extra = '' }) {
  const recursos = previa
    ? `<style>${css}\n${cssImagens}</style>`
    : `<link rel="stylesheet" href="${base}estilo.css"><link rel="stylesheet" href="${base}avatares.css">`;
  const codigo = previa ? `<script>${azulejos}</script><script>${comum}</script><script>${js}</script>` : `<script src="${base}azulejos.js"></script><script src="${base}comum.js"></script><script src="${base}app.js"></script>`;
  const link = (r) => (previa ? `#${r.slug}` : `${base}repo/${r.slug}/`);
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>${esc(titulo)}</title>
${previa ? '<meta name="claude:search" content="Revista semanal em português sobre projetos do GitHub, com capa, matéria de destaque e arquivo de edições, junto de um catálogo separado por área. A pessoa procura por assunto ou dificuldade, recebe indicações, lê o que cada projeto faz e salva os preferidos. A capa e o catálogo usam painéis de azulejos geométricos em azul e branco. Também: diretório de software livre, lista de repositórios, GitHub Trending explicado.">' : ''}
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${esc(descricao)}">
<meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(descricao)}"><meta property="og:locale" content="pt_BR"><meta property="og:type" content="website">
${URL_SITE ? `<link rel="canonical" href="${URL_SITE}/${caminho}"><meta property="og:url" content="${URL_SITE}/${caminho}">
<meta property="og:image" content="${URL_SITE}/cartoes/${cartao}.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(titulo)}"><meta name="twitter:card" content="summary_large_image">` : ''}
<link rel="icon" href="${icone}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Mona+Sans:wdth,wght@75..125,200..900&display=swap">
${recursos}
${extra}
</head>
<body>
${moldes()}
${corpo(link)}
${rodape(base)}
<dialog id="ficha" aria-labelledby="ficha-nome">${FECHAR}<div id="ficha-corpo"></div></dialog>
<dialog id="salvos-janela" aria-labelledby="salvos-nome">${FECHAR}<div class="lista"><h2 id="salvos-nome">Projetos salvos</h2><div id="salvos"></div></div></dialog>
<script type="application/json" id="dados">${JSON.stringify({ base, previa, ...dados }).replace(/</g, '\\u003c')}</script>
${codigo}
</body>
</html>
`;
}

const rodape = (base) => `<footer class="rodape">${painel(72)}<div class="miolo">
  <div><h2>${esc(site.nome)}</h2><p>Projetos do GitHub explicados em português, com edição nova toda segunda-feira.</p>${site.repositorio ? `<p><a href="${esc(site.repositorio)}/issues/new">Indique um projeto</a></p>` : ''}</div>
  <div><h3>Como os projetos entram</h3><p>A seleção é nossa, não é automática nem paga. Estrelas, licença e data da última mudança vêm do GitHub, conferidas em ${edicao}.</p></div>
  <div><h3>Antes de instalar</h3><p>Baixe sempre pelo site oficial ou pelo repositório indicado. Nem todo projeto tem licença totalmente livre: confira antes de usar numa empresa.</p></div>
</div></footer>`;

// O navegador recebe só os apelidos: os projetos já estão na lista.
const dados = {
  projetos,
  programas: programas.map(({ id, nome, por }) => ({ id, nome, por: por.map((r) => r.slug) })),
  kits: kits.map(({ id, nome, titulo, frase, itens }) => ({ id, nome, titulo, frase, itens: itens.map(({ r, papel }) => ({ slug: r.slug, papel })) })),
};

// Cada programa pago é um azulejo cru. Ao ser trocado, ele vira e mostra o substituto, pintado com o desenho da área.
const NA_INICIAL = 24;
const azulejoDeTroca = (p, i) => {
  const desenho = peca(p.por[0].area, (i * 3 + Math.floor(i / 6)) % 4);
  return `<button type="button" class="virar" aria-pressed="false" data-programa="${p.id}" style="--d:${(i % 6) + Math.floor(i / 6)}"><span>
    <span class="face az cru">${desenho}<b>${esc(p.nome)}</b></span>
    <span class="face verso" aria-hidden="true">${desenho}<span><s>${esc(p.nome)}</s><b>${esc(juntar(p.por.map((r) => r.nome), 'disjunction'))}</b></span></span></span></button>`;
};
// Peças de enfeite completam a última fileira (6 por linha no computador, 3 no celular).
const enfeites = Array.from({ length: (6 - (programas.length % 6)) % 6 }, (_, i) => `<span class="enfeite" aria-hidden="true">${peca('jogos', i)}</span>`).join('');
const secaoTrocar = (h = 'h2', curta = true) => `<section class="trocar" id="trocar"><div class="miolo">
  <header><${h}>O que você quer parar de pagar?</${h}><p>Escolha os programas que você usa. O azulejo vira e mostra o que colocar no lugar.</p></header>
  <div class="parede${curta && programas.length > NA_INICIAL ? ' curta' : ''}" id="parede"><div role="group" aria-label="Programas pagos">${programas.map(azulejoDeTroca).join('')}${enfeites}</div>
    ${curta && programas.length > NA_INICIAL ? `<button class="salvar" type="button" id="todos-programas">Ver os ${programas.length} programas</button>` : ''}</div>
  <div class="saldo" id="saldo" hidden><p role="status"><a href="#trocas" id="quantos"></a> <span id="ultima"></span></p><button class="salvar" type="button" data-salvar-todos="">Salvar todos</button><button class="salvar" type="button" data-partilhar="trocas">Compartilhar</button><button class="salvar" type="button" id="limpar-riscos">Desfazer</button></div>
  <div class="trocas"><ol id="trocas"></ol><p id="ressalva" hidden>Os que pedem servidor podem ter custo de hospedagem, e alguns oferecem um plano pago opcional.</p></div>
</div></section>`;

const linkKit = (k, base) => (previa ? `#kit-${k.id}` : `${base}kit/${k.id}/`);
const listaDeKits = (lista, base, h = 'h3') => `<ul class="grade-kits">${lista.map((k) => `<li><div class="pecas" aria-hidden="true">${k.itens.map(({ r }, i) => `<span>${peca(r.area, (i * 3) % 4)}${logo(r)}</span>`).join('')}</div>
  <${h}><a href="${linkKit(k, base)}" data-kit="${k.id}">${esc(k.nome)}</a></${h}><p>${esc(k.frase)}</p><p class="menor">${esc(juntar(k.itens.map(({ r }) => r.nome)))}</p></li>`).join('')}</ul>`;

/* página inicial */
const ordenados = Object.fromEntries(areas.map((a) => [a.id, daArea(a.id)]));
const FILEIRAS = 7;
// Coluna é área, linha é posição por estrelas. Se uma área tiver menos projetos, a peça fica só como enfeite.
const muro = Array.from({ length: FILEIRAS }, (_, n) => areas.map((a, c) => {
  const r = ordenados[a.id][n], giro = (n * 3 + c + ((n * c) % 3)) % 4;
  const desenho = peca(a.id, giro).replace('style="', `style="--d:${n + c};`);
  return r ? `<button type="button" data-abrir="${r.slug}" aria-label="${esc(r.nome)}: ${esc(r.resumo)}">${desenho}${logo(r)}</button>` : `<span aria-hidden="true">${desenho}</span>`;
}).join('')).join('');
const blocoArea = (a, link, h = 'h2') => `${faixa(a.id, 24)}<header><${h}>${esc(a.nome)}</${h}><p>${esc(a.sobre)}</p></header>${ordenados[a.id].map((r) => linha(r, link)).join('')}`;

const doGuia = (base) => (previa ? '#iniciantes' : `${base}comecar/`);
const para = (base) => ({ edicao: (e) => (previa ? `#edicao-${e.numero}` : `${base}edicao/${e.numero}/`), arquivo: previa ? '#edicoes' : `${base}edicoes/` });
const outrosKits = kits.filter((k) => k !== atual.kit);
const inicio = (link) => `
${capaDaSemana({ e: atual, nome: site.nome, para: para(''), topo: `<header class="topo miolo" id="inicio"><span class="sinal" aria-hidden="true">${[0, 1, 3, 2].map((g) => peca('ia', g)).join('')}</span><nav aria-label="Principal"><a href="${para('').arquivo}">Edições</a><a href="#em-alta">Em alta</a><a href="#trocar">Parar de pagar</a><a href="#kits">Kits</a><a href="${doGuia('')}">Iniciantes</a><a href="#catalogo">Catálogo</a><a href="#catalogo" data-buscar>Buscar</a></nav>${botaoSalvos}</header>` })}

${conhecer(atual, link, { id: 'conhecer' })}

${emAlta(atual, link, { id: 'em-alta' })}

${secaoTrocar()}

<section class="kits miolo" id="kits">${atual.kit ? kitDaSemana(atual.kit, link, linkKit(atual.kit, '')) : ''}
${outrosKits.length ? `<h2 class="outros">${atual.kit ? 'Outros kits' : 'Kits prontos'}</h2>${listaDeKits(outrosKits, '')}` : ''}</section>

<section class="iniciantes"><div class="miolo">
  <header><h2>Nunca usou o GitHub?</h2><p>Aprenda do zero em ${totalDePassos(guia)} passos, em português. A cada passo feito, um azulejo é pintado.</p><a class="botao" href="${doGuia('')}">Começar do zero</a></header>
  ${trilhas(guia, (t) => (previa ? `#t-${t.id}` : `comecar/#t-${t.id}`))}
</div></section>

<section class="pergunta" id="indicacao" aria-label="Indicação"><div class="miolo">
  <p class="frase"><label for="perfil">Eu</label> <select id="perfil"><option value="1">nunca programei</option><option value="2">me viro com tecnologia</option><option value="3">sei programar</option></select> <label for="meta">e quero</label> <select id="meta">${metas.map((m) => `<option value="${m.id}"${m.id === 'video' ? ' selected' : ''}>${esc(m.texto)}</option>`).join('')}</select></p>
  <ul class="sugestoes" id="indicados" aria-live="polite"></ul>
</div></section>

<section class="abertura" id="acervo">
  <div class="fala"><h2>${fixos.length} projetos em ${areas.length} áreas</h2>
    <p>É daqui que saem as matérias. Cada projeto diz o que faz, para que serve e quando não vale a pena.</p>
    <div class="acoes"><a class="botao" href="#catalogo">Ver o catálogo</a><a class="botao claro" href="#indicacao">Receber uma indicação</a></div></div>
  <div class="muro" role="group" aria-label="Painel de projetos. Use as setas para percorrer.">${muro}</div>
  <div class="legenda" aria-hidden="true"><b>Cada azulejo é um projeto</b><p>Cada coluna é uma área, do mais popular ao menos.</p></div>
</section>

<div class="catalogo miolo" id="catalogo">
  <aside class="lado"><div role="search"><label class="so-leitor" for="busca">Buscar projeto</label><input id="busca" type="search" placeholder="Notion, PDF…" autocomplete="off"></div>
    <div><label class="so-leitor" for="dificuldade">Dificuldade</label><select id="dificuldade"><option value="0">Qualquer dificuldade</option><option value="1">Só instalar e usar</option><option value="2">Até alguma prática</option></select></div>
    <nav class="areas" aria-label="Áreas">${areas.map((a) => `<a href="#a-${a.id}">${peca(a.id)}<span>${esc(a.nome)}</span><span>${ordenados[a.id].length}</span></a>`).join('')}</nav></aside>
  <div id="catalogo-lista">
    <p id="achados" role="status"></p>
    <div class="nada" id="nada" hidden><h2>Nenhum projeto com esses termos</h2><p>Tente uma palavra mais simples, como “vídeo” ou “senha”, ou aceite qualquer dificuldade.</p><button class="botao" type="button" id="limpar">Limpar busca</button></div>
    ${areas.map((a) => `<section class="area" id="a-${a.id}">${blocoArea(a, link)}</section>`).join('')}
  </div>
</div>

${guardadas(edicoes, site.nome, para(''))}`;

const navInterna = (base) => `<nav aria-label="Principal"><a href="${para(base).arquivo}">Edições</a><a href="${previa ? '' : base}#em-alta">Em alta</a><a href="${previa ? '#trocar' : `${base}trocar/`}">Parar de pagar</a><a href="${previa ? '' : base}#kits">Kits</a><a href="${doGuia(base)}">Iniciantes</a><a href="${previa ? '' : base}#catalogo">Catálogo</a></nav>`;
const topoInterno = (base) => `<header class="topo miolo">${marca(base)}${navInterna(base)}${botaoSalvos}</header>`;
const paginaDaEdicao = (e, base, link) => edicaoInteira({ e, anterior: edicoes[edicoes.indexOf(e) + 1], seguinte: edicoes[edicoes.indexOf(e) - 1], topo: topoInterno(base), link, para: para(base), linkKit: (k) => linkKit(k, base) });
const paginaDoArquivo = (base) => arquivo({ edicoes, nome: site.nome, topo: topoInterno(base), para: para(base) });

const saida = new URL(previa ? 'previa/' : 'dist/', RAIZ);
await rm(saida, { recursive: true, force: true });
await mkdir(saida, { recursive: true });
const gravar = async (caminho, conteudo) => {
  const alvo = new URL(caminho, saida);
  await mkdir(new URL('./', alvo), { recursive: true });
  await writeFile(alvo, conteudo);
};

const tituloInicio = previa ? site.nome : `${site.nome}: o melhor do GitHub, explicado em português`;
await gravar('index.html', pagina({ titulo: tituloInicio, descricao: site.descricao, corpo: previa ? (link) => `<div data-vista>${inicio(link)}</div><div data-vista hidden>${topoInterno('')}${paginaDoGuia(guia)}</div><div data-vista id="edicoes" hidden>${paginaDoArquivo('')}</div>${edicoes.map((e) => `<div data-vista id="edicao-${e.numero}" hidden>${paginaDaEdicao(e, '', link)}</div>`).join('')}` : inicio }));

if (!previa) {
  const tarefas = projetos.map((r) => {
    const base = '../../';
    const perto = parecidos(r, fixos), alternativa = alternativaA(r);
    const ld = { '@context': 'https://schema.org', '@type': 'SoftwareSourceCode', name: r.nome, description: r.resumo, codeRepository: `https://github.com/${r.repo}`, programmingLanguage: r.linguagem ?? undefined, inLanguage: 'pt-BR' };
    return gravar(`repo/${r.slug}/index.html`, pagina({
      titulo: `${r.nome}: ${alternativa ? `alternativa ${alternativa}` : 'o que é e para que serve'} | ${site.nome}`, descricao: `${r.resumo} ${r.detalhe}`.slice(0, 158), base, caminho: `repo/${r.slug}/`, cartao: `repo-${r.slug}`,
      corpo: (link) => `${topoInterno(base)}<main class="pagina">${ficha(r, link, perto, 'h1')}</main>`,
      extra: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
    }));
  });
  tarefas.push(...areas.map((a) => {
    const base = '../../';
    return gravar(`area/${a.id}/index.html`, pagina({
      titulo: `${a.nome}: os melhores projetos do GitHub | ${site.nome}`, descricao: `${a.sobre} ${ordenados[a.id].map((r) => r.nome).join(', ')}.`, base, caminho: `area/${a.id}/`, cartao: `area-${a.id}`,
      corpo: (link) => `${topoInterno(base)}<main class="miolo"><section class="area">${blocoArea(a, link, 'h1')}</section></main>`,
    }));
  }));
  tarefas.push(...kits.map((k) => {
    const base = '../../';
    return gravar(`kit/${k.id}/index.html`, pagina({
      titulo: `${k.titulo} | ${site.nome}`, descricao: `${k.frase} ${juntar(k.itens.map(({ r }) => r.nome))}.`, base, caminho: `kit/${k.id}/`, cartao: `kit-${k.id}`,
      corpo: (link) => `${topoInterno(base)}<main><div class="pagina">${kit(k, link, 'h1')}</div><section class="kits miolo"><header><h2>Outros kits</h2></header>${listaDeKits(kits.filter((o) => o !== k), base)}</section></main>`,
    }));
  }));
  tarefas.push(...edicoes.map((e) => gravar(`edicao/${e.numero}/index.html`, pagina({
    titulo: `${e.materia.titulo} | ${site.nome}`, descricao: e.materia.frase, base: '../../', caminho: `edicao/${e.numero}/`, cartao: `edicao-${e.numero}`,
    corpo: (link) => paginaDaEdicao(e, '../../', link),
  }))));
  tarefas.push(gravar('edicoes/index.html', pagina({
    titulo: `Todas as edições | ${site.nome}`, descricao: `O arquivo da revista: uma matéria por semana sobre um projeto do GitHub, explicado em português. A mais nova é “${atual.materia.titulo}”.`, base: '../', caminho: 'edicoes/',
    corpo: () => paginaDoArquivo('../'),
  })));
  tarefas.push(gravar('trocar/index.html', pagina({
    titulo: `Alternativas gratuitas a programas pagos | ${site.nome}`, descricao: `O que usar no lugar de ${juntar(programas.slice(0, 6).map((p) => p.nome))} e outros ${programas.length - 6} programas, explicado em português.`, base: '../', caminho: 'trocar/', cartao: 'trocar',
    corpo: (link) => `${topoInterno('../')}<main>${secaoTrocar('h1', false)}<section class="todas miolo"><h2>Todas as trocas</h2><dl>${programas.map((p) => `<div><dt>${esc(p.nome)}</dt><dd>${p.por.map((r) => `<p><a href="${esc(link(r))}" data-abrir="${r.slug}">${esc(r.nome)}</a> ${esc(r.resumo)}</p>`).join('')}</dd></div>`).join('')}</dl></section></main>`,
  })));
  tarefas.push(gravar('comecar/index.html', pagina({
    titulo: `Como usar o GitHub e o Git, passo a passo | ${site.nome}`, descricao: `Guia em português para quem nunca usou o GitHub: baixar programas, criar o primeiro repositório, publicar uma página e usar o Git no computador, em ${totalDePassos(guia)} passos.`, base: '../', caminho: 'comecar/', cartao: 'comecar',
    corpo: () => `${topoInterno('../')}${paginaDoGuia(guia)}`,
  })));
  tarefas.push(gravar('estilo.css', css), gravar('avatares.css', cssImagens), gravar('app.js', js), gravar('comum.js', comum), gravar('azulejos.js', azulejos), gravar('.nojekyll', ''),
    // Lido por cartoes.mjs, para desenhar a imagem de cada edição.
    gravar('edicoes.json', JSON.stringify(edicoes.map(({ numero, data, capa, materia }) => ({ numero, data, capa, titulo: materia.titulo, frase: materia.frase })))),
    cp(new URL('dados/avatares/', RAIZ), new URL('avatares/', saida), { recursive: true }));
  if (URL_SITE) {
    const paginas = ['', 'edicoes/', ...edicoes.map((e) => `edicao/${e.numero}/`), 'comecar/', 'trocar/', ...kits.map((k) => `kit/${k.id}/`), ...projetos.map((r) => `repo/${r.slug}/`), ...areas.map((a) => `area/${a.id}/`)];
    tarefas.push(gravar('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paginas.map((p) => `<url><loc>${URL_SITE}/${p}</loc><lastmod>${metricas.edicao}</lastmod></url>`).join('')}</urlset>`));
    tarefas.push(gravar('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${URL_SITE}/sitemap.xml\n`));
  }
  await Promise.all(tarefas);
}
console.log(`${previa ? 'Prévia' : 'Site'} da edição de ${edicao}: número ${atual.numero}, ${fixos.length} projetos, ${atual.alta.length} em alta${previa ? '' : `, ${4 + edicoes.length + kits.length + projetos.length + areas.length} páginas`}.`);
