// taxiSim.js – emits one JSON line per tick over TCP
import net from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import 'dotenv/config';

const host = process.env.TCP_HOST || '127.0.0.1';
const port = +(process.env.TCP_PORT || 7000);
const tick = +(process.env.TICK_MS || 1000);

const vehicleId = process.argv[2] || 'TX-0001';

function jitter(x, j) { return x + (Math.random() * 2 - 1) * j; }

function nextState(s) {
  // random walk near melbourne cbd
  s.lat += (Math.random() - 0.5) * 0.0005;
  s.lon += (Math.random() - 0.5) * 0.0005;
  s.speed = Math.max(0, jitter(s.speed, 2));
  s.battery = Math.max(0, s.battery - Math.random() * 0.2);
  let event = 'TELEMETRY';
  if (Math.random() < 0.001) event = 'CRASH';
  else if (s.battery < 15 && Math.random() < 0.2) event = 'BATTERY_LOW';
  return { ...s, event };
}

async function main() {
  const sock = net.createConnection({ host, port });
  await new Promise((res, rej) => {
    sock.once('connect', res);
    sock.once('error', rej);
  });
  console.log(`connected → ${host}:${port} as ${vehicleId}`);

  let state = {
    vehicleId,
    ts: Date.now(),
    lat: +(process.env.CITY_CENTER_LAT || -37.8136),
    lon: +(process.env.CITY_CENTER_LON || 144.9631),
    speed: 30 + Math.random() * 10,
    battery: 100,
    status: 'AVAILABLE'
  };

  while (true) {
    state.ts = Date.now();
    const payload = nextState(state);
    sock.write(JSON.stringify(payload) + '\n'); 
    await sleep(tick);
  }
}

main().catch(e => { console.error('sim error:', e.message); process.exit(1); });