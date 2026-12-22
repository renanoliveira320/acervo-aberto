// Os azulejos: um módulo geométrico para cada área, em quatro tons.
// Os tons vêm do CSS (--t-azul, --t-branco, --t-claro, --t-grafite), então mudam com o tema.
{
  const A = 'var(--t-azul)', B = 'var(--t-branco)', C = 'var(--t-claro)', G = 'var(--t-grafite)';
  const p = (d, cor) => `<path d="${d}" fill="${cor}"/>`;
  const fundo = (cor) => `<path d="M0 0h60v60H0z" fill="${cor}"/>`;

  const MODULOS = {
    ia: fundo(B) + p('M0 0H60A60 60 0 0 1 0 60Z', A) + p('M0 0H40A40 40 0 0 1 0 40Z', B) + p('M0 0H20A20 20 0 0 1 0 20Z', A),
    automacao: fundo(A) + p('M20 0H40A40 40 0 0 1 0 40V20A20 20 0 0 0 20 0Z', B) + p('M60 20V40A20 20 0 0 0 40 60H20A40 40 0 0 1 60 20Z', B),
    criacao: fundo(C) + p('M0 0A30 30 0 0 0 60 0Z', G) + p('M0 60A30 30 0 0 1 60 60Z', A),
    produtividade: fundo(B) + p('M0 0H60V12H0ZM0 24H60V36H0ZM0 48H60V60H0Z', A) + p('M30 0H60V60H30Z', B) + p('M30 12H60V24H30ZM30 36H60V48H30Z', A),
    utilitarios: fundo(B) + p('M0 0H60L0 60Z', A) + p('M60 60H30L60 30Z', G),
    casa: fundo(A) + p('M0 0H60V20H20V60H0Z', B) + p('M40 40H60V60H40Z', C),
    seguranca: fundo(G) + p('M30 0L60 30 30 60 0 30Z', B) + p('M30 16L44 30 30 44 16 30Z', A),
    dados: fundo(B) + p('M0 40H20V60H0ZM20 20H40V60H20ZM40 0H60V60H40Z', A),
    dev: fundo(C) + p('M0 0L30 30 0 60Z', A) + p('M30 0L60 30 30 60V0Z', B) + p('M30 0L60 30 30 60 30 0Z', A),
    aprender: fundo(A) + p('M0 0H60A60 60 0 0 1 0 60Z', C) + p('M60 60H36A24 24 0 0 1 60 36Z', B),
    jogos: fundo(B) + p('M0 0A60 60 0 0 1 60 60A60 60 0 0 1 0 0Z', A),
    brasil: fundo(B) + p('M0 0H30C60 0 60 30 30 30S0 60 30 60H0Z', G),
  };

  const moldes = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.entries(MODULOS)
    .map(([id, desenho]) => `<symbol id="m-${id}" viewBox="0 0 60 60">${desenho}</symbol>`).join('')}</svg>`;
  // O giro fica guardado em quartos de volta; o CSS transforma em rotação e anima a troca.
  const peca = (area, giro = 0) => `<svg class="peca" style="--g:${giro}" aria-hidden="true"><use href="#m-${area}"/></svg>`;
  const faixa = (area, quantas) => `<div class="faixa" aria-hidden="true">${Array.from({ length: quantas }, (_, i) => peca(area, i % 4)).join('')}</div>`;
  const mosaico = (nomes, quantas) => `<div class="faixa" aria-hidden="true">${Array.from({ length: quantas }, (_, i) => peca(nomes[i % nomes.length], (i + Math.floor(i / nomes.length)) % 4)).join('')}</div>`;
  const painel = (quantas) => {
    const nomes = Object.keys(MODULOS);
    return `<div class="faixa painel" aria-hidden="true">${Array.from({ length: quantas }, (_, i) => peca(nomes[(i * 5 + Math.floor(i / 7)) % nomes.length], (i * 3 + Math.floor(i / 5)) % 4)).join('')}</div>`;
  };

  globalThis.Azulejos = { moldes, peca, faixa, mosaico, painel, areas: Object.keys(MODULOS) };
}
