# CPPEM · Semana Zero

Landing do evento **Semana Zero** — uma semana de aulas presenciais gratuitas no
CPPEM, de **31/08 a 04/09**, com dinâmicas valendo pontos e premiação no último
dia.

Site estático: `index.html` + `styles.css` + `script.js` + `public/`. Sem build,
sem dependências. É só servir a pasta.

```bash
# desenvolvimento local
npx serve .        # ou qualquer servidor estático
```

---

## 1. De onde vem o visual

O sistema visual é o do **combo unificados** (`../unificados`), herdado sem
adaptação de paleta: Oxanium + Rajdhani, ouro `#AF9256` sobre preto `#0A0A0B`,
cantos chanfrados e fios de 1px em ouro translúcido.

Duas peças foram portadas literalmente porque são a assinatura da marca:

| Peça | Onde | O que é |
|---|---|---|
| `.fusao` | hero | O **brasão fundido**: PMPE e CBMPE partidos por uma costura diagonal de ouro dentro de um medalhão hexagonal. Aqui ele representa as duas turmas presenciais abertas na semana. |
| `.brasas` | página inteira | A camada de **brasas subindo pela viewport**. É `position: fixed` e z-index 205 — sobe *através* do conteúdo, em qualquer altura da página. |

A geometria da `.fusao` não deve ser mexida sem ler os comentários no
`styles.css`: o hexágono é de bico curto (vértices em 18%/82%) e os brasões são
ancorados por `left`/`right`, não por `transform` — as duas decisões existem
porque as versões ingênuas decepavam o desenho.

A página é **curta de propósito**: mesmo repertório visual do unificados, metade
das seções. O evento é simples e a página não deve fingir que não é.

### Estrutura da página

```
hero (2 colunas: texto + brasão à esquerda, FORMULÁRIO à direita)
  ↓ faixa corrida
como funciona (3 cards)
  ↓
agenda (os 5 dias)
  ↓
localização (mapa + rota)
  ↓
inscrição (FORMULÁRIO — segundo ponto de captura)
  ↓
CTA final → footer institucional
```

O formulário aparece **duas vezes**: no hero e no fim. Isso tem consequência de
tracking — ver [§2](#2-tracking--pixelx-modelo-a).

### Assets

Copiados de `../unificados/public/`. Nenhum é novo:

```
logo-cppem.png      brasao-pmpe.webp    brasao-cbmpe.webp
marca-pmpe.webp     marca-cbmpe.webp    emblema-leao.webp
bgatirador.webp
favicon.ico         favicon-192.png     favicon-512.png
```

> `marca-*` e **não** `brasao-*` nas marcas d'água: os brasões oficiais são
> coloridos e, mesmo a 6% de opacidade, jogariam manchas fora da paleta. Os
> `marca-*` são os mesmos desenhos remapeados para a rampa de ouro.

---

## 2. Tracking — PixelX (Modelo A)

**Este site não emite conversão.** Quem dispara o `Lead` é a **regra de conversão
do painel da PixelX**, vinculada ao `id` do `<form>`. O `script.js` valida, grava
na planilha e redireciona — e só.

Por quê: `pixel_x_app.send_event()` é **não-roteado**. Não passa por regra de
conversão nenhuma, então a PixelX entrega pelo padrão da conta — que é "todos os
destinos" ou "nenhum", nunca o destino certo por acaso. Foi o que duplicou o Lead
em três tags do Meta no `presencial-em-casa` e o que fez o Lead sumir no `pmpe`.

Referência completa: `../presencial-em-casa/TRACKING.md`.

### Instalação

A PixelX entra **pelo GTM server-side** (`sgtm.cppem.com.br/metrics/`), no
`<head>`. Só isso.

> ⚠️ **Nunca** adicionar também o loader direto (`pxa.cppem.com.br/remote?url=`).
> Os dois juntos instanciam a PixelX duas vezes e cada evento é contado em dobro,
> inclusive o Lead. É a duplicação mais difícil de enxergar, porque um loader está
> no HTML e o outro está escondido dentro de uma tag do GTM.

### Nomenclatura canônica — contrato, não estilo

Divergir daqui **não gera erro no console**. O sintoma é silencioso: o GTM
continua recebendo o Lead e o Meta para de receber.

| Elemento | Atributo | Valor |
|---|---|---|
| `<form>` | `id` | `IPEyzyfmJhKQEYIXAlZH` (identificador do painel) |
| `<form>` | `name` | `lead_form` |
| nome | `id` / `name` | `lead_name` / `name` |
| e-mail | `id` / `name` | `lead_email` / `email` |
| telefone | `id` / `name` / `class` | `lead_phone` / `phone` / `pxa_mask_phone` |
| botão | `id` | `lead_submit` |
| spans de erro | `data-error-for` | `name`, `email`, `phone` |

O identificador do painel é o **mesmo das outras landings da conta CPPEM**. Se o
time criar uma regra dedicada para a Semana Zero, trocar em **dois** lugares:

- `index.html` → `id` do `<form>` do hero
- `script.js` → `CONFIG.pixelxId`

Trocar só um deixa `form === null`, a barreira de submit nunca casa, e o
formulário submete nativamente — recarregando a página com os dados na URL.

### 🔴 Os dois formulários — e por que só um dispara conversão

A página captura em dois pontos:

| Ponto | `<form>` | Campos | Planilha | Conversão PixelX |
|---|---|---|---|---|
| **Hero** (1ª dobra) | `id="IPEyzyfmJhKQEYIXAlZH"` | `lead_*` | ✅ | ✅ **sim** |
| **Fim da página** | `id="form-inscricao-final"` | `lead2_*` | ✅ | ❌ **ainda não** |

Os dois validam, gravam e redirecionam pelo mesmo código (`ligarFormulario()`
em `script.js`). A diferença é só o tracking, e ela **não é escolha de estilo**:

> O identificador do painel é um `id`. `id` é único na página. Duplicá-lo
> quebraria os dois — `document.getElementById()` devolve só o primeiro match, e
> a varredura da PixelX passaria a ter alvo ambíguo.

Ele ficou no **hero** porque é lá que vem a maior parte dos envios.

**Para rotear também o formulário do fim:** criar no painel da PixelX uma
**segunda regra de conversão** apontando para `#form-inscricao-final`. Nada no
código precisa mudar — o `script.js` já trata os dois pelo mesmo caminho.

Enquanto essa regra não existir, os leads do formulário de baixo **chegam
normalmente na planilha e no WhatsApp**; só não contam como conversão no Meta.
A coluna `ponto` do payload (`hero` / `final`) já vai junto para dar visibilidade
da proporção assim que a planilha ganhar a coluna (ver §3).

> Alternativa, se preferirem não criar a segunda regra: trocar o formulário do
> fim por um botão que rola até o do hero. Aí existe um emissor só e o número
> bate sozinho.

### O CPF **não** vai para a PixelX

O campo de CPF usa `name="registro"`, e isso é deliberado.

A PixelX classifica campos por palavra-chave **contida** no `name`, e a lista
`doc` inclui `cpf`, `cnpj`, `doc` e `document`. Com `name="cpf"` o documento
entraria na captura passiva do pixel — e a política da Pixel X App proíbe
expressamente enviar documento. `registro` não casa com keyword nenhuma.

O `id` continua `lead_cpf` porque é legível e a PixelX só recorre ao `id` quando
o `name` está ausente. **O CPF vai apenas para a planilha do CPPEM.**

### As duas barreiras de submit

```
click no botão (captura)  → inválido? preventDefault. O "submit" nem nasce.
submit no document (captura) → inválido? stopImmediatePropagation. Morre aqui.
                             → válido?  PROPAGA. É assim que o painel registra.
```

Cortar a propagação no caminho válido zera a conversão. Nunca trocar o listener
de `submit` por um de `click` com `preventDefault`.

### Validador

```bash
node validar-tracking.js .
```

Roda o checklist do `TRACKING.md` — 26 verificações de nomenclatura,
identificador, container, JavaScript e consistência JS↔HTML. Sai com código 1 se
alguma falhar (serve para pre-deploy). **Estado atual: 26/26, nenhuma falha.**

---

## 3. Planilha

`script.js` grava via Apps Script do CPPEM, em fire-and-forget (`no-cors`: não dá
para ler a resposta, então esperar não garantiria nada).

`aba=CPPEM` é deliberado. O Apps Script só aceita as origens cadastradas em
`ORIGENS` (ver `../pmpe/google-apps-script.js`); o que não está lá cai na aba
`IGNORADOS`. As landings do CPPEM compartilham a aba `CPPEM` de propósito — o que
separa uma da outra na planilha é a coluna **Pagina URL**.

### ⚠️ Pendência: CPF, concurso e ponto ainda não são gravados

O `script.js` **envia** `cpf`, `concurso` e `ponto` no payload, mas o Apps Script
atual só escreve estas colunas:

```
data · origem · nome · email · telefone · url · utm_source · utm_campaign
```

Para gravar os campos novos, adicionar em `CAMPOS` (google-apps-script.js) e
criar as colunas correspondentes na aba:

```js
{ chave: "cpf",      titulo: "CPF",      largura: 150, titulos: ["cpf"],      formato: "@" },
{ chave: "concurso", titulo: "Concurso", largura: 200, titulos: ["concurso"], formato: "@" },
{ chave: "ponto",    titulo: "Ponto",    largura: 90,  titulos: ["ponto"],    formato: "@" },
```

E incluí-los no retorno de `montarLead()`:

```js
cpf:      pegar(dados, ["cpf"]),
concurso: pegar(dados, ["concurso"]),
ponto:    pegar(dados, ["ponto"])
```

`ponto` vale `hero` ou `final` e diz de qual dos dois formulários o lead veio —
é o que mostra quanto o formulário de baixo realmente traz, e portanto se vale a
pena criar a segunda regra de conversão (§2).

Até isso ser feito, os três campos são coletados e validados na página, mas
descartados no backend. **Nome, e-mail e telefone gravam normalmente.**

---

## 4. Antes de publicar

- [ ] **Endereço da unidade** — `index.html`, seção `#local`. A linha está
      genérica ("Unidade CPPEM — Caruaru, Pernambuco"). O mapa e o botão de rota
      já apontam para o lugar certo pelo nome cadastrado no Google; falta só a
      linha de rua/número/bairro/CEP. O mesmo endereço precisa entrar no
      `streetAddress`/`postalCode` do JSON-LD.
- [ ] **Domínio final** — `canonical` e `og:url` precisam apontar para o **mesmo**
      endereço, senão o preview do WhatsApp e o índice do Google divergem.
      Placeholder atual: `semanazero.cppem.com.br`.
- [ ] **`public/og-semanazero.jpg`** em 1200×630. Sem ela, WhatsApp e Instagram
      montam o preview sozinhos — sem imagem.
- [ ] **Regra de conversão no painel** da PixelX ativa para este domínio.
- [ ] **Decidir sobre o segundo formulário** — criar a regra para
      `#form-inscricao-final` ou trocá-lo por um botão que rola até o do hero
      (§2).
- [ ] `node validar-tracking.js .` passando.
- [ ] Conferir o Lead em **Eventos ao vivo** da PixelX com um envio de teste.

---

## 5. Detalhes que economizam tempo depois

**A agenda se marca sozinha.** Cada card em `#agenda` carrega `data-dia` com a
data ISO. O `script.js` compara com hoje e aplica `.is-hoje` (selo laranja) ou
`.is-passado` (esmaecido). Não é preciso deploy por dia. A comparação é feita em
string ISO montada em horário **local** — `Date.parse("2026-08-31")` leria como
UTC e erraria o dia inteiro para quem está em UTC-3 antes das 21h.

**O sucesso não remove o formulário.** O `<form>` continua no DOM (só
`display:none` via `.is-ok`). Removê-lo quebraria o vínculo da regra de conversão,
que é ancorada no `id` do `<form>`. E a troca acontece num `setTimeout` de 300ms
porque este código roda em fase de **captura** — antes do listener da PixelX;
mudar o DOM na hora deixaria o pixel lendo um formulário já escondido.

**Redirect com piso de 1500ms.** Abaixo de ~1s o evento de conversão não chega a
sair antes da navegação.

**Se um brasão faltar, aparece a sigla.** O `script.js` troca a classe no
`onerror` do `<img>` *e* checa `complete && naturalWidth === 0` para as que já
falharam antes do script rodar. A página nunca mostra imagem quebrada.

**Movimento reduzido é respeitado.** Com `prefers-reduced-motion`, o `script.js`
não cria brasas nem faíscas e o CSS desliga o resto.

**O footer é o institucional do CPPEM**, o mesmo do `unificados`, do
`presencial-em-casa` e do `pmpe`: marca + tagline + redes à esquerda e três
colunas de navegação (Cursos, Conteúdo, Institucional). Só o tagline é
específico deste evento. Ele não usa `.container` — a largura vive no próprio
`.footer__inner`, porque a `.footer__bar` precisa da mesma medida sem herdar o
padding vertical do container.

**O formulário do hero não é `.reveal`.** O seletor do observer é
`#inscricao .form-wrap`, e não `.form-wrap`: o do hero está na primeira dobra e
entra pela animação `.anim` do HTML. Marcá-lo como `.reveal` o deixaria em
`opacity: 0` até o IntersectionObserver rodar — um piscar no elemento mais
importante da página.
