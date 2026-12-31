import { parentPort, workerData } from 'node:worker_threads';
import { proevVederlagsbrevene } from './motmodellen.ts';

parentPort!.postMessage(proevVederlagsbrevene(workerData));
