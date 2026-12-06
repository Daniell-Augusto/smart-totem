/* ============================================================
   pedido.js — Pedido (carrinho) do Smart Totem
   - Pedido só em memória (sem persistência).
   - Finalização: resumo + QR code -> pagamento por cartão (MQTT) -> confirmação.
   - Se a maquininha estiver offline, cai no pagamento simulado.

   Estados da tela de finalização (Pedido.estado()):
     'fechado' | 'resumo' | 'aguardando' (cartão) | 'recusado'
     | 'processando' (simulado) | 'ok'
   ============================================================ */
(function (global) {
  'use strict';

  const pedido = [];            // [{ id, qtd }]
  let estado = 'fechado';
  let sequencia = 41;           // número do próximo pedido (simulado)
  let timerReset = null;
  let overlay = null;
  let pagamentoToken = 0;       // descarta respostas de tentativas antigas

  // Botões de teste (sem o leitor físico): abra a página com ?simular=1
  const MODO_TESTE = new URLSearchParams(window.location.search).has('simular');
  const UID_CARTAO_VALIDO = 'A1B2C3D4';
  const UID_CARTAO_INVALIDO = 'FFFFFFFF';

  /* ---------- utilitários ---------- */
  const $ = (seletor) => document.querySelector(seletor);
  const buscar = (id) => produtos.find((p) => p.id === id);
  const preco = (id) => Number(buscar(id).preco);
  const total = () => pedido.reduce((t, i) => t + i.qtd * preco(i.id), 0);
  const qtdTotal = () => pedido.reduce((t, i) => t + i.qtd, 0);
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- estilos próprios (injetados uma vez) ---------- */
  const ESTILOS = `
  .ped-item{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.06);
    border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:8px 10px}
  .ped-item.ped-flash{animation:ped-flash .8s ease}
  @keyframes ped-flash{0%{background:rgba(255,193,7,.35)}100%{background:rgba(255,255,255,.06)}}
  .ped-info{flex:1;min-width:0}
  .ped-nome{font-size:.85rem;font-weight:700;color:#fff;line-height:1.2}
  .ped-sub{font-size:.75rem;color:#ffc107}
  .ped-ctrl{display:flex;align-items:center;gap:6px;color:#fff;font-weight:700}
  .ped-ctrl button{width:32px;height:32px;border-radius:50%;border:1px solid rgba(255,255,255,.25);
    background:transparent;color:#fff;font-weight:700;line-height:1;cursor:pointer}
  .ped-ctrl button:hover{background:rgba(255,255,255,.12)}
  #btn-finalizar:disabled{opacity:.45;cursor:not-allowed}

  .ped-overlay{position:fixed;inset:0;z-index:2100;display:flex;align-items:center;justify-content:center;
    background:rgba(0,0,0,.78);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
    opacity:0;pointer-events:none;transition:opacity .25s ease;font-family:inherit}
  .ped-overlay.aberto{opacity:1;pointer-events:auto}
  .ped-modal{width:min(520px,92vw);max-height:90vh;overflow:auto;color:#fff;text-align:center;
    background:rgba(22,22,30,.98);border:1px solid rgba(255,255,255,.14);border-radius:22px;
    padding:26px 24px;box-shadow:0 24px 70px rgba(0,0,0,.6)}
  .ped-titulo{margin:0 0 14px;font-size:1.4rem;font-weight:800}
  .ped-resumo{list-style:none;margin:0 0 14px;padding:0;text-align:left;display:flex;flex-direction:column;gap:6px}
  .ped-resumo li{display:flex;justify-content:space-between;gap:12px;padding:8px 12px;
    background:rgba(255,255,255,.06);border-radius:10px;font-size:.95rem}
  .ped-total{display:flex;justify-content:space-between;align-items:baseline;margin:6px 4px 12px;
    font-size:1.1rem;color:#adb5bd}
  .ped-total strong{font-size:1.7rem;color:#fff}
  .ped-dica{font-size:.8rem;color:#adb5bd;margin:0 0 12px}
  .ped-acoes{display:flex;gap:10px}
  .ped-btn{flex:1;min-height:58px;border-radius:14px;border:0;font-weight:700;font-size:1rem;cursor:pointer;
    font-family:inherit;color:#fff;transition:transform .1s ease,filter .15s ease}
  .ped-btn:active{transform:scale(.97)}
  .ped-voltar{background:transparent;border:1px solid rgba(255,255,255,.25);color:#ced4da;flex:.7}
  .ped-pagar,.ped-novo{background:linear-gradient(135deg,#dc3545,#ff6b3d);box-shadow:0 8px 20px rgba(220,53,69,.4)}
  .ped-teste{min-height:44px;font-size:.85rem;background:rgba(255,193,7,.15);border:1px dashed rgba(255,193,7,.6);color:#ffc107}
  .ped-spinner{width:56px;height:56px;margin:14px auto 18px;border-radius:50%;
    border:5px solid rgba(255,255,255,.15);border-top-color:#ffc107;animation:ped-giro .9s linear infinite}
  @keyframes ped-giro{to{transform:rotate(360deg)}}
  .ped-ok-icone,.ped-erro-icone{width:72px;height:72px;margin:6px auto 12px;border-radius:50%;
    display:flex;align-items:center;justify-content:center;font-size:2.2rem}
  .ped-ok-icone{background:rgba(25,135,84,.25);color:#75d9a3;border:2px solid rgba(25,135,84,.6)}
  .ped-erro-icone{background:rgba(220,53,69,.2);color:#ff7b8a;border:2px solid rgba(220,53,69,.6)}
  .ped-numero{font-size:1.2rem;margin:4px 0 6px}
  .ped-numero strong{font-size:2.2rem;color:#ffc107;letter-spacing:.04em}
  .ped-nfc{position:relative;width:96px;height:96px;margin:6px auto 18px;display:flex;align-items:center;
    justify-content:center;font-size:2.6rem;border-radius:50%;background:rgba(255,193,7,.15)}
  .ped-nfc::before,.ped-nfc::after{content:"";position:absolute;inset:0;border-radius:50%;
    border:2px solid rgba(255,193,7,.6);animation:ped-onda 2s ease-out infinite}
  .ped-nfc::after{animation-delay:1s}
  @keyframes ped-onda{0%{transform:scale(1);opacity:.8}100%{transform:scale(1.9);opacity:0}}
  @media (prefers-reduced-motion:reduce){.ped-spinner{animation-duration:2.5s}.ped-item.ped-flash{animation:none}
    .ped-nfc::before,.ped-nfc::after{animation:none}}
  `;

  function garantirEstilos() {
    if (document.getElementById('ped-estilos')) return;
    const st = document.createElement('style');
    st.id = 'ped-estilos';
    st.textContent = ESTILOS;
    document.head.appendChild(st);
  }

  /* ---------- pedido ---------- */
  const VAZIO =
    `<div class="text-center text-secondary my-auto py-5 opacity-75">
       <i class="bi bi-cart3 fs-1 d-block mb-2"></i>
       <p class="small mb-0">Nenhum item adicionado.<br>Faça ✌️ para selecionar!</p>
     </div>`;

  function render(idDestaque) {
    const lista = $('#lista-pedidos');
    if (!lista) return;

    lista.innerHTML = pedido.length
      ? pedido.map((i) => {
          const p = buscar(i.id);
          return `<div class="ped-item${i.id === idDestaque ? ' ped-flash' : ''}" data-id="${esc(i.id)}">
            <div class="ped-info">
              <div class="ped-nome">${esc(p.nome)}</div>
              <div class="ped-sub">${formatarPreco(i.qtd * preco(i.id))}</div>
            </div>
            <div class="ped-ctrl">
              <button type="button" data-acao="menos" aria-label="Remover uma unidade">−</button>
              <span>${i.qtd}</span>
              <button type="button" data-acao="mais" aria-label="Adicionar uma unidade">+</button>
            </div>
          </div>`;
        }).join('')
      : VAZIO;

    const qtd = $('#qtd-itens');
    const valor = $('#valor-total');
    const btn = $('#btn-finalizar');
    if (qtd) qtd.textContent = qtdTotal();
    if (valor) valor.textContent = formatarPreco(total());
    if (btn) btn.disabled = pedido.length === 0;
  }

  function adicionar(id, qtd) {
    if (!buscar(id)) return;
    const item = pedido.find((i) => i.id === id);
    if (item) item.qtd += qtd || 1;
    else pedido.push({ id, qtd: qtd || 1 });
    render(id);
  }

  function remover(id) {
    const item = pedido.find((i) => i.id === id);
    if (!item) return;
    item.qtd -= 1;
    if (item.qtd <= 0) pedido.splice(pedido.indexOf(item), 1);
    render();
  }

  function limpar() {
    pedido.length = 0;
    render();
  }

  // ids repetidos conforme a quantidade (formato esperado pela IA)
  const obterIds = () => pedido.flatMap((i) => Array(i.qtd).fill(i.id));

  /* ---------- telas da finalização ---------- */
  function mostrarOverlay(html) {
    garantirEstilos();
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'ped-overlay';
      overlay.addEventListener('click', (e) => {
        const acao = e.target.closest('[data-ped]');
        if (!acao) return;
        switch (acao.dataset.ped) {
          case 'pagar': confirmarPagamento(); break;
          case 'cancelar': cancelarPagamento(); break;
          case 'voltar':
          case 'novo': fecharFinalizacao(); break;
          case 'cartao-ok':
            if (global.PagamentoMQTT) global.PagamentoMQTT.simularCartao(UID_CARTAO_VALIDO);
            break;
          case 'cartao-invalido':
            if (global.PagamentoMQTT) global.PagamentoMQTT.simularCartao(UID_CARTAO_INVALIDO);
            break;
        }
      });
      document.body.appendChild(overlay);
    }
    overlay.innerHTML = `<div class="ped-modal">${html}</div>`;
    requestAnimationFrame(() => overlay.classList.add('aberto'));
  }

  // QR code de comprovante com os itens do pedido na URL
  function gerarQRCode() {
    const alvo = document.getElementById('qrcode');
    if (!alvo || typeof QRCode === 'undefined') return; // biblioteca não carregada: segue sem QR

    // 1. Dados enxutos com id, nome e qtd
    const resumoCurto = pedido.map((i) => ({
      id: i.id,
      nome: buscar(i.id).nome,
      qtd: i.qtd
    }));

    // 2. Codifica em Base64 protegendo acentos (ex: "Café", "Pão")
    const dadosCodificados = btoa(encodeURIComponent(JSON.stringify(resumoCurto)));

    // 3. URL do Smart Totem. O Base64 pode ter "+", "/" e "=": encodeURIComponent
    //    evita que o "+" vire espaço ao ler a URL (isso quebrava o comprovante às vezes)
    const urlComprovante = 'https://daniell-augusto.github.io/smart-totem/comprovante.html/?dados=' + encodeURIComponent(dadosCodificados);

    // 4. Gera o QR Code
    new QRCode(alvo, {
      text: urlComprovante,
      width: 240,
      height: 240,
      colorDark: '#000000',
      colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.L
    });
  }

  function abrirFinalizacao() {
    if (estado !== 'fechado') return false;
    if (!pedido.length) {
      if (typeof statusGestoEl !== 'undefined' && statusGestoEl) {
        statusGestoEl.textContent = 'Adicione itens ao pedido antes de finalizar';
      }
      return false;
    }
    if (global.SugestaoIA) global.SugestaoIA.dispensar();
    estado = 'resumo';

    const itens = pedido.map((i) =>
      `<li><span>${i.qtd}x ${esc(buscar(i.id).nome)}</span><span>${formatarPreco(i.qtd * preco(i.id))}</span></li>`
    ).join('');

    // Renderiza o overlay primeiro, com fundo branco e margem (padding) no #qrcode
    mostrarOverlay(
      `<h2 class="ped-titulo">Finalizar pedido</h2>
      <div class='row'>
          <div class='col'>
            <ul class="ped-resumo">${itens}</ul>
          </div>
          <div class='col'>
            <div id="qrcode" style="background: #ffffff; padding: 16px; display: inline-block; border-radius: 8px;"></div>
          </div>
      </div>
      <div class="ped-total"><span>Total a pagar</span><strong>${formatarPreco(total())}</strong></div>
      <p class="ped-dica">👍 para pagar · 👎 para voltar</p>
      <div class="ped-acoes">
        <button type="button" class="ped-btn ped-voltar" data-ped="voltar">Voltar</button>
        <button type="button" class="ped-btn ped-pagar" data-ped="pagar">Pagar agora</button>
      </div>`
    );
    gerarQRCode();
    return true;
  }

  function telaAguardandoCartao(valor) {
    const teste = MODO_TESTE
      ? `<div class="ped-acoes" style="margin-top:10px">
           <button type="button" class="ped-btn ped-teste" data-ped="cartao-ok">Simular cartão válido</button>
           <button type="button" class="ped-btn ped-teste" data-ped="cartao-invalido">Simular cartão inválido</button>
         </div>`
      : '';
    mostrarOverlay(
      `<div class="ped-nfc">💳</div>
       <h2 class="ped-titulo">Aproxime o cartão</h2>
       <p class="ped-dica">Encoste o cartão na maquininha para pagar</p>
       <div class="ped-total"><span>Total a pagar</span><strong>${formatarPreco(valor)}</strong></div>
       <p class="ped-dica">👎 para cancelar</p>
       <div class="ped-acoes"><button type="button" class="ped-btn ped-voltar" style="flex:1" data-ped="cancelar">Cancelar</button></div>
       ${teste}`
    );
  }

  function telaRecusada(motivo) {
    estado = 'recusado';
    mostrarOverlay(
      `<div class="ped-erro-icone">✕</div>
       <h2 class="ped-titulo">Pagamento recusado</h2>
       <p class="ped-dica">${esc(motivo || 'Não foi possível concluir o pagamento')}</p>
       <p class="ped-dica">👍 tentar novamente · 👎 voltar</p>
       <div class="ped-acoes">
         <button type="button" class="ped-btn ped-voltar" data-ped="voltar">Voltar</button>
         <button type="button" class="ped-btn ped-pagar" data-ped="pagar">Tentar novamente</button>
       </div>`
    );
  }

  function fecharFinalizacao() {
    clearTimeout(timerReset);
    if (estado === 'aguardando') {
      pagamentoToken++;
      if (global.PagamentoMQTT) global.PagamentoMQTT.cancelar();
    }
    estado = 'fechado';
    if (overlay) overlay.classList.remove('aberto');
  }

  /* ---------- pagamento ---------- */
  function aprovarPagamento(valorPago) {
    sequencia += 1;
    const numero = String(sequencia).padStart(3, '0');
    estado = 'ok';
    limpar(); // pedido pago: zera o carrinho (nada é guardado)

    let restante = 8;
    mostrarOverlay(
      `<div class="ped-ok-icone">✓</div>
       <h2 class="ped-titulo">Pagamento aprovado!</h2>
       <p class="ped-numero">Pedido nº <strong>${numero}</strong></p>
       <p class="ped-dica">Total pago: ${formatarPreco(valorPago)}<br>Retire no balcão quando chamarmos seu número.</p>
       <p class="ped-dica">Voltando ao início em <span id="ped-contagem">${restante}</span>s</p>
       <div class="ped-acoes"><button type="button" class="ped-btn ped-novo" data-ped="novo">Novo pedido</button></div>`
    );
    const contar = () => {
      restante -= 1;
      const el = document.getElementById('ped-contagem');
      if (el) el.textContent = restante;
      if (restante <= 0) fecharFinalizacao();
      else timerReset = setTimeout(contar, 1000);
    };
    timerReset = setTimeout(contar, 1000);
  }

  // Usado quando a maquininha está offline: aprova após uma pequena espera
  function pagamentoSimulado(valor) {
    estado = 'processando';
    mostrarOverlay(
      `<div class="ped-spinner"></div>
       <h2 class="ped-titulo">Processando pagamento…</h2>
       <p class="ped-dica">Maquininha offline: pagamento simulado</p>`
    );
    setTimeout(() => aprovarPagamento(valor), 1600);
  }

  function iniciarPagamento() {
    const valor = total();
    const maquininha = global.PagamentoMQTT;
    if (!maquininha || !maquininha.online()) {
      console.warn('[Pedido] maquininha offline: usando pagamento simulado.');
      pagamentoSimulado(valor);
      return;
    }

    estado = 'aguardando';
    const token = ++pagamentoToken;
    telaAguardandoCartao(valor);

    const pedidoId = 'P' + Date.now().toString(36).toUpperCase();
    maquininha.cobrar(pedidoId, valor).then((res) => {
      if (token !== pagamentoToken || estado !== 'aguardando' || res.cancelado) return;
      if (res.aprovado) aprovarPagamento(valor);
      else telaRecusada(res.motivo);
    });
  }

  // Botão "Pagar agora" / 👍: inicia o pagamento (também usado em "Tentar novamente")
  function confirmarPagamento() {
    if (estado !== 'resumo' && estado !== 'recusado') return;
    iniciarPagamento();
  }

  // Cancela a espera pelo cartão e volta ao resumo
  function cancelarPagamento() {
    if (estado !== 'aguardando') return;
    pagamentoToken++;
    if (global.PagamentoMQTT) global.PagamentoMQTT.cancelar();
    estado = 'fechado';
    abrirFinalizacao();
  }

  /* ---------- comprovante (página aberta pelo QR code) ---------- */
  window.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(window.location.search);
    const dadosUrl = params.get('dados');

    if (dadosUrl) {
      try {
        const itensPedido = JSON.parse(decodeURIComponent(atob(dadosUrl)));

        const listaHtml = itensPedido
          .map((item) => `<li><strong>${esc(item.qtd)}x</strong> ${esc(item.nome)}</li>`)
          .join('');

        document.body.innerHTML = `
          <div style="max-width: 400px; margin: 40px auto; padding: 24px; font-family: sans-serif; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); background: #fff; color: #222;">
            <h2 style="margin-top: 0;">Comprovante SmartTotem</h2>
            <p>Pedido confirmado:</p>
            <ul style="line-height: 1.8; padding-left: 20px;">${listaHtml}</ul>
          </div>
        `;
      } catch (erro) {
        console.error('Erro ao ler o QR Code:', erro);
      }
    }
  });

  /* ---------- inicialização ---------- */
  // O script está no fim do <body>: os elementos já existem, então não espera o
  // DOMContentLoaded (que aguardaria também os scripts `defer` do TensorFlow).
  function pronto(fn) {
    if (document.getElementById('lista-pedidos') || document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  pronto(() => {
    garantirEstilos();

    // + / − nos itens do pedido (delegação: sobrevive ao re-render)
    const lista = $('#lista-pedidos');
    if (lista) {
      lista.addEventListener('click', (e) => {
        const botao = e.target.closest('[data-acao]');
        if (!botao) return;
        const id = botao.closest('[data-id]').dataset.id;
        if (botao.dataset.acao === 'mais') adicionar(id);
        else remover(id);
      });
    }

    const btnFinalizar = $('#btn-finalizar');
    if (btnFinalizar) btnFinalizar.addEventListener('click', () => abrirFinalizacao());

    render();

    // Conexão com a maquininha (MQTT)
    if (global.PagamentoMQTT) global.PagamentoMQTT.iniciar();

    // Card de sugestão da IA ligado ao pedido
    if (global.SugestaoIA) {
      global.SugestaoIA.iniciar({
        obterIds,
        adicionar: (produto) => adicionar(produto.id),
        remover,
        debounceMs: 350,
      });
    }
  });

  global.Pedido = {
    adicionar, remover, limpar, obterIds, render,
    abrirFinalizacao, confirmarPagamento, cancelarPagamento, fecharFinalizacao,
    estado: () => estado,
    itens: () => pedido.map((i) => ({ id: i.id, qtd: i.qtd })),
  };
})(typeof window !== 'undefined' ? window : globalThis);