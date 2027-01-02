/**
 * Handlingene i forløpene der en KOE bestrider poster i en endringsordre (#3325): EO-`n` og KOE-`n`, med
 * etikettene K`n`-g, K`n`-f, K`n`-v og S`n`-f på kravene og svarene i KOE-`n`.
 */

import { utledJournal } from '../sakstyper/register.ts';
import type { Utledning } from '../utledning/typer.ts';
import { virksommeBestridelser } from '../utledning/bestridelsen.ts';
import { KJERNE } from '../versjon.ts';
import { minnebane } from './bane.ts';
import { sakskodeFra } from './brukerforloep.ts';
import { kjoer, type Kjoering } from './kjoerer.ts';
import type { Handling } from './klient.ts';

export type Data = Record<string, unknown>;

export async function kjoert(steg: readonly Handling[], neste: Handling[] = []): Promise<Kjoering> {
  const koder = [...new Set([...steg, ...neste].map((h) => h.sak as string))];
  const saker = koder.map((kode) => {
    const sakskode = sakskodeFra(kode);
    return minnebane({ sakstittel: `Saken ${kode}`, sakskode, tom: sakskode.kode === 'eo' });
  });
  const forloep = { id: 'posten', rader: [], start: null, steg: [...steg], kontroller: [] };
  return kjoer(forloep, minnebane(), { saker });
}

/** Avvisningen av `siste` etter `steg`, eller `null` når den godtas. */
export async function avvisningen(steg: readonly Handling[], siste: Handling) {
  const utfall = await (await kjoert(steg, [siste])).prov(siste);
  return utfall.godtatt ? null : utfall.avvisning;
}

export const utledningen = async (k: Kjoering, sak: string): Promise<Utledning> =>
  utledJournal(await k.sak(sak).journal(), KJERNE);

/** Etikettene på de bestridte utsagnene som virker i saken. */
export async function bestrider(steg: readonly Handling[], sak: string): Promise<unknown> {
  const k = await kjoert(steg);
  return k.navn.navngi(virksommeBestridelser(await utledningen(k, sak)).map((b) => b.id));
}

export const fristpost = (
  navn: string,
  fristId: number,
  dager: number,
  gjelder: string[] = []
): Data => ({
  spor: 'frist',
  gjelder,
  frister: [{ frist_id: fristId, dager }],
  navn,
  omtale: `Arbeidet i ${navn}.`,
});
export const vederlagspost = (navn: string, beloep: number): Data => ({
  spor: 'vederlag',
  gjelder: [],
  oppgjoersform: 'tilbud',
  beloep,
  navn,
  omtale: `Arbeidet i ${navn}.`,
});
export const endringsordren = (
  n: number,
  omfatter: string[],
  { poster, avslag }: { poster?: Data[]; avslag?: Data[] }
) =>
  ({
    handling: 'utstede_endringsordre',
    sak: `EO-${n}`,
    sakstittel: `Endringsordren EO-${n}`,
    omfatter,
    beskrivelse: 'Endringen byggherren pålegger.',
    ...(poster ? { poster } : {}),
    ...(avslag ? { avslag } : {}),
  }) as Handling;
export const bestridelsen = (n: number, eo: number, utsagn: string[]): Handling => ({
  handling: 'krav',
  sak: `KOE-${n}`,
  spor: 'forhold',
  navn: `K${n}-g`,
  underkategori: 'endringsordre',
  bestrider: { sak: `EO-${eo}`, utsagn },
});
/**
 * Kravet med dagene for frist 1, 2 og så videre. `null` er en frist det ikke kreves noe for, og `bestrider`
 * er det alle fristene i kravet gjelder.
 */
export const fristkravet = (
  n: number,
  dager: (number | null)[],
  navn = `K${n}-f`,
  { bestrider, ...mer }: Data = {}
): Handling => {
  const frister = (mer.frister ??
    dager.flatMap((d, i) => (d === null ? [] : [{ frist_id: i + 1, dager: d }]))) as Data[];
  return {
    handling: 'krav',
    sak: `KOE-${n}`,
    spor: 'frist',
    navn,
    ...mer,
    frister: frister.map((f) => ({ ...(bestrider ? { bestrider } : {}), ...f })),
  };
};
export const vederlagskravet = (n: number, belop: number, navn = `K${n}-v`): Handling => ({
  handling: 'krav',
  sak: `KOE-${n}`,
  spor: 'vederlag',
  navn,
  kravposter: [{ ...(navn.endsWith('v2') ? { post: 'P1' } : {}), belop }],
});
export const trekket = (n: number, spor = 'frist'): Handling => ({
  handling: 'trekk',
  sak: `KOE-${n}`,
  spor,
});
/** Trekket av bare bestridelsen av utsagnene (EO-U95). */
export const trekketAvBestridelsen = (n: number, utsagn: string[]): Handling => ({
  handling: 'trekk_av_bestridelse',
  sak: `KOE-${n}`,
  utsagn,
});
export const vurderingene = (dager: number[]): Data => ({
  spor: 'frist',
  varsel_i_tide: true,
  spesifisering_i_tide: true,
  hindring: true,
  frister: dager.map((d) => ({ dager: d })),
});
export const svaret = (n: number, dager: number[]): Handling => ({
  handling: 'brev',
  sak: `KOE-${n}`,
  navn: `S${n}`,
  svar: [
    { spor: 'forhold', navn: `S${n}-g`, resultat: 'godkjent' },
    { navn: `S${n}-f`, ...vurderingene(dager) },
  ],
});
export const nyttSvar = (
  n: number,
  dager: number[],
  navn: string,
  erstatter: string
): Handling => ({
  handling: 'revisjon',
  sak: `KOE-${n}`,
  navn,
  erstatter,
  ...vurderingene(dager),
});
export const aksepten = (n: number, svar: string): Handling => ({
  handling: 'aksept',
  sak: `KOE-${n}`,
  spor: 'frist',
  svar,
});
