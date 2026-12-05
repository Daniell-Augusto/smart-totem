const mqtt = require('mqtt');

const client = mqtt.connect('mqtt://https://hivemq.com');
const topicoLeitura = 'maquininha/pagamento/meuprojeto';
const topicoResposta = 'maquininha/resposta/meuprojeto';

const cartoesCadastrados = {
  'A1B2C3D4': { titular: 'Daniel Augusto', saldo: 150.00 },
};

const valorCompra = 25.00; // Valor fixo simulado da compra

client.on('connect', () => {
  console.log('Sistema de Pagamentos Online! Aguardando cartão...');
  client.subscribe(topicoLeitura);
});

client.on('message', (topic, message) => {
  const uid = message.toString().trim();
  console.log(`\n[Maquininha] Cartão aproximado: ${uid}`);
  console.log(`Processando compra de R$ ${valorCompra.toFixed(2)}...`);

  const conta = cartoesCadastrados[uid];

  if (!conta) {
    console.log('STATUS: Cartão não reconhecido.');
    client.publish(topicoResposta, 'RECUSADO: Cartao Invalido');
    return;
  }

  if (conta.saldo >= valorCompra) {
    conta.saldo -= valorCompra;
    console.log(`STATUS: Compra APROVADA para ${conta.titular}!`);
    console.log(`Novo saldo: R$ ${conta.saldo.toFixed(2)}`);
    client.publish(topicoResposta, 'APROVADO');
  } else {
    console.log(`STATUS: RECUSADO (Saldo insuficiente de ${conta.titular}).`);
    client.publish(topicoResposta, 'RECUSADO: Sem Saldo');
  }
});
