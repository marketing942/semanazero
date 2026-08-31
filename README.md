# CPPEM · Semana Zero

Landing do evento **Semana Zero** — uma semana de aulas presenciais gratuitas no
CPPEM, de **31/08 a 04/09**, com dinâmicas valendo pontos e premiação no último
dia.

Site estático: `index.html` + `styles.css` + `script.js` + `public/`. Sem build,
sem dependências. É só servir a pasta.

O backend de captura é o backend **compartilhado** do CPPEM. O
`google-apps-script.js` aqui é uma cópia de referência do que já está implantado
— **esta landing não exige nenhuma mudança nele** (§3). `validar-tracking.js` e
`teste-apps-script.js` são ferramentas de pre-deploy, não fazem parte do site.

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
O payload carrega `ponto` (`hero` / `final`) para dar visibilidade da proporção,
mas a aba `CPPEM` não tem coluna para ele e o backend o descarta (ver §3).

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

Os leads vão para a **aba `CPPEM`** desta planilha:

<https://docs.google.com/spreadsheets/d/10ez1boJZeLdfO9gibPEoDZ2w0cpC7nVSophHM9-Jn7s/edit?gid=1290928813>

É a mesma aba das outras cinco landings do CPPEM, de propósito. O que separa uma
da outra é a coluna **Pagina URL** — a da Semana Zero é
`semanazero.cppem.com.br`.

### Nenhuma mudança de backend é necessária

O `google-apps-script.js` deste projeto é **byte a byte igual** ao que já está
implantado (e ao do `pmpe`). Isso é verificado pelo `teste-apps-script.js`, e é
proposital: um arquivo divergente aqui seria um convite para alguém colar no
Sheets e mudar o roteamento das outras cinco landings sem querer.

O site manda `?aba=CPPEM`, que é uma origem já cadastrada em `ORIGENS`. Não
precisa criar origem, nem aba, nem reimplantar nada.

> ⚠️ **Não trocar por `aba=SEMANAZERO`.** Essa chave não existe em `ORIGENS`, e o
> que não está lá cai na aba `IGNORADOS` — todo lead da landing sumiria de vista.
> Há um teste travando isso.

### 🔴 O formato do corpo do POST é contrato

O `doPost` lê o lead de `JSON.parse(e.postData.contents)`. Então o site precisa
mandar:

```js
headers: { 'Content-Type': 'text/plain;charset=utf-8' },
body: JSON.stringify(payload)
```

Mandar `application/x-www-form-urlencoded` com `URLSearchParams` — como faz o
`presencial-em-casa` — faz o `JSON.parse` **lançar**, o erro cair no `catch` do
`doPost` e **nenhuma linha ser gravada**. E como o site posta com `mode:
"no-cors"`, ele não consegue ler a resposta: o formulário mostra "Vaga
garantida!" normalmente enquanto nada chega na planilha.

**Foi exatamente esse o bug que fez os primeiros leads não chegarem.** Falha
silenciosa dos dois lados, sem nada no console.

`text/plain` também é content-type "simples", então continua valendo em
`no-cors`, sem preflight.

> Vale conferir o `presencial-em-casa`: ele manda urlencoded para este mesmo
> backend, o que sugere que as gravações dele também não chegam.

### O que é gravado

As oito colunas que o backend já conhece:

| Coluna | Origem do valor |
|---|---|
| Data e Hora | gerada no backend |
| Origem | `CPPEM` |
| Nome | campo do formulário |
| Email | campo do formulário |
| Telefone | campo do formulário, normalizado para `55 DD NNNNN-NNNN` |
| Pagina URL | `window.location.href` — é o que identifica a Semana Zero |
| UTM Source | query string |
| UTM Campaign | query string |

A normalização do telefone é a existente (`telefoneTexto`): o `+` inicial faria
o Sheets tratar a célula como fórmula, e era a origem dos `#ERROR!` na planilha.
A escrita é **por nome de coluna**, lendo o cabeçalho — não por posição. Mudar a
ordem das colunas não quebra nada, e colunas que o script não conhece (como
`VENDEDOR`) ficam intocadas.

### CPF e concurso não vão para a planilha

O formulário coleta e valida os dois, e o `script.js` os manda no payload — mas
a aba `CPPEM` não tem colunas para eles, e o backend só escreve nas colunas que
conhece. Então são descartados.

Gravá-los exigiria mexer no backend **compartilhado** e adicionar colunas numa
aba que outras cinco landings usam — não vale o risco por dois campos. Se um dia
valer, é adicionar em `CAMPOS` e em `montarLead()`, e criar as colunas na aba.

### Quando a implantação PRECISA ser refeita

Um detalhe que economiza confusão:

- Funções rodadas **à mão** no editor (`conferirPlanilha`, `prepararAba`,
  `migrarAbasParaCPPEM`) sempre usam o **código salvo mais recente**. Salvou,
  valeu.
- `doPost` e `doGet`, que o site chama pela URL `/exec`, são servidos pela
  **implantação** — e ela roda a *versão publicada*, não o código salvo.

Para saber em qual dos dois casos você está, sem adivinhar: altere qualquer
coisa visível no `doGet`, salve **sem** implantar, e rode

```bash
curl -sL "https://script.google.com/macros/s/<ID>/exec"
```

Se a resposta mudar, sua implantação acompanha o código salvo. Se não mudar, é
preciso **Implantar → Gerenciar implantações → Versão: Nova versão**.

Hoje isso não bloqueia nada — a Semana Zero não precisa de mudança no backend.

### Testes

```bash
node teste-apps-script.js
```

Carrega o `google-apps-script.js` num contexto com o `SpreadsheetApp` simulado e
confere: o lead cai na aba `CPPEM` com os seis campos corretos, a URL da Semana
Zero não é reclassificada por nenhuma regra de `DOMINIOS`, `aba=SEMANAZERO`
cairia em `IGNORADOS`, o corpo urlencoded derruba o `doPost` (por isso o site
manda `text/plain`), e o arquivo do repo continua idêntico ao backend
compartilhado. **20 verificações.**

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
- [ ] `node validar-tracking.js .` e `node teste-apps-script.js` passando.
- [ ] Enviar uma inscrição de teste e conferir: linha na planilha **e** Lead em
      **Eventos ao vivo** da PixelX.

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
