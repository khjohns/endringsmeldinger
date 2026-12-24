// Den eneste fila som kjenner modellen. Endrer utkastet formatet, er det her det rettes.
//   MODELL=<mappa med saken.ts> (uten: mappa i ../varselvedtaket-2026-12-24/entydig)
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const mappe = resolve(process.env.MODELL ?? `${import.meta.dirname}/../varselvedtaket-2026-12-24/entydig`);
if (!existsSync(`${mappe}/saken.ts`)) {
  console.error(`Fant ikke saken.ts i ${mappe}. Sett MODELL til mappa med modellen.`);
  process.exit(2);
}
export const modellen = await import(pathToFileURL(`${mappe}/saken.ts`).href);

export type Oppgjoer = number | string;
// biome-ignore lint: formatet eies av modellen
export type Utsagn = Record<string, any>;
export type Brev = { dag: number; fra: 'TE' | 'BH'; sagt: Utsagn[]; brev?: string; utenfor?: true };

/** Dag 1 er 1. januar 2027. */
export const dag = (dato: string) => Math.round((Date.parse(dato) - Date.parse('2026-12-31')) / 86_400_000);
let nr = 0;
export const TE = (dato: string, ...sagt: Utsagn[]): Brev => ({ dag: dag(dato), fra: 'TE', sagt });
export const BH = (dato: string, ...sagt: Utsagn[]): Brev => ({ dag: dag(dato), fra: 'BH', sagt });
export const utsagnene = (brev: Brev[]): Utsagn[] =>
  brev.flatMap((b) => {
    const id = b.brev ?? `brev${++nr}`;
    return b.sagt.map((u) => ({ ...u, fra: b.fra, dag: b.dag, brev: id, ...(b.utenfor ? { utenfor: true } : {}) }));
  });

export const paaberoper = (versjon = 'F1'): Utsagn => ({ hva: 'påberoper', versjon });
export const post = (id: string, krevd: Oppgjoer, ...varsler: string[]) => ({ id, krevd, varsler });
export const krever = (spor: 'vederlag' | 'frist', versjon: string, ...poster: ReturnType<typeof post>[]): Utsagn => ({ hva: 'krever', spor, versjon, poster });
export const trekker = (versjon: string): Utsagn => ({ hva: 'trekker', versjon });
export const omForholdet = (svar: 'ja' | 'nei' | 'frafaller', versjon = 'F1'): Utsagn => ({ hva: 'svarer', om: { forholdet: versjon }, svar });
export const omVarselet = (varsel: string, svar: 'ja' | 'nei', p?: string): Utsagn => ({ hva: 'svarer', om: { varsel, ...(p ? { post: p } : {}) }, svar });
export const omBeloepet = (versjon: string, p: string, svar: Oppgjoer, ...forutsetter: string[]): Utsagn => ({ hva: 'svarer', om: { versjon, post: p, ...(typeof svar === 'number' ? { forutsetter } : {}) }, svar });
export const godtar = (om: Utsagn): Utsagn => ({ hva: 'godtar', om });

/** Påberopelsen med varselet etter 32.2 i. */
export const paaberoperEndring = (versjon = 'F1'): Utsagn => ({ hva: 'påberoper', versjon, varsler: [`32.2:${versjon}`] });

/** Svaret fra modellen, med navnene fra de eldre utkastene byttet til dem i utkast 10. */
export const les = (...brev: Brev[]) => {
  const x = modellen.sak(utsagnene(brev));
  const spor = (y: Utsagn | string | null) =>
    y && typeof y === 'object' ? { ...y, enige: 'enige' in y ? y.enige : y.avklart, uenige: y.uenige ?? y.uavklart } : y;
  return { ...x, vederlag: spor(x.vederlag), frist: spor(x.frist) } as Utsagn;
};
