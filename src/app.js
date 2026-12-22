{
  const { esc, semAcento, NIVEIS, porExtenso, logo, ficha, kit, parecidos, indicar, juntar } = globalThis.Acervo;
  const { peca } = globalThis.Azulejos;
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
  function oQuePartilhar(botao) {
    const oque = botao.dataset.partilhar;
    if (oque === 'trocas') {
      const linhas = riscados.map((p) => `${p.nome}: ${juntar(p.por.map((s) => porSlug.get(s).nome))}`);
      return { texto: `O que quero parar de pagar, e o que vou usar no lugar:\n${linhas.join('\n')}`, url: endereco(`trocar/?p=${riscados.map((p) => p.id).join(',')}`) };
    }
    if (oque.startsWith('edicao-')) return { texto: botao.dataset.texto, url: endereco(`edicao/${oque.slice(7)}/`) };
    const k = kitPorHash.get(oque);
    if (k) return { texto: `${k.titulo}: ${juntar(k.itens.map(({ r }) => r.nome))}.`, url: endereco(`kit/${k.id}/`) };
    const r = porSlug.get(oque);
    return { texto: `${r.nome}: ${r.resumo}`, url: endereco(`repo/${r.slug}/`) || `https://github.com/${r.repo}` };
  }
  async function partilhar(botao) {
    const { texto, url } = oQuePartilhar(botao);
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

  /* o que parar de pagar: cada programa é um azulejo que vira e mostra o substituto */
  const parede = $('#parede');
  if (parede) {
    const soTrocas = !previa && !$('#catalogo');
    const pecas = $$('.virar', parede);
    let ultimo = null;
    const nome = (r) => `<a href="${esc(link(r))}" data-abrir="${r.slug}">${esc(r.nome)}</a>`;
    // A troca mais recente aparece por inteiro; as anteriores viram uma linha cada.
    const recente = (p, nova) => `<li class="recente${nova ? ' nova' : ''}"><p><s>${esc(p.nome)}</s></p>${p.por.map((s) => porSlug.get(s)).map((r) => `<div>${logo(r)}<h3>${nome(r)}</h3><p>${esc(r.resumo)}</p><p class="menor">${NIVEIS[r.nivel]}. Evite se ${esc(r.evite[0].toLowerCase() + r.evite.slice(1))}</p></div>`).join('')}</li>`;
    const mostrarTrocas = () => {
      const lugar = [...new Set(riscados.flatMap((p) => p.por))];
      const atual = riscados.at(-1);
      $('#trocas').innerHTML = [...riscados].reverse().map((p, i) => (i ? `<li><s>${esc(p.nome)}</s> ${p.por.map((s) => nome(porSlug.get(s))).join(' ou ')}</li>` : recente(p, p !== ultimo))).join('');
      ultimo = atual;
      $('#saldo').hidden = $('#ressalva').hidden = !atual;
      $('#quantos').textContent = `${riscados.length} ${riscados.length === 1 ? 'troca' : 'trocas'}`;
      $('#ultima').textContent = atual ? `${atual.nome} por ${juntar(atual.por.map((s) => porSlug.get(s).nome), 'disjunction')}` : '';
      $('#saldo [data-salvar-todos]').dataset.salvarTodos = lugar.join(' ');
      pecas.forEach((b, i) => {
        const p = riscados.find((o) => o.id === b.dataset.programa);
        b.setAttribute('aria-pressed', Boolean(p));
        if (p && i >= 24) abrirParede();
      });
      // Na página própria, o endereço guarda a escolha: dá para copiar da barra e mandar.
      if (soTrocas) try { history.replaceState(null, '', riscados.length ? `?p=${riscados.map((p) => p.id).join(',')}` : location.pathname); } catch { /* endereço local */ }
      mostrarSalvos();
    };
    const abrirParede = () => { parede.classList.remove('curta'); $('#todos-programas')?.remove(); };
    parede.addEventListener('click', (e) => {
      if (e.target.closest('#todos-programas')) { abrirParede(); pecas[24]?.focus({ preventScroll: true }); return; }
      const p = programas.find((o) => o.id === e.target.closest('button')?.dataset.programa);
      if (!p) return;
      parede.classList.remove('espiar');
      riscados = riscados.includes(p) ? riscados.filter((o) => o !== p) : [...riscados, p];
      mostrarTrocas();
    });
    $('#limpar-riscos').addEventListener('click', () => { riscados = []; mostrarTrocas(); pecas[0].focus({ preventScroll: true }); });
    const pedidos = new URLSearchParams(location.search).get('p')?.split(',') ?? [];
    riscados = pedidos.map((id) => programas.find((p) => p.id === id)).filter((p, i, todos) => p && todos.indexOf(p) === i);
    if (riscados.length) mostrarTrocas();
    // Uma única vez, quando a parede aparece, uma onda vira as peças e volta: mostra que há algo atrás.
    if (!calmo.matches) {
      const olheiro = new IntersectionObserver(([v]) => {
        if (!v.isIntersecting) return;
        olheiro.disconnect();
        if (!riscados.length) parede.classList.add('espiar');
      }, { threshold: .35 });
      olheiro.observe(parede);
      parede.addEventListener('animationend', (e) => { if (e.target === pecas.findLast((b) => b.offsetWidth).firstElementChild) parede.classList.remove('espiar'); });
    }
  }

  /* indicação */
  const perfil = $('#perfil'), meta = $('#meta');
  function indicarAgora() {
    const nivel = Number(perfil.value);
    $('#indicados').innerHTML = indicar(fixos, nivel, meta.value).map((r, i) => `<li style="--i:${i}"><div class="par" aria-hidden="true">${peca(r.area, i)}${logo(r)}${peca(r.area, i + 2)}</div>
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

  /* área de iniciantes: cada passo feito pinta um azulejo, aqui e na página inicial */
  if ($('[data-azulejo]')) {
    const GUIA = 'acervo-aberto:guia';
    const passos = $$('[data-feito]');
    let feitos = [];
    try { feitos = JSON.parse(localStorage.getItem(GUIA) ?? '[]').filter(Number.isInteger); } catch { /* sem armazenamento, vale só na visita */ }
    const pintar = () => {
      try { localStorage.setItem(GUIA, JSON.stringify(feitos)); } catch { /* idem */ }
      $$('[data-azulejo]').forEach((a) => a.classList.toggle('cru', !feitos.includes(Number(a.dataset.azulejo))));
      passos.forEach((b) => { const sim = feitos.includes(Number(b.dataset.feito)); b.setAttribute('aria-pressed', sim); b.textContent = sim ? 'Feito' : 'Marcar como feito'; });
      const p = $('#progresso');
      if (p) p.textContent = !feitos.length ? `${passos.length} passos` : feitos.length === passos.length ? 'Guia completo' : `${feitos.length} de ${passos.length} passos feitos`;
    };
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-feito]');
      if (b) { const n = Number(b.dataset.feito); feitos = feitos.includes(n) ? feitos.filter((o) => o !== n) : [...feitos, n]; return pintar(); }
      const copia = e.target.closest('[data-copiar]');
      if (copia) {
        const texto = copia.parentElement.querySelector('code').textContent;
        navigator.clipboard.writeText(texto).then(() => 'Copiado', () => 'Bloqueado').then((r) => { copia.textContent = r; setTimeout(() => { copia.textContent = 'Copiar'; }, 1800); });
        return;
      }
      const parte = e.target.closest('[data-parte]');
      if (parte) {
        $$('[data-parte]').forEach((o) => o.setAttribute('aria-pressed', o === parte));
        $$('[data-da-parte]').forEach((o) => { o.hidden = o.dataset.daParte !== parte.dataset.parte; });
        return;
      }
      const sistema = e.target.closest('[data-sistema]');
      if (sistema) escolherSistema(sistema.dataset.sistema);
    });
    const escolherSistema = (qual) => {
      $$('[data-sistema]').forEach((o) => o.setAttribute('aria-pressed', o.dataset.sistema === qual));
      $$('[data-do-sistema]').forEach((o) => { o.hidden = o.dataset.doSistema !== qual; });
    };
    const aparelho = navigator.userAgent;
    if (/Macintosh/.test(aparelho)) escolherSistema('mac'); else if (/Linux/.test(aparelho) && !/Android/.test(aparelho)) escolherSistema('linux');
    pintar();

    // No índice, marca o passo que está na tela.
    const passoNaTela = new IntersectionObserver((vistos) => {
      for (const v of vistos) {
        const a = $(`.indice a[href="#${v.target.id}"]`);
        if (!v.isIntersecting) { a?.removeAttribute('aria-current'); continue; }
        $$('.indice [aria-current]').forEach((o) => o.removeAttribute('aria-current'));
        a?.setAttribute('aria-current', 'true');
      }
    }, { rootMargin: '-20% 0px -75% 0px' });
    $$('.passo').forEach((p) => passoNaTela.observe(p));
  }

  /* treino do Git: um terminal de mentira, com as mesmas respostas do de verdade */
  const treino = $('#treino');
  if (treino) {
    const campo = $('#comando'), saida = $('#saida');
    const NOMES = ['receita.txt', 'foto.jpg', 'compras.txt', 'LEIAME.md'];
    const pasta = new Set(['receita.txt', 'foto.jpg']), preparado = new Set();
    const commits = [{ id: 'a1b2c3d', msg: 'Primeira versão', enviado: true }];
    let nascido = null;
    const porEnviar = () => commits.filter((c) => !c.enviado);
    const item = (chave, texto, giro, cru) => `<li data-chave="${esc(chave)}"><span class="az${cru ? ' cru' : ''}" aria-hidden="true">${peca('automacao', giro)}</span>${esc(texto)}</li>`;
    const desenhar = () => {
      const antes = new Map($$('li', treino).map((li) => [li.dataset.chave, li.getBoundingClientRect()]));
      const lugar = (id) => $(`[data-lugar="${id}"]`);
      lugar('pasta').innerHTML = [...pasta].map((a) => item(a, a, NOMES.indexOf(a), true)).join('');
      lugar('preparado').innerHTML = [...preparado].map((a) => item(a, a, NOMES.indexOf(a), true)).join('');
      lugar('historico').innerHTML = commits.map((c, i) => item(c.id, c.msg, i)).join('');
      lugar('github').innerHTML = commits.filter((c) => c.enviado).map((c, i) => item(`${c.id}-g`, c.msg, i)).join('');
      // Cada peça desliza de onde estava para o lugar novo.
      if (!calmo.matches) $$('li', treino).forEach((li) => {
        const de = antes.get(li.dataset.chave) ?? antes.get(li.dataset.chave.replace(/-g$/, '')) ?? (li.dataset.chave === nascido?.id ? nascido.de : null);
        const para = li.getBoundingClientRect();
        if (de && (de.x !== para.x || de.y !== para.y)) li.animate([{ transform: `translate(${de.x - para.x}px, ${de.y - para.y}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.7,.2,1)' });
      });
      nascido = null;
      const falta = preparado.size ? 2 : pasta.size ? 1 : porEnviar().length ? 3 : 0;
      $('#dica').innerHTML = [
        'Tudo gravado e enviado: este é o ciclo inteiro. Mude um arquivo para treinar de novo.',
        `${pasta.size === 1 ? 'Há uma mudança na pasta' : `Há ${pasta.size} mudanças na pasta`}. Prepare com <code>git add .</code>`,
        'Está preparado. Grave com <code>git commit</code> e um recado entre aspas.',
        'Está no seu histórico, mas só no seu computador. Envie com <code>git push</code>',
      ][falta];
      $$('.atalhos [data-rodar]').forEach((b, i) => b.classList.toggle('agora', i === falta && falta > 0));
    };
    const listar = (nomes) => nomes.map((a) => `        modified:   ${a}`).join('\n');
    function rodar(linha) {
      const partes = linha.trim().replace(/\s+/g, ' ');
      const [, sub = '', resto = ''] = partes.match(/^git(?: (\S+))?(?: (.*))?$/) ?? [];
      if (!/^git( |$)/.test(partes)) return ['', 'Este treino só entende comandos que começam com git. Tente git status.'];
      if (sub === 'status') {
        const n = porEnviar().length;
        const t = ['On branch main', n ? `Your branch is ahead of 'origin/main' by ${n} commit${n > 1 ? 's' : ''}.` : "Your branch is up to date with 'origin/main'."];
        if (preparado.size) t.push('', 'Changes to be committed:', listar([...preparado]));
        if (pasta.size) t.push('', 'Changes not staged for commit:', listar([...pasta]));
        if (!preparado.size && !pasta.size) t.push('', 'nothing to commit, working tree clean');
        return [t.join('\n'), preparado.size || pasta.size ? `${[preparado.size && `Preparado: ${juntar([...preparado])}`, pasta.size && `Mudou e ainda não foi preparado: ${juntar([...pasta])}`].filter(Boolean).join('. ')}.` : n ? 'Nada mudou na pasta, mas há commit para enviar.' : 'Nada mudou desde o último commit.'];
      }
      if (sub === 'add') {
        if (!resto) return ['Nothing specified, nothing added.', 'Faltou dizer o quê. Use um ponto para preparar tudo, ou o nome de um arquivo.'];
        const quais = ['.', '-A', '--all', '*'].includes(resto) ? [...pasta] : resto.split(' ');
        const errado = quais.find((a) => !pasta.has(a) && !preparado.has(a));
        if (errado && !NOMES.includes(errado)) return [`fatal: pathspec '${errado}' did not match any files`, 'Não existe arquivo com esse nome. Confira com git status.'];
        quais.filter((a) => pasta.has(a)).forEach((a) => { pasta.delete(a); preparado.add(a); });
        return ['', quais.length ? 'Quando dá certo, este comando não responde nada. Veja as peças em “Preparado”.' : 'Não havia mudança para preparar.'];
      }
      if (sub === 'restore') {
        const guardar = /^--staged /.test(resto), a = resto.replace(/^--staged /, '');
        const de = guardar ? preparado : pasta;
        if (!de.has(a)) return ['', guardar ? 'Esse arquivo não está preparado.' : 'Esse arquivo não tem mudança para desfazer.'];
        de.delete(a); if (guardar) pasta.add(a);
        return ['', guardar ? 'Saiu da preparação. A mudança continua na pasta.' : 'A mudança foi jogada fora. No Git de verdade isso não tem volta.'];
      }
      if (sub === 'commit') {
        const msg = resto.match(/-a?m\s*["'“”](.+?)["'“”]\s*$/)?.[1];
        if (/^-am/.test(resto)) [...pasta].forEach((a) => { pasta.delete(a); preparado.add(a); });
        if (!preparado.size) return [pasta.size ? 'no changes added to commit (use "git add" and/or "git commit -a")' : 'nothing to commit, working tree clean', pasta.size ? 'Nada foi preparado ainda. Rode git add . antes.' : 'Não há mudança para gravar.'];
        if (!msg) return ['', 'Faltou o recado. Escreva assim: git commit -m "o que mudou"'];
        const n = preparado.size, id = Math.random().toString(16).slice(2, 9).padEnd(7, '0');
        nascido = { id, de: $('[data-lugar="preparado"] li')?.getBoundingClientRect() };
        commits.push({ id, msg, enviado: false }); preparado.clear();
        return [`[main ${id}] ${msg}\n ${n} file${n > 1 ? 's' : ''} changed`, `Gravado no histórico, com ${n === 1 ? 'um arquivo' : `${n} arquivos`}. Ainda está só no seu computador.`];
      }
      if (sub === 'push') {
        const novos = porEnviar();
        if (!novos.length) return ['Everything up-to-date', 'Não havia nada novo para enviar.'];
        const de = commits.filter((c) => c.enviado).at(-1).id;
        novos.forEach((c) => { c.enviado = true; });
        return [`To https://github.com/voce/meu-projeto.git\n   ${de}..${commits.at(-1).id}  main -> main`, 'Enviado. Agora está também no GitHub.'];
      }
      if (sub === 'pull') return ['Already up to date.', 'Você já tem tudo o que está no GitHub.'];
      if (sub === 'log') return [[...commits].reverse().map((c) => `${c.id} ${c.msg}`).join('\n'), 'O histórico, do commit mais novo para o mais antigo.'];
      if (!sub) return ['usage: git [-v | --version] [-h | --help] <command> [<args>]', 'Faltou dizer o que fazer. Tente git status.'];
      return [`git: '${sub}' is not a git command. See 'git --help'.`, 'Este treino conhece status, add, commit, push, pull, log e restore. O Git de verdade tem muitos outros.'];
    }
    const executar = (linha) => {
      if (!linha.trim()) return;
      const [resposta, traducao] = rodar(linha);
      saida.insertAdjacentHTML('beforeend', `<div><p>meu-projeto&gt; ${esc(linha.trim())}</p>${resposta ? `<pre>${esc(resposta)}</pre>` : ''}<p class="traducao">${esc(traducao)}</p></div>`);
      while (saida.children.length > 12) saida.firstElementChild.remove();
      saida.scrollTop = saida.scrollHeight;
      campo.value = '';
      desenhar();
    };
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); executar(campo.value); } });
    treino.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rodar]');
      if (b) return executar(b.dataset.rodar);
      if (e.target.closest('#mudar')) {
        const livre = NOMES.find((a) => !pasta.has(a) && !preparado.has(a));
        if (livre) pasta.add(livre);
        desenhar();
      }
    });
    desenhar();
  }

  /* na prévia, a página inicial e o guia moram no mesmo arquivo: o endereço decide qual aparece */
  const vistas = $$('[data-vista]');
  function trocarVista() {
    if (vistas.length < 2) return;
    const id = decodeURIComponent(location.hash.slice(1));
    if (porSlug.has(id) || kitPorHash.has(id)) return;
    const alvo = id && document.getElementById(id);
    const vista = alvo?.closest('[data-vista]') ?? vistas[0];
    if (!vista.hidden) return;
    vistas.forEach((v) => { v.hidden = v !== vista; });
    if (alvo && id !== 'iniciantes' && id !== 'inicio') alvo.scrollIntoView(); else scrollTo(0, 0);
  }

  mostrarSalvos();
  addEventListener('hashchange', () => { trocarVista(); pelaBarra(); });
  if (location.hash) { trocarVista(); pelaBarra(); }
}
