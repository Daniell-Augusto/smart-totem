# Smart Totem: Um Protótipo Funcional de Autoatendimento Multimodal com Reconhecimento de Gestos, Inteligência Artificial e IoT

[![License](https://img.shields.io/badge/Licença-Acadêmica-blue?style=flat)](#)
[![Status](https://img.shields.io/badge/Status-Concluído-green?style=flat)](#)

Este artigo apresenta o desenvolvimento do Smart Totem, um protótipo funcional (MVP) de autoatendimento multimodal que combina reconhecimento de gestos, inteligência artificial e Internet das Coisas. Os clientes navegam por um menu de 33 produtos e montam seus pedidos por meio de gestos capturados por uma webcam (TensorFlow.js Handpose e Fingerpose) ou por toque. Um módulo de recomendação baseado em regras, construído a partir de uma análise de coocorrência de um histórico de pedidos, sugere combinações e complementos por meio de cartões de notificação. O pagamento é realizado com um cartão RFID, simulado em Wokwi onde a leitura é trocada via MQTT com um servidor Node.js que valida o cartão e o saldo. No escopo do projeto, o sistema utiliza dados simulados e não possui persistência, com foco na interface e na interação do usuário. Os testes funcionais abrangeram todo o fluxo de pedidos, incluindo aprovação e recusa de pagamento e cancelamento. Uma avaliação de usabilidade baseada nas dez heurísticas de Nielsen resultou em uma pontuação média de 3,3 em 5, com os melhores resultados em visibilidade do status do sistema, consistência e controle do usuário, e os piores voltados a ajuda ao usuário. Os resultados indicam que a combinação de gestos, IA e IoT é viável para pedidos de autoatendimento e a suas evoluções focadas na experiência do usuário e de maneira técnica.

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

## Contato

**Daniel Augusto Pereira de Prado**  
| Estudante
| Bacharelado em Sistemas de Informação 
| Instituto Federal do Sudeste de Minas Gerais (IF Sudeste MG) *Campus Manhuaçu*

[![GitHub](https://img.shields.io/badge/GitHub-daniell--augusto-181717?style=flat&logo=github&logoColor=white)](https://github.com/daniell-augusto)