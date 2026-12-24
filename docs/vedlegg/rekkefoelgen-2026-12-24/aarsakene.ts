/**
 * PRØVE (#3425). Tar bort én mulig årsak om gangen fra de forløpene som avviker i dagens kjerne, og lager
 * nye filer med brevsett. Brev som viser til et brev som er tatt bort, tas også bort.
 *   node aarsakene.ts <brevsett.json> <id-ene som avviker, json> <utmappe>
 * 1: ikke påberopt på nytt etter et godtatt avslag. 2: bare første krav i sporet. 3: bare første svar på det
 * samme kravet eller den samme påberopelsen. T1-T3: like mange tilfeldige brev er tatt bort, til sammenligning.
 * ny: «påberop på nytt» er en ny sak med brevene som hører til den.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Forloep } from './brevsett.ts';
import type { Brev } from './fasit.ts';

const [, , fra, ider, ut] = process.argv as string[];
const avvik = new Set(JSON.parse(readFileSync(ider!, 'utf8')) as string[]);
const alle = (JSON.parse(readFileSync(fra!, 'utf8')) as Forloep[]).filter((f) => avvik.has(f.id));
let froe = 7;
const tilf = () => ((froe = (froe * 1103515245 + 12345) & 0x7fffffff) >>> 8) / (0x7fffffff >>> 8);

const paaNytt = (brev: readonly Brev[], b: Brev) =>
  b.art === 'påberopelse' && brev.some((a) => a.art === 'aksept' && a.spor === 'forhold' && a.dag <= b.dag);
const AARSAK: Record<string, (brev: readonly Brev[], b: Brev) => boolean> = {
  1: paaNytt,
  2: (brev, b) => b.art === 'krav' && brev.some((x) => x.art === 'krav' && x.spor === b.spor && x.dag < b.dag),
  3: (brev, b) => b.art === 'svar' && brev.some((x) => x.art === 'svar' && x.gjelder === b.gjelder && x.dag < b.dag),
};
function uten(f: Forloep, bort: Set<string>, id = f.id): Forloep {
  for (let n = -1; n !== bort.size; ) {
    n = bort.size;
    for (const b of f.brev) if (b.gjelder && bort.has(b.gjelder)) bort.add(b.navn);
  }
  const rekker = f.rekker.map((r) => r.filter((n) => !bort.has(n)));
  const ulike = new Map(rekker.map((r) => [r.join(), r]));
  return { ...f, id, brev: f.brev.filter((b) => !bort.has(b.navn)), rekker: [...ulike.values()] };
}
const medAarsak = (f: Forloep, hvilke: string) =>
  new Set(f.brev.filter((b) => [...hvilke].some((a) => AARSAK[a]!(f.brev, b))).map((b) => b.navn));

function nySak(f: Forloep): Forloep[] {
  const p = f.brev.find((b) => paaNytt(f.brev, b));
  if (!p) return [f];
  const nye = new Set([p.navn]);
  for (const b of f.brev) if ((b.gjelder && nye.has(b.gjelder)) || (['krav', 'påberopelse'].includes(b.art) && b.dag >= p.dag)) nye.add(b.navn);
  const gamle = new Set(f.brev.filter((b) => !nye.has(b.navn)).map((b) => b.navn));
  const til = (n: string) => (n === p.navn ? 'start' : n);
  const ny = uten(f, new Set(gamle), `${f.id}ny`);
  return [
    uten(f, new Set(nye), `${f.id}gammel`),
    {
      ...ny,
      brev: ny.brev.filter((b) => b !== p).map((b) => ({ ...b, gjelder: b.gjelder && til(b.gjelder) })),
      rekker: [...new Map(ny.rekker.map((r) => r.filter((n) => n !== p.navn)).map((r) => [r.join(), r])).values()],
    },
  ];
}

mkdirSync(ut!, { recursive: true });
const skriv = (navn: string, f: Forloep[]) => writeFileSync(`${ut}/${navn}.json`, JSON.stringify(f));
for (const a of ['1', '2', '3', '12', '13', '23', '123']) skriv(a, alle.map((f) => uten(f, medAarsak(f, a))));
for (const a of ['1', '2', '3'])
  skriv(`T${a}`, alle.map((f) => {
    const antall = f.brev.length - uten(f, medAarsak(f, a)).brev.length;
    const bort = new Set<string>();
    while (uten(f, new Set(bort)).brev.length > f.brev.length - antall) bort.add(f.brev[Math.floor(tilf() * f.brev.length)]!.navn);
    return uten(f, bort);
  }));
skriv('ny', alle.flatMap(nySak));
