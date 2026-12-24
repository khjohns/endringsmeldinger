/**
 * Del 2: alle korte forløp til kjernen, med hver mulig rekkefølge å legge dem til i. Skrevet i formatet til `brevsett.json`, som sett A.
 * Trekk er ikke med: Et trekk kan ikke legges til i kjernen (`UGYLDIG_FORM`), bare sendes fra løsningen.
 *   KILDER=<mappa> node korte.ts <lengde> <vederlag|frist> <ut.json>
 */
import { writeFileSync } from 'node:fs';
import { type Brev, forloepene } from './oversett.ts';
const [lengde, spor, ut] = [Number(process.argv[2]), process.argv[3] as 'vederlag' | 'frist', process.argv[4]!];
const rekkene = (b: Brev[], ferdig: string[] = []): string[][] =>
  ferdig.length === b.length ? [ferdig] : b.filter((x) => !ferdig.includes(x.navn) && (!x.gjelder || x.gjelder === 'start' || ferdig.includes(x.gjelder))).flatMap((x) => rekkene(b, [...ferdig, x.navn]));
const alle: object[] = [];
for (const brev of forloepene(lengde, spor)) {
  if (brev.some((b) => b.art === 'trekk') || (spor === 'frist' && !brev.some((b) => b.art === 'krav'))) continue;
  const sendt = brev.map((b) => b.navn).join();
  const rekker = rekkene(brev).sort((a, b) => Number(b.join() === sendt) - Number(a.join() === sendt));
  if (rekker.length > 1) alle.push({ id: `A${alle.length + 1}`, sett: 'A', brev, rekker });
}
writeFileSync(ut, JSON.stringify(alle));
console.log(alle.length, 'forløp', alle.reduce((n: number, f: any) => n + f.rekker.length, 0), 'rekkefølger');
