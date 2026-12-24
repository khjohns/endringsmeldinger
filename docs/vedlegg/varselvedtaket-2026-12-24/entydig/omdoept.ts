// Verdiene på et oppgjør kan være hva som helst som kan sammenlignes: Byttes hvert beløp mot et navn, er svarene de samme med navnene byttet (#3462).
//   node omdoept.ts [lengde]
import { forloepene, SETT } from './forloep.ts';
import { somUtsagn } from './modellen.ts';
import { gyldige, kravet, posten, stryk } from './saken.ts';
import type { Oppgjoer, Utsagn } from './utsagn.ts';

const navn = (x: unknown) => (typeof x === 'number' && x !== 0 ? (`oppgjør ${x}` as Oppgjoer) : (x as Oppgjoer));
const omdoept = (u: Utsagn): Utsagn => (u.hva === 'svarer' ? { ...u, svar: navn(u.svar) } : u.hva === 'krever' ? { ...u, poster: u.poster.map((p) => ({ ...p, krevd: navn(p.krevd) })) } : u);
const svarene = (s: Utsagn[], bytt: (x: unknown) => unknown) => {
  const k = kravet(s, 'vederlag');
  return JSON.stringify(k && typeof k === 'object' ? k.poster.map((p) => { const x = posten(s, k.versjon, p); return [k.versjon, p.id, x.innsigelser, bytt(x.enigeHvisITide), bytt(x.avklart), x.oppgitt.map(bytt).sort()]; }) : k);
};
let antall = 0, feil = 0;
for (const sett of SETT) for (const { navn: n, f } of forloepene(sett, +(process.argv[2] ?? 3))) {
  antall++;
  const s = stryk(gyldige(somUtsagn(f)));
  if (svarene(s, navn) !== svarene(s.map(omdoept), (x) => x) && feil++ < 5) console.log(`  ${sett.navn}: ${n}`);
}
console.log(`${antall} forløp med navn i stedet for beløp, ${feil} med et annet svar`);
if (feil) process.exitCode = 1;
