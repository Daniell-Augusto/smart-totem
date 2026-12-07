const mqtt = require('mqtt');

const client = mqtt.connect('mqtt://broker.hivemq.com');
const topicoLeitura = 'maquininha/pagamento/meuprojeto';
const topicoResposta = 'maquininha/resposta/meuprojeto';

const valorCompra = 0;
const cartoesCadastrados = {
  '01020304': { titular: 'Daniel Augusto', saldo: 1500.00 },
};


client.on('connect', () => {
  console.log('Sistema de Pagamentos Online! Aguardando cartão...');
  client.subscribe(topicoLeitura);
});

client.on('message', (topic, message) => {
  const uid = message.toString().trim();
  console.log(`\n[Maquininha] Cartão aproximado: ${uid}`);

  const conta = cartoesCadastrados[uid];

  if (!conta) {
    console.log('STATUS: Cartão não reconhecido.');
    client.publish(topicoResposta, 'RECUSADO: Cartao Invalido');
    return;
  }

  if (conta.saldo >= valorCompra) {
    conta.saldo -= valorCompra;
    console.log(`STATUS: Compra APROVADA para ${conta.titular}!`);
    client.publish(topicoResposta, 'APROVADO');
  } else {
    console.log(`STATUS: RECUSADO (Saldo insuficiente de ${conta.titular}).`);
    client.publish(topicoResposta, 'RECUSADO');
  }
});