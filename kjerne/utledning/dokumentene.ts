/**
 * Dokumentene partene har lagt til i saken, med rettingene og henvisningene til samme korrespondanse
 * (OV-U150 punkt 2, OV-U17, OV-U18, OV-U130 til OV-U134). Utfallet leser dem ikke.
 */

import { vedleggsnoekkel } from '../format/vedlegg.ts';
import { fristvarselpunkt, innholdIFristen } from '../spor/frist/format.ts';
import { avvikIKildene } from '../format/blanketten.ts';
import type { VarselMedSted } from '../format/varselendringer.ts';
import {
  erFristvarsler,
  type Dokument,
  type Domenehendelse,
  type LagtTil,
  type Part,
  type Vedlegg,
} from '../typer.ts';
import { vederlagsvarsleneI } from '../spor/vederlag/format.ts';
import type { DokumentISaken, SammeKorrespondanse, Utledning } from './typer.ts';

/** Dokumentene som ikke er rettet, i journalens rekkefølge. */
export const gjeldendeDokumenter = ({
  dokumentene,
}: Pick<Utledning, 'dokumentene'>): DokumentISaken[] =>
  dokumentene.filter((d) => d.rettetAv === null);

/** Parten har sagt noe i dokumentet. */
export const harSagtNoe = (d: Pick<LagtTil, 'innhold'>, part: Part): boolean =>
  d.innhold.some((p) => p.avsender === part);

/**
 * Dokumentet har varselet kravet viser til, fra totalentreprenøren (VS-U146 punkt 10). Datoen sammenlignes
 * ikke: den er totalentreprenørens egen, og den står når dokumentet rettes (OV-U150 punkt 2).
 */
export function varseletIDokumentet(
  { id, henvisning, hjemmel }: VarselMedSted,
  d: Dokument | LagtTil | undefined
): boolean {
  if (!d || !('innhold' in d)) return false;
  const kilde = henvisning.element ?? id;
  if (hjemmel !== '33.4')
    return d.innhold.some((p) => p.varsel_id === kilde && p.avsender === 'TE');
  const punkt = fristvarselpunkt(d, kilde);
  if (!punkt) return false;
  return punkt.hjemmel === '33.4' ? henvisning.element === undefined : id !== kilde;
}

/** OV-U150 nr. 3. Samme fil bindes én gang. Bare kravbrevet kan ha egne vedlegg i tillegg. */
export const fristvedlegg = (filer: Vedlegg[]) =>
  new Map(filer.map((v) => [vedleggsnoekkel(v.vedlegg_id), v]));

function riktigeVedlegg(kilder: Vedlegg[], bundne: Vedlegg[], kort: boolean) {
  const kreves = fristvedlegg(kilder);
  const vedlagt = fristvedlegg(bundne);
  if (vedlagt.size !== bundne.length || (kort && kreves.size !== vedlagt.size)) return false;
  for (const [id, fil] of kreves) {
    const v = vedlagt.get(id);
    if (!v || fil.filnavn !== v.filnavn || fil.innhold_sha256 !== v.innhold_sha256) return false;
  }
  return true;
}

/**
 * Varslene om forholdet i påberopelsene, innleggene og henvisningene i brevene, også i blanketten (#3168), som kan gjelde et dokument, og ikke gjelder noe som finnes før
 * dem: et innlegg gjelder et brev eller et dokument (MM-U47 punkt 2, OV-U150 punkt 6), og henvisningen
 * til byggherrens svar gjelder et dokument byggherren har sagt noe i (GR-U34 punkt 6–7).
 */
export function avvikIHenvisningene(
  journal: readonly Domenehendelse[]
): Utledning['begrensninger'] {
  const foer = new Map<string, Dokument | LagtTil>();
  const rettet = new Set<string>();
  const brukteFristvarsler = new Map<string, string>();
  const dokumentpunkter = new Set<string>();
  const feil: Utledning['begrensninger'] = [];
  for (const h of journal) {
    if (h.art === 'ikke_i_saken') rettet.add(h.retter);
    if (h.art === 'lagt_til') {
      foer.set(h.id, h.lagtTil);
      for (const p of h.lagtTil.innhold) if (p.varsel_id) dokumentpunkter.add(p.varsel_id);
      if (h.lagtTil.retter) rettet.add(h.lagtTil.retter);
    }
    if (h.art !== 'dokument') continue;
    const avvik = avvikIKildene(h.dokument, (id) => foer.get(id));
    if (avvik) feil.push({ hendelse: h.id, grunn: avvik });
    const tillegg = h.dokument.utsagn.flatMap((x) =>
      x.art === 'viser_til_varsel' && erFristvarsler(x.til) ? x.til : []
    );
    const filer: Vedlegg[] = [];
    const bytter = h.dokument.utsagn.flatMap((x) => (x.art === 'bytte_av_varsel' ? x.til : []));
    for (const v of [
      ...h.dokument.krav.flatMap((k) => k.varsler ?? []),
      ...h.dokument.krav.flatMap((k) => (k.spor === 'frist' ? innholdIFristen(k).viser_til : [])),
      ...tillegg,
      ...bytter,
      ...vederlagsvarsleneI(h.dokument),
    ]) {
      if (!('dokument' in v.henvisning)) continue;
      const dokument = foer.get(v.henvisning.dokument);
      if (v.hjemmel === '33.4') {
        const punkt = v.henvisning.element ?? v.id;
        const kjent = brukteFristvarsler.get(punkt);
        if ((kjent && kjent !== v.id) || (v.henvisning.element && dokumentpunkter.has(v.id)))
          feil.push({ hendelse: h.id, grunn: 'fristvarselet har feil ID for dokumentpunktet' });
        if (rettet.has(v.henvisning.dokument) && !kjent)
          feil.push({
            hendelse: h.id,
            grunn: 'fristvarselet viser for første gang til et rettet dokument',
          });
        brukteFristvarsler.set(punkt, v.id);
        if (dokument && 'innhold' in dokument) filer.push(...dokument.dokumentasjon);
      }
      if (!varseletIDokumentet(v, dokument))
        feil.push({
          hendelse: h.id,
          grunn: `${v.hjemmel === '32.2' ? 'påberopelsen' : v.hjemmel === '33.4' ? 'fristkravet' : 'vederlagskravet'} viser til varselet ${v.id}, som ikke står i et dokument før den`,
        });
    }
    if (
      (tillegg.length || filer.length) &&
      !riktigeVedlegg(filer, h.dokument.dokumentasjon, tillegg.length > 0)
    )
      feil.push({
        hendelse: h.id,
        grunn: 'vedleggene til fristvarselet stemmer ikke med dokumentene',
      });
    for (const x of h.dokument.utsagn) {
      if (x.art === 'innlegg' && !foer.has(x.gjelder))
        feil.push({ hendelse: h.id, grunn: 'innlegg viser ikke til noe den kan gjelde før den' });
      if (x.art !== 'henvisning_til_svar' || !('korrespondanse' in x)) continue;
      const dokumentet = foer.get(x.korrespondanse);
      if (!dokumentet || !('innhold' in dokumentet) || !harSagtNoe(dokumentet, 'BH'))
        feil.push({
          hendelse: h.id,
          grunn: 'henvisningen viser ikke til et dokument byggherren har sagt noe i, før den',
        });
    }
    foer.set(h.id, h.dokument);
  }
  return feil;
}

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
