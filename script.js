/* =========================================================
   CPPEM · SEMANA ZERO — script
   ---------------------------------------------------------
   Estrutura herdada do presencial-em-casa e do unificados. As duas partes
   independentes deste arquivo:

     1. ATMOSFERA — brasas, faíscas, parallax, reveal, agenda do dia.
        Puramente visual. Se quebrar, a página continua funcionando.

     2. FORMULÁRIO — validação, planilha e redirecionamento.
        NÃO emite conversão. Ver o bloco "Tracking de Lead" abaixo.
   ========================================================= */
(function () {
  'use strict';

  /* =========================================================
     CONFIGURAÇÃO — tudo que é específico deste site mora aqui

     Ao clonar esta landing para outro evento, estes são os valores que NÃO
     sobrevivem ao copiar/colar (TRACKING.md §8.1).
     ========================================================= */
  var CONFIG = {
    /* Identificador desta landing no painel da PixelX. É o MESMO valor do
       `id` do <form> no index.html — os dois precisam andar juntos, senão
       `form === null`, a barreira de submit nunca casa e o formulário submete
       nativamente, recarregando a página com os dados na URL. */
    pixelxId: 'IPEyzyfmJhKQEYIXAlZH',

    /* Planilha — backend compartilhado do CPPEM (google-apps-script.js).

       `aba=CPPEM` é deliberado e NÃO deve virar "SEMANAZERO": o Apps Script só
       aceita as origens cadastradas em ORIGENS, e o que não está lá cai na aba
       IGNORADOS. "SEMANAZERO" não está cadastrada — usá-la faria todo lead
       desta landing sumir de vista.

       A aba CPPEM é a mesma das outras cinco landings, de propósito. O que
       separa uma da outra na planilha é a coluna "Pagina URL". */
    endpoint: 'https://script.google.com/macros/s/AKfycbxdFplWVSfhTjvyIA7HIWb645xRjGNhBVhTdTf5UMjo0lSpW_A_jCuys0qB4uImKXPQ/exec',
    aba: 'CPPEM',
    produto: 'Semana Zero',

    /* Para onde o inscrito vai depois de enviar. */
    redirect: 'https://wa.me/5581973105354?text=' +
      encodeURIComponent('Acabei de me inscrever na SEMANA ZERO! Quero confirmar minha vaga.'),

    /* §7.6 — abaixo de ~1s a conversão não chega a sair antes da navegação. */
    redirectDelayMs: 1500,

    /* 'celular_br' | 'celular_ou_fixo_br' | 'internacional' */
    phoneMode: 'celular_br'
  };

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- ano do rodapé ---------- */
  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  /* =========================================================
     BRASÕES AUSENTES → SIGLA NO LUGAR

     Duas verificações, e as duas são necessárias: o listener de `error` pega as
     imagens que ainda estão carregando, e a checagem de
     `complete && naturalWidth === 0` pega as que JÁ falharam antes deste script
     rodar — ele está no fim do <body>, então isso acontece sempre que a imagem
     responde rápido com 404.
     ========================================================= */
  Array.prototype.forEach.call(document.querySelectorAll('.fusao__lado img'), function (img) {
    function marcar() {
      var lado = img.closest('.fusao__lado');
      if (lado) lado.classList.add('is-fallback');
    }
    img.addEventListener('error', marcar);
    if (img.complete && img.naturalWidth === 0) marcar();
  });

  /* =========================================================
     HEADER STICKY + BARRA DE PROGRESSO + PARALLAX

     Um único render() por frame, agendado por requestAnimationFrame: os três
     efeitos leem o mesmo scrollY, então separá-los em três listeners só
     multiplicaria leituras de layout.
     ========================================================= */
  var header = document.getElementById('header');
  var progress = document.getElementById('progress');
  var heroBg = document.getElementById('heroBg');
  var ticking = false;

  function render() {
    var y = window.scrollY;
    if (header) header.classList.toggle('is-stuck', y > 40);

    if (progress) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
    }

    if (!reduced && heroBg && y < window.innerHeight * 1.2) {
      heroBg.style.transform = 'translateY(' + (y * 0.16) + 'px)';
    }
    ticking = false;
  }
  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(render); }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  render();

  /* =========================================================
     REVEAL AO ROLAR — com escalonamento dentro de cada lote
     ========================================================= */
  /* `#inscricao .form-wrap`, e não `.form-wrap`: o formulário do HERO está na
     primeira dobra e já entra pela animação .anim do HTML. Marcá-lo como
     .reveal o deixaria em opacity 0 até o IntersectionObserver rodar — um
     piscar no elemento mais importante da página. */
  var alvos = document.querySelectorAll('.section__head, .card, .dia, .local__info, .local__mapa, .inscricao__copy, #inscricao .form-wrap, .final__inner');
  Array.prototype.forEach.call(alvos, function (el) { el.classList.add('reveal'); });

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entradas) {
      var i = 0;
      entradas.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.style.transitionDelay = (i++ * 80) + 'ms';
        e.target.classList.add('is-visible');
        io.unobserve(e.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -60px' });
    Array.prototype.forEach.call(alvos, function (el) { io.observe(el); });
  } else {
    Array.prototype.forEach.call(alvos, function (el) { el.classList.add('is-visible'); });
  }

  /* ---------- brilho seguindo o cursor nos cards ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.card'), function (card) {
    card.addEventListener('mousemove', function (e) {
      var r = card.getBoundingClientRect();
      card.style.setProperty('--mx', ((e.clientX - r.left) / r.width) * 100 + '%');
      card.style.setProperty('--my', ((e.clientY - r.top) / r.height) * 100 + '%');
    });
  });

  /* =========================================================
     AGENDA — a página se marca sozinha ao longo da semana

     Cada card carrega a sua data em data-dia. Comparamos com HOJE em formato
     ISO local (e não com Date.parse, que interpretaria "2026-08-31" como UTC e
     erraria o dia inteiro para quem está em UTC-3 antes das 21h).
     ========================================================= */
  var hoje = (function () {
    var d = new Date();
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + mm + '-' + dd;
  })();

  Array.prototype.forEach.call(document.querySelectorAll('.dia[data-dia]'), function (card) {
    var dia = card.getAttribute('data-dia');
    if (dia === hoje) {
      card.classList.add('is-hoje');
      var selo = document.createElement('span');
      selo.className = 'dia__hoje';
      selo.textContent = 'Hoje';
      card.appendChild(selo);
    } else if (dia < hoje) {
      /* comparação de string funciona porque ISO é ordenável lexicograficamente */
      card.classList.add('is-passado');
    }
  });

  /* =========================================================
     BRASAS — atmosfera da página inteira

     Cada brasa é um <i> com cinco variáveis CSS (posição, tamanho, cor, opacidade,
     ritmo). A animação mora no styles.css e só mexe em transform e opacity, que o
     compositor resolve sozinho — nenhuma delas causa layout.

     Duas faixas de cor: a maioria em ouro, uma minoria em brasa quente. Todas do
     mesmo tom deixava a camada chapada; alternando, ela ganha a variação de
     temperatura que uma fagulha de verdade tem.
     ========================================================= */
  var brasas = document.getElementById('brasas');
  if (brasas && !reduced) {
    var TONS = [
      'rgba(201,174,122,.9)',   // ouro claro
      'rgba(175,146,86,.85)',   // ouro
      'rgba(196,112,63,.85)'    // brasa quente
    ];

    for (var b = 0; b < 22; b++) {
      var br = document.createElement('i');
      br.className = 'brasa';
      br.style.setProperty('--x', (Math.random() * 100).toFixed(2) + '%');
      br.style.setProperty('--s', (2 + Math.random() * 3).toFixed(1) + 'px');
      /* o tom quente entra em cerca de um terço delas */
      br.style.setProperty('--cor', TONS[Math.random() < 0.34 ? 2 : (Math.random() < 0.5 ? 0 : 1)]);
      br.style.setProperty('--op', (0.35 + Math.random() * 0.45).toFixed(2));
      br.style.setProperty('--dur', (13 + Math.random() * 13).toFixed(1) + 's');
      /* atraso negativo: as brasas já entram no meio do próprio ciclo, então a
         camada aparece povoada no primeiro segundo em vez de começar vazia e
         levar meio minuto para encher. */
      br.style.setProperty('--atraso', '-' + (Math.random() * 26).toFixed(1) + 's');
      brasas.appendChild(br);
    }
  }

  /* ---------- faíscas douradas da hero ---------- */
  var sparks = document.getElementById('sparks');
  if (sparks && !reduced) {
    for (var s = 0; s < 16; s++) {
      var p = document.createElement('i');
      p.className = 'spark';
      p.style.left = (Math.random() * 100) + '%';
      p.style.bottom = (Math.random() * 40) + '%';
      p.style.animationDuration = (7 + Math.random() * 7).toFixed(1) + 's';
      p.style.animationDelay = (Math.random() * 8).toFixed(1) + 's';
      sparks.appendChild(p);
    }
  }

  /* =========================================================
     TRACKING DE LEAD — Modelo A: quem dispara é o PAINEL

     REGRA DE OURO: exatamente UM emissor de Lead. Aqui ele é a regra de
     conversão do painel da PixelX, vinculada ao id opaco do <form>. Este
     arquivo NÃO emite conversão e NÃO chama pixel_x_app.send_event().

     Por quê: um send_event é NÃO-ROTEADO — não passa por regra de conversão
     nenhuma, então a PixelX o entrega pelo padrão da conta. Dependendo da
     configuração isso significa TODOS os destinos (Lead duplicado em três tags
     do Meta, como aconteceu no presencial-em-casa) ou NENHUM (Lead que some,
     como aconteceu no PMPE). Quem roteia é a REGRA, e a regra só existe
     atrelada ao id do <form>.

     ─── OS DOIS FORMULÁRIOS ───────────────────────────────────────────────

     A página captura em dois pontos: o hero (primeira dobra) e o fim da
     página. Os dois validam, gravam na planilha e redirecionam pelo MESMO
     código — a função ligarFormulario() abaixo é usada nos dois.

     O que os diferencia é só o tracking, e não é escolha de estilo: o
     identificador do painel é um `id`, e `id` é único na página. Ele vive no
     formulário do HERO, que é onde vem a maior parte dos envios. O do fim da
     página só passa a disparar conversão quando o painel ganhar uma segunda
     regra apontando para #form-inscricao-final — nada aqui precisa mudar
     quando isso acontecer.

     PRIVACIDADE: o CPF NÃO é entregue à PixelX em nenhum dos dois. Os campos
     usam name="registro" justamente para não casar com as keywords `doc` do
     pixel. Ele vai apenas para a planilha do CPPEM.
     ========================================================= */

  /* Os dois pontos de captura. `painel: true` marca qual carrega a regra de
     conversão — é só documentação executável: o vínculo real é o `id` no HTML. */
  var PONTOS = [
    { formId: CONFIG.pixelxId,        prefixo: 'lead_',  wrapId: 'heroFormWrap',  ponto: 'hero',  painel: true },
    { formId: 'form-inscricao-final', prefixo: 'lead2_', wrapId: 'finalFormWrap', ponto: 'final', painel: false }
  ];

  /* ---------- regras de validação (compartilhadas) ---------- */

  /* §7.7 — conta DÍGITOS, não caracteres, e remove o "+55" pelo "+" literal
     antes de contar. A máscara da PixelX escreve "+{55}" como texto fixo, e
     esses dois dígitos mascaram números incompletos: "+55 (81) 9996-741" soma
     11 dígitos e passaria por um teste ingênuo de "11 dígitos". Remover pelos
     dígitos seria ambíguo — o DDD 55 existe (Santa Maria/RS). */
  function phoneDigitsNacional(v) {
    return String(v || '').trim().replace(/^\+\s*55\s*/, '').replace(/\D/g, '');
  }

  function isPhone(v) {
    var d = phoneDigitsNacional(v);
    if (CONFIG.phoneMode === 'celular_ou_fixo_br') return d.length === 10 || d.length === 11;
    if (CONFIG.phoneMode === 'internacional')      return d.length >= 8 && d.length <= 15;
    return d.length === 11 && d[2] === '9';   // celular_br (padrão)
  }

  /* CPF pelos dois dígitos verificadores. Só contar 11 dígitos deixaria passar
     qualquer sequência, e "111.111.111-11" é o erro de digitação mais comum de
     quem não quer informar o documento — por isso a rejeição explícita de
     dígitos repetidos, que passariam no cálculo. */
  function isCPF(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length !== 11) return false;
    if (/^(\d)\1{10}$/.test(d)) return false;

    var soma, resto, i;

    soma = 0;
    for (i = 0; i < 9; i++) soma += parseInt(d.charAt(i), 10) * (10 - i);
    resto = (soma * 10) % 11;
    if (resto === 10 || resto === 11) resto = 0;
    if (resto !== parseInt(d.charAt(9), 10)) return false;

    soma = 0;
    for (i = 0; i < 10; i++) soma += parseInt(d.charAt(i), 10) * (11 - i);
    resto = (soma * 10) % 11;
    if (resto === 10 || resto === 11) resto = 0;
    return resto === parseInt(d.charAt(10), 10);
  }

  /* Máscara do CPF é NOSSA: a PixelX só mascara telefone (pxa_mask_phone), e o
     campo de documento é deliberadamente invisível para ela. */
  function mascaraCPF(v) {
    var d = String(v || '').replace(/\D/g, '').slice(0, 11);
    if (d.length > 9) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{1,2})/, '$1.$2.$3-$4');
    if (d.length > 6) return d.replace(/(\d{3})(\d{3})(\d{1,3})/, '$1.$2.$3');
    if (d.length > 3) return d.replace(/(\d{3})(\d{1,3})/, '$1.$2');
    return d;
  }

  function paramURL(chave) {
    try {
      return new URLSearchParams(window.location.search).get(chave) || '';
    } catch (e) {
      return '';
    }
  }

  /* Guarda de idempotência GLOBAL, e não por formulário: assim que um envio dá
     certo a página já está a caminho do WhatsApp, então um segundo envio — de
     qualquer um dos dois formulários — só duplicaria a linha na planilha. */
  var enviado = false;

  /* =========================================================
     ligarFormulario — monta validação, envio e barreiras de um ponto de captura

     Devolve `{ form, validate, enviar }` para o listener de submit do
     document, que é registrado UMA vez só, depois do laço.
     ========================================================= */
  function ligarFormulario(cfg) {
    var form = document.getElementById(cfg.formId);

    /* Falha barulhenta em vez de silenciosa (§8.1). */
    if (!form) {
      console.error('[tracking] Formulário "' + cfg.formId + '" não encontrado. ' +
                    'O id do <form> no HTML e a entrada em PONTOS precisam ser o MESMO valor.');
      return null;
    }

    var wrap = document.getElementById(cfg.wrapId);
    var p = cfg.prefixo;

    /* Referências explícitas em vez de form.elements[...]: com name="name", o
       acesso nomeado colide com a propriedade nativa HTMLFormElement.name. */
    var nomeInput     = document.getElementById(p + 'name');
    var emailInput    = document.getElementById(p + 'email');
    var telefoneInput = document.getElementById(p + 'phone');
    var cpfInput      = document.getElementById(p + 'cpf');
    var concursoInput = document.getElementById(p + 'concurso');
    var submitBtn     = document.getElementById(p + 'submit');
    var btnLabel      = submitBtn.querySelector('.btn__label');
    var spinner       = submitBtn.querySelector('.spinner');
    var labelPadrao   = btnLabel ? btnLabel.textContent : '';

    /* As chaves são as MESMAS dos data-error-for do HTML. O querySelector é
       sempre a partir do <form>, então os dois formulários podem repetir os
       mesmos valores de data-error-for sem colidir. */
    var CAMPOS = {
      name:     nomeInput,
      email:    emailInput,
      phone:    telefoneInput,
      registro: cpfInput,
      concurso: concursoInput
    };

    cpfInput.addEventListener('input', function () {
      cpfInput.value = mascaraCPF(cpfInput.value);
    });

    function setError(chave, msg) {
      var input = CAMPOS[chave];
      var slot = form.querySelector('[data-error-for="' + chave + '"]');
      if (slot) slot.textContent = msg || '';
      if (input) input.classList.toggle('is-invalid', !!msg);
    }

    function validate() {
      var ok = true;
      var nome = nomeInput.value.trim();
      var email = emailInput.value.trim();

      if (nome.length < 3 || nome.indexOf(' ') === -1) {
        setError('name', 'Informe seu nome completo.'); ok = false;
      } else setError('name', '');

      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) {
        setError('email', 'Informe um e-mail válido.'); ok = false;
      } else setError('email', '');

      if (!isPhone(telefoneInput.value)) {
        setError('phone', 'Informe seu WhatsApp com DDD — ex: (81) 90000-0000.'); ok = false;
      } else setError('phone', '');

      if (!isCPF(cpfInput.value)) {
        setError('registro', 'Informe um CPF válido.'); ok = false;
      } else setError('registro', '');

      if (!concursoInput.value) {
        setError('concurso', 'Escolha o concurso que você quer passar.'); ok = false;
      } else setError('concurso', '');

      return ok;
    }

    /* Revalida em tempo real só o campo que JÁ está marcado como inválido —
       validar tudo a cada tecla pintaria de vermelho campos que a pessoa ainda
       nem começou a preencher. */
    Object.keys(CAMPOS).forEach(function (k) {
      var el = CAMPOS[k];
      var evento = (el.tagName === 'SELECT') ? 'change' : 'input';
      el.addEventListener(evento, function () {
        if (el.classList.contains('is-invalid')) validate();
      });
    });

    function loading(estado) {
      submitBtn.disabled = estado;
      spinner.hidden = !estado;
      if (btnLabel) btnLabel.textContent = estado ? 'ENVIANDO...' : labelPadrao;
    }

    function enviar() {
      if (enviado) return;
      enviado = true;

      loading(true);

      /* As CHAVES aqui são as COLUNAS da planilha, não os `name` do HTML: o
         Apps Script do CPPEM lê nome/email/telefone/pagina. Os dois dialetos
         são aceitos, mas usar o do backend evita depender do mapeamento
         alternativo. */
      var payload = {
        aba: CONFIG.aba,
        origem: CONFIG.aba,
        produto: CONFIG.produto,
        pagina: window.location.href,
        nome: nomeInput.value.trim(),
        email: emailInput.value.trim(),
        telefone: telefoneInput.value.trim(),

        /* Campos extras da Semana Zero. O Apps Script atual (CAMPOS em
           google-apps-script.js) só escreve data/origem/nome/email/telefone/
           url/utm_source/utm_campaign — então CPF, concurso e ponto são
           ENVIADOS mas ainda não gravados. Ver README.md §3. */
        cpf: cpfInput.value.trim(),
        concurso: concursoInput.value,
        ponto: cfg.ponto,

        utm_source: paramURL('utm_source'),
        utm_campaign: paramURL('utm_campaign'),
        data: new Date().toLocaleString('pt-BR')
      };

      /* Planilha em fire-and-forget: com no-cors não dá para ler a resposta,
         então esperar não garante nada — só atrasaria o inscrito.

         ⚠️ O FORMATO DO CORPO É CONTRATO COM O doPost, não preferência.

         O backend faz `JSON.parse(e.postData.contents)`. Mandar
         `application/x-www-form-urlencoded` com URLSearchParams — como faz o
         presencial-em-casa — faz esse parse LANÇAR, o erro cair no catch do
         doPost e NENHUMA linha ser gravada. E como aqui é `no-cors`, o site não
         consegue ler a resposta: a falha é 100% silenciosa.

         `text/plain` + JSON.stringify é o que o pmpe usa e o que este backend
         entende. text/plain também é um content-type "simples", então continua
         valendo em no-cors, sem preflight. */
      fetch(CONFIG.endpoint + '?aba=' + encodeURIComponent(CONFIG.aba), {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      }).catch(function (err) {
        console.error('[Form] Falha ao salvar na planilha (segue o redirect):', err);
      });

      /* O estado de sucesso é trocado num setTimeout, e não aqui direto, por um
         motivo de ordem de eventos: este código roda na fase de CAPTURA no
         document, ou seja, ANTES do listener que a PixelX registra no <form>.
         Mudar o DOM agora deixaria o pixel lendo um formulário já escondido.
         Um tick basta — todos os listeners do mesmo dispatch rodam de forma
         síncrona antes de qualquer setTimeout. */
      setTimeout(function () {
        if (wrap) wrap.classList.add('is-ok');
      }, 300);

      /* §7.6 — piso de 1500ms antes de navegar. Redirecionar assim que o fetch
         no-cors resolve (~200ms) não dá tempo do evento de conversão sair. */
      setTimeout(function () {
        window.location.href = CONFIG.redirect;
      }, CONFIG.redirectDelayMs);
    }

    /* PRIMEIRA BARREIRA — no clique do botão, fase de captura (§7.8).
       Se os dados forem inválidos, o preventDefault cancela a ação padrão do
       botão e o navegador NUNCA chega a disparar o evento "submit". O Enter
       também passa por aqui, via submissão implícita. */
    submitBtn.addEventListener('click', function (e) {
      if (!validate()) e.preventDefault();
    }, true);

    return { form: form, validate: validate, enviar: enviar };
  }

  var instancias = [];
  PONTOS.forEach(function (cfg) {
    var inst = ligarFormulario(cfg);
    if (inst) instancias.push(inst);
  });

  /* SEGUNDA BARREIRA — "submit" capturado no DOCUMENT, em fase de captura (§7.8).
     Roda SEMPRE antes de qualquer listener registrado no <form>, inclusive o que
     a PixelX instala de dentro de um start() assíncrono.

       - Inválido → stopImmediatePropagation: o evento morre aqui e nenhum Lead
                    é registrado com dado ruim.
       - Válido   → PROPAGA, e é assim que a regra do painel registra o Lead.
                    Cortar a propagação aqui zeraria a conversão.

     stopImmediatePropagation (e não stopPropagation) é o correto: precisamos
     impedir também os listeners registrados no próprio <form>, que é um nó
     adiante no caminho de propagação.

     Um listener só para os dois formulários: registrar um por form colocaria
     dois handlers na mesma fase, e a ordem entre eles passaria a importar. */
  document.addEventListener('submit', function (e) {
    var alvo = null;
    for (var i = 0; i < instancias.length; i++) {
      if (instancias[i].form === e.target) { alvo = instancias[i]; break; }
    }
    if (!alvo) return;

    e.preventDefault();

    if (!alvo.validate()) {
      e.stopImmediatePropagation();
      var ruim = alvo.form.querySelector('.is-invalid');
      if (ruim) ruim.focus();
      return;
    }

    alvo.enviar();
  }, true);

  /* Superfície de diagnóstico no console (§10). Sem trackLead/send_event: no
     Modelo A o site não emite conversão — quem emite é a regra do painel.
       cppemTracking.isPhone('...')  → testa a regra de telefone
       cppemTracking.isCPF('...')    → testa a regra de CPF
       cppemTracking.state()         → confere se a PixelX carregou, se o id do
                                       painel está no <form> e se os dois pontos
                                       de captura foram ligados */
  window.cppemTracking = {
    isPhone: isPhone,
    isCPF: isCPF,
    state: function () {
      return {
        modelo: 'A (painel)',
        pixelCarregado: !!window.pixel_x_app,
        mascaraConfigurada: !!(window.pixel_x_app && window.pixel_x_app.data && window.pixel_x_app.data.phone_mask),
        formDoPainel: !!document.getElementById(CONFIG.pixelxId),
        idUnicoNaPagina: document.querySelectorAll('[id="' + CONFIG.pixelxId + '"]').length === 1,
        pontosLigados: instancias.length + ' de ' + PONTOS.length,
        /* Varre os <script> REAIS, e não innerHTML: o index.html cita o loader
           direto num comentário que avisa para não usá-lo, e um teste sobre o
           HTML cru acusaria justamente esse aviso como se fosse a instalação
           duplicada. Se a PixelX for carregada pelo loader direto, ela vira um
           <script> de verdade no head e cai aqui. */
        loaderDireto: Array.prototype.some.call(document.scripts, function (s) {
          return (s.src || '').indexOf('/remote?url=') >= 0;
        })
      };
    }
  };
})();
