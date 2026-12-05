# Simulação de Pagamento por Aproximação (RFID + ESP32 + MQTT + Node.js)

Este projeto simula um sistema de pagamento *contactless* (maquininha de cartão) utilizando um microcontrolador **ESP32** com módulo leitor **RFID RC522** (simulado no Wokwi) integrado via protocolo **MQTT** a um servidor de validação em **Node.js**.

## Arquitetura do Sistema

1. **Maquininha (ESP32 + RC522):** Realiza a leitura do UID do cartão aproximado e publica o código no tópico MQTT `maquininha/pagamento/meuprojeto`.
2. **Broker MQTT (`https://hivemq.com`):** Intermedia a troca de mensagens em tempo real entre o hardware e o backend.
3. **Processador de Pagamentos (Node.js):** Recebe o UID, consulta o cadastro e o saldo disponível, e publica o status (`APROVADO` ou `RECUSADO`) no tópico `maquininha/resposta/meuprojeto`.
4. **Retorno na Maquininha:** O ESP32 recebe a resposta da operadora e exibe o resultado da transação no Monitor Serial.

## 1. Configuração do Hardware (Wokwi)

### Mapeamento de Pinos (ESP32 ↔ MFRC522)

| Pino RFID (RC522) | Pino ESP32 | Função SPI |
| :--- | :--- | :--- |
| **3.3V** | **3V3** | Alimentação (3.3V) |
| **RST** | **GPIO 22** | Reset |
| **GND** | **GND** | Terra |
| **MISO** | **GPIO 19** | Master In Slave Out |
| **MOSI** | **GPIO 23** | Master Out Slave In |
| **SCK** | **GPIO 18** | Serial Clock |
| **SDA (SS)** | **GPIO 5** | Slave Select |

### Bibliotecas Utilizadas no Wokwi
No gerenciador de bibliotecas (*Library Manager*) do Wokwi, adicione:
* `MFRC522` (por GithubCommunity)
* `PubSubClient` (por Nick O'Leary)

### Código do ESP32 (`sketch.ino`)

O código que foi desenvolvido pode ser acessado em [pagamento.js](./js/pagamento.js).

## 2. Configuração do Backend (Node.js)

### Pré-requisitos
* [Node.js](https://nodejs.org) instalado na máquina.

### Instalação das Dependências
No terminal, acesse a pasta do script (`js/`) e instale a biblioteca cliente MQTT:

```bash
npm init -y
npm install mqtt
```

### Código do Servidor

O código que foi desenvolvido pode ser acessado em [pagamento.js](./js/pagamento.js).


## 3. Como Executar o Projeto

1. **Inicie o servidor Node.js:** No terminal, dentro da pasta `js/`, execute:
   ```bash
   node pagamento.js
   ```
2. **Inicie a simulação no Wokwi:** Clique no botão **Start the simulation** (Play).
3. **Simule o pagamento:** Clique sobre o módulo azul **MFRC522** no circuito e selecione **Simulate tap** para aproximar o cartão.
4. **Acompanhe o resultado:** O processamento e o novo saldo aparecerão no terminal do Node.js, enquanto o status da aprovação será exibido no Monitor Serial do ESP32.
