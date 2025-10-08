// runMany.js – spawn N simulators as child processes
import { fork } from 'node:child_process';

const N = +(process.argv[2] || 5);
for (let i = 0; i < N; i++) {
  const id = `TX-${String(i + 1).padStart(4, '0')}`;
  const p = fork('./taxiSim.js', [id], { stdio: 'inherit' });
  p.on('exit', c => console.log(id, 'exited with code', c));
}