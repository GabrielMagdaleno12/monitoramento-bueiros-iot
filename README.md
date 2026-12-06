# Monitoramento Inteligente de Bueiros via IoT

Sistema que mede o nível de água de um bueiro com um **ESP32 + sensor ultrassônico HC-SR04**, envia os dados por **MQTT**, aplica regras de risco (incluindo **previsão de chuva do OpenWeatherMap**) no **Node-RED**, guarda o histórico no **InfluxDB** e mostra tudo em um dashboard **Grafana**.

Projeto acadêmico — Universidade Presbiteriana Mackenzie.

## Motivação: ODS 11, meta 11.5

O projeto responde ao **Objetivo de Desenvolvimento Sustentável 11 (Cidades e Comunidades Sustentáveis)**, em especial à **meta 11.5**: reduzir o número de mortes e de pessoas afetadas por desastres, inclusive os relacionados à água, e as perdas econômicas que eles causam, protegendo sobretudo as pessoas em situação de vulnerabilidade.

Nas cidades brasileiras, alagamentos e enchentes estão entre os desastres mais frequentes, e bueiros obstruídos ou sobrecarregados agravam o problema. Medir o nível de água no bueiro e cruzá-lo com a previsão de chuva permite **avisar antes** que a rede de drenagem transborde, e o dashboard mostra ao gestor, bueiro a bueiro, onde há risco (`normal`, `atenção` ou `crítico`) e como o risco evolui no tempo. O artigo em [docs/Artigo_Monitoramento_Bueiros_IoT.docx](docs/Artigo_Monitoramento_Bueiros_IoT.docx) detalha a motivação, a arquitetura e os testes.

```mermaid
flowchart LR
  ESP[ESP32 + HC-SR04] -- "MQTT bueiros/ID/nivel" --> MQ[(Broker MQTT)]
  MQ --> NR[Node-RED<br/>regras de risco e status]
  OW[OpenWeatherMap<br/>a cada 10 min] --> NR
  NR --> DB[(InfluxDB)]
  DB --> GF[Grafana<br/>dashboard]
```

> **Quer só ver funcionando, sem o ESP32?** Siga os passos 1 a 5. O ESP32 (passo 6) é opcional: um simulador publica as leituras no lugar dele.

---

## Como fica funcionando

Protótipo montado (ESP32 + HC-SR04) e diagrama de ligação:

<p align="center"><img src="docs/imagens/dispositivo-montado.jpg" alt="Protótipo montado" height="360"> &nbsp; <img src="docs/imagens/diagrama-ligacao.png" alt="Diagrama de ligação" height="360"></p>

Dashboard do Grafana nos três estados de risco (**normal**, **atenção** e **crítico**), obtidos aproximando um objeto do sensor:

![Grafana - normal](docs/imagens/grafana-normal.png)
![Grafana - atenção](docs/imagens/grafana-atencao.png)
![Grafana - crítico](docs/imagens/grafana-critico.png)

## Vídeo de demonstração

> Link do vídeo no YouTube: https://youtu.be/jjVYw8rkyIc

## Topologia em nuvem (atende ao enunciado)

**Este é o caminho principal do projeto:** broker MQTT (HiveMQ), Node-RED (PC), InfluxDB Cloud e Grafana Cloud em servidores distintos, com FQDN e IP de cada um. Veja [docs/modo-nuvem.md](docs/modo-nuvem.md) (fluxo `node-red/flows-nuvem.json`). A pilha local abaixo é uma alternativa para rodar tudo offline, no próprio computador.

## Sumário
1. [O que você precisa](#1-o-que-você-precisa)
2. [Baixar o projeto](#2-baixar-o-projeto)
3. [Subir a pilha (nuvem, ou local A / B)](#3-subir-a-pilha-modo-nuvem-ou-local)
4. [Abrir as telas](#4-abrir-as-telas)
5. [Testar sem hardware (simulador)](#5-testar-sem-hardware-simulador)
6. [Montar e gravar o ESP32](#6-montar-e-gravar-o-esp32-opcional)
7. [Ligar a previsão de chuva (OpenWeatherMap)](#7-ligar-a-previsão-de-chuva-openweathermap)
8. [Como saber se está tudo certo](#8-como-saber-se-está-tudo-certo)
9. [Regras de negócio](#regras-de-negócio)
10. [Estrutura do repositório](#estrutura-do-repositório)
11. [Problemas comuns](#problemas-comuns)

---

## 1. O que você precisa

| Item | Para quê | Obrigatório? |
|---|---|---|
| Computador com **Windows 10/11**, Linux ou macOS | roda a pilha de software | sim |
| **Git** — https://git-scm.com/downloads | baixar o projeto | sim |
| Contas grátis no **InfluxDB Cloud** (https://cloud2.influxdata.com/signup) e no **Grafana Cloud** (https://grafana.com) | banco e dashboard em nuvem (**modo nuvem**, o principal) | sim, no modo nuvem |
| **Node.js 18+** — https://nodejs.org | roda o Node-RED no modo nuvem e a **Opção B** (Windows sem Docker) | sim |
| **Docker Desktop** — https://www.docker.com/products/docker-desktop | **Opção A** (pilha local, 1 comando) | só na pilha local |
| Conta grátis no **OpenWeatherMap** — https://openweathermap.org/api | previsão de chuva real | opcional (sem ela a previsão é simulada) |
| **ESP32** + **HC-SR04** + jumpers + cabo USB | medir o nível de verdade | opcional |
| **Arduino IDE 1.8.19 ou 2.x** — https://www.arduino.cc/en/software | gravar o ESP32 | só com o ESP32 |

## 2. Baixar o projeto

Abra o terminal (PowerShell no Windows) e rode:

```powershell
git clone https://github.com/GabrielMagdaleno12/monitoramento-bueiros-iot.git
cd monitoramento-bueiros-iot
```

## 3. Subir a pilha (modo nuvem, ou local A / B)

### Modo nuvem — principal (é o que o projeto usa)

Broker MQTT **HiveMQ público**, **Node-RED** no seu PC, **InfluxDB Cloud** e **Grafana Cloud**. Resumo (o passo a passo completo, com FQDN e IP de cada elemento, está em [docs/modo-nuvem.md](docs/modo-nuvem.md)):

1. No **InfluxDB Cloud**, crie um bucket `bueiros` e um API token com leitura e escrita nele.
2. No PC: `npm install -g node-red node-red-contrib-influxdb` e depois `node-red`. Abra http://localhost:1880, importe `node-red/flows-nuvem.json`, cole o **token** no nó de configuração *InfluxDB* (confira URL e organização) e clique em **Deploy**.
3. No **Grafana Cloud**, crie o data source InfluxDB (linguagem **Flux**, mesma URL, organização, bucket e token) e importe `grafana/bueiros-dashboard-cloud.json`.
4. O ESP32 (ou o simulador do passo 5) publica em `broker.hivemq.com:1883`. O token do InfluxDB **nunca** vai para o repositório.

### Alternativa local (tudo no seu computador, sem nuvem)

### Opção A — Docker (1 comando)

1. Abra o **Docker Desktop** e espere aparecer "Engine running".
2. Crie o arquivo de configuração a partir do modelo:
   ```powershell
   Copy-Item .env.example .env
   ```
   (Linux/macOS: `cp .env.example .env`). Pode deixar os valores como estão.
3. Suba tudo:
   ```powershell
   docker compose up -d --build
   ```
   Na primeira vez baixa as imagens (alguns minutos). Para conferir: `docker compose ps` — os 5 serviços devem estar `running`.
4. Para desligar: `docker compose down` (os dados ficam guardados; `docker compose down -v` apaga tudo).

### Opção B — Windows sem Docker

Precisa do **Node.js 18+** instalado. No PowerShell, dentro da pasta do projeto:

```powershell
cd windows-sem-docker
powershell -ExecutionPolicy Bypass -File .\INSTALAR.ps1     # uma única vez (baixa ~250 MB)
powershell -ExecutionPolicy Bypass -File .\INICIAR.ps1      # liga tudo (use sempre que ligar o PC)
```

O `INSTALAR.ps1` baixa e configura sozinho: broker MQTT (Aedes), Node-RED, InfluxDB 2.7 e Grafana 11.3. Detalhes e instalação manual em [docs/windows-sem-docker.md](docs/windows-sem-docker.md).

## 4. Abrir as telas

**Modo nuvem (principal):**

| O que é | Endereço | Login |
|---|---|---|
| **Grafana Cloud** — dashboard final | https://silvercondor2940.grafana.net/d/bueiros-monitoramento | conta do grupo no Grafana Cloud (ou o link compartilhado) |
| **InfluxDB Cloud** — banco de dados | https://us-east-1-1.aws.cloud2.influxdata.com | conta do grupo no InfluxDB Cloud |
| **Node-RED** — fluxo e regras (no PC do grupo) | http://localhost:1880 | não precisa |
| **Broker HiveMQ** — mensagens chegando | `broker.hivemq.com:1883`; para ver no navegador: https://www.hivemq.com/demos/websocket-client/ (conecte e assine `bueiros/#`) | não precisa |

**Pilha local (Opções A e B):**

| O que é | Endereço | Login |
|---|---|---|
| **Grafana** — dashboard final | http://localhost:3000/d/bueiros-monitoramento | não precisa |
| **Monitor MQTT** — mensagens chegando no broker | http://localhost:8085 | não precisa |
| **Node-RED** — fluxo e regras | http://localhost:1880 | não precisa |
| **InfluxDB** — banco de dados | http://localhost:8086 | usuário `bueiros` e a senha do `.env` (Opção A: `bueiros-senha-123`) |

## 5. Testar sem hardware (simulador)

Com a pilha no ar e o **Grafana** aberto, rode o simulador. **No modo nuvem**, aponte-o para o broker público: `cd windows-sem-docker/broker`, `npm install` e `node simular.js broker.hivemq.com` (o bueiro é `simulado01`). Ele faz o papel do ESP32 e simula a água subindo e descendo (bueiro de 50 cm):

**Opção A (Docker)**
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\simular.ps1
```
(Linux/macOS: `sh scripts/simular.sh`)

**Opção B (Windows sem Docker)**
```powershell
cd windows-sem-docker\broker
node simular.js
```

Você verá `publicado: {...}` a cada 5 s. Em até 10 s o Grafana mostra o bueiro `simulado01` passando por **Normal → Atenção → Crítico → Atenção → Normal**.

Para escolher as distâncias: `.\scripts\simular.ps1 -Distancias 45,25,8` (Docker) ou `node simular.js 127.0.0.1 45 25 8` (Opção B).

| Distância do sensor à água | Nível | Estado |
|---|---|---|
| 45 cm | 10 % | normal |
| 25 cm | 50 % | atenção |
| 8 cm | 84 % | crítico |

## 6. Montar e gravar o ESP32 (opcional)

Guia completo com tabela de ligação, bibliotecas e solução de erros: [docs/esp32.md](docs/esp32.md). Resumo:

1. **Ligações:** HC-SR04 `VCC` → 5V (VIN) · `GND` → GND · `TRIG` → GPIO 5 · `ECHO` → GPIO 18.
2. Abra `firmware/bueiro_iot/bueiro_iot.ino` no Arduino IDE.
3. Edite `firmware/bueiro_iot/config.h`: nome e senha do **Wi-Fi** e `MQTT_HOST`. **No modo nuvem:** `broker.hivemq.com` (porta 1883), sem precisar de firewall nem de mesma rede. **Na pilha local:** o **IP do computador** que roda a pilha (veja com `ipconfig`); o ESP32 e o computador precisam estar na mesma rede.
4. Instale a placa **esp32 (Espressif)** e a biblioteca **PubSubClient**, escolha *ESP32 Dev Module* e a porta COM, e clique em **Upload** (se travar em "Connecting...", segure o botão **BOOT**).
5. Abra o **Serial Monitor** em **115200** baud: deve aparecer `Wi-Fi OK`, `Conectando ao broker ... OK` e uma linha `[bueiros/bueiro01/nivel] {...}` a cada 10 s.
6. **Só na pilha local:** libere a porta **1883** no firewall do Windows (PowerShell **como administrador**):
   ```powershell
   New-NetFirewallRule -DisplayName "MQTT bueiros 1883" -Direction Inbound -Protocol TCP -LocalPort 1883 -Action Allow -Profile Private
   ```

## 7. Ligar a previsão de chuva (OpenWeatherMap)

Sem chave, o fluxo usa uma previsão **simulada** (20 % de chuva) para tudo funcionar. Para a previsão real:

1. Crie uma conta e copie a **API key** em https://home.openweathermap.org/api_keys (a chave leva de alguns minutos a 2 horas para ativar).
2. **Modo nuvem:** antes de rodar `node-red`, defina `$env:OPENWEATHER_KEY="sua_chave"` no PowerShell (sem a chave a previsão é simulada).
   **Opção A (Docker):** abra o arquivo `.env`, preencha `OPENWEATHER_KEY=sua_chave` e rode `docker compose up -d` de novo.
3. **Opção B (Windows sem Docker):** rode
   ```powershell
   cd windows-sem-docker
   powershell -ExecutionPolicy Bypass -File .\DEFINIR-CHAVE.ps1 -Chave "sua_chave"
   ```
   (ou passe `-OpenWeatherKey "sua_chave"` já no `INSTALAR.ps1`). A chave fica em `windows-sem-docker/runtime/openweather.key`, fora do GitHub.
4. No Node-RED, clique no quadrado do nó **A cada 10 min** para consultar agora. O nó *Extrair pop e chuva* passa a mostrar `OpenWeatherMap: X% / Y mm`.

O fluxo consulta a previsão para a região do **Mackenzie, São Paulo** (coordenadas definidas no próprio fluxo). A altura do bueiro é `BUEIRO_ALTURA_CM` (padrão **50 cm**, a altura da bancada do protótipo): no Node-RED, duplo clique na aba **Monitoramento de Bueiros** → ícone **Variáveis de Ambiente**.

Para **demonstrar a regra da chuva** sem esperar o tempo mudar, use no Node-RED os botões **Simular chuva forte (90% / 5 mm)** e **Sem chuva (10% / 0 mm)** (clique no quadrado à esquerda do nó).

## 8. Como saber se está tudo certo

| Onde olhar | O que deve aparecer |
|---|---|
| **Monitor MQTT** (:8085, local) ou o cliente web do HiveMQ (nuvem) | mensagens `bueiros/.../nivel` chegando |
| **Node-RED** (:1880) | nós com "conectado" (verde) e o painel de depuração com *Ponto gravado* (cada leitura com o `estado` calculado) e *Evento do dispositivo* (offline/online) |
| **InfluxDB** (Cloud ou :8086 local) → *Data Explorer* → bucket `bueiros` → `nivel_bueiro` → Submit | tabela com `distancia_cm`, `nivel_cm`, `nivel_pct`, `estado` |
| **Grafana** (Cloud ou :3000 local) | nível ao longo do tempo, status atual, gauge, chuva × nível, histórico de estados, eventos críticos e tabela de últimas leituras |

## Regras de negócio

- **Nível** = altura do bueiro − distância medida; **%** = nível ÷ altura.
- **Estado:** `normal` (< 40 %) · `atenção` (40 % a < 80 %) · `crítico` (≥ 80 %).
- **Chuva:** probabilidade ≥ 70 % **ou** volume ≥ 2,5 mm → sobe **um nível** de risco.
- **Subida rápida:** ≥ 15 pontos percentuais em 5 min → sobe **um nível**.
- **Previsão antiga** (mais de 1 h) é ignorada. **Leitura inválida** (fora de 2–400 cm) é descartada; distância maior que a altura do bueiro vale nível 0 % (bueiro vazio). O dispositivo é considerado **offline** quando fica **mais de 60 s sem enviar leituras** (o Node-RED verifica a cada 15 s e registra o evento, e também o retorno).
- O sistema usa **um único tópico MQTT**, `bueiros/{id}/nivel`. O risco e o estado do dispositivo **não trafegam pelo broker**: são calculados e registrados pelo Node-RED, e o risco fica no campo `estado` do InfluxDB.

Mais detalhes (tópicos, formato JSON, measurements do InfluxDB): [docs/regras-e-dados.md](docs/regras-e-dados.md).

Para repetir os casos de teste das regras (nível, chuva, subida rápida, leituras inválidas, offline e latência) com a pilha ligada: `cd windows-sem-docker/broker`, `npm install` e `node testar-regras.js 50` (50 = altura do bueiro em cm, a mesma do fluxo). A tabela de casos e os resultados esperados estão em [docs/casos-de-teste.md](docs/casos-de-teste.md).

Documentação acadêmica completa do projeto (artigo): [docs/Artigo_Monitoramento_Bueiros_IoT.docx](docs/Artigo_Monitoramento_Bueiros_IoT.docx).

## Estrutura do repositório

```
monitoramento-bueiros-iot/
├── README.md                 <- este guia
├── docker-compose.yml        <- sobe tudo (Opção A)
├── .env.example              <- modelo de configuração (copie para .env)
├── docker/                   <- configuração dos containers (Mosquitto, Node-RED, Grafana)
├── firmware/bueiro_iot/      <- código do ESP32 (.ino + config.h)
├── node-red/                 <- fluxos do Node-RED (importáveis): flows-nuvem.json (principal) e flows.json (local)
├── grafana/                  <- dashboard do Grafana (JSON importável)
├── monitor/                  <- página "Monitor MQTT"
├── scripts/                  <- simulador do ESP32 (Docker)
├── windows-sem-docker/       <- INSTALAR.ps1 / INICIAR.ps1 / broker (Opção B)
└── docs/                     <- guias detalhados
```

## Problemas comuns

Lista completa em [docs/solucao-de-problemas.md](docs/solucao-de-problemas.md). Os mais comuns:

- **Grafana sem dados** → o simulador/ESP32 não está publicando, ou o intervalo no canto superior direito é curto demais (escolha *Last 1 hour*).
- **ESP32 não conecta no MQTT** → `MQTT_HOST` errado (nuvem: `broker.hivemq.com`; local: o IP atual do computador), sem internet, ou, na pilha local, firewall da porta 1883 / redes diferentes.
- **Sempre "normal" / 0 %** → a distância medida é maior que a altura do bueiro (`BUEIRO_ALTURA_CM`, padrão 50 cm); aproxime um objeto do sensor ou aumente a altura.
- **Chuva sempre 20 %** → falta a chave do OpenWeatherMap (passo 7).

## Licença e créditos

Projeto acadêmico. Componentes de terceiros: Mosquitto, Node-RED, InfluxDB, Grafana, Aedes e PubSubClient, cada um com sua licença.
