// Desenha a revista: a capa, a matéria, as seções da semana e o arquivo de edições. Usado por montar.mjs e cartoes.mjs.
import '../src/comum.js';
import '../src/azulejos.js';
import { sorteio, segundaDe } from './edicao.mjs';

const { esc, rico, juntar, porExtenso, logo, nivel, salvar, NIVEIS } = globalThis.Acervo;
const { peca, areas: modulos } = globalThis.Azulejos;

export const dataLonga = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const proxima = (iso) => {
  const d = new Date(`${segundaDe(iso)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 7);
  return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' });
};
// O fundo da capa combina com o desenho da área: 0 é azul, 1 é grafite, 2 é azul-claro.
const TONS = { ia: 0, automacao: 2, criacao: 1, produtividade: 0, utilitarios: 0, casa: 2, seguranca: 1, dados: 0, dev: 2, aprender: 2, jogos: 2, brasil: 1 };
const tom = (e) => `t${TONS[e.capa.area] ?? 0}`;
// Sobre o grafite, desenho com muito branco pesa: o apoio sai só destes.
const APOIO_NO_GRAFITE = ['seguranca', 'brasil', 'criacao', 'utilitarios', 'aprender', 'automacao'];
const numeroEData = (e) => `Edição ${e.numero}, ${dataLonga(e.data)}`;

// O painel da capa nasce do número da edição e da área do projeto: cada semana tem o seu, e ele nunca muda.
// Uma peça grande, algumas médias e o resto pequeno, quase tudo com o desenho da área e um segundo desenho de apoio.
export function arte({ numero, capa }, colunas, linhas) {
  const sortear = sorteio(numero * 97 + colunas);
  const entre = (n) => Math.floor(sortear() * n);
  const outros = modulos.filter((m) => m !== capa.area && (TONS[capa.area] !== 1 || APOIO_NO_GRAFITE.includes(m)));
  const apoio = outros[entre(outros.length)];
  const ocupado = new Set(), pecas = [];
  const casas = (x, y, t) => Array.from({ length: t * t }, (_, i) => `${x + (i % t)},${y + Math.floor(i / t)}`);
  const por = (x, y, t, nome, giro) => {
    casas(x, y, t).forEach((c) => ocupado.add(c));
    pecas.push(`<span style="grid-area:${y + 1}/${x + 1}/span ${t}/span ${t};--d:${x + y}">${peca(nome, giro)}</span>`);
  };
  const encaixar = (t, nome) => {
    const vagas = [];
    for (let y = 0; y + t <= linhas; y++) for (let x = 0; x + t <= colunas; x++) if (!casas(x, y, t).some((c) => ocupado.has(c))) vagas.push([x, y]);
    if (vagas.length) por(...vagas[entre(vagas.length)], t, nome, entre(4));
  };
  const menor = Math.min(colunas, linhas);
  if (menor > 3) encaixar(3, capa.area);
  for (let i = Math.max(1, Math.floor((colunas * linhas) / 14)); i > 0; i--) encaixar(2, i % 2 ? apoio : capa.area);
  // As pequenas giram de duas em duas, para os desenhos se fecharem em figuras maiores.
  const passo = 2 + entre(2), inverte = entre(2) * 2;
  for (let y = 0; y < linhas; y++) for (let x = 0; x < colunas; x++) {
    if (!ocupado.has(`${x},${y}`)) por(x, y, 1, (x + y * passo) % 5 === 0 ? apoio : capa.area, ([[0, 1], [3, 2]][y % 2][x % 2] + inverte) % 4);
  }
  return `<div class="arte" style="--c:${colunas};--r:${linhas}" aria-hidden="true">${pecas.join('')}</div>`;
}

/* capa da página inicial. As chamadas levam às outras seções da semana. */
export const capaDaSemana = ({ e, nome, topo, para }) => `<div class="capa ${tom(e)}">${topo}
<main class="miolo">
  <h1 class="nome">${esc(nome)}</h1>
  <p class="mote"><span>O melhor do GitHub, explicado em português</span><a href="${para.arquivo}">${numeroEData(e)}</a></p>
</main>
<div class="frente"><div class="fala"><h2><a href="${para.edicao(e)}">${esc(e.materia.titulo)}</a></h2><p>${rico(e.materia.frase)}</p>
    <a class="botao" href="${para.edicao(e)}">Ler a matéria</a>
    <ul class="chamadas">${[
    e.alta[0] && ['#em-alta', e.alta[0].r.area, `${e.alta[0].r.nome} ganhou ${porExtenso(e.alta[0].ganho)} estrelas em sete dias`],
    e.conhecer.length && ['#conhecer', e.conhecer[0].area, `Para conhecer: ${juntar(e.conhecer.map((r) => r.nome))}`],
    e.kit && ['#kits', e.kit.itens[0].r.area, `${e.kit.titulo}, com ${e.kit.itens.length} projetos`],
  ].filter(Boolean).map(([href, area, texto], i) => `<li>${peca(area, i)}<a href="${href}">${esc(texto)}</a></li>`).join('')}</ul></div>
  ${arte(e, 7, 5)}</div>
</div>`;

/* seções da semana, na página inicial e na página de cada edição */
export const conhecer = (e, link, { id = '', titulo = 'Para conhecer nesta semana' } = {}) => (e.conhecer.length ? `<section class="conhecer miolo"${id && ` id="${id}"`}><header><h2>${titulo}</h2><p>Um para cada nível de prática, de áreas diferentes.</p></header>
  <ul>${e.conhecer.map((r, i) => `<li>${arte({ numero: e.numero * 7 + i, capa: r }, 6, 2)}<div class="quem">${logo(r)}<div><h3><a href="${esc(link(r))}" data-abrir="${r.slug}">${esc(r.nome)}</a></h3>${nivel(r.nivel)}</div></div><p class="forte">${esc(r.resumo)}</p><p>${esc(r.detalhe)}</p></li>`).join('')}</ul></section>` : '');

export const emAlta = (e, link, { id = '', titulo = 'Em alta nesta semana', visiveis = 6, resto = true } = {}) => {
  if (!e.alta.length) return '';
  const maior = e.alta[0].ganho, lista = resto ? e.alta : e.alta.slice(0, visiveis);
  return `<section class="alta"${id && ` id="${id}"`}><div class="miolo">
  <header><h2>${titulo}</h2>
  <p class="menor">Da lista de tendências do GitHub, com as estrelas ganhas em sete dias.${e.barrados ? ` ${e.barrados === 1 ? 'Um projeto da lista ficou' : `${e.barrados} projetos da lista ficaram`} de fora, por conteúdo adulto ou uso em ataques.` : ''}</p></header>
  <div><ul class="subida">${lista.map(({ r, ganho }, i) => `<li${i >= visiveis ? ' hidden' : ''}>${logo(r)}<div><h3><a href="${esc(link(r))}" data-abrir="${r.slug}">${esc(r.nome)}</a></h3><p>${esc(r.resumo)}</p></div><div class="barra"><i style="--v:${Math.max(3, Math.round((ganho / maior) * 100))}"></i>+${porExtenso(ganho)} estrelas</div></li>`).join('')}</ul>
  ${lista.length > visiveis ? `<button class="botao claro mais" type="button" id="mais-alta">Ver mais ${lista.length - visiveis}</button>` : ''}</div>
</div></section>`;
};

export const kitDaSemana = (k, link, destino, titulo = 'Kit da semana') => `<div class="da-semana"><header><h2>${titulo}: ${esc(k.nome[0].toLowerCase() + k.nome.slice(1))}</h2><p>${esc(k.frase)}</p>
    <p class="acoes"><a class="botao" href="${destino}" data-kit="${k.id}">Ver o kit</a><button class="salvar" type="button" data-salvar-todos="${k.itens.map(({ r }) => r.slug).join(' ')}">Salvar os ${k.itens.length}</button></p></header>
  <ul>${k.itens.map(({ r, papel }, i) => `<li>${peca(r.area, i)}${logo(r)}<div><h3><a href="${esc(link(r))}" data-abrir="${r.slug}">${esc(r.nome)}</a></h3><p>${esc(papel)}</p></div></li>`).join('')}</ul></div>`;

/* capa pequena, para o arquivo */
const mini = (e, nome, destino) => `<a class="mini ${tom(e)}" href="${destino}" aria-label="${esc(`${numeroEData(e)}: ${e.materia.titulo}`)}"><span class="nome">${esc(nome)}</span><span class="data">${numeroEData(e)}</span><b>${esc(e.materia.titulo)}</b>${arte(e, 4, 3)}</a>`;
export const capas = (lista, nome, para) => `<ul class="capas">${lista.map((e) => `<li>${mini(e, nome, para.edicao(e))}</li>`).join('')}</ul>`;

export const guardadas = (edicoes, nome, para) => {
  const antigas = edicoes.slice(1, 5);
  return `<section class="guardadas"><div class="miolo"><header><h2>${antigas.length ? 'Edições anteriores' : 'Toda edição fica guardada'}</h2>
    <p>${antigas.length ? `A próxima sai na segunda-feira, ${proxima(edicoes[0].data)}.` : `Esta é a primeira. A próxima sai na segunda-feira, ${proxima(edicoes[0].data)}, e esta continua no arquivo.`}</p>
    <a class="botao claro" href="${para.arquivo}">${antigas.length ? 'Ver todas as edições' : 'Abrir o arquivo'}</a></header>
    ${antigas.length ? capas(antigas, nome, para) : ''}</div></section>`;
};

/* arquivo de edições */
export const arquivo = ({ edicoes: [ultima, ...antigas], nome, topo, para }) => `${topo}<main class="arquivo miolo">
  <h1>Todas as edições</h1><p class="frase-guia">Uma por semana, sempre às segundas. A próxima sai em ${proxima(ultima.data)}.</p>
  <article class="ultima">${mini(ultima, nome, para.edicao(ultima))}<div><h2><a href="${para.edicao(ultima)}">${esc(ultima.materia.titulo)}</a></h2><p>${rico(ultima.materia.frase)}</p>
    <h3>Também na edição ${ultima.numero}</h3><ul class="usos">${[
    ultima.alta.length && `Em alta: ${juntar(ultima.alta.slice(0, 3).map(({ r }) => r.nome))}`,
    ultima.conhecer.length && `Para conhecer: ${juntar(ultima.conhecer.map((r) => r.nome))}`,
    ultima.kit && ultima.kit.titulo,
  ].filter(Boolean).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    <a class="botao" href="${para.edicao(ultima)}">Ler a edição</a></div></article>
  ${antigas.length ? `<h2>Anteriores</h2>${capas(antigas, nome, para)}` : ''}
</main>`;

/* página de uma edição: a matéria inteira e o que mais saiu naquela semana */
const paragrafos = (t) => t.map((p) => `<p>${rico(p)}</p>`).join('');
// A frase de destaque repete um trecho da matéria: fica longe dele e não é lida duas vezes por leitor de tela.
const ondeVaiOlho = (m) => (m.partes[1]?.texto.join(' ').includes(m.olho) ? 0 : 1);

const projetoDaMateria = (e) => {
  const { r } = e;
  if (!r) return `<aside class="sobre"><h2>${esc(e.capa.nome)}</h2><p>Este projeto saiu do catálogo depois desta edição.</p><p class="acoes"><a class="botao" href="https://github.com/${esc(e.capa.repo)}" target="_blank" rel="noopener">Abrir no GitHub</a></p></aside>`;
  const fatos = [['Dificuldade', NIVEIS[r.nivel]], ['Estrelas no GitHub', r.estrelas.toLocaleString('pt-BR')], r.troca && ['Substitui', r.troca], ['Licença', r.licenca ?? 'Própria ou mista, confira no repositório']].filter(Boolean);
  return `<aside class="sobre">${logo(r, 'grande')}<h2>${esc(r.nome)}</h2><p>${esc(r.resumo)}</p>
    <p class="acoes">${r.site ? `<a class="botao" href="${esc(r.site)}" target="_blank" rel="noopener">Site do projeto</a>` : ''}<a class="botao claro" href="https://github.com/${esc(r.repo)}" target="_blank" rel="noopener">Abrir no GitHub</a></p>
    <dl>${fatos.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
    <p class="acoes">${salvar(r)}<button class="salvar" type="button" data-partilhar="edicao-${e.numero}" data-texto="${esc(e.materia.titulo)}">Compartilhar</button></p></aside>`;
};

export function edicaoInteira({ e, anterior, seguinte, topo, link, para, linkKit }) {
  const m = e.materia;
  return `<div class="capa folha ${tom(e)}">${topo}
<header class="frente"><div class="fala"><h1>${esc(m.titulo)}</h1><p>${rico(m.frase)}</p><p class="data"><a href="${para.arquivo}">${numeroEData(e)}</a></p></div>${arte(e, 6, 3)}</header></div>
<main class="materia miolo"><article>
  ${m.abre.length ? `<div class="abertura-texto">${paragrafos(m.abre)}</div>` : ''}
  ${m.partes.map((p, i) => `<section><h2>${esc(p.titulo)}</h2>${paragrafos(p.texto)}</section>${m.olho && i === ondeVaiOlho(m) ? `<p class="olho" aria-hidden="true">${esc(m.olho)}</p>` : ''}`).join('\n  ')}
  ${m.usos ? `<section><h2>Serve para</h2><ul class="usos">${m.usos.map((u) => `<li>${esc(u)}</li>`).join('')}</ul></section>` : ''}
  ${m.passos.length ? `<section class="passos"><h2>Como começar</h2><ol class="fazer" style="--de:0">${m.passos.map((p) => `<li>${rico(p)}</li>`).join('')}</ol></section>` : ''}
  ${m.cuidado ? `<div class="evite"><h3>${m.evite ? 'Não é para você se' : 'Antes de decidir'}</h3><p>${rico(m.cuidado)}</p></div>` : ''}
  ${m.fontes.length ? `<p class="menor fontes">Fontes: ${juntar(m.fontes.map(([nome, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(nome)}</a>`))}.</p>` : ''}
</article>${projetoDaMateria(e)}</main>
${conhecer(e, link, { titulo: 'Para conhecer' })}
${emAlta(e, link, { titulo: seguinte ? 'Em alta naquela semana' : 'Em alta nesta semana', resto: false })}
${e.kit ? `<section class="kits miolo">${kitDaSemana(e.kit, link, linkKit(e.kit))}</section>` : ''}
<nav class="vizinhas miolo" aria-label="Outras edições">${anterior ? `<a href="${para.edicao(anterior)}"><span>Edição anterior</span><b>${esc(anterior.materia.titulo)}</b></a>` : ''}${seguinte ? `<a href="${para.edicao(seguinte)}"><span>Edição seguinte</span><b>${esc(seguinte.materia.titulo)}</b></a>` : ''}<a href="${para.arquivo}"><span>Arquivo</span><b>Todas as edições</b></a></nav>`;
}
