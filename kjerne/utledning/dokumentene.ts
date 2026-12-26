/**
 * Dokumentene partene har lagt til i saken, med rettingene og henvisningene til samme korrespondanse
 * (OV-U150 punkt 2, OV-U17, OV-U18, OV-U130 til OV-U134). Utfallet leser dem ikke.
 */

import type { Domenehendelse, Part } from '../typer.ts';
import type { DokumentISaken, SammeKorrespondanse, Utledning } from './typer.ts';

/** Dokumentene som ikke er rettet, i journalens rekkefølge. */
export const gjeldendeDokumenter = ({
  dokumentene,
}: Pick<Utledning, 'dokumentene'>): DokumentISaken[] =>
  dokumentene.filter((d) => d.rettetAv === null);

/** Parten har sagt noe i dokumentet. */
export const harSagtNoe = (d: Pick<DokumentISaken, 'innhold'>, part: Part): boolean =>
  d.innhold.some((p) => p.avsender === part);

const fellesAvsender = (a: DokumentISaken, b: DokumentISaken): boolean =>
  a.innhold.some((p) => harSagtNoe(b, p.avsender));

/**
 * En retting viser til et dokument tidligere i saken, fra samme side, som ikke alt er rettet. En
 * retting av en retting retter den siste i kjeden, og originalen står (#276 punkt 12).
 */
export function dokumenteneI(journal: readonly Domenehendelse[]): {
  dokumentene: DokumentISaken[];
  samme: SammeKorrespondanse[];
  feil: Utledning['begrensninger'];
} {
  const dokumentene: DokumentISaken[] = [];
  const feil: Utledning['begrensninger'] = [];
  const ugyldige = new Set<string>();
  const rett = (retting: string, retter: string, lagtTilAv: Part): boolean => {
    const rettet = dokumentene.find((d) => d.id === retter);
    if (rettet?.lagtTilAv !== lagtTilAv || rettet.rettetAv !== null) {
      feil.push({
        hendelse: retting,
        grunn: 'rettingen viser ikke til et gjeldende dokument fra samme side (OV-U17)',
      });
      return false;
    }
    rettet.rettetAv = retting;
    return true;
  };
  for (const h of journal) {
    if (h.art === 'ikke_i_saken') rett(h.id, h.retter, h.lagtTilAv);
    if (h.art !== 'lagt_til') continue;
    const d: DokumentISaken = { ...h.lagtTil, rettetAv: null };
    if (d.sammeKorrespondanse !== null) {
      const motpartens = dokumentene.find((x) => x.id === d.sammeKorrespondanse);
      const grunn = sammeKorrespondanseFeil(d, motpartens);
      if (grunn) {
        feil.push({ hendelse: d.id, grunn });
        ugyldige.add(d.id);
      }
    }
    if (d.retter === null || rett(d.id, d.retter, d.lagtTilAv)) dokumentene.push(d);
  }
  return { dokumentene, samme: sammeKorrespondanse(dokumentene, ugyldige), feil };
}

function sammeKorrespondanseFeil(
  d: DokumentISaken,
  motpartens: DokumentISaken | undefined
): string | null {
  if (!motpartens || motpartens.rettetAv !== null)
    return 'samme korrespondanse viser ikke til et gjeldende dokument i saken (OV-U131)';
  if (motpartens.lagtTilAv === d.lagtTilAv)
    return 'samme korrespondanse viser til et dokument fra samme side (OV-U130)';
  if (!fellesAvsender(motpartens, d))
    return 'samme korrespondanse viser til et dokument med en annen avsender (OV-U131)';
  return null;
}

/**
 * OV-U130–OV-U133: gruppene av gjeldende dokumenter som er samme korrespondanse. Er dokumentet det
 * vises til, rettet, gjelder henvisningen den siste i kjeden (OV-U17), og den faller bort når det er
 * rettet bort (OV-U18). En ugyldig henvisning gir ingen gruppe (MM-U2).
 */
function sammeKorrespondanse(
  dokumentene: readonly DokumentISaken[],
  ugyldige: ReadonlySet<string>
): SammeKorrespondanse[] {
  const medId = new Map(dokumentene.map((d) => [d.id, d]));
  const siste = (id: string): DokumentISaken | undefined => {
    const d = medId.get(id);
    return d && d.rettetAv !== null ? siste(d.rettetAv) : d;
  };
  const gruppe = new Map<string, Set<string>>();
  for (const d of dokumentene) {
    if (d.sammeKorrespondanse === null || d.rettetAv !== null || ugyldige.has(d.id)) continue;
    const motpartens = siste(d.sammeKorrespondanse);
    if (!motpartens || !fellesAvsender(motpartens, d)) continue;
    const samlet = new Set([
      ...(gruppe.get(d.id) ?? [d.id]),
      ...(gruppe.get(motpartens.id) ?? [motpartens.id]),
    ]);
    for (const id of samlet) gruppe.set(id, samlet);
  }
  return [...new Set(gruppe.values())].map((g) => {
    const hele = dokumentene.filter((d) => g.has(d.id));
    const dokument = (hele.filter((d) => harSagtNoe(d, d.lagtTilAv)).at(-1) ?? hele[0]).id;
    return {
      dokument,
      ogsaa: hele.flatMap((d) => (d.id === dokument ? [] : [d.id])),
      datoer: hele.map((d) => ({ dokument: d.id, sendt: d.sendt, oppgittAv: d.lagtTilAv })),
      henvisningFra: [
        ...new Set(hele.flatMap((d) => (d.sammeKorrespondanse === null ? [] : [d.lagtTilAv]))),
      ],
    };
  });
}
