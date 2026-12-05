// Configuração de dimensões e taxa de quadros (seg).
const config = {
  video: { width: 640, height: 480, fps: 30 },
};

let videoWidth = config.video.width;
let videoHeight = config.video.height;
let drawingContext = null;
let canvas = null;
let elStatusGesto = null;
let gestureEstimator = null;
let model = null;

const gestureStrings = {
  thumbs_up: '👍',
  victory: '✌️',
  thumbs_down: '👎',
  open_hand: '🖐️',
};

const fingerLookupIndices = {
  thumb: [0, 1, 2, 3, 4],
  indexFinger: [0, 5, 6, 7, 8],
  middleFinger: [0, 9, 10, 11, 12],
  ringFinger: [0, 13, 14, 15, 16],
  pinky: [0, 17, 18, 19, 20],
};

const landmarkColors = {
  thumb: 'red',
  indexFinger: 'blue',
  middleFinger: 'yellow',
  ringFinger: 'green',
  pinky: 'pink',
  palmBase: 'white',
};

let gestoEmAnalise = null;
let quadrosSeguidos = 0;
let gestoTravado = null;
const ultimoDisparo = {};

function notificarGestoUI(acao, texto) {
  if (typeof window.destacarGestoUI === 'function') {
    window.destacarGestoUI(acao, texto);
  } else if (texto) {
    definirStatus(texto);
  }
}

function executarGesto(nome) {
  const estadoPedido =
    typeof window.Pedido !== 'undefined' && typeof window.Pedido.estado === 'function'
      ? window.Pedido.estado()
      : 'fechado';

  const cardVisivel =
    typeof window.SugestaoIA !== 'undefined' && typeof window.SugestaoIA.visivel === 'function'
      ? Boolean(window.SugestaoIA.visivel())
      : false;

  switch (nome) {
    case 'open_hand':
      if (estadoPedido === 'fechado' && typeof window.proximoItem === 'function') {
        window.proximoItem();
      }
      break;

    case 'victory':
      if (estadoPedido !== 'fechado') break;
      if (cardVisivel && typeof window.SugestaoIA.aceitar === 'function') {
        window.SugestaoIA.aceitar();
        notificarGestoUI('selecionar', `Gesto ${gestureStrings.victory} • Sugestão aceita`);
      } else if (typeof window.adicionarFocado === 'function') {
        window.adicionarFocado();
      }
      break;

    case 'thumbs_up':
      if (estadoPedido === 'fechado') {
        if (
          typeof window.Pedido !== 'undefined' &&
          typeof window.Pedido.abrirFinalizacao === 'function' &&
          window.Pedido.abrirFinalizacao()
        ) {
          notificarGestoUI(
            'finalizar',
            `Gesto ${gestureStrings.thumbs_up} • Confirme com 👍 ou volte com 👎`
          );
        }
      } else if (
        estadoPedido === 'resumo' &&
        typeof window.Pedido !== 'undefined' &&
        typeof window.Pedido.confirmarPagamento === 'function'
      ) {
        window.Pedido.confirmarPagamento();
        notificarGestoUI('finalizar', `Gesto ${gestureStrings.thumbs_up} • Pagamento confirmado`);
      }
      break;

    case 'thumbs_down':
      if (
        estadoPedido === 'resumo' &&
        typeof window.Pedido !== 'undefined' &&
        typeof window.Pedido.fecharFinalizacao === 'function'
      ) {
        window.Pedido.fecharFinalizacao();
        notificarGestoUI('voltar', `Gesto ${gestureStrings.thumbs_down} • Voltando ao pedido`);
      } else if (
        estadoPedido === 'fechado' &&
        cardVisivel &&
        typeof window.SugestaoIA.dispensar === 'function'
      ) {
        window.SugestaoIA.dispensar();
        notificarGestoUI('voltar', `Gesto ${gestureStrings.thumbs_down} • Sugestão dispensada`);
      }
      break;
  }
}

function processarGesto(nome) {
  if (nome !== gestoTravado) gestoTravado = null;
  if (nome !== gestoEmAnalise) {
    gestoEmAnalise = nome;
    quadrosSeguidos = 0;
  }
  if (!nome || nome === gestoTravado) return;

  quadrosSeguidos++;
  if (quadrosSeguidos < (FRAMES_ESTAVEIS[nome] ?? 5)) return;

  const agora = Date.now();
  if (agora - (ultimoDisparo[nome] || 0) < (COOLDOWN_GESTO[nome] ?? 0)) return;

  ultimoDisparo[nome] = agora;
  quadrosSeguidos = 0;
  if (!REPETE_SE_SEGURAR[nome]) gestoTravado = nome;
  executarGesto(nome);
}

// Mais responsivo sem perder estabilidade contra ruído
const FRAMES_ESTAVEIS = { open_hand: 3, victory: 5, thumbs_up: 7, thumbs_down: 4 };

// Evita disparar em rajada no open_hand; mantém travamento nos demais até soltar/trocar
const COOLDOWN_GESTO = { open_hand: 550, victory: 1500, thumbs_up: 2500, thumbs_down: 1000 };

const REPETE_SE_SEGURAR = { open_hand: true };

function createThumbsDownGesture() {
  const thumbsDown = new fp.GestureDescription('thumbs_down');

  // Polegar estendido apontando para baixo (inclui diagonais para tolerar inclinação do pulso)
  thumbsDown.addCurl(fp.Finger.Thumb, fp.FingerCurl.NoCurl, 1.0);
  thumbsDown.addDirection(fp.Finger.Thumb, fp.FingerDirection.VerticalDown, 1.0);
  thumbsDown.addDirection(fp.Finger.Thumb, fp.FingerDirection.DiagonalDownLeft, 0.9);
  thumbsDown.addDirection(fp.Finger.Thumb, fp.FingerDirection.DiagonalDownRight, 0.9);
  thumbsDown.addDirection(fp.Finger.Thumb, fp.FingerDirection.HorizontalLeft, 0.5);
  thumbsDown.addDirection(fp.Finger.Thumb, fp.FingerDirection.HorizontalRight, 0.5);

  // Outros 4 dedos fechados (FullCurl pesa mais; HalfCurl dá tolerância)
  for (const finger of [
    fp.Finger.Index,
    fp.Finger.Middle,
    fp.Finger.Ring,
    fp.Finger.Pinky,
  ]) {
    thumbsDown.addCurl(finger, fp.FingerCurl.FullCurl, 1.0);
    thumbsDown.addCurl(finger, fp.FingerCurl.HalfCurl, 0.6);
  }

  return thumbsDown;
}

function createOpenHandGesture() {
  const openHand = new fp.GestureDescription('open_hand');

  // 4 dedos estendidos com peso forte; polegar com pequena tolerância a HalfCurl
  for (const finger of [
    fp.Finger.Index,
    fp.Finger.Middle,
    fp.Finger.Ring,
    fp.Finger.Pinky,
  ]) {
    openHand.addCurl(finger, fp.FingerCurl.NoCurl, 1.0);
    openHand.addCurl(finger, fp.FingerCurl.HalfCurl, 0.3);
  }

  openHand.addCurl(fp.Finger.Thumb, fp.FingerCurl.NoCurl, 1.0);
  openHand.addCurl(fp.Finger.Thumb, fp.FingerCurl.HalfCurl, 0.5);

  // Direções amplas para dedos abertos em diferentes ângulos da mão no totem
  for (const finger of [
    fp.Finger.Index,
    fp.Finger.Middle,
    fp.Finger.Ring,
    fp.Finger.Pinky,
  ]) {
    openHand.addDirection(finger, fp.FingerDirection.VerticalUp, 1.0);
    openHand.addDirection(finger, fp.FingerDirection.DiagonalUpLeft, 0.9);
    openHand.addDirection(finger, fp.FingerDirection.DiagonalUpRight, 0.9);
    openHand.addDirection(finger, fp.FingerDirection.HorizontalLeft, 0.6);
    openHand.addDirection(finger, fp.FingerDirection.HorizontalRight, 0.6);
  }

  // Polegar aberto para os lados ou para cima/diagonais
  openHand.addDirection(fp.Finger.Thumb, fp.FingerDirection.VerticalUp, 0.8);
  openHand.addDirection(fp.Finger.Thumb, fp.FingerDirection.DiagonalUpLeft, 0.9);
  openHand.addDirection(fp.Finger.Thumb, fp.FingerDirection.DiagonalUpRight, 0.9);
  openHand.addDirection(fp.Finger.Thumb, fp.FingerDirection.HorizontalLeft, 0.9);
  openHand.addDirection(fp.Finger.Thumb, fp.FingerDirection.HorizontalRight, 0.9);

  return openHand;
}

function drawKeypoints(keypoints) {
  if (!drawingContext || !Array.isArray(keypoints)) return;

  drawingContext.fillStyle = 'white';
  for (let i = 0; i < keypoints.length; i++) {
    const x = keypoints[i][0];
    const y = keypoints[i][1];
    drawPoint(x, y, 3);
  }

  const fingers = Object.keys(fingerLookupIndices);
  for (let i = 0; i < fingers.length; i++) {
    const finger = fingers[i];
    const points = fingerLookupIndices[finger]
      .map((idx) => keypoints[idx])
      .filter(Boolean);
    if (points.length > 1) {
      drawPath(points, false, landmarkColors[finger]);
    }
  }
}

function drawPoint(x, y, r) {
  if (!drawingContext) return;
  drawingContext.beginPath();
  drawingContext.arc(x, y, r, 0, 2 * Math.PI);
  drawingContext.fill();
}

function drawPath(points, closePath, color) {
  if (!drawingContext || !Array.isArray(points) || points.length === 0) return;
  drawingContext.strokeStyle = color;
  drawingContext.lineWidth = 2;
  const region = new Path2D();
  region.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    region.lineTo(points[i][0], points[i][1]);
  }
  if (closePath) {
    region.closePath();
  }
  drawingContext.stroke(region);
}

async function loadWebcam(width, height, fps) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('API navigator.mediaDevices.getUserMedia indisponível neste navegador');
  }

  const video = document.getElementById('webcam');
  if (!video) {
    throw new Error('Elemento <video id="webcam"> não encontrado no HTML');
  }

  video.muted = true;
  video.playsInline = true;
  video.width = width;
  video.height = height;

  const mediaConfig = {
    audio: false,
    video: {
      facingMode: 'user',
      width: { ideal: width },
      height: { ideal: height },
      frameRate: { max: fps },
    },
  };

  const stream = await navigator.mediaDevices.getUserMedia(mediaConfig);
  video.srcObject = stream;

  await new Promise((resolve, reject) => {
    const onLoaded = () => {
      cleanup();
      resolve();
    };
    const onError = (err) => {
      cleanup();
      reject(err || new Error('Erro ao carregar metadados da câmera'));
    };
    const cleanup = () => {
      video.removeEventListener('loadedmetadata', onLoaded);
      video.removeEventListener('error', onError);
    };
    video.addEventListener('loadedmetadata', onLoaded);
    video.addEventListener('error', onError);
  });

  await video.play();
  return video;
}

/* ============================================================
   Carregamento: a câmera aparece primeiro, a IA carrega por trás
   ============================================================ */
const LIMITE_BIBLIOTECAS_MS = 60000;
let maosDetectadas = [];
let cameraPronta = false;

const inicioCarga = performance.now();
const tempoDecorrido = () => ((performance.now() - inicioCarga) / 1000).toFixed(1) + 's';

function definirStatus(texto) {
  if (!elStatusGesto) {
    elStatusGesto = document.getElementById('status-gesto');
  }
  if (elStatusGesto) {
    elStatusGesto.textContent = texto;
  }
}

function aguardarBibliotecas() {
  return new Promise((resolve, reject) => {
    const inicio = Date.now();
    (function verificar() {
      if (
        typeof window.fp !== 'undefined' &&
        typeof window.handpose !== 'undefined' &&
        typeof window.tf !== 'undefined'
      ) {
        return resolve();
      }
      if (Date.now() - inicio > LIMITE_BIBLIOTECAS_MS) {
        return reject(
          new Error('Bibliotecas de gestos (TensorFlow/Fingerpose) não carregaram a tempo.')
        );
      }
      setTimeout(verificar, 100);
    })();
  });
}

function videoProntoParaLeitura(video) {
  return Boolean(video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0);
}

function desenharQuadros(video) {
  if (!drawingContext || !canvas) return;

  if (videoProntoParaLeitura(video)) {
    drawingContext.drawImage(
      video,
      0,
      0,
      video.videoWidth,
      video.videoHeight,
      0,
      0,
      canvas.width,
      canvas.height
    );
    if (maosDetectadas.length > 0 && Array.isArray(maosDetectadas[0].landmarks)) {
      drawKeypoints(maosDetectadas[0].landmarks);
    }
  }

  requestAnimationFrame(() => desenharQuadros(video));
}

async function continuouslyDetectLandmarks(video) {
  const knownGestures = [
    fp.Gestures.VictoryGesture,
    fp.Gestures.ThumbsUpGesture,
    createThumbsDownGesture(),
    createOpenHandGesture(),
  ];

  gestureEstimator = new fp.GestureEstimator(knownGestures);

  console.info(`[Gestos] ${tempoDecorrido()} baixando o modelo de mãos…`);
  const avisoRede = setTimeout(
    () => definirStatus('Câmera ativa • baixando IA de gestos (rede lenta?)…'),
    15000
  );

  try {
    model = await handpose.load();
  } finally {
    clearTimeout(avisoRede);
  }

  console.info(`[Gestos] ${tempoDecorrido()} modelo carregado • backend: ${tf.getBackend()}`);

  // Aquecimento: a 1ª inferência compila os shaders da GPU e costuma ser mais lenta
  definirStatus('Câmera ativa • preparando IA…');
  if (videoProntoParaLeitura(video)) {
    try {
      await model.estimateHands(video);
    } catch (erro) {
      console.warn('[Gestos] aquecimento falhou:', erro);
    }
  }
  console.info(`[Gestos] ${tempoDecorrido()} IA pronta`);

  definirStatus(
    tf.getBackend() === 'webgl'
      ? 'Câmera Ativa • Aguardando gesto'
      : 'Câmera ativa • IA lenta (sem aceleração gráfica)'
  );

  async function runDetection() {
    try {
      if (model && gestureEstimator && videoProntoParaLeitura(video)) {
        const predictions = await model.estimateHands(video);
        maosDetectadas = Array.isArray(predictions) ? predictions : [];

        let nomeGesto = null;
        if (maosDetectadas.length > 0 && Array.isArray(maosDetectadas[0].landmarks)) {
          const est = gestureEstimator.estimate(maosDetectadas[0].landmarks, 9);
          if (est && Array.isArray(est.gestures) && est.gestures.length > 0) {
            const melhor = est.gestures.reduce((p, c) => (p.score > c.score ? p : c));
            if (melhor.score > 9.9 && gestureStrings[melhor.name]) {
              nomeGesto = melhor.name;
            }
          }
        }
        processarGesto(nomeGesto);
      }
    } catch (erro) {
      console.error('[Gestos] erro na detecção:', erro);
    }

    requestAnimationFrame(runDetection);
  }

  runDetection();
}

async function main() {
  elStatusGesto = document.getElementById('status-gesto');
  definirStatus('Iniciando câmera…');

  const video = await loadWebcam(
    config.video.width,
    config.video.height,
    config.video.fps
  );
  cameraPronta = true;
  console.info(`[Gestos] ${tempoDecorrido()} câmera pronta`);

  videoWidth = video.videoWidth || config.video.width;
  videoHeight = video.videoHeight || config.video.height;

  canvas = document.getElementById('canvas');
  if (!canvas) {
    throw new Error('Elemento <canvas id="canvas"> não encontrado no HTML');
  }

  canvas.width = videoWidth;
  canvas.height = videoHeight;

  drawingContext = canvas.getContext('2d');
  if (!drawingContext) {
    throw new Error('Contexto 2D do <canvas> indisponível');
  }

  drawingContext.clearRect(0, 0, videoWidth, videoHeight);
  drawingContext.translate(canvas.width, 0);
  drawingContext.scale(-1, 1);

  desenharQuadros(video);

  definirStatus('Câmera ativa • carregando IA de gestos…');
  await aguardarBibliotecas();
  console.info(`[Gestos] ${tempoDecorrido()} bibliotecas prontas`);
  await continuouslyDetectLandmarks(video);
}

window.addEventListener('DOMContentLoaded', () => {
  main().catch((erro) => {
    console.error('[Gestos] câmera/IA indisponível:', erro);
    definirStatus(
      cameraPronta
        ? 'Câmera ativa • gestos indisponíveis • use o toque na tela'
        : 'Câmera indisponível • use o toque na tela'
    );
  });
});