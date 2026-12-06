/* ============================================================
   pagamento-mqtt.js — Pagamento por cartão via MQTT (no navegador)

   O navegador não abre conexão TCP: usa MQTT sobre WebSocket (wss://).
   Requer a biblioteca mqtt.js (global `mqtt`) carregada no HTML.

   Fluxo:
     PagamentoMQTT.cobrar(pedidoId, valor)
        -> publica o pedido em  maquininha/pedido/<ID>
        -> espera a resposta em maquininha/resposta/<ID>
        -> resolve { aprovado, motivo } | { cancelado } | { tempoEsgotado }

   API: iniciar, configurar, online, situacao, cobrar, cancelar,
        simularCartao, aoMudarSituacao
   ============================================================ */
(function (global) {
  'use strict';

  const CFG = {
    // HiveMQ público: WebSocket seguro na porta 8884, caminho /mqtt
    url: 'wss://broker.hivemq.com:8884/mqtt',
    // TROQUE por algo único (o broker público é compartilhado).
    // Use o MESMO valor no servidor Node e no leitor de cartão.
    idProjeto: 'meuprojeto',
    tempoLimiteMs: 60000,        // quanto tempo esperar o cartão
    aguardarBibliotecaMs: 30000, // quanto tempo esperar o mqtt.js baixar
  };

  const topico = {
    pedido: () => `maquininha/pedido/${CFG.idProjeto}`,       // totem -> servidor
    leitura: () => `maquininha/pagamento/${CFG.idProjeto}`,   // leitor de cartão -> servidor
    resposta: () => `maquininha/resposta/${CFG.idProjeto}`,   // servidor -> totem
  };

  let client = null;
  let situacaoAtual = 'conectando'; // 'conectando' | 'online' | 'offline' | 'indisponivel'
  let pendente = null;              // { pedidoId, resolve, timer }
  const ouvintes = [];

  function definirSituacao(nova) {
    if (nova === situacaoAtual) return;
    situacaoAtual = nova;
    console.info('[Pagamento] maquininha:', nova);
    ouvintes.forEach((fn) => fn(nova));
  }

  function aguardarBiblioteca() {
    return new Promise((resolve, reject) => {
      const inicio = Date.now();
      (function verificar() {
        if (typeof mqtt !== 'undefined') return resolve();
        if (Date.now() - inicio > CFG.aguardarBibliotecaMs) {
          return reject(new Error('mqtt.js não carregou'));
        }
        setTimeout(verificar, 200);
      })();
    });
  }

  function conectar() {
    client = mqtt.connect(CFG.url, {
      clientId: 'totem_' + Math.random().toString(16).slice(2, 10),
      connectTimeout: 8000,
      reconnectPeriod: 3000,
      clean: true,
    });

    client.on('connect', () => {
      client.subscribe(topico.resposta(), { qos: 1 });
      definirSituacao('online');
    });
    client.on('reconnect', () => definirSituacao('conectando'));
    client.on('close', () => definirSituacao('offline'));
    client.on('offline', () => definirSituacao('offline'));
    client.on('error', (erro) => console.warn('[Pagamento] erro MQTT:', erro && erro.message));
    client.on('message', (t, payload) => {
      if (t === topico.resposta()) tratarResposta(payload);
    });
  }

  // Aceita JSON {pedidoId,status,motivo} ou texto simples ("APROVADO" / "RECUSADO: motivo")
  function interpretar(payload) {
    const texto = payload.toString().trim();
    try {
      const j = JSON.parse(texto);
      return {
        pedidoId: j.pedidoId || null,
        aprovado: String(j.status).toUpperCase() === 'APROVADO',
        motivo: j.motivo || '',
      };
    } catch (e) {
      return {
        pedidoId: null,
        aprovado: /^APROVADO/i.test(texto),
        motivo: texto.replace(/^RECUSADO:?\s*/i, ''),
      };
    }
  }

  function tratarResposta(payload) {
    if (!pendente) return; // ninguém aguardando: ignora
    const r = interpretar(payload);
    if (r.pedidoId && r.pedidoId !== pendente.pedidoId) return; // resposta de outro pedido
    encerrarPendente({ aprovado: r.aprovado, motivo: r.motivo });
  }

  function encerrarPendente(resultado) {
    if (!pendente) return;
    const p = pendente;
    pendente = null;
    clearTimeout(p.timer);
    p.resolve(resultado);
  }

  function publicarCancelamento(pedidoId) {
    if (client && client.connected) {
      client.publish(topico.pedido(), JSON.stringify({ pedidoId, cancelar: true }), { qos: 1 });
    }
  }

  /* ---------- API ---------- */
  function iniciar(opcoes) {
    Object.assign(CFG, opcoes || {});
    aguardarBiblioteca()
      .then(conectar)
      .catch((erro) => {
        console.warn('[Pagamento]', erro.message, '— usando pagamento simulado.');
        definirSituacao('indisponivel');
      });
  }

  const configurar = (opcoes) => Object.assign(CFG, opcoes || {});
  const online = () => situacaoAtual === 'online' && !!client && client.connected;

  // Resolve sempre com um objeto: { aprovado, motivo } | { cancelado } | { aprovado:false, tempoEsgotado }
  function cobrar(pedidoId, valor) {
    return new Promise((resolve) => {
      if (!online()) {
        resolve({ aprovado: false, motivo: 'Maquininha offline' });
        return;
      }
      encerrarPendente({ cancelado: true }); // havia outra cobrança em aberto
      const timer = setTimeout(() => {
        publicarCancelamento(pedidoId);
        encerrarPendente({ aprovado: false, motivo: 'Tempo esgotado', tempoEsgotado: true });
      }, CFG.tempoLimiteMs);
      pendente = { pedidoId, resolve, timer };
      client.publish(
        topico.pedido(),
        JSON.stringify({ pedidoId, valor: Number(Number(valor).toFixed(2)), ts: Date.now() }),
        { qos: 1 }
      );
    });
  }

  function cancelar() {
    if (!pendente) return;
    const id = pendente.pedidoId;
    encerrarPendente({ cancelado: true });
    publicarCancelamento(id);
  }

  // Para testes sem o leitor físico: publica um UID como se o cartão tivesse sido aproximado
  function simularCartao(uid) {
    if (online()) client.publish(topico.leitura(), String(uid), { qos: 1 });
  }

  function aoMudarSituacao(fn) {
    ouvintes.push(fn);
  }

  global.PagamentoMQTT = {
    iniciar, configurar, online, cobrar, cancelar, simularCartao, aoMudarSituacao,
    situacao: () => situacaoAtual,
  };
})(typeof window !== 'undefined' ? window : globalThis);