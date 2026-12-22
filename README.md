# Acervo Aberto

Revista semanal sobre projetos do GitHub, em português, com um catálogo separado por área. Toda segunda-feira ela busca os números novos, fecha a edição e se publica sozinha.

## Ver no seu computador

Precisa do Node 22 ou mais novo.

```
npm run atualizar
npm run ver
```

O primeiro comando busca estrelas e tendências. O segundo monta o site e abre em http://localhost:4173.

## Colocar no ar, de graça

1. Crie um repositório público no GitHub e envie esta pasta inteira, incluindo `.github`. Não envie `node_modules`, `dist` nem `previa`.
2. No repositório, abra **Settings > Pages** e, em **Source**, escolha **GitHub Actions**.
3. Abra **Actions > Edição da semana > Run workflow** para a primeira publicação.
4. Em `site.json`, preencha `repositorio` com o endereço do repositório, para ligar o link "Indique um projeto". Deixe `url` vazio, a não ser que o site tenha domínio próprio: a rotina descobre o endereço sozinha.

Depois disso, a rotina roda toda segunda às 6h de Brasília.

A cópia que vale é a do GitHub: a rotina grava lá os números novos toda semana. Antes de mexer nos arquivos do seu computador, baixe a versão de lá.

## A edição da semana

Cada edição tem uma capa com matéria, três projetos para conhecer, os que estão em alta e um kit. A rotina de segunda escolhe tudo e grava em `dados/edicoes.json`. As edições antigas continuam no ar, em `/edicoes/`.

- **Matérias.** Ficam em `dados/materias.json` e saem na ordem do arquivo, uma por semana. Para mudar a próxima capa, mude a ordem. Para escrever outra, copie um bloco: `repo` precisa estar em `dados/repos.json`, e os textos aceitam `**negrito**`, código entre crases e `[link](https://...)`.
- **Quando as matérias acabam.** A edição sai do mesmo jeito, com um projeto que ainda não foi capa e o texto que ele já tem no catálogo. Quando restam menos de três, a rotina avisa no resumo da execução, em **Actions**.
- **Rodar no meio da semana.** Atualiza os números da edição atual, sem criar outra e sem trocar a capa.
- **O desenho da capa** é gerado a partir do número da edição e da área do projeto, em `scripts/revista.mjs`.

Não apague `dados/edicoes.json`: é ele que guarda a numeração e o arquivo.

## Projetos novos da semana

Quando um projeto desconhecido entra em alta, ele não aparece no site até ter explicação em português. Há dois caminhos:

- **Você escreve.** Os que estão esperando ficam em `dados/fila.json`. Escreva o texto em `dados/novidades.json`, no formato dos que já estão lá.
- **A IA escreve.** Crie uma chave em https://platform.claude.com e cadastre em **Settings > Secrets and variables > Actions** com o nome `ANTHROPIC_API_KEY`. O site avisa o leitor de que o texto ainda não foi revisado. Depois de conferir, troque `"revisado": false` por `true`. O uso da API é pago, e o script explica no máximo 12 projetos por semana.

Para impedir que um projeto apareça, coloque-o em `dados/bloqueados.json`.

## Onde fica cada coisa

| Arquivo | O que tem |
| --- | --- |
| `dados/repos.json` | Os projetos fixos e suas explicações. É aqui que você edita a curadoria. |
| `dados/areas.json` | As áreas e as opções da indicação ("e quero..."). Área nova precisa de um azulejo em `src/azulejos.js`. |
| `dados/materias.json` | As matérias de capa, na ordem em que vão sair |
| `dados/edicoes.json` | As edições já fechadas. O script cuida dele, não edite. |
| `dados/programas.json` | Os programas pagos de "O que você quer parar de pagar?" e os projetos que entram no lugar |
| `dados/kits.json` | Os kits prontos, com o papel de cada projeto |
| `dados/guia.json` | A área de iniciantes: trilhas, passos, erros comuns e dicionário. A numeração dos passos é automática, mas alguns textos citam passos pelo número. |
| `dados/novidades.json` | Explicações dos projetos que entraram em alta |
| `dados/metricas.json` e `historico.json` | Números do GitHub. O script cuida deles, não edite. |
| `src/` | Aparência, azulejos e interação |
| `scripts/` | Buscar dados, explicar com IA, montar, desenhar as imagens de compartilhamento e visualizar |

Para incluir um projeto fixo, copie um bloco de `dados/repos.json`, mude os textos e rode `npm run atualizar`. O `nivel` vai de 1 (instala e usa) a 3 (para quem programa), e `metas` diz em quais indicações ele aparece. Se o código oficial não fica no GitHub, use `"espelho": "GitLab"`: o site avisa e deixa de mostrar a data da última mudança, que seria a da cópia.

As imagens que aparecem ao compartilhar um link são geradas por `npm run cartoes`, com o Chrome ou o Edge do computador. Na rotina de segunda-feira isso é automático.
