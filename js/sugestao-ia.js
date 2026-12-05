/* ============================================================
   sugestao-ia.js — Card de sugestão de pedido do Smart Totem
   Usa o ia-combo.js (carregue-o ANTES deste arquivo).

   Como funciona:
   1) Observa a lista do pedido (#lista-pedidos). A cada mudança,
      pergunta à IA o que sugerir para o que o cliente já pediu.
   2) Mostra um card de notificação com a sugestão, o motivo e
      a economia.
   3) Se o cliente clicar em "Aceitar sugestão", os itens são
      adicionados ao pedido (e os substituídos são removidos).

   Integração (3 funções do SEU script.js):
     SugestaoIA.iniciar({
       obterIds:  () => [...],          // ids no pedido (repita o id conforme a quantidade)
       adicionar: (produto) => {...},   // adiciona 1 unidade ao pedido
       remover:   (id) => {...},        // remove 1 unidade do pedido
     });

   API pública: iniciar, atualizar, aceitar, dispensar, visivel
   (aceitar/dispensar/visivel podem ser ligados a gestos ou voz).
   ============================================================ */
(function (global) {
  'use strict';

  const CFG = {
    obterIds: null,
    adicionar: null,
    remover: null,
    produtos: null,               // padrão: o vetor global `produtos`
    seletorPedido: '#lista-pedidos',
    tempoMs: 15000,               // tempo até o card sumir sozinho
    debounceMs: 500,              // espera após a última mudança do pedido
    latencia: true,               // efeito "IA pensando"
    dicaGestos: true,             // mostra "✌️ aceitar · 👎 dispensar" no card
  };

  let ia = null;
  let catalogo = new Map();
  let atual = null;               // { r, assin } da sugestão visível
  let el = null;
  let tokenBusca = 0;
  let timerAgenda = null;
  let aplicando = false;
  let observador = null;
  const dispensadas = new Set();  // sugestões recusadas para o mesmo estado do pedido

  /* ---------- utilitários ---------- */
  const dinheiro = (v) => 'R$ ' + v.toFixed(2).replace('.', ',');
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EMOJI = { lanche: '🍔', acompanhamento: '🍟', bebida: '🥤', sobremesa: '🍦', combo: '🍱' };

  /* ---------- estilos (injetados uma vez) ---------- */
  const ESTILOS = `
  .sia-card{position:fixed;left:50%;bottom:24px;z-index:2000;width:min(560px,92vw);
    transform:translate(-50%,40px);opacity:0;pointer-events:none;
    transition:transform .35s cubic-bezier(.2,.9,.3,1.2),opacity .25s ease;
    background:rgba(22,22,30,.96);color:#fff;border:1px solid rgba(255,255,255,.14);
    border-radius:20px;box-shadow:0 20px 60px rgba(0,0,0,.55),0 0 0 1px rgba(255,193,7,.25);
    backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);overflow:hidden;font-family:inherit}
  .sia-card.sia-visivel{transform:translate(-50%,0);opacity:1;pointer-events:auto}
  .sia-corpo{padding:18px 20px 14px}
  .sia-topo{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
  .sia-selo{font-size:.72rem;font-weight:700;letter-spacing:.08em;color:#ffc107}
  .sia-fechar{background:none;border:0;color:#9aa0a6;font-size:1.6rem;line-height:1;cursor:pointer;padding:0 4px}
  .sia-fechar:hover{color:#fff}
  .sia-msg{margin:0 0 12px;font-size:1rem;line-height:1.35}
  .sia-itens{list-style:none;margin:0 0 10px;padding:0;display:flex;flex-direction:column;gap:8px}
  .sia-itens li{display:flex;align-items:center;gap:12px;background:rgba(255,255,255,.06);
    border-radius:12px;padding:8px 12px}
  .sia-ico{font-size:1.5rem;width:36px;height:36px;display:flex;align-items:center;justify-content:center;flex:none}
  .sia-ico img{width:36px;height:36px;object-fit:cover;border-radius:8px}
  .sia-nome{flex:1;font-weight:600;font-size:.95rem}
  .sia-preco{font-weight:700;color:#ffc107;white-space:nowrap}
  .sia-nota{font-size:.8rem;color:#adb5bd;margin:0 0 6px}
  .sia-eco{display:inline-block;background:rgba(25,135,84,.25);color:#75d9a3;border:1px solid rgba(25,135,84,.5);
    border-radius:999px;padding:3px 12px;font-size:.8rem;font-weight:700;margin-bottom:8px}
  .sia-acoes{display:flex;gap:10px;margin-top:8px}
  .sia-btn{flex:1;min-height:56px;border-radius:14px;font-weight:700;font-size:1rem;cursor:pointer;border:0;
    font-family:inherit;transition:transform .1s ease,filter .15s ease}
  .sia-btn:active{transform:scale(.97)}
  .sia-recusar{background:transparent;color:#ced4da;border:1px solid rgba(255,255,255,.25);flex:.6}
  .sia-recusar:hover{background:rgba(255,255,255,.08)}
  .sia-aceitar{background:linear-gradient(135deg,#dc3545,#ff6b3d);color:#fff;box-shadow:0 8px 20px rgba(220,53,69,.4)}
  .sia-aceitar:hover{filter:brightness(1.1)}
  .sia-dica{text-align:center;font-size:.75rem;color:#adb5bd;margin:10px 0 0}
  .sia-barra{height:4px;background:rgba(255,255,255,.08)}
  .sia-barra span{display:block;height:100%;width:100%;background:#ffc107;transform-origin:left;
    animation:sia-contagem var(--sia-tempo,15000ms) linear forwards}
  .sia-card:hover .sia-barra span,.sia-card:focus-within .sia-barra span{animation-play-state:paused}
  @keyframes sia-contagem{from{transform:scaleX(1)}to{transform:scaleX(0)}}
  .sia-ok{padding:26px 20px;text-align:center;font-size:1.15rem;font-weight:700;color:#75d9a3}
  @media (max-width:480px){.sia-card{bottom:12px}.sia-acoes{flex-direction:column}.sia-recusar{flex:1}}
  @media (prefers-reduced-motion:reduce){.sia-card{transition:opacity .2s}.sia-barra span{animation:none}}
  `;

  function garantirElemento() {
    if (!document.getElementById('sia-estilos')) {
      const st = document.createElement('style');
      st.id = 'sia-estilos';
      st.textContent = ESTILOS;
      document.head.appendChild(st);
    }
    if (!el) {
      el = document.createElement('div');
      el.className = 'sia-card';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
  }

  /* ---------- card ---------- */
  function mostrar(r, assin) {
    garantirElemento();
    atual = { r, assin };

    const liquido = Math.max(r.total, 0);
    const trocados = r.remover.map((id) => catalogo.get(id)).filter(Boolean).map((p) => p.nome);
    const itensHtml = r.itens.map((p) => {
      const icone = p.imagem
        ? `<img src="${esc(p.imagem)}" alt="">`
        : EMOJI[p.categoria] || '🍽️';
      return `<li><span class="sia-ico">${icone}</span><span class="sia-nome">${esc(p.nome)}</span>` +
             `<span class="sia-preco">${dinheiro(p.preco)}</span></li>`;
    }).join('');

    el.innerHTML =
      `<div class="sia-corpo">
         <div class="sia-topo">
           <span class="sia-selo">✨ SUGESTÃO DA IA</span>
           <button class="sia-fechar" type="button" aria-label="Dispensar sugestão">×</button>
         </div>
         <p class="sia-msg">${esc(r.mensagem)}</p>
         <ul class="sia-itens">${itensHtml}</ul>
         ${trocados.length ? `<p class="sia-nota">Substitui no seu pedido: ${esc(trocados.join(', '))}</p>` : ''}
         ${r.economia > 0 ? `<span class="sia-eco">Economia de ${dinheiro(r.economia)}</span>` : ''}
         ${r.motivos && r.motivos.length ? `<p class="sia-nota">${esc(r.motivos[0])}</p>` : ''}
         <div class="sia-acoes">
           <button class="sia-btn sia-recusar" type="button">Agora não</button>
           <button class="sia-btn sia-aceitar" type="button">Aceitar sugestão · +${dinheiro(liquido)}</button>
         </div>
         ${CFG.dicaGestos ? '<p class="sia-dica">✌️ para aceitar · 👎 para dispensar</p>' : ''}
       </div>
       <div class="sia-barra"><span style="--sia-tempo:${CFG.tempoMs}ms"></span></div>`;

    el.querySelector('.sia-fechar').addEventListener('click', () => dispensar());
    el.querySelector('.sia-recusar').addEventListener('click', () => dispensar());
    el.querySelector('.sia-aceitar').addEventListener('click', () => aceitar());
    el.querySelector('.sia-barra span').addEventListener('animationend', () => dispensar());

    requestAnimationFrame(() => el.classList.add('sia-visivel'));
  }

  function esconder() {
    atual = null;
    if (!el) return;
    el.classList.remove('sia-visivel');
    setTimeout(() => { if (!atual && el) el.innerHTML = ''; }, 400);
  }

  function dispensar() {
    if (atual) dispensadas.add(atual.assin);
    esconder();
  }

  function aceitar() {
    if (!atual) return;
    const { r } = atual;
    aplicando = true;
    try {
      r.remover.forEach((id) => CFG.remover(id));
      r.itens.forEach((p) => CFG.adicionar(p));
    } catch (e) {
      console.error('[SugestaoIA] erro ao aplicar a sugestão no pedido:', e);
    }
    atual = null;
    el.innerHTML = '<div class="sia-ok">✓ Adicionado ao seu pedido!</div>';
    setTimeout(() => {
      esconder();
      aplicando = false;
      atualizar(); // pode encadear uma nova sugestão (ex.: sobremesa)
    }, 1100);
  }

  /* ---------- ciclo de sugestão ---------- */
  const idsAtuais = () => (CFG.obterIds() || []).slice();

  async function atualizar() {
    if (!ia || aplicando) return;
    const meu = ++tokenBusca;
    const ids = idsAtuais();
    if (!ids.length) { esconder(); return; }

    const r = await ia.sugerirCombo(ids);
    if (meu !== tokenBusca) return; // chegou uma resposta mais nova; ignora esta
    if (!r.itens.length) { esconder(); return; }

    const assin = ids.slice().sort().join(',') + '>' + r.itens.map((i) => i.id).join(',');
    if (dispensadas.has(assin)) { esconder(); return; }
    mostrar(r, assin);
  }

  function agendar() {
    clearTimeout(timerAgenda);
    timerAgenda = setTimeout(atualizar, CFG.debounceMs);
  }

  /* ---------- inicialização ---------- */
  function iniciar(opcoes) {
    Object.assign(CFG, opcoes || {});
    const lista = CFG.produtos || (typeof produtos !== 'undefined' ? produtos : null);
    if (!lista) { console.error('[SugestaoIA] vetor de produtos não encontrado.'); return; }
    if (typeof global.criarIASimulada !== 'function') {
      console.error('[SugestaoIA] carregue js/ia-combo.js antes de sugestao-ia.js.'); return;
    }
    if (!CFG.obterIds || !CFG.adicionar || !CFG.remover) {
      console.error('[SugestaoIA] configure obterIds, adicionar e remover.'); return;
    }

    catalogo = new Map(lista.map((p) => [p.id, p]));
    ia = global.criarIASimulada(lista, { latencia: CFG.latencia });

    const alvo = document.querySelector(CFG.seletorPedido);
    if (!alvo) { console.warn('[SugestaoIA] elemento do pedido não encontrado:', CFG.seletorPedido); return; }
    if (observador) observador.disconnect();
    observador = new MutationObserver(() => { if (!aplicando) agendar(); });
    observador.observe(alvo, { childList: true, subtree: true, characterData: true });
    agendar();
  }

  global.SugestaoIA = { iniciar, atualizar, aceitar, dispensar, visivel: () => !!atual };
})(typeof window !== 'undefined' ? window : globalThis);