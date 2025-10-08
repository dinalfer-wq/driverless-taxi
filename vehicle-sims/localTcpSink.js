// localTcpSink.js – prints each JSON line it receives
import net from 'node:net';
import 'dotenv/config';

const port = +(process.env.TCP_PORT || 7100);
const server = net.createServer(sock => {
  console.log('client connected');
  let buf = '';
  sock.on('data', chunk => {
    buf += chunk.toString('utf8');
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx); buf = buf.slice(idx + 1);
      try {
        const obj = JSON.parse(line);
        console.log(`[${obj.vehicleId}] ${obj.event} @ ${new Date(obj.ts).toISOString()} lat=${obj.lat.toFixed(5)} lon=${obj.lon.toFixed(5)} spd=${obj.speed.toFixed(1)} bat=${obj.battery.toFixed(1)}`);
      } catch (e) {
        console.warn('bad json line:', line);
      }
    }
  });
  sock.on('close', () => console.log('client disconnected'));
});
server.listen(port, () => console.log(`tcp sink listening on :${port}`));