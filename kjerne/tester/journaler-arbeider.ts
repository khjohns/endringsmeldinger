import { parentPort, workerData } from 'node:worker_threads';
import { kjoeringene } from './journalsett.ts';

const alle = kjoeringene();
const svar = [];
for (const id of workerData as string[]) {
  svar.push({ id, forloep: await alle.get(id)!() });
}
parentPort!.postMessage(svar);
