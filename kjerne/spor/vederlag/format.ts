/**
 * Formatet for vederlaget (#1783): skjemaene for kravet, standpunktene og utregningen i svaret,
 * og tilgangen til kravinnholdet og utregningen med typen for sporet. De felles modulene i
 * `format/` slår opp her.
 */

import { beloep, UgyldigBeloep, type Oere } from '../../regler/beloep.ts';
import { SAERSKILTE, VEDERLAGSRESULTATER } from '../../regler/typer.ts';
import {
  artfelt,
  DATO,
  ID,
  KALENDERDAG,
  liste,
  objekt,
  TEKST,
  Uforstaatt,
  type Skjema,
  type Svarlesing,
} from '../../format/skjema.ts';
import {
  erVederlagsvarselhjemmel,
  etterBeregningsregel,
  KORRESPONDANSETYPER,
  SENDEMAATER,
  type Beregningsregel,
  type Innsigelseshjemmel,
  type Krav,
  type Kravpost,
  type Kravpostvarselhjemmel,
  type Standpunkt,
  type Standpunktsart,
  type Standpunktsvirkning,
  type Svar,
  type Vederlagsutregning,
} from '../../typer.ts';
import { kontrollerRadene } from '../poster/format.ts';

/**
 * Standpunktene i svaret på vederlaget, etter `TILLATTE_STANDPUNKTER`: § 34.1.2, oppgjørsformen
 * og beløpet for hver kravpost, § 34.1.3 og de særskilte postene (OV-U27, OV-U28, KA-U57).
 * Rekkefølgen kontrolleres i `kontrollerVederlagsstandpunktene`, fordi kravpostene gjentar seg.
 */
export const TILLATTE_STANDPUNKTER_I_VEDERLAGET: { art: Standpunktsart; paakrevd: boolean }[] = [
  { art: 'rettidighet', paakrevd: false },
  { art: 'oppgjoersform', paakrevd: false },
  { art: 'justering', paakrevd: false },
  // Påkrevd i et svar på kravet, ikke i et svar på et varsel (`kontrollerVederlagsstandpunktene`).
  { art: 'beloep', paakrevd: false },
];

/**
 * Svaret gjelder et varsel i vederlaget som står alene, ikke en kravversjon: det har ikke
 * standpunktet til beløpet (VS-U79, VS-U87 punkt 30–32). Formatet kontrollerer formen, og
 * utledningen at svaret gjelder et varsel (`kontrollerSvarPaaVarselet` i `utledning/kontroller.ts`).
 */
export const svaretGjelderEtVarsel = (svar: Pick<Svar, 'standpunkter'>): boolean =>
  svar.standpunkter.length > 0 &&
  svar.standpunkter.every(
    (s) => s.art === 'justering' || (s.art === 'rettidighet' && erVederlagsvarselhjemmel(s.hjemmel))
  );

/** Hjemmelen i standpunktet til oppgjørsformen etter TEs oppgjørsform (KA-U57 (d), KA-U54). */
export const OPPGJOERSHJEMMEL = {
  tilbud: '34.2.2',
  enhetspriser: '34.3',
  regningsarbeid: '34.4',
} as const;

/** Oppgjørsformene byggherren kan mene for kravposten, når tilbudet ikke er akseptert (§ 34.2.2). */
export const METODER = ['enhetspriser', 'regningsarbeid'] as const satisfies readonly NonNullable<
  Extract<Standpunkt, { art: 'oppgjoersform' }>['oensket']
>[];

const POSITIVT_BELOEP: Skjema = { type: 'number', exclusiveMinimum: 0 };
/**
 * Posten etter § 34.1.3 annet ledd, med oppgjørsformen som en kravpost har (OV-U106), og datoen TE
 * oppgir å ha blitt klar over at utgiftene ville påløpe, når kravet er det første varselet
 * løsningen kjenner (VS-U86 punkt 9 og 12). Justerte enhetspriser og varselet etter § 34.3.3 eller
 * § 34.4 for posten er ikke bygget ennå og avvises i kommandoen (#1294).
 */
const PRODUKTIVITETSPOST: Skjema = {
  anyOf: [
    objekt(
      {
        oppgjoersform: { const: 'tilbud' },
        beloep: POSITIVT_BELOEP,
        klar_over_utgiftene: KALENDERDAG,
      },
      ['oppgjoersform', 'beloep']
    ),
    objekt(
      {
        oppgjoersform: { const: 'enhetspriser' },
        anslag: POSITIVT_BELOEP,
        klar_over_utgiftene: KALENDERDAG,
      },
      ['oppgjoersform']
    ),
    objekt(
      {
        oppgjoersform: { const: 'regningsarbeid' },
        kostnadsoverslag: POSITIVT_BELOEP,
        klar_over_utgiftene: KALENDERDAG,
      },
      ['oppgjoersform']
    ),
  ],
};

/** Betegnelsen kommandoen tildeler en kravpost: P1, P2 … (KA-U53). */
export const BETEGNELSE = '^P[1-9][0-9]*$';

/**
 * Dokumentet sendt utenfor løsningen som TE legger til i kravskjemaet som varselet for
 * kravposten, med datoen og typen. Det skrives som et registrert varsel før kravet (VS-U53), og
 * kan oppgi at det er samme korrespondanse som en registrering byggherren har lagt til (OV-U131).
 */
const KRAVPOSTVARSEL_I_KOMMANDOEN: Skjema = objekt(
  {
    sendt: DATO,
    korrespondansetype: { enum: [...KORRESPONDANSETYPER] },
    sendemaate: { enum: [...SENDEMAATER] },
    beskrivelse: TEKST,
    dokumentasjon: liste(ID),
    samme_korrespondanse: ID,
  },
  ['sendt', 'korrespondansetype', 'dokumentasjon']
);

/**
 * En kravpost med feltene oppgjørsformen har (OV-U115 punkt 19, KA-U66). I kommandoen har en
 * ny kravpost ingen `id`, og ingen kravpost har `betegnelse`: serveren setter dem
 * (`kommandoer/skriving.ts`). En kravpost fra forrige versjon har sin `id`.
 */
function kravpost(lagret: boolean): Skjema {
  const felles = {
    id: ID,
    ...(lagret ? { betegnelse: { type: 'string', pattern: BETEGNELSE } } : {}),
    beskrivelse: TEKST,
    pns: TEKST,
    // EO-U75. I kommandoen bare når KOE-en bestrider flere utsagn i gruppen.
    bestrider: ID,
    // VS-U87 punkt 23 og beslutningsdelen: varselet for kravposten etter § 34.3.3 eller § 34.4,
    // gitt før kravet, eller at kravet er varselet. I kommandoen kan det gitte varselet også være
    // dokumentet TE legger til i kravskjemaet (VS-U51, VS-U53).
    varsel: {
      anyOf: [
        objekt({ art: { const: 'kravet' } }, ['art']),
        objekt(
          {
            art: { const: 'gitt' },
            varsel: lagret ? ID : { anyOf: [ID, KRAVPOSTVARSEL_I_KOMMANDOEN] },
          },
          ['art', 'varsel']
        ),
      ],
    },
  };
  const paakrevd = lagret
    ? ['id', 'betegnelse', 'beskrivelse', 'oppgjoersform']
    : ['beskrivelse', 'oppgjoersform'];
  return {
    anyOf: [
      objekt({ ...felles, oppgjoersform: { const: 'tilbud' }, beloep: POSITIVT_BELOEP }, [
        ...paakrevd,
        'beloep',
      ]),
      objekt(
        {
          ...felles,
          oppgjoersform: { const: 'enhetspriser' },
          justert: { type: 'boolean' },
          anslag: POSITIVT_BELOEP,
        },
        paakrevd
      ),
      objekt(
        {
          ...felles,
          oppgjoersform: { const: 'regningsarbeid' },
          kostnadsoverslag: POSITIVT_BELOEP,
        },
        paakrevd
      ),
    ],
  };
}

/**
 * Innholdet i vederlagskravet, lagret eller i kommandoen. `saerskilt` er postene utenfor
 * kravpostene: kravet etter § 34.1.3 annet ledd (OV-U89 punkt 6). Rigg og drift i forlenget
 * byggetid (OV-U89 punkt 17) er ikke i formatet før #1724 har satt formen, så en lagret rad med
 * posten er ikke forstått (#1775). `trekker` er kravpostene fra forrige versjon TE trekker (KA-U56), og
 * `trekker_saerskilt` den særskilte posten fra forrige versjon TE trekker (KA-U83).
 * Formen følger OV-U115 punkt 19–22 og arbeidsvalget 07.11 i domenetabellen.
 */
export function vederlagsinnhold(lagret: boolean): {
  properties: Skjema;
  required: string[];
  anyOf: Skjema[];
} {
  return {
    properties: {
      kravposter: liste(kravpost(lagret)),
      saerskilt: objekt({ produktivitet: PRODUKTIVITETSPOST }, ['produktivitet']),
      trekker: liste(ID),
      trekker_saerskilt: liste({ enum: ['produktivitet'] }),
    },
    required: [],
    anyOf: [
      { required: ['kravposter'] },
      { required: ['saerskilt'] },
      { required: ['trekker_saerskilt'] },
    ],
  };
}

/**
 * Skjemaene for standpunktene bare vederlaget har. Rettidigheten er felles og står i
 * `STANDPUNKT` i `format/format.ts`.
 */
export const STANDPUNKT_I_VEDERLAGET: Record<'beloep' | 'oppgjoersform' | 'justering', Skjema> = {
  // OV-U26, OV-U31: beløpet byggherren godkjenner for posten uten begrensningen etter § 34.1.3.
  // Posten er kravposten `gjelder` eller den særskilte `saerskilt`, ikke begge (`standpunktIVederlaget`).
  // Uten `beloep` når tilbudet for kravposten ikke er akseptert (KA-U72, `kontrollerVederlagsstandpunktene`).
  beloep: objekt(
    {
      ...artfelt('beloep'),
      beloep: { type: 'number', minimum: 0 },
      blir_null: { const: true },
      gjelder: ID,
      saerskilt: { enum: [...SAERSKILTE] },
    },
    ['id', 'art'],
    [{ required: ['gjelder'] }, { required: ['saerskilt'] }]
  ),
  // KA-U57 (d), KA-U54: standpunktet til TEs oppgjørsform for kravposten `gjelder` eller den
  // særskilte posten `saerskilt` (OV-U106), med TEs oppgjørsform som hjemmel. KA-U69, KA-U71:
  // kravet om spesifisert tilbud (`standpunktIVederlaget`).
  oppgjoersform: objekt(
    {
      ...artfelt('oppgjoersform'),
      gjelder: ID,
      saerskilt: { const: 'produktivitet' },
      hjemmel: { enum: ['34.2.2', '34.3', '34.4'] },
      aksepterer: { type: 'boolean' },
      oensket_oppgjoersform: { enum: [...METODER] },
      krever_tilbud: { const: true },
    },
    ['id', 'art', 'hjemmel', 'aksepterer'],
    [{ required: ['gjelder'] }, { required: ['saerskilt'] }]
  ),
  // § 34.3.2, KA-U68: standpunktet til justeringen av enhetsprisene for kravposten `gjelder`.
  justering: objekt(
    {
      ...artfelt('justering'),
      gjelder: ID,
      hjemmel: { const: '34.3.2' },
      godtar: { type: 'boolean' },
    },
    ['id', 'art', 'gjelder', 'hjemmel', 'godtar']
  ),
};

/** Serverens utregning i svaret på vederlaget, etter B-13. */
export const UTREGNINGSSKJEMA_I_VEDERLAGET: Skjema = objekt(
  {
    resultat: { enum: [...VEDERLAGSRESULTATER] },
    godkjent_beloep: { type: 'number', minimum: 0 },
    subsidiaert_resultat: { enum: [...VEDERLAGSRESULTATER] },
    subsidiaert_godkjent_beloep: { type: 'number', minimum: 0 },
    // OV-U31, KA-U57 (e): én rad per post med ett element per lag. `kontrollerUtregningenPerPost`
    // kontrollerer radene mot standpunktene og totalene.
    poster: liste(
      objekt(
        {
          gjelder: ID,
          saerskilt: { enum: ['produktivitet'] },
          lag: liste(
            objekt(
              { lag: { type: 'integer', minimum: 1 }, beloep: { type: 'number', minimum: 0 } },
              ['lag']
            )
          ),
        },
        ['lag']
      )
    ),
  },
  [],
  // VS-U79: svaret på et varsel som står alene har ingen utregning
  // (`svaretGjelderEtVarsel`).
  [{ required: ['resultat', 'godkjent_beloep', 'poster'] }, objekt({}, [])]
);

/** Vederlagskravet, etter `KRAVINNHOLD.vederlag`: kravpostene, postene utenfor dem og trekket. */
/**
 * Den særskilte vederlagsjusteringen etter § 34.1.3 annet ledd, med oppgjørsformen (OV-U106,
 * OV-U107) og datoen etter VS-U86 punkt 12.
 */
export type Produktivitetspost = Pick<
  Kravpost,
  'oppgjoersform' | 'beloep' | 'anslag' | 'kostnadsoverslag'
> & { klar_over_utgiftene?: string };

export interface Vederlagsinnhold {
  kravposter: readonly Kravpost[];
  saerskilt: {
    produktivitet?: Produktivitetspost;
    rigg_og_drift?: { beloep: number };
  };
  trekker: readonly string[];
  trekker_saerskilt: readonly 'produktivitet'[];
}

/** Vederlagskravet i kravet. */
export function innholdIVederlaget(krav: Pick<Krav, 'innhold'>): Vederlagsinnhold {
  const innhold = krav.innhold as Partial<Vederlagsinnhold>;
  return {
    kravposter: innhold.kravposter ?? [],
    saerskilt: innhold.saerskilt ?? {},
    trekker: innhold.trekker ?? [],
    trekker_saerskilt: innhold.trekker_saerskilt ?? [],
  };
}

/** Kravet, lagret eller i kommandoen. */
type MedInnhold = Pick<Krav, 'innhold'> & { id?: string };

/**
 * Et krevd beløp i vederlagskravet, i øre, eller `null` når det ikke står i kravet. Et
 * beløp som ikke er et tall, kaster `Error` og ikke `UgyldigBeloep`: det står i kravet,
 * så det er en feil på serveren og ikke byggherrens ugyldige vurdering (#766).
 */
function lesKrevd(krav: MedInnhold, verdi: number | undefined): Oere | null {
  try {
    return beloep(verdi);
  } catch (feil) {
    if (!(feil instanceof UgyldigBeloep)) throw feil;
    throw new Error(
      `Det krevde beløpet i kravet ${krav.id ?? ''} kan ikke leses: ${feil.message}.`
    );
  }
}

/** OV-U23: kravet krever posten etter § 34.1.3 annet ledd (`saerskilt.produktivitet`). */
export const harProduktivitetspost = (krav: Krav): boolean =>
  innholdIVederlaget(krav).saerskilt.produktivitet !== undefined;

/**
 * Varselet kravposten viser til (`{ art: 'gitt' }`), eller `undefined` når posten sier at kravet er
 * varselet eller ikke sier noe (VS-U87 punkt 23 og beslutningsdelen).
 */
export const varseletPostenViserTil = (p: Pick<Kravpost, 'varsel'>): string | undefined =>
  p.varsel?.art === 'gitt' ? p.varsel.varsel : undefined;

/** Kravpostene i en lagret kravversjon (OV-U115 punkt 19). */
export const kravposterI = (krav: Pick<Krav, 'innhold'>): readonly Kravpost[] =>
  innholdIVederlaget(krav).kravposter;

/** Kravposten krever justerte enhetspriser (§ 34.3.2, KA-U68). */
export const justerteEnhetspriser = (post: Pick<Kravpost, 'oppgjoersform' | 'justert'>): boolean =>
  post.oppgjoersform === 'enhetspriser' && post.justert === true;

/** Varselet en kravpost med den oppgjørsformen trenger, eller `null` (VS-U48, KA-U68). */
export const varselhjemmel = (
  p: Pick<Kravpost, 'oppgjoersform' | 'justert'>
): Kravpostvarselhjemmel | null =>
  p.oppgjoersform === 'regningsarbeid' ? '34.4' : justerteEnhetspriser(p) ? '34.3.3' : null;

/** Den andre beregningsregelen, som byggherren kan mene (OV-U115 punkt 1 og 5). */
export const denAndreRegelen = (r: Beregningsregel): Beregningsregel =>
  r === 'enhetspriser' ? 'regningsarbeid' : 'enhetspriser';

/** Det krevde beløpet i en kravpost med fast sum, i øre, eller `null` etter en beregningsregel. */
export const krevdIKravposten = (krav: MedInnhold, post: Kravpost): Oere | null =>
  post.oppgjoersform === 'tilbud' ? lesKrevd(krav, post.beloep) : null;

/** Kravet eller svaret på det for en kravpost eller den særskilte posten, i øre. */
export interface BeloepIPosten {
  gjelder?: string;
  saerskilt?: 'produktivitet';
  bestrider?: string;
  beloep: Oere | null;
}

/** Det krevde per kravpost med utsagnet den bestrider, og for den særskilte posten når kravet har den. */
export const krevdIVederlaget = (krav: Pick<Krav, 'innhold'>): BeloepIPosten[] => [
  ...kravposterI(krav).map((p) => ({
    gjelder: p.id,
    bestrider: p.bestrider,
    beloep: krevdIKravposten(krav, p),
  })),
  ...(produktivitetspostI(krav)
    ? [{ saerskilt: 'produktivitet' as const, beloep: krevdProduktivitet(krav) }]
    : []),
];

/** Det krevde beløpet for rigg og drift i forlenget byggetid, i øre, eller `null` uten posten (OV-U89 punkt 17). */
export const krevdRigg = (krav: Krav): Oere | null =>
  lesKrevd(krav, innholdIVederlaget(krav).saerskilt.rigg_og_drift?.beloep);

/**
 * Datoen TE oppgir i kravet å ha blitt klar over at utgiftene etter § 34.1.3 annet ledd ville
 * påløpe (VS-U86 punkt 12), eller `undefined`.
 */
export const kunnskapsdatoIKravet = (krav: Pick<Krav, 'innhold'>): string | undefined =>
  innholdIVederlaget(krav).saerskilt.produktivitet?.klar_over_utgiftene;

/** Den særskilte vederlagsjusteringen i kravet, eller `undefined` uten posten. */
export const produktivitetspostI = (krav: Pick<Krav, 'innhold'>): Produktivitetspost | undefined =>
  innholdIVederlaget(krav).saerskilt.produktivitet;

/**
 * Det krevde beløpet i posten etter § 34.1.3 annet ledd, i øre, eller `null` uten posten eller
 * når posten følger en beregningsregel (OV-U106).
 */
export const krevdProduktivitet = (krav: MedInnhold): Oere | null => {
  const post = produktivitetspostI(krav);
  return post?.oppgjoersform === 'tilbud' ? lesKrevd(krav, post.beloep) : null;
};

/**
 * Summen av de krevde faste beløpene i kravet, i øre: kravpostene med fast sum, kravet etter
 * § 34.1.3 annet ledd og rigg og drift. En kravpost etter en beregningsregel har ikke et krevd
 * beløp og regnes ikke med (OV-U115 punkt 2 og 19, OV-U73).
 */
export const krevdSamlet = (krav: Krav): Oere =>
  kravposterI(krav).reduce((sum, p) => sum + (krevdIKravposten(krav, p) ?? 0n), 0n) +
  (krevdProduktivitet(krav) ?? 0n) +
  (krevdRigg(krav) ?? 0n);

/**
 * Summen av de faste beløpene i øre, eller `null` når ingen post har et fast beløp, og antallet
 * kravposter uten fast beløp, som summen ikke regner med (OV-U73, KA-U61, KA-U72).
 */
export interface FasteBeloep {
  sum: Oere | null;
  utenFastBeloep: number;
}

/**
 * Det TE krever: `krevdSamlet`, og kravpostene etter en beregningsregel, som ikke har et krevd
 * beløp (KA-U61). Et fast beløp er alltid over 0 kr i skjemaet, så 0 kr betyr ingen post med
 * fast beløp.
 */
export function fasteBeloepIKravet(krav: Krav): FasteBeloep {
  const samlet = krevdSamlet(krav);
  return {
    sum: samlet > 0n ? samlet : null,
    utenFastBeloep: [...kravposterI(krav), produktivitetspostI(krav)].filter(
      (p) => p !== undefined && etterBeregningsregel(p)
    ).length,
  };
}

/**
 * Det byggherren godkjenner om ingen påberopelse fører fram: summen av beløpene i standpunktene, som
 * leseren har kontrollert mot utregningen (OV-U31), og kravpostene uten fast beløp
 * (`utenFastBeloep`, KA-U72). Uten et standpunkt med beløp er summen `null`.
 */
export function fasteBeloepISvaret(svar: Pick<Svar, 'standpunkter'>): FasteBeloep {
  const beloepene = svar.standpunkter.flatMap((s) =>
    s.art === 'beloep' && s.godkjent !== undefined ? [beloep(s.godkjent)!] : []
  );
  return {
    sum: beloepene.length ? beloepene.reduce((a, b) => a + b, 0n) : null,
    utenFastBeloep: utenFastBeloep(svar.standpunkter).size,
  };
}

/**
 * OV-U27, VS-U5, OV-U22, KA-U72: beløpet en post har i laget `lag`, når `foerste` er det første
 * laget etter påberopelsen etter § 34.1.2: 0 kr i laget for påberopelsen, beløpet etter
 * begrensningen etter § 34.1.3 i laget etter den, og ellers det byggherren godkjenner for posten.
 * `begrenset` står bare når begrensningen rammer posten, og et beløp er `null` når posten ikke
 * har et fast beløp (OV-U106). Utregningen regner lagene med den (`postresultater`), og enigheten
 * leser det første laget (`prinsipaltIVederlaget`).
 */
export function beloepILaget(
  post: { godkjent: Oere | null; begrenset?: Oere | null },
  foerste: number,
  lag: number
): Oere | null {
  if (lag < foerste) return 0n;
  return lag === foerste && post.begrenset !== undefined ? post.begrenset : post.godkjent;
}

/** Utregningen i et svar på vederlaget. */
export const utregningIVederlaget = (utregning: Record<string, unknown>): Vederlagsutregning =>
  utregning as unknown as Vederlagsutregning;

/**
 * Svaret avslår prinsipalt hele kravposten eller den særskilte posten, også når varselet kom for
 * sent (EO-U73 ledd 1).
 */
export function vederlagskravetErAvslaatt(
  svar: Pick<Svar, 'standpunkter' | 'utregning'>,
  kravet: { gjelder?: string; saerskilt?: 'produktivitet' }
): boolean {
  if (!('poster' in svar.utregning)) return false;
  const posten = postenIStandpunktet(kravet);
  if (beloepeneILagene(svar.utregning).get(posten)?.[0] !== 0) return false;
  const forSent = svar.standpunkter.some(
    (s) => kravet.saerskilt && s.art === 'rettidighet' && s.hjemmel === '34.1.3' && !s.iTide
  );
  return (
    forSent ||
    !svar.standpunkter.some(
      (s) => s.art === 'beloep' && s.blirNull && postenIStandpunktet(s) === posten
    )
  );
}

/**
 * Beløpet byggherren godkjente for hver post i svaret, ett per lag fra det første. `null` der
 * posten ikke har et fast beløp i laget (KA-U72).
 */
export const beloepeneILagene = (
  utregning: Record<string, unknown>
): Map<string, (number | null)[]> =>
  new Map(
    utregningIVederlaget(utregning).poster.map((p) => [
      p.gjelder ?? p.saerskilt!,
      p.lag.map((l) => l.beloep ?? null),
    ])
  );

/** Svaret godkjenner et beløp for en post i et av lagene (HF-U23 punkt 1). */
export const godkjennerBeloepIEtLag = (utregning: Record<string, unknown>): boolean =>
  [...beloepeneILagene(utregning).values()].some((lagene) => lagene.some((b) => (b ?? 0) > 0));

/** Posten i standpunktet: kravposten `gjelder` eller den særskilte posten (OV-U106). */
export const postenIStandpunktet = (s: { gjelder?: string; saerskilt?: string }): string =>
  s.saerskilt ?? s.gjelder!;

/**
 * Posten et standpunkt i svaret på kravet gjelder, etter `postenIStandpunktet`, eller `undefined`
 * for et standpunkt som ikke gjelder en post. Rettidigheten etter § 34.3.3 og § 34.4 gjelder
 * kravposten (`gjelder`).
 */
export const postenSomStandpunktetGjelder = (s: Standpunkt): string | undefined =>
  'saerskilt' in s && s.saerskilt ? s.saerskilt : 'gjelder' in s ? s.gjelder : undefined;

/** Kravposten `gjelder` eller den særskilte posten i et element skjemaet har kontrollert. */
const postenIElementet = (
  e: Record<string, unknown>
): { gjelder: string } | { saerskilt: 'produktivitet' } =>
  'gjelder' in e ? { gjelder: e.gjelder as string } : { saerskilt: 'produktivitet' };

/**
 * Et standpunkt bare vederlaget har, lest av elementet leseren har kontrollert mot skjemaet, med
 * beløpet fra utregningen, eller `null` for en annen art. Kaster `Uforstaatt`.
 */
function standpunktIVederlaget(
  e: Record<string, unknown>,
  utregning: Record<string, unknown>,
  sti: string
): Standpunkt | null {
  const id = e.id as string;
  const art = e.art as Standpunktsart;
  const vederlag = utregningIVederlaget(utregning);
  switch (art) {
    case 'oppgjoersform': {
      // OV-U106: standpunktet gjelder kravposten eller den særskilte posten, ikke begge (MM-U2).
      if ('gjelder' in e === 'saerskilt' in e)
        throw new Uforstaatt(`${sti}: oppgjørsformen gjelder ikke nøyaktig én post`);
      const hjemmel = e.hjemmel as '34.2.2' | '34.3' | '34.4';
      const kreverTilbud = e.krever_tilbud === true;
      // Arbeidsvalget i #479: oppgjørsformen byggherren mener, står bare uten aksept. KA-U71 og
      // svar 3 A 10.11: med kravet om tilbud kan den mangle, og kravet gjelder bare en
      // beregningsregel og bare uten aksept.
      if (
        (e.aksepterer && 'oensket_oppgjoersform' in e) ||
        (!e.aksepterer && !kreverTilbud && !('oensket_oppgjoersform' in e))
      )
        throw new Uforstaatt(
          `${sti}: oppgjørsformen i standpunktet til oppgjørsformen stemmer ikke med aksepten`
        );
      if (kreverTilbud && (e.aksepterer || hjemmel === '34.2.2'))
        throw new Uforstaatt(
          `${sti}: kravet om tilbud står bare for en beregningsregel byggherren ikke godtar (KA-U69, KA-U71)`
        );
      // OV-U115 punkt 1 og 5: byggherren mener ikke den beregningsregelen TE krever.
      if (OPPGJOERSFORM_I_HJEMMELEN[hjemmel] === e.oensket_oppgjoersform)
        throw new Uforstaatt(`${sti}: byggherren mener den oppgjørsformen TE krever`);
      return {
        id,
        art,
        ...postenIElementet(e),
        hjemmel,
        aksepterer: e.aksepterer as boolean,
        ...('oensket_oppgjoersform' in e
          ? { oensket: e.oensket_oppgjoersform as 'enhetspriser' }
          : {}),
        ...(kreverTilbud ? { kreverTilbud: true as const } : {}),
      };
    }
    case 'justering':
      return {
        id,
        art,
        gjelder: e.gjelder as string,
        hjemmel: '34.3.2',
        godtar: e.godtar as boolean,
      };
    case 'beloep':
      if ('gjelder' in e === 'saerskilt' in e)
        throw new Uforstaatt(`${sti}: beløpet gjelder ikke nøyaktig én post`);
      // Rigg og drift er ikke i kjernens svar ennå (#1663), så standpunktet er ikke forstått (MM-U2).
      if (e.saerskilt === 'rigg_og_drift')
        throw new Uforstaatt(`${sti}: rigg og drift er ikke i kjernens svar ennå`);
      return {
        id,
        art,
        resultat: vederlag.subsidiaert_resultat ?? vederlag.resultat,
        ...('beloep' in e ? { godkjent: e.beloep as number } : {}),
        ...(e.blir_null ? { blirNull: true } : {}),
        ...postenIElementet(e),
      };
    default:
      return null;
  }
}

/**
 * OV-U27, OV-U28, KA-U57: i vederlaget står § 34.1.2, oppgjørsformen og beløpet for hver kravpost,
 * § 34.1.3 og posten etter § 34.1.3 annet ledd i den rekkefølgen. § 34.1.2, § 34.1.3 og posten
 * står høyst én gang, og hver kravpost har høyst ett standpunkt til oppgjørsformen, rett foran
 * beløpet, og ett beløp. OV-U31: postene summerer til det byggherren godkjenner om ingen påberopelse
 * fører fram.
 */
function kontrollerVederlagsstandpunktene(
  ut: Standpunkt[],
  utregning: Record<string, unknown>,
  sti: string
): void {
  if (svaretGjelderEtVarsel({ standpunkter: ut }))
    return kontrollerSvaretPaaVarselet(ut, utregning, sti);
  kontrollerSvaretPaaKravet(ut, utregningIVederlaget(utregning), sti);
}

/**
 * VS-U79, VS-U87 punkt 30–32: i svaret på et varsel som står alene står
 * rettidigheten og justeringen, i den rekkefølgen og hver høyst én gang for hvert varsel. Svaret har
 * ingen utregning.
 */
function kontrollerSvaretPaaVarselet(
  ut: Standpunkt[],
  utregning: Record<string, unknown>,
  sti: string
): void {
  // VS-U96 punkt 38: svaret bare på varselet i kravet har standpunktene for hver kravpost etter
  // hverandre. At svaret på et varsel som står alene gjelder ett varsel, kontrollerer utledningen.
  const grupper: { gjelder: string | undefined; arter: string[] }[] = [];
  const hovedvarselet = ut.filter((s) => s.art === 'rettidighet' && s.hjemmel === '34.1.2');
  if (hovedvarselet.length > 1 || (hovedvarselet.length && ut[0] !== hovedvarselet[0]))
    throw new Uforstaatt(`${sti}: standpunktet etter punkt 34.1.2 må stå først og høyst én gang`);
  for (const s of hovedvarselet.length && ut.length > 1 ? ut.slice(1) : ut) {
    const gjelder = 'gjelder' in s ? s.gjelder : undefined;
    if (grupper.at(-1)?.gjelder === gjelder) grupper.at(-1)!.arter.push(s.art);
    else grupper.push({ gjelder, arter: [s.art] });
  }
  if (
    grupper.some(
      (g) =>
        g.gjelder === undefined ||
        !['rettidighet', 'justering', 'rettidighet justering'].includes(g.arter.join(' '))
    ) ||
    new Set(grupper.map((g) => g.gjelder)).size !== grupper.length
  )
    throw new Uforstaatt(
      `${sti}: standpunktene i svaret på varselet står ikke i rekkefølgen varselet og justeringen for hvert varsel`
    );
  if (Object.keys(utregning).length)
    throw new Uforstaatt(`${sti}: svaret på et varsel har en utregning`);
  // VS-U87 punkt 32: svaret på varselet har ikke beløpet etter begrensningen (VS-U5).
  if (ut.some((s) => s.art === 'rettidighet' && s.begrenset !== undefined))
    throw new Uforstaatt(`${sti}: svaret på et varsel har beløpet etter begrensningen`);
}

function kontrollerSvaretPaaKravet(
  ut: Standpunkt[],
  utregning: Vederlagsutregning,
  sti: string
): void {
  if (!ut.some((s) => s.art === 'beloep'))
    throw new Uforstaatt(`${sti}: svaret på vederlag mangler standpunktet beloep`);
  const plass = (s: Standpunkt) =>
    s.art === 'rettidighet'
      ? s.hjemmel === '34.1.2'
        ? 0
        : s.hjemmel === '34.1.3'
          ? 3
          : 1
      : (s.art === 'oppgjoersform' || s.art === 'justering' || s.art === 'beloep') &&
          !('saerskilt' in s && s.saerskilt)
        ? 1
        : // OV-U106: standpunktet til oppgjørsformen for den særskilte posten står foran beløpet.
          s.art === 'oppgjoersform'
          ? 3.5
          : s.art === 'beloep'
            ? 4
            : -1;
  const plasser = ut.map(plass);
  const sett = new Set<string>();
  // KA-U64, KA-U68: for hver kravpost oppgjørsformen, varselet etter § 34.3.3 eller § 34.4 og
  // justeringen, i den rekkefølgen og hver høyst én gang, rett foran beløpet for samme kravpost.
  const rekkefoelgen = ['oppgjoersform', 'rettidighet', 'justering', 'beloep'];
  const gjelder = (s: Standpunkt | undefined) =>
    s && 'gjelder' in s && !('saerskilt' in s && s.saerskilt) ? s.gjelder : undefined;
  /** Indeksen til beløpet som avslutter kravposten som begynner i `i`, eller -1. */
  const slutten = (i: number): number => {
    const g = gjelder(ut[i]);
    if (g === undefined || sett.has(g)) return -1;
    sett.add(g);
    let n = i;
    while (ut[n]!.art !== 'beloep') {
      const neste = ut[n + 1];
      if (
        gjelder(neste) !== g ||
        rekkefoelgen.indexOf(neste!.art) <= rekkefoelgen.indexOf(ut[n]!.art)
      )
        return -1;
      n++;
    }
    return n;
  };
  let iKravpostene = true;
  for (let i = 0; i < ut.length && iKravpostene; i++)
    if (plasser[i] === 1) {
      const n = slutten(i);
      if (n < 0) iKravpostene = false;
      else i = n;
    }
  if (
    plasser.some((p, i) => i > 0 && (p < plasser[i - 1] || (p === plasser[i - 1] && p !== 1))) ||
    !iKravpostene
  )
    throw new Uforstaatt(
      `${sti}: standpunktene i vederlaget står ikke i rekkefølgen § 34.1.2, oppgjørsformen og beløpet for hver kravpost, § 34.1.3 og posten etter annet ledd`
    );
  // KA-U72: standpunktet til beløpet står uten beløp når, og bare når, tilbudet ikke er akseptert
  // eller kravposten følger en beregningsregel (OV-U115 punkt 5).
  const utenBeloep = utenFastBeloep(ut);
  const regelposter = new Set(
    ut.flatMap((s) =>
      s.art === 'oppgjoersform' && s.hjemmel !== '34.2.2' ? [postenIStandpunktet(s)] : []
    )
  );
  for (const s of ut)
    if (s.art === 'beloep' && (s.godkjent === undefined) !== utenBeloep.has(postenIStandpunktet(s)))
      throw new Uforstaatt(
        s.godkjent === undefined
          ? `${sti}: standpunktet til beløpet står uten beløp, men byggherren aksepterer tilbudet for posten (KA-U72)`
          : regelposter.has(postenIStandpunktet(s))
            ? `${sti}: standpunktet til beløpet har et beløp, men kravposten følger en beregningsregel (OV-U115 punkt 5)`
            : `${sti}: standpunktet til beløpet har et beløp, men byggherren aksepterer ikke tilbudet for posten (KA-U72)`
      );
  // VS-U5: begrensningen etter § 34.1.3 gjelder posten etter annet ledd.
  if (plasser.includes(3) && !plasser.includes(4))
    throw new Uforstaatt(`${sti}: rettidigheten etter § 34.1.3 står uten posten etter annet ledd`);
  const begrenset = ut.find((s) => s.art === 'rettidighet' && s.hjemmel === '34.1.3');
  // VS-U5, OV-U106: svaret på kravet har beløpet etter begrensningen når, og bare når, varselet
  // kom for sent og byggherren godkjenner fast sum for posten (OV-U89 punkt 8). Ellers er
  // begrensningen uten beløp.
  const fastSum = !utenBeloep.has('produktivitet');
  if (
    begrenset?.art === 'rettidighet' &&
    (!begrenset.iTide && fastSum) !== (begrenset.begrenset !== undefined)
  )
    throw new Uforstaatt(
      begrenset.begrenset === undefined
        ? `${sti}: beløpet etter begrensningen mangler, men varselet etter § 34.1.3 kom for sent`
        : `${sti}: beløpet etter begrensningen står, men byggherren godkjenner ikke fast sum for posten, eller varselet kom i tide (OV-U106)`
    );
  // Valg 2 i #1047: beløpet etter begrensningen er høyst det byggherren godkjenner for posten.
  const post = ut.find((s) => s.art === 'beloep' && s.saerskilt);
  if (
    begrenset?.art === 'rettidighet' &&
    begrenset.begrenset !== undefined &&
    post?.art === 'beloep'
  ) {
    // Skjemaet har alt avvist et negativt beløp.
    if (beloep(begrenset.begrenset)! > beloep(post.godkjent)!)
      throw new Uforstaatt(
        `${sti}: beløpet etter begrensningen er høyere enn det byggherren godkjenner for posten`
      );
  }
  const poster = ut.flatMap((s) =>
    s.art === 'beloep' && s.godkjent !== undefined ? [s.godkjent] : []
  );
  const samlet = poster.reduce((a, b) => a + (beloep(b) ?? 0n), 0n);
  const total = utregning.subsidiaert_godkjent_beloep ?? utregning.godkjent_beloep;
  if (samlet !== beloep(total))
    throw new Uforstaatt(
      `${sti}: postene summerer ikke til det byggherren godkjenner om ingen påberopelse fører fram`
    );
}

/**
 * OV-U31, KA-U57 (e): utregningen har én rad per beløp i standpunktene, i samme rekkefølge og med
 * samme post, og like mange lag i hver rad. Antallet lag er det høyeste laget i
 * beslutningsgrunnlaget (`kontrollerRadene`). Beløpet i det siste laget er det byggherren godkjenner
 * for posten. Et lag uten beløp står bare for en kravpost der tilbudet ikke er akseptert, og en
 * slik kravpost har 0 kr i laget for § 34.1.2 når påberopelsen har virkning, og ellers ikke
 * beløp (KA-U72, OV-U27). Det byggherren godkjenner prinsipalt og subsidiært, er summen av det
 * første og det siste laget, og det subsidiære står bare med mer enn ett lag.
 */
function kontrollerUtregningenPerPost(
  ut: Standpunkt[],
  utregning: Vederlagsutregning,
  virkninger: Standpunktsvirkning[],
  sti: string,
  lestMed: readonly { hjemmel: Innsigelseshjemmel }[]
): void {
  const rader = utregning.poster;
  const beloepene = ut.filter((s) => s.art === 'beloep');
  const utenAksept = utenFastBeloep(ut);
  const hele = ut.find((s) => s.art === 'rettidighet' && s.hjemmel === '34.1.2');
  // VS-U119: innsigelsen etter § 34.1.2 et svar lagt til ble lest med, står i det første laget.
  const prekludert = Number(
    (hele !== undefined &&
      typeof virkninger.find((v) => v.standpunkt === hele.id)?.virkning === 'number') ||
      lestMed.some((x) => x.hjemmel === '34.1.2')
  );
  // VS-U120: begrensningen etter § 34.1.3 et svar lagt til ble lest med, står uten beløp i laget
  // etter § 34.1.2.
  const begrensetUtenBeloep = lestMed.some((x) => x.hjemmel === '34.1.3');
  const feil = (hva: string) => new Uforstaatt(`${sti}.utregning.poster: ${hva}`);
  const antall = kontrollerRadene(rader, beloepene, virkninger, 'beløpet', feil, (r, b, i) => {
    if (beloep(r.lag.at(-1)!.beloep) !== beloep(b.godkjent))
      throw feil(`rad ${i + 1} har ikke beløpet byggherren godkjenner i det siste laget`);
    if (!utenAksept.has(r.gjelder ?? r.saerskilt!)) {
      const lestMed = begrensetUtenBeloep && r.saerskilt === 'produktivitet';
      if (r.lag.some((l, n) => !('beloep' in l) !== (lestMed && n === prekludert)))
        throw feil(
          lestMed
            ? `rad ${i + 1} har ikke begrensningen uten beløp og ellers beløpet, men svaret er lest med innsigelsen etter § 34.1.3 (VS-U120)`
            : `rad ${i + 1} mangler beløpet i et lag, men byggherren aksepterer tilbudet for posten (KA-U72)`
        );
    } else if (r.lag.some((l, n) => (n < prekludert ? beloep(l.beloep) !== 0n : 'beloep' in l)))
      throw feil(
        `rad ${i + 1} har ikke 0 kr i laget for § 34.1.2 og ellers ingen beløp, men byggherren aksepterer ikke tilbudet for posten (KA-U72, OV-U27)`
      );
  });
  const summen = (n: number) =>
    rader.map((r) => r.lag.at(n)!).reduce((a, l) => a + (beloep(l.beloep) ?? 0n), 0n);
  if (summen(0) !== beloep(utregning.godkjent_beloep))
    throw feil('det første laget summerer ikke til det byggherren godkjenner prinsipalt');
  if (antall > 1 !== 'subsidiaert_godkjent_beloep' in utregning)
    throw feil('det subsidiære beløpet står ikke nøyaktig når svaret har mer enn ett lag');
  if (antall > 1 && summen(-1) !== beloep(utregning.subsidiaert_godkjent_beloep))
    throw feil('det siste laget summerer ikke til det byggherren godkjenner subsidiært');
}

/** OV-U115 punkt 5: oppgjørsformen TE krever etter en beregningsregel, i hjemmelen. */
const OPPGJOERSFORM_I_HJEMMELEN = {
  '34.2.2': null,
  '34.3': 'enhetspriser',
  '34.4': 'regningsarbeid',
} as const;

/**
 * Postene uten fast beløp i svaret, etter `postenIStandpunktet`: tilbudet er ikke akseptert
 * (KA-U72), eller posten følger en beregningsregel (OV-U115 punkt 5, OV-U106).
 */
export const utenFastBeloep = (ut: readonly Standpunkt[]): Set<string> =>
  new Set(
    ut.flatMap((s) =>
      s.art === 'oppgjoersform' && (!s.aksepterer || s.hjemmel !== '34.2.2')
        ? [postenIStandpunktet(s)]
        : []
    )
  );

/**
 * En innsigelse i vederlagssvaret, som et senere lag gjelder hvis den ikke fører frem (LV-U34,
 * OV-U32): et varsel byggherren påberoper kom for sent, unntatt etter § 34.4, en beregningsregel byggherren ikke godtar
 * og en justering av enhetsprisene byggherren ikke godtar. Brevteksten leser den, og visningen
 * skal lese den (#2242). Om innsigelsen har virkning og et lag, for eksempel etter § 34.1.2 når
 * varslingsplikten ikke gjelder, står i virkningene (`vederlagsvirkninger`), ikke her.
 */
export function erInnsigelseIVederlaget(s: Standpunkt): boolean {
  return (
    // KA-U64: standpunktet til varselet etter § 34.4 har ingen virkning.
    (s.art === 'rettidighet' && !s.iTide && s.hjemmel !== '34.4') ||
    (s.art === 'oppgjoersform' && !s.aksepterer) ||
    (s.art === 'justering' && !s.godtar)
  );
}

/**
 * En innsigelse i vederlaget som kan ramme et senere lag (OV-U32). Varselet etter § 34.3.3 og
 * beregningsregelen gjelder kravposten `gjelder` (OV-U117).
 */
export type InnsigelseIVederlaget =
  | { innsigelse: '34.1.2' | '34.1.3' }
  | { innsigelse: '34.3.3'; gjelder: string }
  | { oppgjoersform: string };

/**
 * Det standpunktet `s` i et tidligere lag kan ramme et senere lag i vederlaget med (OV-U32), etter
 * sporets predikat (`erInnsigelseIVederlaget`). Skjemaet (`lagIVederlaget` i `kommando.ts`) og brevet
 * (`svarlagene.ts` i visningen) leser det samme. Justeringen rammer ikke noe senere lag: den står i
 * samme lag som beløpet for kravposten (`lagIKravposten`).
 */
export function innsigelsenIVederlaget(s: Standpunkt): InnsigelseIVederlaget | null {
  if (!erInnsigelseIVederlaget(s)) return null;
  if (s.art === 'oppgjoersform') return { oppgjoersform: postenIStandpunktet(s) };
  if (s.art !== 'rettidighet') return null;
  if (s.hjemmel === '34.1.2' || s.hjemmel === '34.1.3') return { innsigelse: s.hjemmel };
  if (s.hjemmel === '34.3.3') return { innsigelse: '34.3.3', gjelder: s.gjelder };
  return null;
}

/**
 * Om innsigelsen `i` rammer standpunktene til kravposten `post` (OV-U22, VS-U5, OV-U117). Posten
 * etter § 34.1.3 annet ledd er ikke en kravpost.
 */
export function rammerKravposten(i: InnsigelseIVederlaget, post: string): boolean {
  if ('oppgjoersform' in i) return i.oppgjoersform === post;
  return i.innsigelse === '34.3.3' ? i.gjelder === post : i.innsigelse === '34.1.2';
}

/**
 * Om innsigelsen `i` rammer standpunktene til posten `post`: kravposten med id-en, eller den
 * særskilte justeringen etter § 34.1.3 annet ledd (`null`), som varselet etter § 34.1.2 og
 * § 34.1.3 og standpunktet til oppgjørsformen for posten rammer (OV-U22, OV-U117, OV-U106).
 */
export function rammerPosten(i: InnsigelseIVederlaget, post: string | null): boolean {
  if (post !== null) return rammerKravposten(i, post);
  if ('oppgjoersform' in i) return i.oppgjoersform === 'produktivitet';
  return i.innsigelse === '34.1.2' || i.innsigelse === '34.1.3';
}

/** Det som er vederlagets eget i lesingen av svaret (`SVARLESING` i `format/leser.ts`). */
export const LESING_I_VEDERLAGET = {
  standpunkt: standpunktIVederlaget,
  // Oppgjørsformen og beløpet gjentar seg per kravpost.
  gjentas: true,
  // VS-U24, OV-U22: rettidigheten etter § 34.1.3. KA-U64: varselet etter § 34.3.3 eller § 34.4
  // for en kravpost.
  rettidighet: ['34.1.3', '34.3.3', '34.4'],
  subsidiaertVerdi: 'subsidiaert_godkjent_beloep',
  kontrollerStandpunktene: kontrollerVederlagsstandpunktene,
  kontrollerUtregningen: (
    ut: Standpunkt[],
    utregning: Record<string, unknown>,
    virkninger: Standpunktsvirkning[],
    sti: string,
    lestMed: readonly { hjemmel: Innsigelseshjemmel }[]
  ) =>
    svaretGjelderEtVarsel({ standpunkter: ut })
      ? undefined
      : kontrollerUtregningenPerPost(ut, utregningIVederlaget(utregning), virkninger, sti, lestMed),
  // OV-U32, OV-U33: en beregningsregel byggherren ikke godtar og et tilbud byggherren ikke
  // aksepterer, er innsigelser som rammer bare posten (arbeidsvalg 1 punkt 2 i spørsmålsfila
  // 09.11 for #1663, #1760).
  innsigelserMotPosten: (standpunkter: Standpunkt[]) =>
    new Set(
      standpunkter.flatMap((s) => (s.art === 'oppgjoersform' && !s.aksepterer ? [s.id] : []))
    ),
} satisfies Svarlesing;
