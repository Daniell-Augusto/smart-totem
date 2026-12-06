(function (global) {
  'use strict';

  const pedido = [];            // [{ id, qtd }]
  let estado = 'fechado';       // 'fechado' | 'resumo' | 'processando' | 'ok'
  let sequencia = 41;           // número do próximo pedido (simulado)
  let timerReset = null;
  let overlay = null;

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
  .ped-spinner{width:56px;height:56px;margin:14px auto 18px;border-radius:50%;
    border:5px solid rgba(255,255,255,.15);border-top-color:#ffc107;animation:ped-giro .9s linear infinite}
  @keyframes ped-giro{to{transform:rotate(360deg)}}
  .ped-ok-icone{width:72px;height:72px;margin:6px auto 12px;border-radius:50%;background:rgba(25,135,84,.25);
    color:#75d9a3;border:2px solid rgba(25,135,84,.6);display:flex;align-items:center;justify-content:center;font-size:2.2rem}
  .ped-numero{font-size:1.2rem;margin:4px 0 6px}
  .ped-numero strong{font-size:2.2rem;color:#ffc107;letter-spacing:.04em}
  @media (prefers-reduced-motion:reduce){.ped-spinner{animation-duration:2.5s}.ped-item.ped-flash{animation:none}}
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

  /* ---------- tela de finalização ---------- */
  function mostrarOverlay(html) {
    garantirEstilos();
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'ped-overlay';
      overlay.addEventListener('click', (e) => {
        const acao = e.target.closest('[data-ped]');
        if (!acao) return;
        if (acao.dataset.ped === 'pagar') confirmarPagamento();
        else if (acao.dataset.ped === 'voltar') fecharFinalizacao();
        else if (acao.dataset.ped === 'novo') fecharFinalizacao();
      });
      document.body.appendChild(overlay);
    }
    overlay.innerHTML = `<div class="ped-modal">${html}</div>`;
    requestAnimationFrame(() => overlay.classList.add('aberto'));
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

    // 1. Renderiza o overlay primeiro com fundo branco e margem (padding) no #qrcode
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

    // 1. Prepara os dados enxutos com id, nome e qtd
    const resumoCurto = pedido.map((i) => ({
      id: i.id,
      nome: buscar(i.id).nome,
      qtd: i.qtd
    }));

    // 2. Codifica em Base64 protegendo acentos (ex: "Café", "Pão")
    const dadosCodificados = btoa(encodeURIComponent(JSON.stringify(resumoCurto)));

    // 3. Monta a URL definitiva do seu Smart Totem
    const urlComprovante ="https://daniell-augusto.github.io/smart-totem/comprovante.html?dados=" + dadosCodificados;

    // 4. Gera o QR Code (certifique-se de que a div #qrcode já está no DOM com fundo branco)
    new QRCode(document.getElementById("qrcode"), {
      text: urlComprovante,
      width: 240,
      height: 240,
      colorDark: "#000000",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.L
    });

    return true;
  }

  window.addEventListener('DOMContentLoaded', () => {
    const destino = document.getElementById('detalhes_pedido_finalizado');
    if (!destino) return;

    const params = new URLSearchParams(window.location.search);
    const dadosUrl = params.get('dados');

    if (dadosUrl) {
      try {
        const itensPedido = JSON.parse(decodeURIComponent(atob(dadosUrl)));

        const listaHtml = itensPedido
          .map((item) => `<li class="list-group-item"><strong>${esc(item.qtd)}x</strong> ${esc(item.nome)}</li>`)
          .join('');

        destino.innerHTML = `
          <div class="card shadow-sm my-4 mx-auto" style="max-width: 420px;">
            <div class="card-body">
              <h2 class="h5 card-title mb-2">MEU PEDIDO!!!</h2>
              <ul class="list-group list-group-flush mb-3">${listaHtml}</ul>
              <div id="box-cronometro-pedido" class="alert alert-warning mb-0 text-center">
                <div class="small text-uppercase fw-semibold">Tempo estimado de preparo</div>
                <div id="cronometro-pedido" class="fs-3 fw-bold font-monospace mt-1">05:00</div>
                <div id="status-cronometro-pedido" class="small mt-1">Preparando seu pedido...</div>
              </div>
            </div>
          </div>
        `;

        const TEMPO_TOTAL_SEGUNDOS = 5 * 60; // 300 segundos (5 minutos)
        const alvoTimestamp = Date.now() + TEMPO_TOTAL_SEGUNDOS * 1000;
        const elCronometro = document.getElementById('cronometro-pedido');
        const elBox = document.getElementById('box-cronometro-pedido');
        const elStatus = document.getElementById('status-cronometro-pedido');

        const formatarTempo = (seg) => {
          const minutos = Math.floor(seg / 60);
          const segundos = seg % 60;
          return `${String(minutos).padStart(2, '0')}:${String(segundos).padStart(2, '0')}`;
        };

        const atualizarCronometro = () => {
          const restanteSeg = Math.max(0, Math.ceil((alvoTimestamp - Date.now()) / 1000));
          if (elCronometro) elCronometro.textContent = formatarTempo(restanteSeg);

          if (restanteSeg <= 0) {
            clearInterval(intervalo);
            if (elBox) {
              elBox.classList.remove('alert-warning');
              elBox.classList.add('alert-success');
            }
            if (elStatus) elStatus.textContent = 'Pedido pronto! Retire no balcão.';
          }
        };

        atualizarCronometro();
        const intervalo = setInterval(atualizarCronometro, 500);
      } catch (erro) {
        console.error('Erro ao ler o QR Code:', erro);
        destino.innerHTML = `<div class="alert alert-danger my-4">Não foi possível ler os dados do comprovante.</div>`;
      }
    }
  });

  function fecharFinalizacao() {
    clearTimeout(timerReset);
    estado = 'fechado';
    if (overlay) overlay.classList.remove('aberto');
  }

  function confirmarPagamento() {
    if (estado !== 'resumo') return;
    estado = 'processando';
    const valorPago = total();
    mostrarOverlay(
      `<div class="ped-spinner"></div>
       <h2 class="ped-titulo">Processando pagamento…</h2>
       <p class="ped-dica">Aguarde um instante</p>`
    );

    setTimeout(() => {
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
    }, 1600);
  }

  /* ---------- inicialização ---------- */
  function pronto(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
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
    abrirFinalizacao, confirmarPagamento, fecharFinalizacao,
    estado: () => estado,
    itens: () => pedido.map((i) => ({ id: i.id, qtd: i.qtd })),
  };
})(typeof window !== 'undefined' ? window : globalThis);