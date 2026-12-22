// Peças de tela usadas tanto na montagem das páginas (Node) quanto no navegador.
{
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // Texto dos arquivos de dados: `código`, **negrito** e [link](https://…).
  const rico = (t) => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const semAcento = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const apelido = (t) => semAcento(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const NIVEIS = { 1: 'Instala e usa', 2: 'Pede alguma prática', 3: 'Para quem programa' };

  // 98432 vira "98,4 mil"; 190977 vira "190 mil".
  function porExtenso(n) {
    if (n < 1000) return String(n);
    const mil = Math.floor(n / 100) / 10;
    return mil >= 100 ? `${Math.floor(mil)} mil` : `${mil.toFixed(1).replace('.', ',').replace(',0', '')} mil`;
  }

  function haQuanto(iso, agora = Date.now()) {
    const dias = Math.floor((agora - new Date(iso)) / 864e5);
    if (dias < 1) return 'hoje';
    if (dias === 1) return 'ontem';
    if (dias < 31) return `há ${dias} dias`;
    const meses = Math.floor(dias / 30.4);
    if (meses < 12) return meses === 1 ? 'há 1 mês' : `há ${meses} meses`;
    const anos = Math.floor(dias / 365);
    return anos === 1 ? 'há 1 ano' : `há ${anos} anos`;
  }

  // Só mexe em palavra comum: "a tela" vira "A tela", "iLovePDF" fica como está.
  const comMaiuscula = (t) => t.replace(/^\p{Ll}+(?=\s|$)/u, (p) => p[0].toUpperCase() + p.slice(1));

  const logo = (r, classe = '') => `<i class="logo ${classe} av-${r.dono}" aria-hidden="true"></i>`;
  const nivel = (n) => `<span class="nivel n${n}">${NIVEIS[n]}</span>`;
  const salvar = (r) => `<button class="salvar" type="button" data-salvar="${r.slug}" aria-pressed="false" aria-label="Salvar ${esc(r.nome)}">Salvar</button>`;

  const partilhar = (oque) => `<button class="salvar" type="button" data-partilhar="${oque}">Compartilhar</button>`;
  const juntar = (nomes, type = 'conjunction') => new Intl.ListFormat('pt-BR', { type }).format(nomes);

  const linha = (r, link) => `<article class="linha" data-slug="${r.slug}">
      ${logo(r)}
      <div class="o-que"><h3><a href="${esc(link(r))}" data-abrir="${r.slug}">${esc(r.nome)}</a></h3><p>${esc(r.resumo)}</p>${r.troca ? `<p class="menor">Substitui ${esc(r.troca)}</p>` : ''}</div>
      ${nivel(r.nivel)}
      <p class="conta" title="${r.estrelas.toLocaleString('pt-BR')} estrelas no GitHub"><b>${porExtenso(r.estrelas)}</b> estrelas</p>
      ${salvar(r)}
    </article>`;

  function ficha(r, link, parecidos, titulo = 'h2') {
    const fatos = [
      ['Dificuldade', NIVEIS[r.nivel]],
      ['Estrelas no GitHub', r.estrelas.toLocaleString('pt-BR')],
      r.ganho && ['Desde a última edição', `+${r.ganho.toLocaleString('pt-BR')} estrelas`],
      r.troca && ['Substitui', comMaiuscula(r.troca)],
      r.espelho ? ['Código oficial', `${r.espelho}, no GitHub há uma cópia`] : ['Última mudança', haQuanto(r.atualizado)],
      r.linguagem && ['Feito em', r.linguagem],
      ['Licença', r.licenca ?? 'Própria ou mista, confira no repositório'],
    ].filter(Boolean);
    return `<div class="ficha">
      ${globalThis.Azulejos.faixa(r.area, 20)}
      <header>${logo(r, 'grande')}<div><${titulo} id="ficha-nome">${esc(r.nome)}</${titulo}><p class="menor">${esc(r.repo)}</p></div></header>
      <p class="abre">${esc(r.resumo)}</p>
      <p>${esc(r.detalhe)}</p>
      ${r.arquivado ? '<p class="aviso">Este projeto foi arquivado e não recebe mais correções.</p>' : ''}
      ${r.revisado === false ? '<p class="aviso">Explicação escrita com IA, ainda sem revisão de uma pessoa.</p>' : ''}
      <p class="acoes"><a class="botao" href="https://github.com/${esc(r.repo)}" target="_blank" rel="noopener">Abrir no GitHub</a>${r.site ? `<a class="botao claro" href="${esc(r.site)}" target="_blank" rel="noopener">Site do projeto</a>` : ''}${salvar(r)}${partilhar(r.slug)}</p>
      <h3>Serve para</h3><ul class="usos">${r.usos.map((u) => `<li>${esc(u)}</li>`).join('')}</ul>
      <div class="evite"><h3>Não é para você se</h3><p>${esc(r.evite)}</p></div>
      <dl>${fatos.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
      ${parecidos.length ? `<h3>Parecidos</h3><ul class="parecidos">${parecidos.map((q) => `<li>${logo(q)}<div><a href="${esc(link(q))}" data-abrir="${q.slug}">${esc(q.nome)}</a><p>${esc(q.resumo)}</p></div></li>`).join('')}</ul>` : ''}
    </div>`;
  }

  // Kit: k.itens traz { r, papel }, na ordem de uso.
  function kit(k, link, titulo = 'h2') {
    return `<div class="ficha">
      ${globalThis.Azulejos.mosaico(k.itens.map(({ r }) => r.area), 20)}
      <header><div><${titulo} id="ficha-nome">${esc(k.titulo)}</${titulo}></div></header>
      <p class="abre">${esc(k.frase)}</p>
      <p class="acoes"><button class="botao" type="button" data-salvar-todos="${k.itens.map(({ r }) => r.slug).join(' ')}">Salvar os ${k.itens.length}</button>${partilhar(`kit-${k.id}`)}</p>
      <ul class="do-kit">${k.itens.map(({ r, papel }) => `<li>${logo(r)}<div><h3><a href="${esc(link(r))}" data-abrir="${r.slug}">${esc(r.nome)}</a></h3><p>${esc(papel)}</p></div>${nivel(r.nivel)}</li>`).join('')}</ul>
    </div>`;
  }

  function parecidos(r, todos, quantos = 3) {
    const pontos = (o) => (o.metas ?? []).filter((m) => (r.metas ?? []).includes(m)).length * 2 + (o.area === r.area) + (o.nivel === r.nivel) * 0.5;
    return todos.filter((o) => o.slug !== r.slug).map((o) => [pontos(o), o]).filter(([n]) => n >= 1)
      .sort((a, b) => b[0] - a[0] || b[1].estrelas - a[1].estrelas).slice(0, quantos).map(([, o]) => o);
  }

  // Indicação: primeiro o que cabe no nível da pessoa, depois o que pede um pouco mais.
  function indicar(todos, nivelDaPessoa, meta, quantos = 3) {
    const acima = (r) => r.nivel > nivelDaPessoa;
    return todos.filter((r) => (r.metas ?? []).includes(meta))
      .sort((a, b) => acima(a) - acima(b) || (acima(a) ? a.nivel - b.nivel : 0) || b.estrelas - a.estrelas)
      .slice(0, quantos);
  }

  globalThis.Acervo = { esc, rico, semAcento, apelido, NIVEIS, porExtenso, haQuanto, logo, nivel, salvar, partilhar, juntar, linha, ficha, kit, parecidos, indicar };
}
