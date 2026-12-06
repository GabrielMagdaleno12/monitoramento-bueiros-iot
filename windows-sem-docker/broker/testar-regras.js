// testar-regras.js - executa os casos de teste das regras de negocio (artigo, secoes 3.9 e 4.6)
//
// Publica leituras em bueiros/{id}/nivel (unico topico do sistema), forca a previsao de chuva pelos botoes
// do Node-RED e consulta o estado calculado em GET /estado/{id} (endpoint do proprio fluxo; o estado nao
// trafega pelo MQTT). Mede a latencia (leitura -> estado classificado) e testa o aviso de offline
// (nenhuma leitura por mais de 60 s).
//
// Uso (com a pilha ligada):
//   node testar-regras.js [altura_do_bueiro_cm] [host_do_broker] [host_do_node_red]
//   ex.: node testar-regras.js 50 127.0.0.1 127.0.0.1
//   ex. (modo nuvem): node testar-regras.js 50 broker.hivemq.com 127.0.0.1
// A altura precisa ser a mesma do fluxo (BUEIRO_ALTURA_CM; padrao do repositorio: 50).
const mqtt = require('mqtt');
const http = require('http');
const ALT = Number(process.argv[2] || 50);
const BROKER = process.argv[3] || '127.0.0.1';
const NR = process.argv[4] || '127.0.0.1';
const c = mqtt.connect('mqtt://' + BROKER + ':1883');
const wait = ms => new Promise(r => setTimeout(r, ms));
const req = (method, path) => new Promise(res => {
  const q = http.request({ host: NR, port: 1880, path, method }, r => {
    let b = ''; r.on('data', x => b += x); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { res(null); } });
  });
  q.on('error', () => res(null)); q.end();
});
const inject = id => req('POST', '/inject/' + id);
const estado = id => req('GET', '/estado/' + id);
const dist = pct => Math.round(ALT * (1 - pct / 100) * 10) / 10;   // distancia que produz esse nivel
let seq = 0;
const tsUnico = () => new Date(Date.now() + (seq++ % 1000) / 1000).toISOString();   // ts distinto a cada leitura

async function caso(id, d, esperado, rotulo) {
  const ts = tsUnico();
  c.publish('bueiros/' + id + '/nivel', JSON.stringify({ id, distancia_cm: d, ts }));
  let r = null;
  for (let i = 0; i < 40 && !r; i++) {
    await wait(50);
    const e = await estado(id);
    if (e && e.ts === ts) r = e;             // estado calculado para ESTA leitura
  }
  const obtido = r ? r.estado : 'descartada';
  const ok = obtido === esperado;
  console.log((ok ? 'OK    ' : 'FALHOU') + '  ' + rotulo.padEnd(38) + ' dist ' + String(d).padStart(6) + ' cm  esperado ' + esperado.padEnd(10) + ' obtido ' + obtido);
  return { ok, ms: r ? r.latencia_ms : null };
}

c.on('connect', async () => {
  const res = [];
  console.log('Altura do bueiro: ' + ALT + ' cm | broker: ' + BROKER + ' | Node-RED: ' + NR + '\n');
  if (!(await estado('teste_ping'))) { console.log('Node-RED nao respondeu em ' + NR + ':1880. Ligue a pilha e importe o fluxo atual.'); process.exit(2); }
  await inject('inj_seca'); await wait(1200);
  res.push(await caso('t_normal', dist(20), 'normal', 'Nivel baixo (20%)'));
  res.push(await caso('t_atencao', dist(60), 'atencao', 'Nivel medio (60%)'));
  res.push(await caso('t_critico', dist(83.3), 'critico', 'Nivel alto (83,3%)'));
  res.push(await caso('t_lim40', dist(40), 'atencao', 'Limite de 40%'));
  res.push(await caso('t_lim80', dist(80), 'critico', 'Limite de 80%'));
  res.push(await caso('t_subida', dist(10), 'normal', 'Subida rapida: leitura 1 (10%)'));
  res.push(await caso('t_subida', dist(30), 'atencao', 'Subida rapida: leitura 2 (30%)'));
  res.push(await caso('t_fora1', 500, 'descartada', 'Distancia acima da faixa do sensor'));
  res.push(await caso('t_fora2', 1, 'descartada', 'Distancia abaixo da faixa do sensor'));
  res.push(await caso('t_fora3', ALT + 50, 'normal', 'Distancia maior que a altura (bueiro vazio)'));
  await inject('inj_forte'); await wait(1200);
  res.push(await caso('t_chuva_normal', dist(20), 'atencao', 'Chuva forte + nivel baixo'));
  res.push(await caso('t_chuva_atencao', dist(60), 'critico', 'Chuva forte + nivel medio'));
  await inject('inj_seca'); await wait(800);

  const lat = [];
  for (let i = 0; i < 20; i++) { const r = await caso('t_lat' + i, dist(60), 'atencao', 'Latencia ' + (i + 1) + '/20'); if (r.ms != null) lat.push(r.ms); }

  // dispositivo offline: uma leitura e depois silencio; o Node-RED verifica a cada 15 s e marca offline apos 60 s sem leituras
  console.log('\nTeste de offline: aguardando mais de 60 s sem leituras de t_off (pode levar ate ~80 s)...');
  const ts0 = tsUnico();
  c.publish('bueiros/t_off/nivel', JSON.stringify({ id: 't_off', distancia_cm: dist(20), ts: ts0 }));
  let off = false;
  for (let i = 0; i < 50 && !off; i++) { await wait(2000); const e = await estado('t_off'); off = !!(e && e.dispositivo === 'offline'); }
  console.log((off ? 'OK    ' : 'FALHOU') + '  Dispositivo sem leituras por mais de 60 s -> offline');
  res.push({ ok: off });

  lat.sort((a, b) => a - b);
  const media = lat.reduce((a, b) => a + b, 0) / (lat.length || 1);
  const falhas = res.filter(r => !r.ok).length;
  console.log('\nLatencia (leitura -> estado classificado) em ' + lat.length + ' leituras: min ' + lat[0] + ' ms, mediana ' + lat[Math.floor(lat.length / 2)] + ' ms, media ' + media.toFixed(1) + ' ms, max ' + lat[lat.length - 1] + ' ms');
  console.log(falhas === 0 ? '\nTODOS OS CASOS PASSARAM' : '\n' + falhas + ' CASO(S) FALHARAM');
  process.exit(falhas ? 1 : 0);
});
