// Transforma dados/guia.json na área de iniciantes. Usado por montar.mjs.
import '../src/comum.js';
import '../src/azulejos.js';

const { esc, rico } = globalThis.Acervo;
const { peca } = globalThis.Azulejos;

// Os passos são numerados na ordem do arquivo, de uma trilha para a outra.
export function numerar(guia) {
  let n = 0;
  return { ...guia, trilhas: guia.trilhas.map((t) => ({ ...t, passos: t.passos.map((p, i) => ({ ...p, n: ++n, desenho: peca(t.area, i % 4) })) })) };
}
export const totalDePassos = (guia) => guia.trilhas.reduce((s, t) => s + t.passos.length, 0);

// O azulejo de um passo começa cru e é pintado quando a pessoa marca como feito.
const azulejo = (p) => `<span class="az cru" data-azulejo="${p.n}" aria-hidden="true">${p.desenho}</span>`;

const comandos = (itens) => `<dl class="comandos">${itens.map(({ cmd, diz }) => `<div><dt><code>${esc(cmd)}</code><button class="copiar" type="button" data-copiar aria-label="Copiar o comando ${esc(cmd)}">Copiar</button></dt><dd>${rico(diz)}</dd></div>`).join('')}</dl>`;

const BLOCOS = {
  passos: ({ itens, continua = 1 }) => `<ol class="fazer" start="${continua}" style="--de:${continua - 1}">${itens.map((i) => `<li>${rico(i)}</li>`).join('')}</ol>`,
  comandos: ({ itens }) => comandos(itens),
  nota: ({ titulo, texto }) => `<div class="nota"><h4>${esc(titulo)}</h4><p>${rico(texto)}</p></div>`,
  codigo: ({ texto }) => `<div class="codigo"><pre><code>${esc(texto)}</code></pre><button class="copiar" type="button" data-copiar aria-label="Copiar o código">Copiar</button></div>`,
  extra: ({ titulo, texto, comandos: itens }) => `<details><summary>${esc(titulo)}</summary><p>${rico(texto)}</p>${comandos(itens)}</details>`,
  sistemas: ({ itens }) => `<div class="sistemas"><div class="abas" role="group" aria-label="Seu sistema">${itens.map((s, i) => `<button type="button" data-sistema="${s.id}" aria-pressed="${!i}">${esc(s.nome)}</button>`).join('')}</div>
    ${itens.map((s, i) => `<div data-do-sistema="${s.id}"${i ? ' hidden' : ''}>${comandos(s.comandos)}</div>`).join('')}</div>`,
  mapa: ({ partes }) => `<div class="mapa"><div class="tela-repo" role="group" aria-label="Partes da página de um projeto">${partes.map((p) => `<button type="button" class="m-${p.id}" data-parte="${p.id}" aria-pressed="${p.id === 'readme'}"><span>${esc(p.rotulo)}</span></button>`).join('')}</div>
    <div class="conta-parte" aria-live="polite">${partes.map((p) => `<p data-da-parte="${p.id}"${p.id === 'readme' ? '' : ' hidden'}><b>${esc(p.rotulo)}</b> ${esc(p.texto)}</p>`).join('')}</div></div>`,
  treino: () => `<div class="treino" id="treino">
    <div class="lugares">${[['pasta', 'Sua pasta', 'mudou, mas não foi gravado'], ['preparado', 'Preparado', 'vai entrar no próximo commit'], ['historico', 'Histórico', 'gravado no seu computador'], ['github', 'GitHub', 'na internet']].map(([id, nome, oque]) => `<div><h4>${nome}</h4><p>${oque}</p><ul data-lugar="${id}"></ul></div>`).join('')}</div>
    <p class="dica" id="dica" role="status"></p>
    <div class="atalhos">${['git status', 'git add .', 'git commit -m "Atualiza a receita"', 'git push'].map((c) => `<button type="button" data-rodar="${esc(c)}">${esc(c)}</button>`).join('')}<button type="button" class="mudar" id="mudar">Mudar um arquivo</button></div>
    <div class="terminal"><div class="saida" id="saida" tabindex="0" role="log" aria-label="Resposta do terminal"></div>
      <label><span class="so-leitor">Digite um comando do Git</span><span aria-hidden="true">meu-projeto&gt;</span><input id="comando" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="digite git status"></label></div>
  </div>`,
};

// A fieira de azulejos resume o guia: uma peça por passo. Aparece na página inicial e no alto do guia.
export const trilhas = (guia, destino, h = 'h3') => `<ol class="trilhas" style="--total:${totalDePassos(guia)}">${guia.trilhas.map((t) => `<li style="--n:${t.passos.length}"><div class="fieira">${t.passos.map(azulejo).join('')}</div>
  <${h}><a href="${destino(t)}">${esc(t.nome)}</a></${h}><p>${esc(t.frase)}</p></li>`).join('')}</ol>`;

const passo = (p) => `<article class="passo" id="passo-${p.n}">${azulejo(p)}<div>
  <h3>${p.n}. ${esc(p.titulo)}</h3><p>${rico(p.texto)}</p>
  ${p.blocos.map((b) => { if (!BLOCOS[b.tipo]) throw new Error(`Bloco desconhecido no guia: ${b.tipo}`); return BLOCOS[b.tipo](b); }).join('\n  ')}
  <button class="feito" type="button" data-feito="${p.n}" aria-pressed="false" aria-label="Marcar o passo ${p.n} como feito">Marcar como feito</button></div></article>`;

export const paginaDoGuia = (guia) => `<main class="guia miolo">
  <header class="abre-guia"><h1 id="iniciantes">${esc(guia.titulo)}</h1><p>${rico(guia.frase)}</p></header>
  ${trilhas(guia, (t) => `#t-${t.id}`, 'h2')}
  <div class="corpo-guia">
    <nav class="indice" aria-label="Passos do guia"><p id="progresso" role="status">${totalDePassos(guia)} passos</p>
      <ol>${guia.trilhas.flatMap((t) => t.passos).map((p) => `<li><a href="#passo-${p.n}">${azulejo(p)}<span>${esc(p.titulo)}</span></a></li>`).join('')}</ol>
      <p class="fora"><a href="#erros">Se der errado</a><a href="#palavras">Dicionário</a></p></nav>
    <div>
      ${guia.trilhas.map((t) => `<section class="trilha" id="t-${t.id}"><h2>${esc(t.nome)}</h2>${t.passos.map(passo).join('\n')}</section>`).join('\n')}
      <section class="erros" id="erros"><h2>Se der errado</h2><p>Procure a mensagem que apareceu. As aspas trazem o texto em inglês, como o Git mostra.</p>
        ${guia.erros.map((e) => `<details><summary>${esc(e.titulo)}</summary><p>${rico(e.texto)}</p></details>`).join('')}</section>
      <section class="palavras" id="palavras"><h2>Dicionário</h2><dl>${guia.palavras.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></section>
    </div>
  </div>
</main>`;
