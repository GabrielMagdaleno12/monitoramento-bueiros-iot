# Casos de teste das regras de negócio

Estes são os casos de teste citados no artigo (seções 3.9 e 4.6). O script `windows-sem-docker/broker/testar-regras.js` executa todos automaticamente: publica leituras no tópico `bueiros/{id}/nivel` (o único do sistema), força a previsão de chuva pelos botões do Node-RED e consulta o estado calculado em `GET /estado/{id}`, um endpoint do próprio fluxo que expõe o último estado de cada bueiro (o estado não trafega pelo MQTT).

## Como executar

Com a pilha ligada (broker, Node-RED com o fluxo importado):

```powershell
cd windows-sem-docker/broker
npm install
node testar-regras.js 50                           # altura 50 cm, broker e Node-RED em 127.0.0.1
node testar-regras.js 50 broker.hivemq.com 127.0.0.1   # modo nuvem (broker público, Node-RED neste PC)
```

A altura (50) deve ser a mesma do fluxo (`BUEIRO_ALTURA_CM`). O teste de offline espera mais de 60 s sem leituras, então o script leva cerca de 2 minutos no total.

## Casos

Altura do bueiro: 50 cm. Distância = altura × (1 − nível%).

| # | Caso | Entrada | Resultado esperado |
|---|---|---|---|
| 1 | Nível baixo | 20 % (40 cm) | `normal` |
| 2 | Nível médio | 60 % (20 cm) | `atencao` |
| 3 | Nível alto | 83,3 % (8,4 cm) | `critico` |
| 4 | Limite de 40 % | 40 % (30 cm) | `atencao` |
| 5 | Limite de 80 % | 80 % (10 cm) | `critico` |
| 6 | Subida rápida | 10 %, depois 30 % em menos de 5 min | 1ª leitura `normal`; 2ª `atencao` (nível 30 % + 1 nível pela subida de 20 p.p.) |
| 7 | Distância acima da faixa do sensor | 500 cm | leitura descartada |
| 8 | Distância abaixo da faixa do sensor | 1 cm | leitura descartada |
| 9 | Distância maior que a altura | 100 cm | nível 0 %, `normal` |
| 10 | Chuva forte + nível baixo | previsão 90 % / 5 mm, nível 20 % | `atencao` |
| 11 | Chuva forte + nível médio | previsão 90 % / 5 mm, nível 60 % | `critico` |
| 12 | Dispositivo sem leituras | nenhuma leitura por mais de 60 s | dispositivo `offline` registrado |

Além dos casos, o script envia 20 leituras e mede a **latência** entre o horário da leitura (`ts`) e a classificação do estado pelo Node-RED (meta do projeto: menos de 2 s). Para medir a latência de ponta a ponta com o broker público: `node medir-latencia-nuvem.js`.
