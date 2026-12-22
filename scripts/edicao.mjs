// Fecha a edição da semana: escolhe a capa, os três projetos para conhecer e o kit, e guarda tudo em dados/edicoes.json.
// Cada semana tem uma edição só. Rodar de novo na mesma semana atualiza os números, sem trocar a capa.

export const segundaDe = (dia) => {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

// Sorteio com semente: a mesma edição sai sempre igual, em qualquer computador.
export const sorteio = (semente) => {
  let s = (semente * 2654435761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const igual = (a, b) => a.toLowerCase() === b.toLowerCase();

export function fecharEdicao({ edicoes, dia, repos, kits, materias, emAlta }) {
  const data = segundaDe(dia);
  const alta = emAlta.map(({ repo, ganho }) => ({ repo, ganho }));
  const desta = edicoes.find((e) => e.data === data);
  if (desta) return edicoes.map((e) => (e === desta ? { ...e, alta } : e));

  const numero = Math.max(0, ...edicoes.map((e) => e.numero)) + 1;
  const jaFoiCapa = (repo) => edicoes.some((e) => igual(e.capa.repo, repo));
  // A capa é a próxima matéria da fila. Sem matéria escrita, entra um projeto do catálogo que ainda não foi capa.
  const naFila = materias.filter((m) => !jaFoiCapa(m.repo) && repos.some((r) => igual(r.repo, m.repo)));
  const recentes = edicoes.slice(-4).map((e) => e.capa.area);
  const livres = repos.filter((r) => r.nivel < 3 && !jaFoiCapa(r.repo));
  const reserva = livres.filter((r) => !recentes.includes(r.area));
  const sortear = sorteio(numero);
  const um = (lista) => lista[Math.floor(sortear() * lista.length)];
  const capa = naFila.length ? repos.find((r) => igual(r.repo, naFila[0].repo)) : um(reserva.length ? reserva : livres.length ? livres : repos);

  // Um projeto de cada dificuldade, de áreas diferentes, sem repetir até a lista acabar.
  const vistos = new Set(edicoes.flatMap((e) => e.conhecer));
  const areas = new Set([capa.area]);
  const conhecer = [1, 2, 3].map((nivel) => {
    const cabem = repos.filter((r) => r.nivel === nivel && r !== capa && !areas.has(r.area) && !materias.some((m) => igual(m.repo, r.repo)));
    const ineditos = cabem.filter((r) => !vistos.has(r.repo));
    const r = um(ineditos.length ? ineditos : cabem);
    if (r) areas.add(r.area);
    return r?.repo;
  }).filter(Boolean);

  return [...edicoes, { numero, data, capa: { repo: capa.repo, nome: capa.nome, area: capa.area }, conhecer, kit: kits[(numero - 1) % kits.length].id, alta }];
}

// Quantas matérias escritas ainda não saíram.
export const restam = (edicoes, materias) => materias.filter((m) => !edicoes.some((e) => igual(e.capa.repo, m.repo))).length;

// Sem matéria escrita, a edição usa a explicação que o projeto já tem no catálogo.
export function materiaDe(edicao, materias, r) {
  const escrita = materias.find((m) => igual(m.repo, edicao.capa.repo));
  if (escrita) return escrita;
  if (!r) return { titulo: edicao.capa.nome, frase: 'Este projeto saiu do catálogo depois desta edição.', abre: [], partes: [], passos: [], fontes: [] };
  // Só mexe em palavra comum: “IA que…” continua com maiúsculas.
  const resumo = r.resumo.replace(/^\p{Lu}(?=\p{Ll}|\s)/u, (l) => l.toLowerCase()).replace(/\.$/, '');
  return { titulo: `${r.nome}: ${resumo}`, frase: r.detalhe, abre: [], partes: [], usos: r.usos, passos: [], cuidado: r.evite, evite: true, fontes: [] };
}
