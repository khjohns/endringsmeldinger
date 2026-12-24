// Fasiten kjørt mot modellen.   node hele.ts
import { FASIT } from './fasit.ts';
import { sak } from './saken.ts';
import type { Sak } from './utsagn.ts';

const ord = (x: unknown) => JSON.stringify(x);
const kort = (x: Sak) => {
  const k = (y: Sak['frist']) => (y === null || typeof y === 'string' ? y : [y.versjon, y.svar, y.enige]);
  return [x.forholdet, k(x.vederlag), x.aapen, ...(x.frist ? [k(x.frist)] : [])];
};
const felt = (y: Sak['frist']) => (y && typeof y === 'object' ? y : null);
let feil = 0;
for (const r of FASIT) for (const brev of [r.brev, [...r.brev].reverse()]) {
  const x = sak(brev), fikk = [kort(x), r.virkning && [felt(x.vederlag)?.avklart ?? null, felt(x.vederlag)?.sum ?? null, felt(x.frist)?.iFristen ?? null]];
  if (ord(fikk) !== ord([r.venter, r.virkning])) { feil++; console.log(`FEIL: rad ${r.nr} ${r.navn}: venter ${ord([r.venter, r.virkning])}, fikk ${ord(fikk)}`); }
}
console.log(`fasiten: ${FASIT.length} forløp i to rekkefølger, ${feil} med et annet svar`);
if (feil) process.exitCode = 1;
