/**
 * Dokumentene partene har lagt til i saken, med rettingene og henvisningene til samme korrespondanse
 * (OV-U150 punkt 2, OV-U17, OV-U18, OV-U130 til OV-U134). Utfallet leser dem ikke.
 */

import { registrertDato } from '../format/leser.ts';
import {
  erForesporsel,
  henvisningTilForesporselen,
  type ForesporselOgSvar,
  kanViseTilForesporselen,
  feilIForesporslene,
  foresporsleneISvaret,
} from './foresporsler.ts';
import { svarplikt3412 } from '../frosset/byggeklosser.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { punktnavn } from '../frosset/ordlyd.ts';
import { vedleggsnoekkel } from '../format/vedlegg.ts';
import { innholdIFristen } from '../spor/frist/format.ts';
import { avvikIKildene } from '../format/blanketten.ts';
import { varsleneForNyttVederlagskrav } from './varslene.ts';
import { varselpunkt, type VarselMedSted } from '../format/varselendringer.ts';
import {
  erFristvarsler,
  type Dokument,
  type Foresporselshenvisning,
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

export function punktnavnIDokument(u: Utledning, dokument: string, varsel: string) {
  const d = u.dokumentene.find((x) => x.id === dokument);
  const punkt = d && varselpunkt(d, varsel);
  return punkt ? punktnavn(punkt.nummer) : null;
}

/** Parten har sagt noe i dokumentet. */
const harSagtNoe = (d: Pick<LagtTil, 'innhold'>, part: Part): boolean =>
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
  if (hjemmel !== '33.4' && hjemmel !== '32.2')
    return d.innhold.some((p) => p.varsel_id === kilde && p.avsender === 'TE');
  const punkt = varselpunkt(d, kilde);
  if (!punkt) return false;
  return punkt.hjemmel === hjemmel ? henvisning.element === undefined : id !== kilde;
}

/** Dokumentet med ID-en `id` og rettingene av det, den siste sist. */
function* medRettingene(
  { dokumentene }: Pick<Utledning, 'dokumentene'>,
  id: string
): Generator<DokumentISaken> {
  let d = dokumentene.find((x) => x.id === id);
  while (d) {
    yield d;
    const neste: string | null = d.rettetAv;
    d = dokumentene.find((x) => x.id === neste);
  }
}

/**
 * VS-U174. Varselet i det siste av de rettede dokumentene som har det. ID-en og datoen er de samme. Et svar gir `kravet`,
 * brevet med kravet det gjelder, og en retting etter det er ikke med.
 */
export function iDetRettedeDokumentet<V extends VarselMedSted>(
  u: Pick<Utledning, 'dokumentene' | 'journal'>,
  v: V,
  kravet?: string
): V {
  if (!('dokument' in v.henvisning)) return v;
  const plassen = (id: string) => u.journal.findIndex((h) => h.id === id);
  const siste = [...medRettingene(u, v.henvisning.dokument)]
    .filter((d) => !kravet || plassen(d.id) < plassen(kravet))
    .filter((d) => varseletIDokumentet(v, d))
    .at(-1);
  return siste ? { ...v, henvisning: { ...v.henvisning, dokument: siste.id } } : v;
}

/** VS-U174. Dokumentet `id` er det samme som `fra`, eller en retting av det. */
export const erSammeEllerRettet = (
  u: Pick<Utledning, 'dokumentene'>,
  fra: string,
  id: string
): boolean => fra === id || [...medRettingene(u, fra)].some((d) => d.id === id);

/** Samme punkt kan ha ulik tekst i de to dokumentversjonene. */
export function foresporselIDokumentet(u: Utledning, hendelse: string, element: string) {
  const d = u.dokumentene.find((d) => d.id === hendelse);
  if (!d) return undefined;
  return {
    korrespondansetype: d.korrespondansetype,
    gjelder: d.innhold.find((p) => p.id === element)?.gjelder ?? d.beskrivelse,
  };
}

/** Til valg i et nytt brev. En registrert forespørsel får først virkning gjennom brevet. */
export function foresporselsvalg(
  u: Utledning,
  part: Part = 'TE',
  valgte: Foresporselshenvisning[] = []
) {
  const alle = u.spor.frist.foresporsler;
  // Ett valg per punkt. BH kan vurdere den allerede brukte kilden selv om den
  // er rettet. Et nytt valg bruker den gjeldende datoen, uten å bytte ut et valgt brev.
  const kilder = new Map<
    string,
    {
      valg: Foresporselshenvisning;
      gjelder: string | undefined;
      kilde: ForesporselOgSvar['kilde'];
      svar: string | null;
    }
  >();
  for (const f of alle) {
    if (f.kilde === 'dokument' && part !== 'BH') continue;
    const valg = henvisningTilForesporselen(f);
    kilder.set(f.foresporsel, {
      valg,
      gjelder: f.gjelder ?? foresporselIDokumentet(u, valg.hendelse, valg.element)?.gjelder,
      kilde: f.kilde,
      svar: f.svar,
    });
  }
  for (const d of gjeldendeDokumenter(u)) {
    for (const p of d.innhold.filter(erForesporsel)) {
      const behold = kilder.get(p.id);
      if (behold && valgte.some((h) => h.element === p.id && h.hendelse === behold.valg.hendelse))
        continue;
      kilder.set(p.id, {
        valg: { hendelse: d.id, element: p.id, dato: d.sendt },
        gjelder: p.gjelder ?? d.beskrivelse,
        kilde: 'dokument',
        svar: alle.find((f) => f.foresporsel === p.id)?.svar ?? null,
      });
    }
  }
  return [...kilder.values()];
}

function foresporsleneIBrevet(d: Dokument): Foresporselshenvisning[][] {
  return [
    ...d.utsagn.flatMap((x) => (x.art === 'foresporselssvar' ? [x.svarer_paa] : [])),
    ...d.krav.flatMap((k) => (k.spor === 'frist' ? [innholdIFristen(k).svarer_paa] : [])),
    ...d.svar.flatMap((s) => {
      const valg = foresporsleneISvaret(s);
      return valg ? [valg] : [];
    }),
  ];
}

const iKortbrevet = (d: Dokument) =>
  d.utsagn.flatMap((x) => (x.art === 'viser_til_varsel' && erFristvarsler(x.til) ? x.til : []));

const varsleneIKravene = (d: Dokument) =>
  d.krav.flatMap<VarselMedSted>((k) =>
    k.spor === 'frist' ? innholdIFristen(k).viser_til : (k.varsler ?? [])
  );

function kildefilene(
  d: Dokument,
  finn: (id: string) => LagtTil | undefined,
  varsler: readonly VarselMedSted[]
) {
  const dokumenter = new Set([
    ...varsler.flatMap(({ henvisning: h }) => ('dokument' in h ? [h.dokument] : [])),
    ...foresporsleneIBrevet(d).flatMap((valg) => valg.map((h) => h.hendelse)),
  ]);
  return [...dokumenter].flatMap((id) => finn(id)?.dokumentasjon ?? []);
}

const etterId = (filer: Vedlegg[]) => new Map(filer.map((v) => [vedleggsnoekkel(v.vedlegg_id), v]));

/**
 * VS-U125 og VS-U174. Varslene etter § 34.1.2 vederlagskravet i `d` bygger på uten å vise til dem, i den rettede fila.
 * Trengs ikke varselet, viser brevet bare til dem totalentreprenøren selv har valgt (VS-U164).
 */
const vederlagsvarsleneIDokumenter = (
  d: Dokument,
  u: Utledning,
  regler: Regelsett
): VarselMedSted[] =>
  d.krav.some((k) => k.spor === 'vederlag') &&
  svarplikt3412(d.krav.find((k) => k.spor === 'forhold') ?? u.spor.forhold.gjeldendeKrav, regler)
    ? varsleneForNyttVederlagskrav(u, [d]).flatMap((v) =>
        v.kilde === 'dokument'
          ? iDetRettedeDokumentet(u, {
              id: v.id,
              hjemmel: '34.1.2',
              henvisning: { dokument: v.dokument, element: v.varsel, dato: v.dato },
            })
          : []
      )
    : [];

/** Velges en fil også manuelt, brukes filopplysningene fra dokumentet. */
export function vedleggTilBrevet(d: Dokument, u: Utledning, regler: Regelsett) {
  // VS-U125 gjelder kravet. Et kort brev som bytter varsel, sender ikke kravet på nytt.
  const filer = kildefilene(d, (id) => u.dokumentene.find((x) => x.id === id), [
    ...varsleneIKravene(d),
    ...iKortbrevet(d),
    ...vederlagsvarsleneI({ krav: d.krav, utsagn: [] }),
    ...vederlagsvarsleneIDokumenter(d, u, regler),
  ]);
  return filer.length
    ? Array.from(etterId([...d.dokumentasjon, ...filer]).values(), (fil) => ({ ...fil }))
    : d.dokumentasjon;
}

function riktigeVedlegg(kilder: Vedlegg[], bundne: Vedlegg[], kort: boolean) {
  const kreves = etterId(kilder);
  const vedlagt = etterId(bundne);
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
  const brukte = { '32.2': new Map<string, string>(), '33.4': new Map<string, string>() };
  const dokumentpunkter = new Set<string>();
  const vistTil = new Map<string, string>();
  const lagtTil: LagtTil[] = [];
  const retter = (id: string, fra: string): boolean => {
    const forrige = lagtTil.find((d) => d.id === id)?.retter;
    return !!forrige && (forrige === fra || retter(forrige, fra));
  };
  const brukteForesporsler = new Map<string, string>();
  const feil: Utledning['begrensninger'] = [];
  for (const h of journal) {
    if (h.art === 'ikke_i_saken') rettet.add(h.retter);
    if (h.art === 'lagt_til') {
      foer.set(h.id, h.lagtTil);
      lagtTil.push(h.lagtTil);
      for (const p of h.lagtTil.innhold) if (p.varsel_id) dokumentpunkter.add(p.varsel_id);
      if (h.lagtTil.retter) rettet.add(h.lagtTil.retter);
    }
    if (h.art !== 'dokument') continue;
    for (const valg of foresporsleneIBrevet(h.dokument)) {
      if (!valg.length) continue;
      const grunn = feilIForesporslene(
        valg,
        (id, element) =>
          kanViseTilForesporselen(
            rettet.has(id),
            h.dokument.avsender === 'BH',
            brukteForesporsler.get(element) === id
          )
            ? foer.get(id)
            : undefined,
        registrertDato(h.dokument)
      );
      if (grunn) feil.push({ hendelse: h.id, grunn });
      else for (const f of valg) brukteForesporsler.set(f.element, f.hendelse);
    }
    const avvik = avvikIKildene(h.dokument, (id) => foer.get(id));
    if (avvik) feil.push({ hendelse: h.id, grunn: avvik });
    const tillegg = iKortbrevet(h.dokument);
    // MM-U43 punkt 8. Kravet om å legge ved vederlagsvarslene gjelder ved sending.
    // Det eldre brevet leses med de vedleggene det faktisk oppgir (BL-16).
    const varsler = [...varsleneIKravene(h.dokument), ...tillegg];
    const filer = kildefilene(
      h.dokument,
      (id) => {
        const d = foer.get(id);
        return d && 'innhold' in d ? d : undefined;
      },
      varsler
    );
    const bytter = h.dokument.utsagn.flatMap((x) =>
      x.art === 'bytte_av_varsel' ? x.til.filter((v) => v.hjemmel === '32.2') : []
    );
    for (const v of [...varsler, ...bytter, ...vederlagsvarsleneI(h.dokument)]) {
      if (!('dokument' in v.henvisning)) continue;
      const { dokument: stedet } = v.henvisning;
      const dokument = foer.get(stedet);
      const forrige = vistTil.get(v.id);
      if (forrige !== undefined && forrige !== stedet && !retter(stedet, forrige))
        feil.push({
          hendelse: h.id,
          grunn: `brevet viser til varselet ${v.id} i et annet dokument enn før`,
        });
      vistTil.set(v.id, stedet);
      if (v.hjemmel === '33.4' || v.hjemmel === '32.2') {
        const varsler = brukte[v.hjemmel];
        const hva = v.hjemmel === '33.4' ? 'fristvarselet' : 'varselet etter punkt 32.2';
        const punkt = v.henvisning.element ?? v.id;
        const kjent = varsler.get(punkt);
        if ((kjent && kjent !== v.id) || (v.henvisning.element && dokumentpunkter.has(v.id)))
          feil.push({ hendelse: h.id, grunn: `${hva} har feil ID for dokumentpunktet` });
        if (rettet.has(v.henvisning.dokument) && !kjent)
          feil.push({
            hendelse: h.id,
            grunn: `${hva} viser for første gang til et rettet dokument`,
          });
        varsler.set(punkt, v.id);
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
        grunn: 'vedleggene stemmer ikke med dokumentene brevet viser til',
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

const fellesAvsender = (a: MedAvsender, b: DokumentISaken): boolean =>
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

type MedAvsender = { innhold: readonly { avsender: Part }[] };

/** OV-U130 og OV-U131. Samme kontroll før sending og ved gjenlesing. */
export function korrespondansefeil(
  part: Part,
  ny: MedAvsender,
  motpartens: DokumentISaken | undefined
) {
  if (!motpartens) return 'INGEN_KORRESPONDANSE';
  if (motpartens.lagtTilAv === part) return 'FEIL_PART';
  if (motpartens.rettetAv !== null) return 'REGISTRERINGEN_ER_RETTET';
  if (!fellesAvsender(ny, motpartens)) return 'ULIK_AVSENDER';
  return null;
}

function sammeKorrespondanseFeil(
  d: DokumentISaken,
  motpartens: DokumentISaken | undefined
): string | null {
  switch (korrespondansefeil(d.lagtTilAv, d, motpartens)) {
    case 'INGEN_KORRESPONDANSE':
    case 'REGISTRERINGEN_ER_RETTET':
      return 'samme korrespondanse viser ikke til et gjeldende dokument i saken (OV-U131)';
    case 'FEIL_PART':
      return 'samme korrespondanse viser til et dokument fra samme side (OV-U130)';
    case 'ULIK_AVSENDER':
      return 'samme korrespondanse viser til et dokument med en annen avsender (OV-U131)';
    case null:
      return null;
  }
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
