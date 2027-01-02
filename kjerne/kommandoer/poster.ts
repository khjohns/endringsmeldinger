/**
 * Postene og avslagene i endringsordren (EO-U49 punkt 21–24 og 69–70, EO-U43, GFK-U37, GFK-U38,
 * #2999 del 2). Utstedelsen (`endringsordre.ts`) prøver dem mot kravene i sakene endringsordren
 * omfatter, og kjernen avgjør om en post om fristen gjengir en enighet (EO-U49 punkt 21 og 25).
 */

import { dager, stor } from '../frosset/ordlyd.ts';
import { omtalenAvPosten, posteneMedEndringsordren } from '../frosset/oppgjoerstekst.ts';
import { heleOere, UgyldigBeloep, type Oere } from '../regler/beloep.ts';
import { fristerIkkeRegistrert, registrertFrist } from '../spor/frist/kommando.ts';
import { betegnelsen, fristnoekkel } from '../spor/frist/format.ts';
import { fristMedDager } from '../spor/frist/ordlyd.ts';
import type { enighetenOmDagene } from '../spor/frist/utledning.ts';
import { tilleggeneIEndringsordren } from '../utledning/telling.ts';
import { kraveneSomStaar } from '../utledning/bestridelsen.ts';
import {
  dageneMotDetSomStaar,
  erFradrag,
  erstattesMed,
  gjelderSammePost,
  kravetMotDetSomStaar,
  somStaar,
  staarEtterAvslaget,
} from '../utledning/oppgjoeret.ts';
import type { Oppgjoersomtaler, Erstatningen } from '../frosset/brevtekst.ts';
import {
  avvis,
  type Avvisning,
  type BestridtUtsagn,
  type Oppgjoersform,
  type Endringsordrepost,
  type Kravet,
  type Postfrist,
  type StaaendePost,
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

/** Nøkkelen til kravet eller kravposten. En post eller et avslag må si at kravposten er krevd særskilt. */
export const kravetsNoekkel = (gjelder: string, saerskilt?: Kravet['saerskilt']): string =>
  saerskilt ? `${gjelder}#produktivitet` : gjelder;

/**
 * Kravene og kravpostene i saken byggherren må ta stilling til (punkt 69): fristkravet, og
 * kravpostene i vederlagskravet (`kraveneSomStaar`). Avviser en sak med en kravpost endringsordren ennå
 * ikke kan gjøre opp, så byggherren får vite det når saken velges. `omtalt` er saken inne i en setning.
 */
export function kraveneISaken(u: Utledning, omtalt: string): Kravet[] | Avvisning {
  const kravene = kraveneSomStaar(u);
  return kravene.some((k) => k.saerskilt === 'rigg_og_drift')
    ? avvis(
        'RIGG_OG_DRIFT_I_ENDRINGSORDREN',
        `Vederlagskravet i ${omtalt} har en kravpost for rigg og drift i forlenget byggetid. Endringsordren kan ennå ikke gjøre den opp.`
      )
    : kravene;
}

/** Et bestridt utsagn som virker i en sak endringsordren omfatter, med omtalen av det. */
export interface BestridtISaken {
  b: BestridtUtsagn;
  omtale: string;
  /**
   * Det krevde beløpet mot utsagnet, og mot andre utsagn med den samme posten bak seg, i øre, eller
   * `null` når det er ukjent eller gjelder fristen.
   */
  krevd: Oere | null;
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
      omtaler: Oppgjoersomtaler;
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
  kontrollerBestridtIEnSak(sakene);

  for (const [i, p] of poster.entries()) {
    const n = `$.poster[${i}]`;
    if (!p.gjelder.length && !p.omtale?.trim())
      return formfeil(`${n}.omtale: en post uten krav sier hva den gjelder`);
    if (new Set(p.erstatter ?? []).size !== (p.erstatter ?? []).length)
      return formfeil(`${n}.erstatter: samme utsagn står to ganger`);
    if (p.spor === 'vederlag') {
      const feil = feilIVederlaget(p, n);
      if (feil) return formfeil(feil);
      // EO-U67.
      if (p.fradrag && p.saerskilt)
        return brudd(
          avvis(
            'SAERSKILT_FRADRAG_UTEN_BELOEP',
            'Et fradrag i den særskilte vederlagsjusteringen må ha et beløp. Oppgi beløpet som trekkes fra. Gjelder fradraget arbeid som går ut av kontrakten, føres det i en egen post etter enhetspriser.'
          )
        );
      // EO-U59 regel 7 (BM-6): et fradrag uten beløp kan svare på kravpostene mot et fradrag.
      if (p.fradrag && !p.gjelder.every((g) => kravetGjelderEtFradrag(g, kravene, bestridt)))
        return brudd(
          avvis(
            'FRADRAG_MED_KRAV',
            'Et fradrag uten beløp gjelder ingen kravpost (GFK-U38), med mindre kravposten bestrider et fradrag. Gi kravposten en egen post.'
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
          `${hvor} gjelder ${saerskilt ? 'en særskilt kravpost' : 'et krav'} som ikke er et gjeldende krav i sakene endringsordren omfatter.`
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
  }
  const mangler = [...kravene].filter(([k]) => !valgt.has(k));
  if (mangler.length)
    return brudd(
      avvis(
        'KRAV_UTEN_VALG',
        `Velg en post eller avslå for hvert krav uten post: ${mangler
          .map(([, { kravet, sak }]) =>
            kravet.spor === 'frist'
              ? `fristkravet i ${sak.omtalt}`
              : `kravposten «${kravet.betegnelse}» i ${sak.omtalt}`
          )
          .join(', ')}.`
      )
    );

  const erstattede = detPosteneErstatter(poster, avslag, kravene, bestridt);
  if ('regel' in erstattede) return brudd(erstattede);
  const lagret: Endringsordrepost[] = poster.map((p, i) => {
    const id = kontekst.nyId();
    const ider = erstattesMed(erstattede[i]!.map((x) => x.b));
    const erstatter = ider.length ? { erstatter: ider } : {};
    if (p.spor === 'vederlag')
      return { id, art: 'post', ...p, gjelder: [...p.gjelder], ...erstatter };
    const frister: Postfrist[] = p.frister.map((f) => ({
      ...(registrertFrist(f.frist_id, kontekst.kontraktsfrister) ?? {
        ...(f.nummer ? { nummer: f.nummer } : {}),
        navn: f.navn!.trim(),
      }),
      dager: f.dager,
    }));
    const gjengir = gjengirEnigheten(p.gjelder, frister, kravene, erstattede[i]!);
    return {
      id,
      art: 'post',
      spor: 'frist',
      gjelder: [...p.gjelder],
      ...(p.omtale ? { omtale: p.omtale } : {}),
      frister,
      ...(gjengir ? { gjengir } : {}),
      ...erstatter,
    };
  });
  const lagredeAvslag: Extract<Utsagn, { art: 'avslag' }>[] = avslag.map((a) => ({
    id: kontekst.nyId(),
    art: 'avslag',
    ...a,
  }));
  return {
    poster: lagret,
    avslag: lagredeAvslag,
    omtaler: {
      erstatning: erstatningene(lagret, erstattede, bestridt),
      staar: detSomStaarEtterAvslagene(lagredeAvslag, lagret, kravene, bestridt),
    },
  };
}

/**
 * Postene som emne i en avvisning, og ordet for dem etterpå: «Postene F1 og F2 i endringsordre EO-1». Har
 * avslaget ingen post bak seg, omtales det med `avslaget`.
 */
export function posteneSomEmne(
  postene: readonly StaaendePost[],
  avslaget: string
): { emne: string; ordet: string } {
  if (!postene.length) return { emne: stor(avslaget), ordet: 'avslaget' };
  return {
    emne: stor(posteneMedEndringsordren(postene)),
    ordet: postene.length > 1 ? 'postene' : 'posten',
  };
}

/**
 * To saker bestrider aldri den samme posten: bestridelsen, kravet og aksepten stoppes når en annen sak
 * gjør det (EO-U49 punkt 38, EO-U76 punkt 4, EO-U92). Ellers ville posten bli gjort opp to ganger.
 */
function kontrollerBestridtIEnSak(sakene: readonly SakenForPostene[]): void {
  for (const [i, sak] of sakene.entries())
    for (const annen of sakene.slice(i + 1))
      if (sak.bestridt.some((x) => annen.bestridt.some((y) => gjelderSammePost(x.b, y.b))))
        throw new Error(`${sak.omtalt} og ${annen.omtalt} bestrider den samme posten`);
}

type Kravene = ReadonlyMap<string, { kravet: Kravet; sak: SakenForPostene }>;
type Bestridt = ReadonlyMap<string, { x: BestridtISaken; sak: SakenForPostene }>;

/** De bestridte utsagnene kravet står mot. */
const bestridtAv = (noekkel: string, kravene: Kravene, bestridt: Bestridt): BestridtISaken[] =>
  (kravene.get(noekkel)?.kravet.bestrider ?? []).flatMap((id) => bestridt.get(id)?.x ?? []);

const kravetGjelderEtFradrag = (g: string, kravene: Kravene, bestridt: Bestridt): boolean =>
  somStaar(bestridtAv(g, kravene, bestridt).map((x) => x.b)).some(erFradrag);

/**
 * De bestridte utsagnene hver post erstatter: dem kravene posten svarer på, står mot (EO-U75), og
 * dem byggherren oppgir for en post uten krav. Et utsagn med krav som ingen post svarer på, står
 * (EO-U73 ledd 1).
 */
function detPosteneErstatter(
  poster: readonly PostIKommandoen[],
  avslag: readonly AvslagIKommandoen[],
  kravene: Kravene,
  bestridt: Bestridt
): BestridtISaken[][] | Avvisning {
  const ut: BestridtISaken[][] = [];
  for (const [i, p] of poster.entries()) {
    const saerskilt = p.spor === 'vederlag' ? p.saerskilt : undefined;
    const erstatter = new Set(
      p.gjelder.flatMap((g) => bestridtAv(kravetsNoekkel(g, saerskilt), kravene, bestridt))
    );
    for (const id of p.erstatter ?? []) {
      const funnet = bestridt.get(id);
      if (!funnet)
        return avvis(
          'ERSTATTER_IKKE_BESTRIDT',
          `Post ${i + 1} erstatter et utsagn som ingen KOE endringsordren omfatter, bestrider. Bare et utsagn som er bestridt, erstattes.`
        );
      if (funnet.x.b.spor !== p.spor)
        return avvis(
          'FEIL_SPOR_FOR_ERSTATNINGEN',
          `Post ${i + 1} erstatter ${funnet.x.omtale}, som gjelder ${funnet.x.b.spor === 'frist' ? 'fristen' : 'vederlaget'}.`
        );
      erstatter.add(funnet.x);
    }
    ut.push([...erstatter]);
  }
  const avslaatt = new Set(avslag.map((a) => kravetsNoekkel(a.gjelder, a.saerskilt)));
  for (const [id, { x, sak }] of bestridt) {
    const erstatterne = poster.filter((_, i) => ut[i]!.includes(x));
    const mot = sak.kravene.filter((k) => k.bestrider?.includes(id));
    if (!erstatterne.length && !mot.length)
      return avvis(
        'BESTRIDT_UTEN_ERSTATNING',
        `Totalentreprenøren bestrider ${x.omtale} i ${sak.omtalt}, og har ikke sendt et krav mot det. Endringsordren har en post som erstatter det.`
      );
    if (
      erstatterne.length &&
      mot.length &&
      mot.every((k) => avslaatt.has(kravetsNoekkel(k.gjelder, k.saerskilt)))
    )
      return avvis(
        'AVSLAATT_OG_ERSTATTET',
        `Byggherren avslår kravet mot ${x.omtale}, så det står. En post kan ikke erstatte det i samme endringsordre.`
      );
    const hinder = erstatterne.length
      ? (fradragetErstattes(x, sak, erstatterne) ?? fristenMangler(x, erstatterne))
      : null;
    if (hinder) return hinder;
  }
  return ut;
}

/** EO-U73, EO-U84: postene som erstatter en post, har alle fristene i den, også dem som står uendret. */
function fristenMangler(
  { b }: BestridtISaken,
  erstatterne: readonly PostIKommandoen[]
): Avvisning | null {
  const med = new Set(
    erstatterne.flatMap((p) => (p.spor === 'frist' ? p.frister.map(fristnoekkel) : []))
  );
  for (const post of somStaar([b]))
    for (const f of post.spor === 'frist' ? post.frister : [])
      if (!med.has(fristnoekkel(f)))
        return avvis(
          'FRISTEN_MANGLER_I_POSTEN',
          `${stor(posteneMedEndringsordren([post]))} gir ${fristMedDager(betegnelsen(f), f.dager)}. Posten som erstatter den, må også ha denne fristen. Oppgi ${dager(f.dager)} hvis antallet skal stå.`
        );
  return null;
}

/**
 * EO-U63 og EO-U72: det som kan erstatte et bestridt fradrag. Et fradrag med beløp erstattes av et
 * fradrag, eller av poster på 0 kr eller mer når kravet er like stort som fradraget eller større. Et
 * fradrag uten beløp erstattes av et fradrag med beløp alene, eller av et fradrag uten beløp og
 * poster med beløp, hver for seg eller sammen.
 */
function fradragetErstattes(
  { b, omtale, krevd }: BestridtISaken,
  sak: SakenForPostene,
  erstatterne: readonly PostIKommandoen[]
): Avvisning | null {
  const staar = somStaar([b]);
  if (!staar.some(erFradrag)) return null;
  const { foer, blir } = kravetMotDetSomStaar(krevd, staar);
  const bestridelsen = `Totalentreprenøren bestrider ${omtale} i ${sak.omtalt}.`;
  const andre = erstatterne.filter((p) => !erFradrag(p));
  if (andre.some((p) => p.spor !== 'vederlag' || p.beloep === undefined))
    return avvis(
      'POST_MOT_FRADRAGET_UTEN_BELOEP',
      `${bestridelsen} En post som erstatter fradraget, har et beløp på 0 kr eller mer.`
    );
  if (andre.length && blir !== null && blir < 0n)
    return avvis(
      'KRAVET_ER_MINDRE_ENN_FRADRAGET',
      `${bestridelsen} Kravet er mindre enn fradraget, så det erstattes av et fradrag med det nye beløpet, ikke av en post.`
    );
  if (
    foer === null &&
    erstatterne.length > 1 &&
    erstatterne.some((p) => erFradrag(p) && p.spor === 'vederlag' && p.beloep !== undefined)
  )
    return avvis(
      'FRADRAG_MED_BELOEP_OG_POST',
      `${bestridelsen} Et nytt fradrag med beløp erstatter hele fradraget og står alene.`
    );
  return null;
}

/**
 * Det hver post erstatter, omtalt. Ved den siste posten i gruppen (EO-U59 regel 8) står beløpet eller
 * dagene det blir, og forskjellen.
 */
function erstatningene(
  poster: readonly Endringsordrepost[],
  erstattede: readonly BestridtISaken[][],
  bestridt: Bestridt
): Map<string, Erstatningen> {
  const omtalene = (xs: readonly BestridtISaken[]) => [
    ...new Set(xs.flatMap((x) => [x.omtale, ...somStaar([x.b]).map(omtalenAvPosten)])),
  ];
  const tilleggene = tilleggeneIEndringsordren(
    poster,
    [...bestridt.values()].map(({ x, sak }) => ({
      b: x.b,
      kravene: sak.kravene.map((k) => k.gjelder),
    }))
  );
  return new Map(
    poster.flatMap((p, i) => {
      const xs = erstattede[i]!;
      if (!xs.length) return [];
      const t = tilleggene.get(p.id);
      const iGruppen = [...bestridt.values()].flatMap(({ x }) =>
        t?.erstattet.includes(x.b.id) ? [x] : []
      );
      const erstatningen: Erstatningen = {
        utsagn: omtalene(xs),
        saker: [...new Set(xs.map((x) => bestridt.get(x.b.id)!.sak.omtalt))],
        ...(t && t.poster.length > 1 ? { samletFor: omtalene(iGruppen) } : {}),
        ...(t && p.spor === 'frist'
          ? {
              dager: dageneMotDetSomStaar(
                poster.flatMap((x) =>
                  x.spor === 'frist' && t.poster.includes(x.id) ? x.frister : []
                ),
                somStaar(iGruppen.map((x) => x.b))
              ),
            }
          : {}),
        ...(t && t.nye !== null && t.erstattede !== null
          ? { beloepet: { blir: t.nye, foer: t.erstattede } }
          : {}),
      };
      return [[p.id, erstatningen] as const];
    })
  );
}

/** EO-U73 ledd 1: postene som står etter hvert avslag, omtalt, når ingen post erstatter dem. */
function detSomStaarEtterAvslagene(
  avslag: readonly Extract<Utsagn, { art: 'avslag' }>[],
  poster: readonly Endringsordrepost[],
  kravene: Kravene,
  bestridt: Bestridt
): Map<string, string[]> {
  const erstattet = new Set(poster.flatMap((p) => p.erstatter ?? []));
  return new Map(
    avslag.map((a) => [
      a.id,
      staarEtterAvslaget(
        bestridtAv(kravetsNoekkel(a.gjelder, a.saerskilt), kravene, bestridt).map((x) => x.b),
        erstattet
      ).map(omtalenAvPosten),
    ])
  );
}

/**
 * Hendelsen som holder enigheten posten gjengir, eller `null`: posten gjelder fristkravet i én
 * sak og erstatter bare det kravet gjelder, og dagene per frist er de samme som i enigheten (EO-U52,
 * EO-U96). En samlet post for
 * flere saker er et tilbud.
 */
function gjengirEnigheten(
  gjelder: readonly string[],
  frister: readonly Postfrist[],
  kravene: ReadonlyMap<string, { kravet: Kravet; sak: SakenForPostene }>,
  erstatter: readonly BestridtISaken[]
): string | null {
  if (gjelder.length !== 1) return null;
  const x = kravene.get(gjelder[0]);
  const enighet = x?.sak.enighet;
  if (!enighet) return null;
  if (erstatter.some(({ b }) => !x.kravet.bestrider?.includes(b.id))) return null;
  const iPosten = new Map(frister.map((f) => [fristnoekkel(f), f.dager]));
  if (iPosten.size !== enighet.dager.size) return null;
  for (const [k, d] of enighet.dager) if (iPosten.get(k) !== d) return null;
  return enighet.holder;
}
