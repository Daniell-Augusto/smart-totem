const produtos = [
  // Lanches
  { id: 'L1', categoria: 'Lanches', imagem: 'quarteraoMeltParmesao.png', nome: 'Quarterão Melt Parmesão', preco: '23.99' },
  { id: 'L2', categoria: 'Lanches', imagem: 'DuploCheddarBacon.jfif', nome: 'Duplo Cheddar Bacon', preco: '26.50' },
  { id: 'L3', categoria: 'Lanches', imagem: 'CrispyChickenBarbecue.jfif', nome: 'Crispy Chicken Barbecue', preco: '21.90' },
  { id: 'L4', categoria: 'Lanches', imagem: 'ClassicSmashBurger.jfif', nome: 'Classic Smash Burger', preco: '19.99' },
  { id: 'L5', categoria: 'Lanches', imagem: 'TriploBaconClassico.jfif', nome: 'Triplo Bacon Clássico', preco: '31.90' },
  { id: 'L6', categoria: 'Lanches', imagem: 'FrangoEmpanadocomSalada.jfif', nome: 'Frango Empanado com Salada', preco: '20.50' },
  { id: 'L7', categoria: 'Lanches', imagem: 'VeggieBurgerdeGraodeBico.jfif', nome: 'Veggie Burger de Grão-de-Bico', preco: '22.90' },
  { id: 'L8', categoria: 'Lanches', imagem: 'PicanhaBurgerEspecial.jfif', nome: 'Picanha Burger Especial', preco: '29.99' },

  // Acompanhamentos
  { id: 'A1', categoria: 'Acompanhamentos', imagem: 'BatataFrita.jfif', nome: 'Batata Frita Pequena', preco: '8.50' },
  { id: 'A2', categoria: 'Acompanhamentos', imagem: 'BatataFrita.jfif', nome: 'Batata Frita Média', preco: '10.50' },
  { id: 'A3', categoria: 'Acompanhamentos', imagem: 'BatataFrita.jfif', nome: 'Batata Frita Grande', preco: '13.50' },
  { id: 'A4', categoria: 'Acompanhamentos', imagem: 'BatataSupremacomCheddareBacon.jfif', nome: 'Batata Suprema com Cheddar e Bacon', preco: '17.90' },
  { id: 'A5', categoria: 'Acompanhamentos', imagem: 'NuggetsCrocantes.jfif', nome: 'Nuggets Crocantes (6 un.)', preco: '12.90' },
  { id: 'A6', categoria: 'Acompanhamentos', imagem: 'NuggetsCrocantes.jfif', nome: 'Nuggets Crocantes (10 un.)', preco: '17.50' },
  { id: 'A7', categoria: 'Acompanhamentos', imagem: 'OnionRings.jfif', nome: 'Onion Rings (Anéis de Cebola)', preco: '14.90' },
  { id: 'A8', categoria: 'Acompanhamentos', imagem: 'MixdePetiscosparaCompartilhar.jfif', nome: 'Mix de Petiscos para Compartilhar', preco: '27.90' },

  // Bebidas
  { id: 'B1', categoria: 'Bebidas', imagem: 'cocaCola.png', nome: 'Refrigerante Lata 350ml', preco: '6.50' },
  { id: 'B2', categoria: 'Bebidas', imagem: 'RefrigeranteCopo.jfif', nome: 'Refrigerante Copo 500ml', preco: '8.90' },
  { id: 'B3', categoria: 'Bebidas', imagem: 'SucoNaturaldeLaranja.jfif', nome: 'Suco Natural de Laranja 400ml', preco: '9.50' },
  { id: 'B4', categoria: 'Bebidas', imagem: 'SucoNaturaldeAbacaxicomHortela.jfif', nome: 'Suco Natural de Abacaxi com Hortelã', preco: '9.90' },
  { id: 'B5', categoria: 'Bebidas', imagem: 'aguaMineral.png', nome: 'Água Mineral sem Gás 500ml', preco: '4.50' },
  { id: 'B6', categoria: 'Bebidas', imagem: 'aguaMineral.png', nome: 'Água Mineral com Gás 500ml', preco: '5.00' },
  { id: 'B7', categoria: 'Bebidas', imagem: 'ChaGeladoLimao.jfif', nome: 'Chá Gelado Limão 400ml', preco: '7.90' },

  // Sobremesas
  { id: 'S1', categoria: 'Sobremesas', imagem: 'MilkshakedeChocolate.jfif', nome: 'Milkshake de Chocolate', preco: '15.90' },
  { id: 'S2', categoria: 'Sobremesas', imagem: 'MilkshakedeMorango.jpg', nome: 'Milkshake de Morango', preco: '15.90' },
  { id: 'S3', categoria: 'Sobremesas', imagem: 'MilkshakedeOvomaltine.jfif', nome: 'Milkshake de Ovomaltine', preco: '17.50' },
  { id: 'S4', categoria: 'Sobremesas', imagem: 'CasquinhaMista.png', nome: 'Casquinha Mista', preco: '5.50' },
  { id: 'S5', categoria: 'Sobremesas', imagem: 'SundaedeCaramelo.jfif', nome: 'Sundae de Caramelo', preco: '11.90' },
  { id: 'S6', categoria: 'Sobremesas', imagem: 'TortadeMacaQuente.jfif', nome: 'Torta de Maçã Quente', preco: '9.90' },

  // Combos
  { id: 'C1', categoria: 'Combos', imagem: 'ComboQuarteraoMelt.jfif', nome: 'Combo Quarterão Melt', preco: '34.90' },
  { id: 'C2', categoria: 'Combos', imagem: 'ComboDuploCheddarBacon.jfif', nome: 'Combo Duplo Cheddar Bacon', preco: '37.90' },
  { id: 'C3', categoria: 'Combos', imagem: 'ComboCrispyChicken.jfif', nome: 'Combo Crispy Chicken', preco: '32.90' },
  { id: 'C4', categoria: 'Combos', imagem: 'ComboFamilia.jfif', nome: 'Combo Família 4 Pessoas', preco: '89.90' }
];

const containerCatalogo = document.getElementById('lista-produtos');
const statusGestoEl = document.getElementById('status-gesto');

let indiceAtual = 0;
let ultimoGestoProximo = 0;
const COOLDOWN_MS = 1200;

function formatarPreco(valor) {
  return Number(valor).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}

function normalizarCategoria(cat) {
  return cat === 'Combidas' ? 'Combos' : cat;
}

function agruparPorCategoria(lista) {
  return lista.reduce((acc, item) => {
    const categoria = normalizarCategoria(item.categoria || 'Outros');
    if (!acc[categoria]) {
      acc[categoria] = [];
    }
    acc[categoria].push(item);
    return acc;
  }, {});
}

function renderizarCatalogo() {
  const grupos = agruparPorCategoria(produtos);
  containerCatalogo.innerHTML = '';

  Object.entries(grupos).forEach(([categoria, itens]) => {
    const secao = document.createElement('div');
    secao.className = 'col-12 mb-2';

    const titulo = document.createElement('h3');
    titulo.className = 'h6 text-uppercase fw-bold text-warning border-bottom border-secondary border-opacity-25 pb-2 mb-3';
    titulo.textContent = categoria;

    const grade = document.createElement('div');
    grade.className = 'row row-cols-1 row-cols-md-2 g-3';

    itens.forEach((produto) => {
      const coluna = document.createElement('div');
      coluna.className = 'col';

      const card = document.createElement('div');
      card.className = 'produto-card d-flex flex-column justify-content-between';
      card.dataset.id = produto.id;

      const visualMidia = produto.imagem
        ? `<img src="./img/${produto.imagem}" alt="${produto.nome}" class="img-fluid rounded-3 mb-2 object-fit-cover" style="height: 110px; width: 100%;">`
        : `<div class="rounded-3 mb-2 d-flex align-items-center justify-content-center bg-dark border border-secondary border-opacity-25 text-secondary" style="height: 76px;">
             <i class="bi bi-image fs-4"></i>
           </div>`;

      card.innerHTML = `
        <div>
          ${visualMidia}
          <div class="d-flex justify-content-between align-items-start gap-2">
            <span class="badge bg-dark border border-secondary text-secondary">${produto.id}</span>
          </div>
          <div class="fw-bold text-white mt-2">${produto.nome}</div>
        </div>
        <div class="mt-3 pt-2 border-top border-secondary border-opacity-25 d-flex justify-content-between align-items-center">
          <span class="small text-secondary">${normalizarCategoria(produto.categoria)}</span>
          <span class="fw-extrabold text-warning fs-6">${formatarPreco(produto.preco)}</span>
        </div>
        <button type="button" class="btn btn-totem btn-add w-100 mt-2 rounded-3 fw-bold">
          <i class="bi bi-plus-lg me-1"></i>Adicionar
        </button>
      `;

      // Permite clicar ou tocar no card para focar nele diretamente
      card.addEventListener('click', () => {
        const cards = Array.from(containerCatalogo.querySelectorAll('.produto-card'));
        const novoIndice = cards.indexOf(card);
        if (novoIndice !== -1) {
          atualizarDestaqueProduto(novoIndice);
        }
      });

      // Botão "Adicionar" (toque/clique): foca o card e adiciona ao pedido
      card.querySelector('.btn-add').addEventListener('click', (evento) => {
        evento.stopPropagation();
        const cards = Array.from(containerCatalogo.querySelectorAll('.produto-card'));
        atualizarDestaqueProduto(cards.indexOf(card), false);
        Pedido.adicionar(produto.id);
      });

      coluna.appendChild(card);
      grade.appendChild(coluna);
    });

    secao.appendChild(titulo);
    secao.appendChild(grade);
    containerCatalogo.appendChild(secao);
  });

  atualizarDestaqueProduto(0, false);
}

function atualizarDestaqueProduto(novoIndice, rolarParaVisao = true) {
  const cards = containerCatalogo.querySelectorAll('.produto-card');
  if (!cards.length) return;

  indiceAtual = ((novoIndice % cards.length) + cards.length) % cards.length;

  cards.forEach((card, idx) => {
    card.classList.toggle('ativo', idx === indiceAtual);
  });

  if (rolarParaVisao) {
    cards[indiceAtual].scrollIntoView({
      behavior: 'smooth',
      block: 'nearest'
    });
  }
}

function destacarGestoUI(nomeGesto, textoStatus) {
  document.querySelectorAll('.gesture-item').forEach((el) => {
    el.classList.toggle('detectado', el.dataset.gesto === nomeGesto);
  });

  if (statusGestoEl && textoStatus) {
    statusGestoEl.textContent = textoStatus;
  }

  setTimeout(() => {
    document.querySelectorAll('.gesture-item').forEach((el) => {
      el.classList.remove('detectado');
    });
  }, 600);
}

// Produto que está em foco no catálogo (lido pelo card, não pela posição no vetor)
function produtoFocado() {
  const cards = containerCatalogo.querySelectorAll('.produto-card');
  const card = cards[indiceAtual];
  return card ? produtos.find((p) => p.id === card.dataset.id) || null : null;
}

function proximoItem() {
  const agora = Date.now();
  if (agora - ultimoGestoProximo < COOLDOWN_MS) return;

  ultimoGestoProximo = agora;
  atualizarDestaqueProduto(indiceAtual + 1, true);

  const produtoEmFoco = produtoFocado();
  destacarGestoUI(
    'proximo',
    `Gesto ✋ • Foco em: ${produtoEmFoco ? produtoEmFoco.nome : 'Próximo item'}`
  );
}

// Gesto ✌️: adiciona ao pedido o item que está em foco
function adicionarFocado() {
  const produto = produtoFocado();
  if (!produto) return;
  Pedido.adicionar(produto.id);
  destacarGestoUI('selecionar', `Gesto ✌️ • Adicionado: ${produto.nome}`);
}

// Os gestos são ligados às ações em js/script.js (função executarGesto)

renderizarCatalogo();
