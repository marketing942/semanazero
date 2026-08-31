/* =========================================================
   Teste do caminho lead → planilha

   Carrega o google-apps-script.js (o MESMO que está implantado no Sheets) num
   contexto com o SpreadsheetApp simulado e confere que um lead da Semana Zero
   chega na aba CPPEM com os seis campos certos.

   Existe por causa de um bug que custou caro: o site mandava o corpo do POST
   em `x-www-form-urlencoded` e o `doPost` faz `JSON.parse` seco, que lança. O
   erro caía no catch, nenhuma linha era gravada — e como o site posta com
   `mode: "no-cors"`, ele não consegue ler a resposta e seguia mostrando
   "inscrição confirmada". Falha silenciosa dos dois lados.

     node teste-apps-script.js
   ========================================================= */
const fs = require('fs');
const vm = require('vm');

const RAIZ = 'C:/Projetos/cppem/semanazero/';
const codigo = fs.readFileSync(RAIZ + 'google-apps-script.js', 'utf8');

const ABAS = [
  { nome: 'CPPEM', gid: 1290928813 },
  { nome: 'UNICIVE_Novo', gid: 111 },
  { nome: 'IGNORADOS', gid: 222 }
];

const folha = (a) => ({
  getSheetId: () => a.gid,
  getName: () => a.nome,
  getLastRow: () => 1,
  getLastColumn: () => 8,
  getMaxRows: () => 100
});

const planilhaFake = {
  getSheets: () => ABAS.map(folha),
  getSheetByName: (n) => { const a = ABAS.find(x => x.nome === n); return a ? folha(a) : null; },
  insertSheet: (n) => { ABAS.push({ nome: n, gid: 999 }); return folha(ABAS[ABAS.length - 1]); },
  setSpreadsheetTimeZone: () => {}
};

const ctx = {
  SpreadsheetApp: {
    openById: () => planilhaFake,
    getActiveSpreadsheet: () => planilhaFake
  },
  Logger: { log: () => {} },
  ContentService: {
    createTextOutput: (t) => ({ texto: t, setMimeType: () => ({ texto: t }) }),
    MimeType: {}
  },
  LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
  console
};
vm.createContext(ctx);
vm.runInContext(codigo, ctx);

let falhas = 0;
function checa(nome, real, esperado) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log((ok ? '  ok    ' : '  FALHA ') + nome +
    (ok ? '' : `\n           esperado: ${JSON.stringify(esperado)}\n           real:     ${JSON.stringify(real)}`));
}

console.log('\nLead da Semana Zero → aba CPPEM\n');

/* O payload que o script.js do site monta, com ?aba=CPPEM na query string. */
const PAYLOAD = {
  aba: 'CPPEM',
  origem: 'CPPEM',
  produto: 'Semana Zero',
  pagina: 'https://semanazero.cppem.com.br/?utm_source=meta&utm_campaign=semana_zero',
  nome: 'Fulano de Tal',
  email: 'fulano@gmail.com',
  telefone: '(81) 99999-9999',
  cpf: '111.444.777-35',
  concurso: 'PMPE',
  ponto: 'hero',
  utm_source: 'meta',
  utm_campaign: 'semana_zero'
};

const lead = ctx.montarLead(PAYLOAD, { aba: 'CPPEM' });

checa('lead permitido (não cai em IGNORADOS)', lead.permitida, true);
checa('vai para a aba CPPEM', lead.aba, 'CPPEM');
checa('rótulo de origem', lead.valores.origem, 'CPPEM');

/* Os seis campos pedidos */
checa('nome', lead.valores.nome, 'Fulano de Tal');
checa('email', lead.valores.email, 'fulano@gmail.com');
/* telefoneTexto normaliza de propósito: o "+" inicial faz o Sheets tratar a
   célula como fórmula, e era a origem dos #ERROR! na planilha. */
checa('telefone normalizado', lead.valores.telefone, '55 81 99999-9999');
checa('URL', lead.valores.url, PAYLOAD.pagina);
checa('UTM source', lead.valores.utm_source, 'meta');
checa('UTM campaign', lead.valores.utm_campaign, 'semana_zero');

/* CPF e concurso são coletados pelo formulário mas não têm coluna na planilha */
checa('CPF não é gravado', lead.valores.cpf, undefined);
checa('concurso não é gravado', lead.valores.concurso, undefined);

/* O host semanazero.cppem.com.br não pode casar com nenhuma regra de DOMINIOS —
   em especial com a de cppem.com.br, que é ancorada em "//" justamente para não
   pegar subdomínio. Se casasse, o lead seria reclassificado e mudaria de aba. */
checa('a URL da Semana Zero não é reclassificada',
  ctx.deduzirPorUrl('https://semanazero.cppem.com.br/'), '');

/* Regressão: "SEMANAZERO" NÃO está em ORIGENS no script implantado. Usá-lo no
   site mandaria todo lead para a aba IGNORADOS. */
checa('aba=SEMANAZERO cairia em IGNORADOS (por isso o site manda CPPEM)',
  ctx.montarLead({ nome: 'X', pagina: 'https://semanazero.cppem.com.br/' },
                 { aba: 'SEMANAZERO' }).aba,
  'IGNORADOS');

console.log('\nFormato do corpo do POST\n');

/* O dialeto que o doPost implantado entende: text/plain + JSON.stringify */
const eJson = {
  postData: { contents: JSON.stringify(PAYLOAD) },
  parameter: { aba: 'CPPEM' }
};
checa('corpo em JSON é lido pelo doPost',
  JSON.parse(eJson.postData.contents).nome, 'Fulano de Tal');

/* O dialeto que QUEBRAVA: urlencoded faz o JSON.parse do doPost lançar */
let lancou = false;
try { JSON.parse('aba=CPPEM&nome=Fulano+de+Tal'); } catch (e) { lancou = true; }
checa('corpo urlencoded derruba o doPost implantado (por isso não usamos)',
  lancou, true);

/* O que o script.js do site realmente manda */
const siteJs = fs.readFileSync(RAIZ + 'script.js', 'utf8');
const semComentarios = siteJs.replace(/\/\*[\s\S]*?\*\//g, '');

checa('script.js manda Content-Type text/plain',
  /'Content-Type':\s*'text\/plain/.test(siteJs), true);
checa('script.js NÃO manda urlencoded',
  /x-www-form-urlencoded/.test(semComentarios), false);
checa('script.js manda o corpo em JSON.stringify',
  /body:\s*JSON\.stringify\(payload\)/.test(siteJs), true);
checa('script.js manda aba=CPPEM',
  /aba:\s*'CPPEM'/.test(semComentarios), true);

/* O google-apps-script.js do repo tem que ser IGUAL ao implantado — um arquivo
   divergente aqui é convite para alguém colar no Sheets e mudar o roteamento
   das outras cinco landings sem querer. */
const doPmpe = fs.readFileSync('C:/Projetos/cppem/pmpe/google-apps-script.js', 'utf8');
checa('google-apps-script.js idêntico ao backend compartilhado', codigo === doPmpe, true);

console.log('\n' + (falhas === 0 ? 'todos os testes passaram' : falhas + ' falha(s)') + '\n');
process.exit(falhas === 0 ? 0 : 1);
