/**
 * Postene og avslagene i endringsordren (EO-U49 punkt 21–24 og 69–70, EO-U43, GFK-U37, GFK-U38,
 * #2999 del 2). Utstedelsen (`endringsordre.ts`) prøver dem mot kravene i sakene endringsordren
 * omfatter, og kjernen avgjør om en post om fristen gjengir en enighet (EO-U49 punkt 21 og 25).
 */

import { heleOere, UgyldigBeloep, type Oere } from '../regler/beloep.ts';
import { fristerIkkeRegistrert, registrertFrist } from '../spor/frist/kommando.ts';
import { fristnoekkel, type enighetenOmDagene } from '../spor/frist/utledning.ts';
import { innholdIVederlaget } from '../spor/vederlag/format.ts';
import { tilleggetForGruppen } from '../utledning/telling.ts';
import { erFradrag, type UtsagnIEndringsordren } from '../utledning/endringsordre.ts';
import type { Erstattet, ErstattetUtsagn } from '../frosset/brevtekst.ts';
import {
  avvis,
  type Avvisning,
  type BestridtUtsagn,
  type Oppgjoersform,
  type Endringsordrepost,
  type Kravet,
  type Postfrist,
  type Utsagn,
} from '../typer.ts';
import type { Utledning } from '../utledning/typer.ts';
import type { Kontekst } from './skriving.ts';

/** En post slik klienten sender den: uten ID, og uten `gjengir`, som kjernen avgjør. */
export type PostIKommandoen =
  | Omit<Extract<Endringsordrepost, { spor: 'vederlag' }>, 'id' | 'art'>
  | (Omit<Extract<Endringsordrepost, { spor: 'frist' }>, 'id' | 'art' | 'gjengir' | 'frister'> & {
      frister: (Omit<Postfrist, 'navn'> & { navn?: string })[];
    });

export type AvslagIKommandoen = Omit<Extract<Utsagn, { art: 'avslag' }>, 'id' | 'art'>;

/** Nøkkelen til kravet eller kravposten, også for produktivitetsposten i vederlagskravet. */
export const kravetsNoekkel = (gjelder: string, saerskilt?: 'produktivitet'): string =>
  saerskilt ? `${gjelder}#${saerskilt}` : gjelder;

/**
 * Kravene og kravpostene i saken byggherren må ta stilling til (punkt 69): fristkravet, og
 * kravpostene og produktivitetsposten i vederlagskravet, når kravet ikke er trukket. Et krav om
 * rigg og drift avvises, fordi løsningen ennå ikke svarer på det (MM-U2, arbeidsvalget 18.12 i
 * #2999).
 */
export function kraveneISaken(u: Utledning, omtalt: string): Kravet[] | Avvisning {
  const kravene: Kravet[] = [];
  const v = u.spor.vederlag;
  if (!v.trukket && v.gjeldendeKrav) {
    const innhold = innholdIVederlaget(v.gjeldendeKrav);
    if (innhold.saerskilt.rigg_og_drift)
      return avvis(
        'IKKE_I_FOERSTE_VERSJON',
        `Vederlagskravet i ${omtalt} har en post om rigg og drift, og en endringsordre kan ennå ikke svare på den.`
      );
    for (const p of innhold.kravposter)
      kravene.push({ spor: 'vederlag', gjelder: p.id, betegnelse: p.betegnelse });
    if (innhold.saerskilt.produktivitet)
      kravene.push({ spor: 'vederlag', gjelder: v.gjeldendeKrav.id, saerskilt: 'produktivitet' });
  }
  const f = u.spor.frist;
  if (!f.trukket && f.gjeldendeKrav) kravene.push({ spor: 'frist', gjelder: f.gjeldendeKrav.id });
  return kravene;
}

/** Et bestridt utsagn som virker i en sak endringsordren omfatter, med utsagnet og omtalen av det. */
export interface BestridtISaken {
  b: BestridtUtsagn;
  utsagn: UtsagnIEndringsordren;
  omtale: string;
}

/** En sak endringsordren omfatter, med det postene prøves mot. */
export interface SakenForPostene {
  omtalt: string;
  kravene: Kravet[];
  /** Enigheten om dagene i saken, som en post kan gjengi (`enighetenOmDagene`). */
  enighet: ReturnType<typeof enighetenOmDagene>;
  /** De bestridte utsagnene som virker i saken (EO-U59 regel 6). */
  bestridt: BestridtISaken[];
}

export type Postene =
  | {
      poster: Endringsordrepost[];
      avslag: Extract<Utsagn, { art: 'avslag' }>[];
      erstattet: Erstattet;
    }
  | { feil: 'UGYLDIG_FORM' | 'REGELBRUDD'; avvisning: Avvisning };

const formfeil = (melding: string): Postene => ({
  feil: 'UGYLDIG_FORM',
  avvisning: avvis('UGYLDIG_FORM', melding),
});
const brudd = (avvisning: Avvisning): Postene => ({ feil: 'REGELBRUDD', avvisning });

const OPPGJOERSFORMENE: Record<Oppgjoersform, string> = {
  tilbud: 'fast sum',
  enhetspriser: 'enhetspriser',
  regningsarbeid: 'regningsarbeid',
};

/** Feil i formen på en post om vederlaget (EO-U43, GFK-U37, GFK-U38, punkt 24), eller `null`. */
function feilIVederlaget(p: Extract<PostIKommandoen, { spor: 'vederlag' }>, n: string) {
  const form = OPPGJOERSFORMENE[p.oppgjoersform];
  for (const [felt, verdi] of [
    ['beloep', p.beloep],
    ['overslag', p.overslag],
  ] as const)
    if (verdi !== undefined)
      try {
        // OV-U58: brøkdeler av øre avvises og rundes ikke av.
        heleOere(verdi);
      } catch (feil) {
        if (!(feil instanceof UgyldigBeloep)) throw feil;
        return `${n}.${felt}: ${feil.message}`;
      }
  if (p.oppgjoersform === 'tilbud' && p.beloep === undefined)
    return `${n}: en post med fast sum har et beløp`;
  if (p.justert && p.oppgjoersform !== 'enhetspriser')
    return `${n}: bare enhetspriser kan være justerte, ikke ${form}`;
  if (p.overslag !== undefined && p.oppgjoersform !== 'regningsarbeid')
    return `${n}: bare regningsarbeid har overslag, ikke ${form}`;
  if (p.fradrag && (p.oppgjoersform !== 'enhetspriser' || p.beloep !== undefined))
    return `${n}: et fradrag uten beløp gjøres opp etter enhetsprisene`;
  return null;
}

/**
 * Prøver postene og avslagene i kommandoen mot kravene i sakene (punkt 23 og 69), gir dem ID og
 * fyller inn fristene fra fristtabellen. En post om fristen for kravet i én sak med de samme dagene
 * som enigheten i saken gjengir enigheten (EO-U49 punkt 21 og 25, EO-U52).
 */
export function postene(
  poster: readonly PostIKommandoen[],
  avslag: readonly AvslagIKommandoen[],
  sakene: readonly SakenForPostene[],
  kontekst: Pick<Kontekst, 'kontraktsfrister' | 'nyId'>
): Postene {
  const kravene = new Map<string, { kravet: Kravet; sak: SakenForPostene }>();
  const bestridt = new Map<string, { x: BestridtISaken; sak: SakenForPostene }>();
  for (const sak of sakene) {
    for (const kravet of sak.kravene)
      kravene.set(kravetsNoekkel(kravet.gjelder, kravet.saerskilt), { kravet, sak });
    for (const x of sak.bestridt) bestridt.set(x.b.id, { x, sak });
  }

  for (const [i, p] of poster.entries()) {
    const n = `$.poster[${i}]`;
    if (!p.gjelder.length && !p.omtale?.trim())
      return formfeil(`${n}.omtale: en post uten krav sier hva den gjelder`);
    if (new Set(p.erstatter ?? []).size !== (p.erstatter ?? []).length)
      return formfeil(`${n}.erstatter: samme utsagn står to ganger`);
    if (p.spor === 'vederlag') {
      const feil = feilIVederlaget(p, n);
      if (feil) return formfeil(feil);
      // EO-U59 regel 7 (BM-6): et fradrag uten beløp som erstatter et bestridt fradrag, svarer på
      // kravpostene i KOE-en som bestrider det.
      if (p.fradrag && p.gjelder.length && !svarerPaaFradraget(p, bestridt))
        return brudd(
          avvis(
            'FRADRAG_MED_KRAV',
            'Et fradrag uten beløp gjelder ingen kravpost (GFK-U38), med mindre det erstatter et bestridt fradrag og gjelder kravpostene i KOE-en som bestrider det. Gi kravposten en egen post.'
          )
        );
    } else {
      const sett = new Set(p.frister.map(fristnoekkel));
      if (sett.size !== p.frister.length)
        return formfeil(`${n}.frister: samme frist står to ganger`);
      const ukjent = fristerIkkeRegistrert(p.frister, kontekst.kontraktsfrister);
      if (ukjent) return brudd(ukjent);
      if (p.frister.some((f) => f.frist_id === undefined && !f.navn?.trim()))
        return formfeil(`${n}.frister: en frist som ikke er registrert, har et navn`);
    }
  }

  // Punkt 23 og 69: hvert krav inngår i én post eller avslås, og en post gjelder sitt spor.
  const valgt = new Map<string, string>();
  const velg = (
    gjelder: string,
    saerskilt: 'produktivitet' | undefined,
    hvor: string,
    spor?: 'vederlag' | 'frist'
  ) => {
    const k = kravetsNoekkel(gjelder, saerskilt);
    const funnet = kravene.get(k);
    if (!funnet)
      return brudd(
        avvis(
          'KRAVET_ER_IKKE_I_SAKENE',
          `${hvor} gjelder ${saerskilt ? 'en produktivitetspost' : 'et krav'} som ikke er et gjeldende krav i sakene endringsordren omfatter.`
        )
      );
    if (spor && spor !== funnet.kravet.spor)
      return brudd(
        avvis(
          'FEIL_SPOR_FOR_POSTEN',
          `${hvor} gjelder ${funnet.kravet.spor === 'frist' ? 'fristkravet' : 'en kravpost om vederlag'} i ${funnet.sak.omtalt}. Et fristkrav inngår bare i en post om fristen, og en kravpost om vederlag bare i en post om vederlag.`
        )
      );
    const foer = valgt.get(k);
    if (foer)
      return brudd(
        avvis(
          'INNGAAR_I_FLERE_POSTER',
          `${hvor} gjelder et krav i ${funnet.sak.omtalt} som alt står i ${foer}. Et krav inngår i én post eller avslås.`
        )
      );
    valgt.set(k, hvor);
    return null;
  };
  for (const [i, p] of poster.entries())
    for (const g of p.gjelder) {
      const feil = velg(
        g,
        p.spor === 'vederlag' ? p.saerskilt : undefined,
        `Post ${i + 1}`,
        p.spor
      );
      if (feil) return feil;
    }
  for (const [i, a] of avslag.entries()) {
    const feil = velg(a.gjelder, a.saerskilt, `Avslag ${i + 1}`);
    if (feil) return feil;
    if (new Set(a.erstatter ?? []).size !== (a.erstatter ?? []).length)
      return formfeil(`$.avslag[${i}].erstatter: samme utsagn står to ganger`);
  }
  const erstatning = erstatningen(poster, avslag, kravene, bestridt);
  if ('regel' in erstatning) return brudd(erstatning);
  const mangler = [...kravene].filter(([k]) => !valgt.has(k));
  if (mangler.length)
    return brudd(
      avvis(
        'KRAV_UTEN_VALG',
        `Velg en post eller avslå for hvert krav uten post: ${mangler
          .map(([, { kravet, sak }]) =>
            kravet.spor === 'frist'
              ? `fristkravet i ${sak.omtalt}`
              : kravet.saerskilt
                ? `den særskilte vederlagsjusteringen i ${sak.omtalt}`
                : `kravposten «${kravet.betegnelse}» i ${sak.omtalt}`
          )
          .join(', ')}.`
      )
    );

  const lagret: Endringsordrepost[] = poster.map((p) => {
    const id = kontekst.nyId();
    if (p.spor === 'vederlag')
      return {
        id,
        art: 'post',
        ...p,
        gjelder: [...p.gjelder],
        ...(p.erstatter ? { erstatter: [...p.erstatter] } : {}),
      };
    const frister: Postfrist[] = p.frister.map((f) => ({
      ...(registrertFrist(f.frist_id, kontekst.kontraktsfrister) ?? {
        ...(f.nummer ? { nummer: f.nummer } : {}),
        navn: f.navn!.trim(),
      }),
      dager: f.dager,
    }));
    const gjengir = gjengirEnigheten(p.gjelder, frister, kravene);
    return {
      id,
      art: 'post',
      spor: 'frist',
      gjelder: [...p.gjelder],
      ...(p.omtale ? { omtale: p.omtale } : {}),
      frister,
      ...(gjengir ? { gjengir } : {}),
      ...(p.erstatter ? { erstatter: [...p.erstatter] } : {}),
    };
  });
  const lagredeAvslag: Extract<Utsagn, { art: 'avslag' }>[] = avslag.map((a) => ({
    id: kontekst.nyId(),
    art: 'avslag',
    ...a,
    ...(a.erstatter ? { erstatter: [...a.erstatter] } : {}),
  }));
  return {
    poster: lagret,
    avslag: lagredeAvslag,
    erstattet: new Map(
      [...lagret, ...lagredeAvslag].flatMap((x, i) => {
        const e = erstatning[i];
        return e ? [[x.id, e]] : [];
      })
    ),
  };
}

/**
 * EO-U59 regel 7 (BM-6): fradraget erstatter et bestridt fradrag, og hver kravpost det gjelder, står
 * i en sak som bestrider et fradrag det erstatter.
 */
function svarerPaaFradraget(
  p: Extract<PostIKommandoen, { spor: 'vederlag' }>,
  bestridt: ReadonlyMap<string, { x: BestridtISaken; sak: SakenForPostene }>
): boolean {
  const sakene = (p.erstatter ?? []).flatMap((id) => {
    const funnet = bestridt.get(id);
    return funnet && erFradrag(funnet.x.utsagn) ? [funnet.sak] : [];
  });
  return (
    sakene.length > 0 &&
    p.gjelder.every((g) => sakene.some((s) => s.kravene.some((k) => k.gjelder === g)))
  );
}

/**
 * Det postene og avslagene erstatter, prøvd mot de bestridte utsagnene som virker i sakene (EO-U49
 * punkt 39 og 40, EO-U59 regel 1, 6 og 7), i rekkefølgen postene og så avslagene, eller det som
 * hindrer det. Hvert bestridt utsagn som virker, erstattes i endringsordren, og bare de.
 */
function erstatningen(
  poster: readonly PostIKommandoen[],
  avslag: readonly AvslagIKommandoen[],
  kravene: ReadonlyMap<string, { kravet: Kravet; sak: SakenForPostene }>,
  bestridt: ReadonlyMap<string, { x: BestridtISaken; sak: SakenForPostene }>
): (ErstattetUtsagn | null)[] | Avvisning {
  const alle = [
    ...poster.map((p, i) => ({ hvor: `Post ${i + 1}`, p, spor: p.spor as Kravet['spor'] })),
    ...avslag.map((a, i) => ({
      hvor: `Avslag ${i + 1}`,
      p: a,
      spor: kravene.get(kravetsNoekkel(a.gjelder, a.saerskilt))!.kravet.spor,
    })),
  ];
  const erstattetAv = new Map<string, string[]>();
  for (const { hvor, p, spor } of alle)
    for (const id of p.erstatter ?? []) {
      const funnet = bestridt.get(id);
      if (!funnet)
        return avvis(
          'ERSTATTER_IKKE_BESTRIDT',
          `${hvor} erstatter et utsagn som ingen KOE endringsordren omfatter, bestrider. Bare et utsagn som er bestridt, erstattes.`
        );
      if (funnet.x.b.spor !== spor)
        return avvis(
          'FEIL_SPOR_FOR_ERSTATNINGEN',
          `${hvor} erstatter ${funnet.x.omtale}, som gjelder ${funnet.x.b.spor === 'frist' ? 'fristen' : 'vederlaget'}.`
        );
      erstattetAv.set(id, [...(erstattetAv.get(id) ?? []), hvor]);
    }
  for (const [id, { x, sak }] of bestridt)
    if (!erstattetAv.has(id))
      return avvis(
        'BESTRIDT_UTEN_ERSTATNING',
        `Totalentreprenøren bestrider ${x.omtale} i ${sak.omtalt}. Endringsordren har et utsagn som erstatter det.`
      );
  // EO-U59 regel 7 (BM-6) og KF-5 A (#3175): et bestridt fradrag erstattes av et fradrag, eller av
  // en post på 0 kr eller mer. Det som erstatter, svarer på kravpostene i KOE-en, og de får ingen
  // egen post eller eget avslag.
  for (const [id, { x, sak }] of bestridt) {
    if (!erFradrag(x.utsagn)) continue;
    const erstatterne = poster.filter((p) => p.erstatter?.includes(id));
    const fradragene = erstatterne.filter((p) => erFradrag(p));
    const svarene = fradragene.length ? fradragene : erstatterne;
    if (
      !svarene.length ||
      svarene.some((p) => !erFradrag(p) && (p.spor !== 'vederlag' || p.beloep === undefined))
    )
      return avvis(
        'FRADRAGET_ERSTATTES_UTEN_FRADRAG',
        `Totalentreprenøren bestrider ${x.omtale} i ${sak.omtalt}. Det erstattes av et fradrag, eller av en post med beløp når det nye beløpet er 0 kr eller mer, ikke av et avslag.`
      );
    const utenfor = sak.kravene.find((k) => !svarene.some((p) => p.gjelder.includes(k.gjelder)));
    if (utenfor)
      return avvis(
        'KRAV_UTENFOR_FRADRAGET',
        `${fradragene.length ? 'Fradraget' : 'Posten'} som erstatter ${x.omtale}, svarer på kravene i ${sak.omtalt}, og de får ingen egen post eller eget avslag.`
      );
  }
  // EO-U61: postene og avslagene som erstatter, og det de erstatter, i grupper. Grupper som
  // overlapper, slås sammen. Tillegget for gruppen står ved den siste posten i den.
  const grupper: { nye: number[]; erstattet: Set<string> }[] = [];
  alle.forEach(({ p }, i) => {
    const ider = p.erstatter ?? [];
    if (!ider.length) return;
    const treff = grupper.filter((g) => ider.some((id) => g.erstattet.has(id)));
    for (const g of treff) grupper.splice(grupper.indexOf(g), 1);
    grupper.push({
      nye: [...treff.flatMap((g) => g.nye), i].sort((a, b) => a - b),
      erstattet: new Set([...treff.flatMap((g) => [...g.erstattet]), ...ider]),
    });
  });
  const tilleggene = new Map<number, { tillegg: Oere | null; gruppen?: string[] }>();
  for (const g of grupper) {
    const erstattede = [...g.erstattet].map((id) => bestridt.get(id)!);
    const nye = g.nye.map((i) => alle[i].p);
    const baerer = g.nye.filter((i) => 'spor' in alle[i].p).at(-1);
    if (baerer === undefined) continue;
    const tillegg = tilleggetForGruppen(
      nye.map((p) => ('spor' in p ? { ...p, art: 'post' as const } : { art: 'avslag' as const })),
      erstattede.map((e) => e.x.utsagn),
      nye.every(
        (p) =>
          !('spor' in p) ||
          p.gjelder.every((k) => erstattede.some((e) => e.sak.kravene.some((x) => x.gjelder === k)))
      )
    );
    tilleggene.set(baerer, {
      tillegg,
      ...(g.nye.length > 1 ? { gruppen: erstattede.map((e) => e.x.omtale) } : {}),
    });
  }
  return alle.map(({ p }, i) => {
    if (!p.erstatter) return null;
    const erstattede = p.erstatter.map((id) => bestridt.get(id)!);
    const [forrige] = erstattede.map((e) => e.x.utsagn);
    // KF-5 A (#3175): fradraget står med samme beløp som det bestridte fradraget.
    const fradragetStaar =
      erstattede.length === 1 &&
      'spor' in p &&
      p.spor === 'vederlag' &&
      erFradrag(p) &&
      erFradrag(forrige) &&
      p.beloep !== undefined &&
      'beloep' in forrige &&
      p.beloep === forrige.beloep;
    return {
      utsagn: erstattede.map((e) => e.x.omtale),
      saker: [...new Set(erstattede.map((e) => e.sak.omtalt))],
      ...(tilleggene.get(i) ?? { tillegg: null }),
      ...(fradragetStaar ? { fradragetStaar } : {}),
    };
  });
}

/**
 * Hendelsen som holder enigheten posten gjengir, eller `null`: posten gjelder fristkravet i én
 * sak, og dagene per frist er de samme som i enigheten (EO-U52). En samlet post for
 * flere saker er et tilbud.
 */
function gjengirEnigheten(
  gjelder: readonly string[],
  frister: readonly Postfrist[],
  kravene: ReadonlyMap<string, { sak: SakenForPostene }>
): string | null {
  if (gjelder.length !== 1) return null;
  const enighet = kravene.get(gjelder[0])?.sak.enighet;
  if (!enighet) return null;
  const dager = new Map(frister.map((f) => [fristnoekkel(f), f.dager]));
  if (dager.size !== enighet.dager.size) return null;
  for (const [k, d] of enighet.dager) if (dager.get(k) !== d) return null;
  return enighet.holder;
}
