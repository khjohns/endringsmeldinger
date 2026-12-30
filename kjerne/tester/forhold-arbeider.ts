import { parentPort, workerData } from 'node:worker_threads';
import { proevForholdskjedene } from './motmodellen.ts';

parentPort!.postMessage(proevForholdskjedene(workerData));
