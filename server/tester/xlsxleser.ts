/**
 * Leser arkene i en `.xlsx` fra `server/xlsx.ts`, så testene ser det som står i fila, og ikke det
 * serveren ville skrive. Kjenner bare det formatet `server/xlsx.ts` skriver.
 */

import { strFromU8, unzipSync } from 'fflate';

export type LestCelle = string | number | null;

const TEGN: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"' };
const tekst = (xml: string) => xml.replace(/&(amp|lt|gt|quot);/g, (_, navn: string) => TEGN[navn]!);

const nummer = (kolonne: string) =>
  [...kolonne].reduce((n, bokstav) => n * 26 + bokstav.charCodeAt(0) - 64, 0) - 1;

/** Filene i arkivet som tekst, etter stien. */
export const filene = (fil: Uint8Array): Record<string, string> =>
  Object.fromEntries(Object.entries(unzipSync(fil)).map(([sti, b]) => [sti, strFromU8(b)]));

/** Radene i hvert ark, etter navnet. En tom celle er `null`. */
export function lesArkene(fil: Uint8Array): Record<string, LestCelle[][]> {
  const f = filene(fil);
  const navnene = [...f['xl/workbook.xml']!.matchAll(/<sheet name="([^"]*)"/g)].map((m) =>
    tekst(m[1]!)
  );
  return Object.fromEntries(
    navnene.map((navn, i) => [
      navn,
      [...f[`xl/worksheets/sheet${i + 1}.xml`]!.matchAll(/<row r="\d+">(.*?)<\/row>/gs)].map(
        (rad) => {
          const celler: LestCelle[] = [];
          for (const [, sted, innhold] of rad[1]!.matchAll(
            /<c r="([A-Z]+)\d+"[^>]*>(.*?)<\/c>/gs
          )) {
            const t = innhold!.match(/<t[^>]*>(.*)<\/t>/s);
            celler[nummer(sted!)] = t ? tekst(t[1]!) : Number(innhold!.match(/<v>(.*)<\/v>/)![1]);
          }
          return Array.from(celler, (c) => c ?? null);
        }
      ),
    ])
  );
}

/** Radene under overskriftene, som objekter med overskriften som nøkkel. */
export function medOverskrift(rader: LestCelle[][]): Record<string, LestCelle>[] {
  const [overskrifter, ...resten] = rader;
  return resten.map((rad) =>
    Object.fromEntries(overskrifter!.map((navn, i) => [navn, rad[i] ?? null]))
  );
}
