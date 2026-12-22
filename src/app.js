{
  const { esc, semAcento, NIVEIS, porExtenso, logo, ficha, kit, parecidos, indicar, juntar } = globalThis.Acervo;
  const $ = (s, em = document) => em.querySelector(s);
  const $$ = (s, em = document) => [...em.querySelectorAll(s)];
  const { projetos, programas, kits, base, previa } = JSON.parse($('#dados').textContent);
  const porSlug = new Map(projetos.map((r) => [r.slug, r]));
  const fixos = projetos.filter((r) => !r.novidade);
  const kitPorHash = new Map(kits.map((k) => [`kit-${k.id}`, { ...k, itens: k.itens.map(({ slug, papel }) => ({ r: porSlug.get(slug), papel })) }]));
  const link = (r) => (previa ? `#${r.slug}` : `${base}repo/${r.slug}/`);
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');

  /* salvos: ficam neste navegador. A chave é a da primeira versão, para ninguém perder a lista. */
  const CHAVE = 'feira-livre:sacola';
  let salvos = [];
  try { salvos = JSON.parse(localStorage.getItem(CHAVE) ?? '[]').filter((s) => porSlug.has(s)); } catch { /* sem armazenamento, a lista dura só a visita */ }

  function mostrarSalvos() {
    try { localStorage.setItem(CHAVE, JSON.stringify(salvos)); } catch { /* idem */ }
    $$('[data-conta]').forEach((b) => { b.textContent = salvos.length; });
    $$('[data-salvar]').forEach((b) => {
      const sim = salvos.includes(b.dataset.salvar);
      b.setAttribute('aria-pressed', sim);
      b.textContent = sim ? 'Salvo' : 'Salvar';
    });
    $$('[data-salvar-todos]').forEach((b) => {
      const todos = b.dataset.salvarTodos.split(' ').filter(Boolean);
      const sim = todos.length > 0 && todos.every((s) => salvos.includes(s));
      b.dataset.texto ??= b.textContent;
      b.setAttribute('aria-pressed', sim);
      b.textContent = sim ? 'Tudo salvo' : b.dataset.texto;
    });
    const lista = $('#salvos');
    if (!lista) return;
    lista.innerHTML = salvos.length
      ? `<ul>${salvos.map((s) => porSlug.get(s)).map((r) => `<li>${logo(r)}<div><a href="${esc(link(r))}" data-abrir="${r.slug}">${esc(r.nome)}</a><p class="menor">${esc(r.resumo)}</p></div><button class="salvar" type="button" data-tirar="${r.slug}" aria-label="Tirar ${esc(r.nome)} dos salvos">Tirar</button></li>`).join('')}</ul>
         <p class="acoes"><button class="botao" type="button" id="copiar">Copiar lista</button><button class="botao claro" type="button" id="esvaziar">Tirar todos</button></p>`
      : '<p>Nenhum projeto salvo ainda. Use “Salvar” em qualquer projeto para montar sua lista.</p>';
  }

  /* ficha do projeto, no painel lateral */
  const janela = $('#ficha');
  let fechandoPorHash = false;
  function abrir(slug) {
    const r = porSlug.get(slug), k = kitPorHash.get(slug);
    if (!(r || k) || !janela) return false;
    $('#ficha-corpo').innerHTML = k ? kit(k, link) : ficha(r, link, parecidos(r, fixos));
    $('#salvos-janela')?.close();
    if (!janela.open) janela.showModal();
    janela.scrollTop = 0;
    mostrarSalvos();
    if (location.hash.slice(1) !== slug) location.hash = slug;
    return true;
  }
  const pelaBarra = () => {
    const slug = decodeURIComponent(location.hash.slice(1));
    if (!abrir(slug) && janela?.open) { fechandoPorHash = true; janela.close(); }
  };
  janela?.addEventListener('close', () => {
    const aberto = location.hash.slice(1);
    if (!fechandoPorHash && (porSlug.has(aberto) || kitPorHash.has(aberto))) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch { location.hash = 'catalogo'; }
    }
    fechandoPorHash = false;
  });

  /* compartilhar: no celular abre o menu do aparelho, no computador copia */
  let riscados = [];
  const endereco = (caminho) => (previa ? '' : new URL(base + caminho, location.href.split(/[?#]/)[0]).href);
  function oQuePartilhar(oque) {
    if (oque === 'trocas') {
      const linhas = riscados.map((p) => `${p.nome}: ${juntar(p.por.map((s) => porSlug.get(s).nome))}`);
      return { texto: `O que quero parar de pagar, e o que vou usar no lugar:\n${linhas.join('\n')}`, url: endereco(`trocar/?p=${riscados.map((p) => p.id).join(',')}`) };
    }
    const k = kitPorHash.get(oque);
    if (k) return { texto: `${k.titulo}: ${juntar(k.itens.map(({ r }) => r.nome))}.`, url: endereco(`kit/${k.id}/`) };
    const r = porSlug.get(oque);
    return { texto: `${r.nome}: ${r.resumo}`, url: endereco(`repo/${r.slug}/`) || `https://github.com/${r.repo}` };
  }
  async function partilhar(botao) {
    const { texto, url } = oQuePartilhar(botao.dataset.partilhar);
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ text: texto, ...(url && { url }) }); return; } catch (erro) { if (erro.name === 'AbortError') return; }
    }
    const ok = await navigator.clipboard.writeText([texto, url].filter(Boolean).join('\n')).then(() => true, () => false);
    botao.textContent = ok ? 'Copiado' : 'O navegador bloqueou a cópia';
    setTimeout(() => { botao.textContent = 'Compartilhar'; }, 2200);
  }

  document.addEventListener('click', (e) => {
    const t = e.target;
    const doKit = t.closest('[data-kit]');
    if (doKit && janela && !(e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); return void abrir(`kit-${doKit.dataset.kit}`); }
    const partilha = t.closest('[data-partilhar]');
    if (partilha) return void partilhar(partilha);
    const varios = t.closest('[data-salvar-todos]');
    if (varios) {
      const todos = varios.dataset.salvarTodos.split(' ').filter(Boolean);
      salvos = todos.every((s) => salvos.includes(s)) ? salvos.filter((s) => !todos.includes(s)) : [...new Set([...salvos, ...todos])];
      return mostrarSalvos();
    }
    const abre = t.closest('[data-abrir]');
    if (abre && janela && !(e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); return void abrir(abre.dataset.abrir); }
    const salva = t.closest('[data-salvar]');
    if (salva) {
      const s = salva.dataset.salvar;
      salvos = salvos.includes(s) ? salvos.filter((o) => o !== s) : [...salvos, s];
      return mostrarSalvos();
    }
    const tira = t.closest('[data-tirar]');
    if (tira) { salvos = salvos.filter((o) => o !== tira.dataset.tirar); return mostrarSalvos(); }
    if (t.closest('#esvaziar')) { salvos = []; return mostrarSalvos(); }
    if (t.closest('#copiar')) {
      const texto = salvos.map((s) => porSlug.get(s)).map((r) => `${r.nome}: ${r.resumo}\nhttps://github.com/${r.repo}`).join('\n\n');
      navigator.clipboard.writeText(texto).then(() => { t.textContent = 'Lista copiada'; }, () => { t.textContent = 'O navegador bloqueou a cópia'; });
      return;
    }
    if (t.closest('.guardados')) return void $('#salvos-janela').showModal();
    if (t.closest('.fechar') || t.matches('dialog')) t.closest('dialog').close();
  });

  /* muro da abertura: cada azulejo gira quando o ponteiro passa e mostra o projeto */
  const muro = $('.muro');
  if (muro) {
    const COLUNAS = 12;
    const pecas = $$('button', muro);
    const legenda = $('.legenda');
    const inicial = legenda.innerHTML;
    let atual = null, toque = false;
    const girar = (b, quartos = 1) => { const s = $('.peca', b).style; s.setProperty('--g', Number(s.getPropertyValue('--g')) + quartos); };
    const escolher = (b) => {
      if (b === atual) return;
      atual?.classList.remove('escolhido');
      atual = b;
      if (!b) { legenda.innerHTML = inicial; return; }
      b.classList.add('escolhido');
      girar(b);
      const r = porSlug.get(b.dataset.abrir);
      legenda.innerHTML = `<b>${esc(r.nome)}</b><p>${esc(r.resumo)}</p><p class="menor">${esc(r.areaNome)}${toque ? '. Toque de novo para abrir.' : ''}</p>`;
    };
    muro.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') { toque = false; escolher(e.target.closest('button')); } });
    muro.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') escolher(null); });
    muro.addEventListener('pointerdown', (e) => { toque = e.pointerType === 'touch'; });
    muro.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) escolher(e.target.closest('button')); });
    // No toque, a primeira batida mostra o nome e a segunda abre: as peças são pequenas no celular.
    muro.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (toque && b !== atual) { e.stopPropagation(); escolher(b); return; }
      // Ao abrir, as vizinhas acompanham o giro.
      const i = pecas.indexOf(b);
      pecas.forEach((o, j) => {
        const d = Math.abs((i % COLUNAS) - (j % COLUNAS)) + Math.abs(Math.floor(i / COLUNAS) - Math.floor(j / COLUNAS));
        if (d && d < 4 && !calmo.matches) setTimeout(girar, d * 70, o);
      });
    });
    // Um só ponto de parada no teclado; as setas andam pelo muro.
    pecas.forEach((b, i) => { b.tabIndex = i ? -1 : 0; });
    muro.addEventListener('keydown', (e) => {
      const passo = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLUNAS, ArrowUp: -COLUNAS }[e.key];
      const i = pecas.indexOf(document.activeElement);
      if (!passo || i < 0) return;
      e.preventDefault();
      const alvo = pecas[i + passo];
      if (!alvo) return;
      toque = false;
      pecas[i].tabIndex = -1; alvo.tabIndex = 0; alvo.focus(); escolher(alvo);
    });
  }

  /* o que parar de pagar: riscar um programa mostra o que usar no lugar */
  const riscos = $('.riscos');
  if (riscos) {
    const soTrocas = !previa && !$('#catalogo');
    let antes = new Set();
    const mostrarTrocas = () => {
      const lugar = new Map();
      for (const p of riscados) for (const s of p.por) lugar.set(s, [...(lugar.get(s) ?? []), p.nome]);
      $('#trocas').innerHTML = [...lugar].map(([s, nomes]) => [porSlug.get(s), nomes]).map(([r, nomes]) => `<li class="${antes.has(r.slug) ? 'velho' : ''}" style="--i:0">${logo(r)}
        <h3><a href="${esc(link(r))}" data-abrir="${r.slug}">${esc(r.nome)}</a></h3><p>${esc(r.resumo)}</p>
        <p class="menor">No lugar de ${esc(juntar(nomes))}. ${NIVEIS[r.nivel]}.</p><p class="cuidado"><b>Não é para você se:</b> ${esc(r.evite[0].toLowerCase() + r.evite.slice(1))}</p></li>`).join('');
      antes = new Set(lugar.keys());
      $('#saldo').hidden = $('#ressalva').hidden = !lugar.size;
      $('#quantos').textContent = `${riscados.length} ${riscados.length === 1 ? 'riscado' : 'riscados'}, ${lugar.size} ${lugar.size === 1 ? 'substituto' : 'substitutos'}`;
      $('#saldo [data-salvar-todos]').dataset.salvarTodos = [...lugar.keys()].join(' ');
      $$('button', riscos).forEach((b) => b.setAttribute('aria-pressed', riscados.some((p) => p.id === b.dataset.programa)));
      // Na página própria, o endereço guarda a escolha: dá para copiar da barra e mandar.
      if (soTrocas) try { history.replaceState(null, '', riscados.length ? `?p=${riscados.map((p) => p.id).join(',')}` : location.pathname); } catch { /* endereço local */ }
      mostrarSalvos();
    };
    riscos.addEventListener('click', (e) => {
      const p = programas.find((o) => o.id === e.target.closest('button')?.dataset.programa);
      if (!p) return;
      riscados = riscados.includes(p) ? riscados.filter((o) => o !== p) : [...riscados, p];
      mostrarTrocas();
    });
    $('#limpar-riscos').addEventListener('click', () => { riscados = []; mostrarTrocas(); $('button', riscos).focus({ preventScroll: true }); });
    const pedidos = new URLSearchParams(location.search).get('p')?.split(',') ?? [];
    riscados = pedidos.map((id) => programas.find((p) => p.id === id)).filter((p, i, todos) => p && todos.indexOf(p) === i);
    if (riscados.length) mostrarTrocas();
  }

  /* indicação */
  const perfil = $('#perfil'), meta = $('#meta');
  function indicarAgora() {
    const nivel = Number(perfil.value);
    $('#indicados').innerHTML = indicar(fixos, nivel, meta.value).map((r, i) => `<li style="--i:${i}">${logo(r)}
      <h3><a href="${esc(link(r))}" data-abrir="${r.slug}">${esc(r.nome)}</a></h3><p>${esc(r.resumo)}</p>
      <p class="menor">${r.nivel > nivel ? 'Pede mais prática do que você marcou, mas vale conhecer.' : `${NIVEIS[r.nivel]}. ${porExtenso(r.estrelas)} estrelas.`}</p></li>`).join('');
  }
  if (perfil) { perfil.onchange = meta.onchange = indicarAgora; indicarAgora(); }

  $('#mais-alta')?.addEventListener('click', (e) => {
    $$('.subida li[hidden]').forEach((li) => { li.hidden = false; });
    e.target.remove();
  });

  /* busca e filtro */
  const busca = $('#busca'), dificuldade = $('#dificuldade');
  if (busca) {
    const areas = $$('.area');
    const textos = new Map(fixos.map((r) => [r.slug, semAcento([r.nome, r.repo, r.resumo, r.detalhe, r.troca, r.areaNome, r.linguagem, ...r.usos].join(' '))]));
    const atalho = (id) => $(`.areas a[href="#${id}"]`);
    const filtrar = () => {
      const termos = semAcento(busca.value).split(/\s+/).filter(Boolean);
      const nivel = Number(dificuldade.value);
      let total = 0;
      for (const a of areas) {
        let nesta = 0;
        for (const el of $$('.linha', a)) {
          const r = porSlug.get(el.dataset.slug);
          const fica = (!nivel || r.nivel <= nivel) && termos.every((t) => textos.get(r.slug).includes(t));
          el.hidden = !fica;
          nesta += fica;
        }
        a.hidden = !nesta;
        atalho(a.id).classList.toggle('vazia', !nesta);
        atalho(a.id).lastElementChild.textContent = nesta;
        total += nesta;
      }
      $('#achados').textContent = (termos.length || nivel) && total ? `${total} ${total === 1 ? 'projeto encontrado' : 'projetos encontrados'}` : '';
      $('#nada').hidden = total > 0;
    };
    const irParaBusca = (e) => { e.preventDefault(); $('#catalogo').scrollIntoView(); busca.focus({ preventScroll: true }); };
    busca.addEventListener('input', filtrar);
    dificuldade.addEventListener('change', filtrar);
    $('#limpar').addEventListener('click', () => { busca.value = ''; dificuldade.value = '0'; filtrar(); busca.focus(); });
    $$('[data-buscar]').forEach((b) => b.addEventListener('click', irParaBusca));
    document.addEventListener('keydown', (e) => { if (e.key === '/' && !e.target.closest('input,select,textarea,dialog')) irParaBusca(e); });
    const trilho = $('.areas');
    const vigia = new IntersectionObserver((vistos) => {
      for (const v of vistos) {
        const a = atalho(v.target.id);
        if (!v.isIntersecting) { a.removeAttribute('aria-current'); continue; }
        $$('[aria-current]', trilho).forEach((o) => o.removeAttribute('aria-current'));
        a.setAttribute('aria-current', 'true');
        if (trilho.scrollWidth > trilho.clientWidth) trilho.scrollTo({ left: a.offsetLeft - trilho.offsetLeft - 40, behavior: calmo.matches ? 'auto' : 'smooth' });
      }
    }, { rootMargin: '-25% 0px -70% 0px' });
    areas.forEach((a) => vigia.observe(a));
  }

  mostrarSalvos();
  addEventListener('hashchange', pelaBarra);
  if (location.hash) pelaBarra();
}
