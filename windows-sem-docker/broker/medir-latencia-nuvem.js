// medir-latencia-nuvem.js - latencia ponta a ponta no modo nuvem (HiveMQ publico -> Node-RED)
// Publica 20 leituras em bueiros/latnuvem/nivel e, apos cada uma, consulta GET /estado/latnuvem no Node-RED
// ate aparecer o estado calculado para aquela leitura. Uso: node medir-latencia-nuvem.js [host_do_node_red]
const mqtt = require('mqtt');
const http = require('http');
const NR = process.argv[2] || '127.0.0.1';
const c = mqtt.connect('mqtt://broker.hivemq.com:1883', { clientId: 'lat-nuvem-' + Math.random().toString(16).slice(2, 8) });
const id = 'latnuvem'; const lat = [];
const wait = ms => new Promise(r => setTimeout(r, ms));
const estado = () => new Promise(res => { http.get({ host: NR, port: 1880, path: '/estado/' + id }, r => { let b = ''; r.on('data', x => b += x); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { res(null); } }); }).on('error', () => res(null)); });
c.on('connect', async () => {
  for (let n = 0; n < 20; n++) {
    const ts = new Date().toISOString(); const t0 = Date.now();
    c.publish('bueiros/' + id + '/nivel', JSON.stringify({ id, distancia_cm: 20 + n, ts }), { qos: 1 });
    let e = null; for (let i = 0; i < 100 && !(e && e.ts === ts); i++) { await wait(30); e = await estado(); }
    if (e && e.ts === ts) lat.push(e.latencia_ms); await wait(600);
  }
  lat.sort((a, b) => a - b); const m = lat.reduce((a, b) => a + b, 0) / (lat.length || 1);
  console.log('n', lat.length, 'min', lat[0], 'mediana', lat[Math.floor(lat.length / 2)], 'media', m.toFixed(0), 'max', lat[lat.length - 1], JSON.stringify(lat));
  process.exit(0);
});
setTimeout(() => { console.log('timeout; parcial', JSON.stringify(lat)); process.exit(1); }, 90000);
