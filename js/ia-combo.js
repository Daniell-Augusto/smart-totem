/* ============================================================
   ia-combo.js — IA SIMULADA de sugestão de combo para o totem
   Adaptado ao vetor `produtos` (Lanches, Acompanhamentos, Bebidas,
   Sobremesas e Combos). Sem dependências e sem persistência.
   Funciona no navegador e no Node.

   Camadas simuladas:
   1) Co-ocorrência: histórico fictício de pedidos -> "quem pede X leva Y"
   2) Combos: sugere o combo correspondente ao lanche e calcula a economia
   3) Perfil NFC: favoritos de um cliente simulado
   4) Linguagem natural: interpreta texto/voz ("algo leve até R$ 30")

   Uso:
     const ia = criarIASimulada(produtos);
     await ia.sugerirCombo(['L1']);                    // ids no carrinho
     await ia.interpretar('combo com carne até 40');   // texto ou voz
     await ia.sugerirParaPerfil({ nome:'Daniel', favoritos:['L2','A2','B2'] });

   Retorno: { itens, remover, total, economia, mensagem, origem }
     itens   -> produtos a ADICIONAR ao carrinho
     remover -> ids a REMOVER do carrinho (ex.: o lanche que virou combo)
     total   -> custo líquido da sugestão (itens - removidos)
   ============================================================ */
(function (global) {
  'use strict';

  /* ---------- AJUSTES (edite se precisar) ---------- */

  const CATEGORIAS = {
    lanches: 'lanche', acompanhamentos: 'acompanhamento',
    bebidas: 'bebida', sobremesas: 'sobremesa', combos: 'combo',
  };

  // O que cada combo contém. Usado só para calcular a economia.
  // PREMISSA: ajuste conforme o que cada combo realmente inclui.
  const COMPOSICAO_COMBOS = {
    C1: ['L1', 'A2', 'B2'],
    C2: ['L2', 'A2', 'B2'],
    C3: ['L3', 'A2', 'B2'],
    C4: ['L4', 'L4', 'L3', 'L1', 'A3', 'A3', 'B1', 'B1', 'B1', 'B1'],
  };

  // Tags extras por id (opcional). As demais são inferidas pelo nome.
  const TAGS_EXTRAS = {
    L4: ['infantil'], A1: ['infantil'], A5: ['infantil'],
    S4: ['infantil'], B1: ['infantil'],
  };

  /* ---------- utilitários ---------- */
  const semAcento = (s) =>
    String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const dinheiro = (v) => 'R$ ' + v.toFixed(2).replace('.', ',');
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  const soma = (itens) => itens.reduce((t, i) => t + i.preco, 0);
  const ehFamilia = (p) => /familia/.test(semAcento(p.nome));

  function inferirTags(nome) {
    const n = semAcento(nome);
    const tags = [];
    const veg = /veggie|vegetarian|vegano|grao.de.bico/.test(n);
    const frito = /batata|nugget|empanado|crispy|onion|anel|petisco/.test(n);
    if (!veg && /frango|chicken|bacon|carne|burger|picanha|quarterao|smash|melt/.test(n)) tags.push('carne');
    if (veg) tags.push('vegetariano', 'leve');
    if (/salada|natural|agua|cha gelado/.test(n) && !frito) tags.push('leve');
    if (frito) tags.push('frito');
    if (/milkshake|sundae|casquinha|torta|ovomaltine/.test(n)) tags.push('doce');
    if (/kids|infantil|familia/.test(n)) tags.push('infantil');
    return tags;
  }

  // Converte o seu formato ('Lanches', preco: '23.99') para o formato interno
  function normalizarProduto(p) {
    const cat = semAcento(p.categoria);
    const tags = (p.tags || inferirTags(p.nome)).concat(TAGS_EXTRAS[p.id] || []);
    return {
      id: p.id,
      nome: p.nome,
      categoria: CATEGORIAS[cat] || cat,
      preco: parseFloat(String(p.preco).replace(',', '.')),
      imagem: p.imagem,
      tags: [...new Set(tags)],
    };
  }

  // Gerador pseudoaleatório com semente: o "histórico" é sempre o mesmo
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- fábrica da IA ---------- */
  function criarIASimulada(vetorProdutos, opcoes) {
    const cfg = Object.assign({ pedidos: 300, seed: 42, latencia: true }, opcoes);
    const produtos = vetorProdutos.map(normalizarProduto);
    const porId = new Map(produtos.map((p) => [p.id, p]));
    const por = (cat) => produtos.filter((p) => p.categoria === cat);
    const lanches = por('lanche');
    const combos = por('combo');
    const familia = combos.find(ehFamilia) || null;

    // Combo correspondente a um lanche (pelo nome: "Combo X" <-> "X ...")
    const comboDoLanche = (l) =>
      combos.find((c) => {
        const k = semAcento(c.nome).replace(/^combo\s+/, '');
        return k.length > 3 && semAcento(l.nome).includes(k);
      }) || null;

    const economiaDoCombo = (c) => {
      const comp = COMPOSICAO_COMBOS[c.id];
      if (!comp) return 0;
      return soma(comp.map((id) => porId.get(id)).filter(Boolean)) - c.preco;
    };

    /* ----- 1. histórico simulado (dados fictícios, só em memória) ----- */
    const r = rng(cfg.seed);
    const escolher = (arr) => (arr.length ? arr[Math.floor(r() * arr.length)] : null);
    const afinidade = {}; // cada lanche tem "pares preferidos" -> cria padrões
    lanches.forEach((l, i) => {
      const a = por('acompanhamento'), b = por('bebida'), s = por('sobremesa');
      afinidade[l.id] = {
        acomp: a[i % (a.length || 1)], beb: b[(i * 2 + 1) % (b.length || 1)],
        sob: s[i % (s.length || 1)],
      };
    });
    const individuais = combos.filter((c) => !ehFamilia(c));

    const historico = [];
    for (let k = 0; k < cfg.pedidos && lanches.length; k++) {
      let pedido;
      if (individuais.length && r() < 0.35) {            // pedidos de combo
        const c = familia && r() < 0.08 ? familia : escolher(individuais);
        pedido = [c];
        if (r() < 0.35) pedido.push(escolher(por('sobremesa')));
      } else {                                            // pedidos avulsos
        const l = escolher(lanches);
        const af = afinidade[l.id];
        pedido = [l];
        if (r() < 0.75) pedido.push(r() < 0.7 && af.acomp ? af.acomp : escolher(por('acompanhamento')));
        if (r() < 0.8) pedido.push(r() < 0.7 && af.beb ? af.beb : escolher(por('bebida')));
        if (r() < 0.3) pedido.push(r() < 0.6 && af.sob ? af.sob : escolher(por('sobremesa')));
      }
      historico.push(pedido.filter(Boolean).map((p) => p.id));
    }

    /* ----- matriz de co-ocorrência e popularidade ----- */
    const freq = new Map();
    const cooc = new Map();
    historico.forEach((pedido) => {
      pedido.forEach((a) => {
        freq.set(a, (freq.get(a) || 0) + 1);
        if (!cooc.has(a)) cooc.set(a, new Map());
        pedido.forEach((b) => {
          if (a !== b) cooc.get(a).set(b, (cooc.get(a).get(b) || 0) + 1);
        });
      });
    });
    const juntos = (a, b) => (cooc.get(a) && cooc.get(a).get(b)) || 0;
    const percentual = (a, b) => Math.round((juntos(a, b) / (freq.get(a) || 1)) * 100);
    const score = (cand, carrinho) =>
      carrinho.reduce((t, c) => t + juntos(c.id, cand.id), 0) + (freq.get(cand.id) || 0) / 1000;
    const melhor = (lista, carrinho) =>
      lista.slice().sort((x, y) => score(y, carrinho) - score(x, carrinho))[0] || null;

    async function pensar() {
      if (cfg.latencia) await esperar(400 + Math.random() * 500); // efeito "IA pensando"
    }

    function resposta(itens, origem, mensagem, extra) {
      const remover = (extra && extra.remover) || [];
      const removidos = remover.map((id) => porId.get(id)).filter(Boolean);
      return Object.assign(
        { itens, remover, total: soma(itens) - soma(removidos), economia: 0, origem, mensagem },
        extra
      );
    }

    /* ----- 2. sugestão a partir do carrinho (combos + co-ocorrência) ----- */
    async function sugerirCombo(idsCarrinho) {
      await pensar();
      const carrinho = (idsCarrinho || []).map((id) => porId.get(id)).filter(Boolean);
      const lanchesCar = carrinho.filter((i) => i.categoria === 'lanche');
      const temCombo = carrinho.some((i) => i.categoria === 'combo');
      const temSobremesa = carrinho.some((i) => i.categoria === 'sobremesa');

      if (!carrinho.length) {
        return resposta([], 'regra', 'Escolha um lanche e eu sugiro o combo ideal.');
      }

      // só combo(s) no pedido (sem lanche avulso): falta apenas fechar com sobremesa
      if (temCombo && !lanchesCar.length) {
        const s = !temSobremesa && melhor(por('sobremesa'), carrinho);
        if (s) {
          const p = percentual(carrinho.find((i) => i.categoria === 'combo').id, s.id);
          return resposta([s], 'co-ocorrencia',
            `Que tal fechar com ${s.nome} por ${dinheiro(s.preco)}?`,
            { motivos: p ? [`${p}% dos clientes que pedem combo levam ${s.nome}`] : [] });
        }
        return resposta([], 'regra', 'Seu pedido já está completo!');
      }

      // 3 ou mais lanches: sugere o Combo Família
      if (familia && lanchesCar.length >= 3) {
        const eco = economiaDoCombo(familia);
        return resposta([familia], 'regra',
          `Com ${lanchesCar.length} lanches, o ${familia.nome} (${dinheiro(familia.preco)}) pode compensar` +
          (eco > 0 ? `: economia de até ${dinheiro(eco)}.` : '.'),
          { remover: lanchesCar.map((i) => i.id), economia: Math.max(eco, 0) });
      }

      const base = lanchesCar[0];
      if (!base) {
        return resposta([], 'regra', 'Escolha um lanche e eu sugiro o combo ideal.');
      }

      // lanche com combo correspondente: sugere o upgrade
      const combo = comboDoLanche(base);
      if (combo) {
        const remover = [
          base,
          carrinho.find((i) => i.categoria === 'acompanhamento'),
          carrinho.find((i) => i.categoria === 'bebida'),
        ].filter(Boolean);
        const itens = [combo];
        const s = !temSobremesa && melhor(por('sobremesa'), [combo]);
        const delta = combo.preco - soma(remover);
        const eco = remover.length === 1 ? Math.max(economiaDoCombo(combo), 0) : 0;
        let msg = `Transforme em ${combo.nome} por mais ${dinheiro(Math.max(delta, 0))}` +
                  ' (acompanhamento e bebida inclusos).';
        if (eco > 0) msg += ` Você economiza ${dinheiro(eco)} comparado a pedir separado.`;
        const motivos = [];
        if (s) {
          itens.push(s);
          const p = percentual(combo.id, s.id);
          msg += ` Que tal ${s.nome} para fechar?`;
          if (p) motivos.push(`${p}% dos clientes que pedem ${combo.nome} levam ${s.nome}`);
        }
        return resposta(itens, 'combo', msg, { remover: remover.map((i) => i.id), economia: eco, motivos });
      }

      // lanche sem combo: completa com acompanhamento, bebida e sobremesa
      const faltam = ['acompanhamento', 'bebida', 'sobremesa'].filter(
        (c) => !carrinho.some((i) => i.categoria === c)
      );
      const itens = faltam.map((c) => melhor(por(c), carrinho)).filter(Boolean);
      if (!itens.length) return resposta([], 'regra', 'Seu pedido já está completo!');
      const motivos = itens
        .filter((i) => percentual(base.id, i.id) > 0)
        .map((i) => `${percentual(base.id, i.id)}% dos clientes que pedem ${base.nome} levam ${i.nome}`);
      return resposta(itens, 'co-ocorrencia',
        `Que tal completar com ${itens.map((i) => i.nome).join(', ')} por mais ${dinheiro(soma(itens))}?`,
        { motivos });
    }

    /* ----- 3. perfil NFC simulado ----- */
    async function sugerirParaPerfil(perfil) {
      await pensar();
      const favoritos = (perfil.favoritos || []).map((id) => porId.get(id)).filter(Boolean);
      if (!favoritos.length) {
        return resposta([], 'perfil', `Olá, ${perfil.nome}! O que vamos pedir hoje?`);
      }
      return resposta(favoritos, 'perfil',
        `Bem-vindo de volta, ${perfil.nome}! Quer repetir o de sempre (${dinheiro(soma(favoritos))})?`);
    }

    /* ----- 4. linguagem natural simulada (texto ou voz) ----- */
    async function interpretar(texto, idsCarrinho) {
      await pensar();
      const t = semAcento(texto);
      const f = {
        semCarne: /sem carne|vegetarian|vegano|veggie/.test(t),
        leve: /leve|saudavel|fit|light/.test(t),
        doce: /doce|sobremesa/.test(t),
        infantil: /crianca|infantil|kids|filho/.test(t),
        semFritura: /sem (batata|fritura|frito)/.test(t),
        barato: /barato|economic|em conta/.test(t),
        familia: /familia|4 pessoas|quatro pessoas/.test(t),
        combo: /combo/.test(t),
      };
      const m =
        t.match(/(?:ate|no maximo|maximo|max|menos de)\s*(?:r\$\s*)?(\d+(?:[.,]\d+)?)/) ||
        t.match(/r\$\s*(\d+(?:[.,]\d+)?)/);
      const orcamento = m ? parseFloat(m[1].replace(',', '.')) : Infinity;

      const entendi = [];
      if (f.familia) entendi.push('para a família');
      if (f.combo && !f.familia) entendi.push('em combo');
      if (f.semCarne) entendi.push('sem carne');
      if (f.leve) entendi.push('opção leve');
      if (f.infantil) entendi.push('para criança');
      if (f.semFritura) entendi.push('sem fritura');
      if (f.doce) entendi.push('com sobremesa');
      if (f.barato) entendi.push('econômico');
      if (orcamento !== Infinity) entendi.push(`até ${dinheiro(orcamento)}`);
      const intro = entendi.length ? `Entendi: ${entendi.join(', ')}. ` : 'Aqui vai uma sugestão. ';
      const lista = (itens) => itens.map((i) => i.nome).join(' + ');

      const aceita = (p) =>
        !(f.semCarne && p.tags.includes('carne')) &&
        !(f.semFritura && p.tags.includes('frito'));
      const preferencias = (p) =>
        (f.leve && p.tags.includes('leve') ? 2 : 0) + (f.infantil && p.tags.includes('infantil') ? 2 : 0);
      const ordenar = (arr, cart) =>
        arr.slice().sort((a, b) =>
          f.barato ? a.preco - b.preco : preferencias(b) - preferencias(a) || score(b, cart) - score(a, cart));

      const sobremesaDesejada = (base) =>
        f.doce || f.infantil ? ordenar(por('sobremesa').filter(aceita), [base])[0] : null;

      // pedido para a família: Combo Família direto
      if (f.familia && familia) {
        const itens = [familia];
        const s = sobremesaDesejada(familia);
        if (s) itens.push(s);
        let nota = '';
        if (soma(itens) > orcamento) {
          itens.splice(1);
          if (familia.preco > orcamento) nota = ` Atenção: passa de ${dinheiro(orcamento)}.`;
        }
        const eco = Math.max(economiaDoCombo(familia), 0);
        return resposta(itens, 'nlp-simulado',
          `${intro}Sugestão: ${lista(itens)} (${dinheiro(soma(itens))}).${nota}`, { economia: eco });
      }

      // escolha do lanche base
      const carrinho = (idsCarrinho || []).map((id) => porId.get(id)).filter(Boolean);
      let nota = '';
      let candidatos = lanches.filter(aceita);
      if (!candidatos.length) { candidatos = lanches; nota = ' Não achei opção exata, mostrei a mais próxima.'; }
      const podeCombo = !f.leve && !f.semFritura;
      if (f.combo && podeCombo) {           // pediu combo: prioriza lanches que têm combo
        const comCombo = candidatos.filter((l) => comboDoLanche(l));
        if (comCombo.length) candidatos = comCombo;
      }
      const base = carrinho.find((p) => p.categoria === 'lanche' && aceita(p)) || ordenar(candidatos, [])[0];
      if (!base) return resposta([], 'nlp-simulado', 'Não encontrei itens no cardápio.');

      // monta o pedido avulso
      const a = ordenar(por('acompanhamento').filter(aceita), [base])
        .filter((p) => !f.leve || p.tags.includes('leve'))[0];
      const b = ordenar(por('bebida').filter(aceita), [base])[0];
      const s = sobremesaDesejada(base);
      let itens = [base];
      if (a && !f.semFritura) itens.push(a);
      if (b) itens.push(b);
      if (s) itens.push(s);

      // se lanche + acompanhamento + bebida, troca pelo combo quando sair mais barato
      function aplicarCombo(lst) {
        const l = lst.find((i) => i.categoria === 'lanche');
        const ac = lst.find((i) => i.categoria === 'acompanhamento');
        const be = lst.find((i) => i.categoria === 'bebida');
        const combo = l && ac && be ? comboDoLanche(l) : null;
        const antes = soma(lst);
        if (!combo) return { lista: lst, total: antes, economia: 0, combo: null };
        const nova = [combo, ...lst.filter((i) => i !== l && i !== ac && i !== be)];
        const depois = soma(nova);
        return depois < antes
          ? { lista: nova, total: depois, economia: antes - depois, combo }
          : { lista: lst, total: antes, economia: 0, combo: null };
      }
      const avaliar = (lst) =>
        podeCombo ? aplicarCombo(lst) : { lista: lst, total: soma(lst), economia: 0, combo: null };

      // respeita o orçamento: tira sobremesa, acompanhamento, bebida; por fim troca o lanche
      for (const cat of ['sobremesa', 'acompanhamento', 'bebida']) {
        if (avaliar(itens).total <= orcamento) break;
        itens = itens.filter((i) => i.categoria !== cat);
      }
      if (avaliar(itens).total > orcamento) {
        const maisBarato = candidatos.slice().sort((x, y) => x.preco - y.preco)[0];
        itens = [maisBarato];
        if (maisBarato.preco > orcamento) {
          nota = ` Nada cabe em ${dinheiro(orcamento)}; este é o mais barato do cardápio.`;
        }
      }

      const final = avaliar(itens);
      const extra = final.combo ? ` No ${final.combo.nome} você economiza ${dinheiro(final.economia)}.` : '';
      return resposta(final.lista, 'nlp-simulado',
        `${intro}Sugestão: ${lista(final.lista)} (${dinheiro(final.total)}).${extra}${nota}`,
        { economia: final.economia });
    }

    return { sugerirCombo, sugerirParaPerfil, interpretar, _historico: historico };
  }

  global.criarIASimulada = criarIASimulada;
  if (typeof module !== 'undefined' && module.exports) module.exports = { criarIASimulada };

  /* ---------- Demonstração: rode com `node ia-combo.js` ---------- */
  if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module) {
    const produtos = [
      { id: 'L1', categoria: 'Lanches', imagem: '', nome: 'Quarterão Melt Parmesão', preco: '23.99' },
      { id: 'L2', categoria: 'Lanches', imagem: '', nome: 'Duplo Cheddar Bacon', preco: '26.50' },
      { id: 'L3', categoria: 'Lanches', imagem: '', nome: 'Crispy Chicken Barbecue', preco: '21.90' },
      { id: 'L4', categoria: 'Lanches', imagem: '', nome: 'Classic Smash Burger', preco: '19.99' },
      { id: 'L5', categoria: 'Lanches', imagem: '', nome: 'Triplo Bacon Clássico', preco: '31.90' },
      { id: 'L6', categoria: 'Lanches', imagem: '', nome: 'Frango Empanado com Salada', preco: '20.50' },
      { id: 'L7', categoria: 'Lanches', imagem: '', nome: 'Veggie Burger de Grão-de-Bico', preco: '22.90' },
      { id: 'L8', categoria: 'Lanches', imagem: '', nome: 'Picanha Burger Especial', preco: '29.99' },
      { id: 'A1', categoria: 'Acompanhamentos', imagem: '', nome: 'Batata Frita Pequena', preco: '8.50' },
      { id: 'A2', categoria: 'Acompanhamentos', imagem: '', nome: 'Batata Frita Média', preco: '10.50' },
      { id: 'A3', categoria: 'Acompanhamentos', imagem: '', nome: 'Batata Frita Grande', preco: '13.50' },
      { id: 'A4', categoria: 'Acompanhamentos', imagem: '', nome: 'Batata Suprema com Cheddar e Bacon', preco: '17.90' },
      { id: 'A5', categoria: 'Acompanhamentos', imagem: '', nome: 'Nuggets Crocantes (6 un.)', preco: '12.90' },
      { id: 'A6', categoria: 'Acompanhamentos', imagem: '', nome: 'Nuggets Crocantes (10 un.)', preco: '17.50' },
      { id: 'A7', categoria: 'Acompanhamentos', imagem: '', nome: 'Onion Rings (Anéis de Cebola)', preco: '14.90' },
      { id: 'A8', categoria: 'Acompanhamentos', imagem: '', nome: 'Mix de Petiscos para Compartilhar', preco: '27.90' },
      { id: 'B1', categoria: 'Bebidas', imagem: '', nome: 'Refrigerante Lata 350ml', preco: '6.50' },
      { id: 'B2', categoria: 'Bebidas', imagem: '', nome: 'Refrigerante Copo 500ml', preco: '8.90' },
      { id: 'B3', categoria: 'Bebidas', imagem: '', nome: 'Suco Natural de Laranja 400ml', preco: '9.50' },
      { id: 'B4', categoria: 'Bebidas', imagem: '', nome: 'Suco Natural de Abacaxi com Hortelã', preco: '9.90' },
      { id: 'B5', categoria: 'Bebidas', imagem: '', nome: 'Água Mineral sem Gás 500ml', preco: '4.50' },
      { id: 'B6', categoria: 'Bebidas', imagem: '', nome: 'Água Mineral com Gás 500ml', preco: '5.00' },
      { id: 'B7', categoria: 'Bebidas', imagem: '', nome: 'Chá Gelado Limão 400ml', preco: '7.90' },
      { id: 'S1', categoria: 'Sobremesas', imagem: '', nome: 'Milkshake de Chocolate', preco: '15.90' },
      { id: 'S2', categoria: 'Sobremesas', imagem: '', nome: 'Milkshake de Morango', preco: '15.90' },
      { id: 'S3', categoria: 'Sobremesas', imagem: '', nome: 'Milkshake de Ovomaltine', preco: '17.50' },
      { id: 'S4', categoria: 'Sobremesas', imagem: '', nome: 'Casquinha Mista', preco: '5.50' },
      { id: 'S5', categoria: 'Sobremesas', imagem: '', nome: 'Sundae de Caramelo', preco: '11.90' },
      { id: 'S6', categoria: 'Sobremesas', imagem: '', nome: 'Torta de Maçã Quente', preco: '9.90' },
      { id: 'C1', categoria: 'Combos', imagem: '', nome: 'Combo Quarterão Melt', preco: '34.90' },
      { id: 'C2', categoria: 'Combos', imagem: '', nome: 'Combo Duplo Cheddar Bacon', preco: '37.90' },
      { id: 'C3', categoria: 'Combos', imagem: '', nome: 'Combo Crispy Chicken', preco: '32.90' },
      { id: 'C4', categoria: 'Combos', imagem: '', nome: 'Combo Família 4 Pessoas', preco: '89.90' },
    ];
    (async () => {
      const ia = criarIASimulada(produtos, { latencia: false });
      const mostra = (rot, r) => console.log(rot, r.mensagem, '| remover:', r.remover.join(',') || '-', '| total:', r.total.toFixed(2));
      mostra('1) carrinho [L1]            ', await ia.sugerirCombo(['L1']));
      mostra('2) carrinho [L4] (sem combo)', await ia.sugerirCombo(['L4']));
      mostra('3) carrinho [L1,L2,L3]      ', await ia.sugerirCombo(['L1', 'L2', 'L3']));
      mostra('4) carrinho [C1]            ', await ia.sugerirCombo(['C1']));
      mostra('5) "combo com carne até 40" ', await ia.interpretar('quero um combo com carne até R$ 40'));
      mostra('6) "leve, sem carne até 30" ', await ia.interpretar('quero algo leve e sem carne até R$ 30'));
      mostra('7) "doce, barato, filho"    ', await ia.interpretar('algo doce e barato para meu filho'));
      mostra('8) "combo família"          ', await ia.interpretar('combo família para 4 pessoas com sobremesa'));
      mostra('9) perfil NFC               ', await ia.sugerirParaPerfil({ nome: 'Daniel', favoritos: ['L2', 'A2', 'B2'] }));
    })();
  }
})(typeof window !== 'undefined' ? window : globalThis);
