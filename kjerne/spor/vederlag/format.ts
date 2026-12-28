/**
 * Formatet for vederlaget (#1783): skjemaene for kravet, standpunktene og utregningen i svaret,
 * og tilgangen til kravinnholdet og utregningen med typen for sporet. De felles modulene i
 * `format/` slår opp her.
 */

import { beloep, UgyldigBeloep, type Oere } from '../../regler/beloep.ts';
import {
  avslaarJusteringen,
  vilkaarForForm,
  girIkkeOppgjoer,
  type Formvilkaar,
} from '../../regler/vederlag.ts';
import {
  artfelt,
  ID,
  KALENDERDAG,
  FOERST_GITT,
  MOT_VARSLENE,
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
  KRAVPOSTVARSLER,
  MENER_OM_VARSELET,
  type Dokument,
  type Hjemmel,
  type Beregningsregel,
  type Krav,
  type Kravpost,
  type Kravpostvarsel,
  type Kravpostvarselhjemmel,
  type Standpunkt,
  type Standpunktsart,
  type Svar,
  type VarselOmVederlaget,
  type Vederlagsutregning,
  type Vederlagsvilkaar,
  VEDERLAGSVILKAAR,
} from '../../typer.ts';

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

/** Betegnelsen kommandoen tildeler en kravpost: P1, P2 … (KA-U53). */
export const BETEGNELSE = '^P[1-9][0-9]*$';

const HENVISNING: Skjema = objekt(
  { hendelse: ID, dokument: ID, element: ID, dato: KALENDERDAG },
  ['dato'],
  [
    { required: ['hendelse'], properties: { dokument: { enum: [] } } },
    { required: ['dokument'], properties: { hendelse: { enum: [] } } },
  ]
);
/** Kunnskapsdatoen står bare i et varsel etter § 34.1.3 (VS-U146 punkt 17). */
const BARE_ETTER_3413: Skjema[] = [
  { properties: { hjemmel: { const: '34.1.3' } } },
  { properties: { klar_over_utgiftene: { enum: [] }, utgifter: { enum: [] } } },
];
export const KRAVPOSTVARSEL = objekt(
  {
    id: ID,
    hjemmel: { enum: [...KRAVPOSTVARSLER] },
    henvisning: HENVISNING,
    gjelder: TEKST,
    utgifter: { enum: ['produktivitet', 'rigg_og_drift'] },
    klar_over_utgiftene: KALENDERDAG,
  },
  ['id', 'hjemmel', 'henvisning'],
  BARE_ETTER_3413
);

/** Varselet kommandoen viser til: kravet selv, et brev i saken eller et dokument (VS-U146 punkt 9 og 10). */
const VALGET = {
  kravet: { kravet: { const: true } },
  brevet: { varsel: ID },
  dokumentet: { varsel: ID, dokument: ID, dato: KALENDERDAG },
} as const;
const valget = (felles: Record<string, Skjema>, paakrevd: string[]): Skjema[] =>
  Object.values(VALGET).map((v) => objekt({ ...felles, ...v }, [...paakrevd, ...Object.keys(v)]));
const KRAVPOSTVARSELVALG: Skjema = {
  anyOf: valget(
    {
      hjemmel: { enum: [...KRAVPOSTVARSLER] },
      gjelder: TEKST,
      utgifter: { enum: ['produktivitet', 'rigg_og_drift'] },
      klar_over_utgiftene: KALENDERDAG,
    },
    ['hjemmel']
  ),
};
/** Varselet etter § 34.1.2 kommandoen viser til. Bare et krav kan selv være varselet. */
export const VEDERLAGSVARSELVALG = (medKravet: boolean): Skjema => ({
  anyOf: valget({}, []).slice(medKravet ? 0 : 1),
});
const VARSEL_OM_VEDERLAGET = objekt(
  { id: ID, hjemmel: { const: '34.1.2' }, henvisning: HENVISNING },
  ['id', 'hjemmel', 'henvisning']
);
/** Det korte brevet som viser til et varsel etter § 34.1.2 etter kravet (VS-U163 punkt 2, VS-U164). */
export const VISER_TIL_VARSEL: Skjema = objekt(
  { ...artfelt('viser_til_varsel'), gjelder: ID, til: liste(VARSEL_OM_VEDERLAGET) },
  ['id', 'art', 'gjelder', 'til']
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
    // OV-U152: kravet etter § 34.1.3 annet ledd.
    saerskilt: { const: 'produktivitet' },
    varsler: liste(lagret ? KRAVPOSTVARSEL : KRAVPOSTVARSELVALG),
  };
  const paakrevd = lagret
    ? ['id', 'betegnelse', 'beskrivelse', 'oppgjoersform']
    : ['beskrivelse', 'oppgjoersform'];
  return {
    anyOf: [
      objekt({ ...felles, saerskilt: { const: 'rigg_og_drift' }, beloep: POSITIVT_BELOEP }, [
        ...paakrevd.filter((f) => f !== 'oppgjoersform'),
        'saerskilt',
        'beloep',
      ]),
      objekt({ ...felles, oppgjoersform: { const: 'tilbud' }, beloep: POSITIVT_BELOEP }, [
        ...paakrevd,
        'beloep',
      ]),
      objekt(
        {
          ...felles,
          oppgjoersform: { const: 'enhetspriser' },
          justert: { enum: [false] },
          enhetspris: TEKST,
          anslag: POSITIVT_BELOEP,
        },
        paakrevd
      ),
      objekt(
        {
          ...felles,
          oppgjoersform: { const: 'enhetspriser' },
          justert: { const: true },
          enhetspris: TEKST,
          anslag: POSITIVT_BELOEP,
        },
        [...paakrevd, 'justert', 'enhetspris']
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
 * Innholdet i vederlagskravet, lagret eller i kommandoen. `trekker` er kravpostene fra forrige versjon TE trekker (KA-U56).
 * Formen følger OV-U115 punkt 19–22 og arbeidsvalget 07.11 i domenetabellen.
 */
export function vederlagsinnhold(lagret: boolean): {
  properties: Skjema;
  required: string[];
} {
  return {
    properties: {
      kravposter: liste(kravpost(lagret)),
      trekker: liste(ID),
      // VS-U164: varslene etter § 34.1.2 totalentreprenøren selv viser til.
      viser_til: liste(lagret ? VARSEL_OM_VEDERLAGET : VEDERLAGSVARSELVALG(true)),
    },
    required: ['kravposter'],
  };
}

/** FM-59: byggherrens svar på varselet etter punkt 34.4 i et fullt svar. Uten `mener` har de ingen merknad. */
export const MERKNAD_I_VEDERLAGET = objekt(
  {
    ...artfelt('merknad'),
    gjelder: ID,
    mener: { enum: [...MENER_OM_VARSELET] },
    mot_varslene: MOT_VARSLENE,
    foerst_gitt: FOERST_GITT,
    utpekt: { const: true },
  },
  ['id', 'art', 'gjelder']
);

/**
 * Skjemaene for standpunktene bare vederlaget har. Rettidigheten er felles og står i
 * `STANDPUNKT` i `format/format.ts`.
 */
export const STANDPUNKT_I_VEDERLAGET: Record<'beloep' | 'oppgjoersform' | 'justering', Skjema> = {
  // OV-U26, OV-U31: beløpet byggherren godkjenner for posten uten begrensningen etter § 34.1.3.
  // Uten `beloep` når tilbudet for kravposten ikke er akseptert (KA-U72, `kontrollerVederlagsstandpunktene`).
  beloep: objekt(
    {
      ...artfelt('beloep'),
      beloep: { type: 'number', minimum: 0 },
      rekkefolge: {
        type: 'array',
        minItems: 1,
        items: { enum: [...VEDERLAGSVILKAAR] },
      },
      blir_null: { const: true },
      staar_igjen: { type: 'string', minLength: 1 },
      hvis_for_sent: { anyOf: [{ type: 'number', minimum: 0 }, { const: 'gjelder_ikke' }] },
      gjelder: ID,
    },
    ['id', 'art', 'gjelder']
  ),
  // KA-U57 (d), KA-U54, OV-U106: standpunktet til TEs oppgjørsform for kravposten `gjelder`, med
  // TEs oppgjørsform som hjemmel. KA-U69, KA-U71:
  // kravet om spesifisert tilbud (`standpunktIVederlaget`).
  oppgjoersform: objekt(
    {
      ...artfelt('oppgjoersform'),
      gjelder: ID,
      kravets_form: { enum: ['tilbud', 'enhetspriser', 'justerte_enhetspriser', 'regningsarbeid'] },
      godkjenner: {
        enum: [
          'tilbud',
          'enhetspriser',
          'justerte_enhetspriser',
          'regningsarbeid',
          'oppgjoersform_avslaatt',
        ],
      },
      hvis_kravets_oppgjoersform: { enum: ['enhetspriser', 'justerte_enhetspriser'] },
      krever_tilbud: { const: true },
    },
    ['id', 'art', 'gjelder', 'kravets_form', 'godkjenner']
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
export const UTREGNINGSSKJEMA_I_VEDERLAGET: Skjema = objekt({}, []);

/** Vederlagskravet, etter `KRAVINNHOLD.vederlag`: kravpostene og trekket. */
export interface Vederlagsinnhold {
  kravposter: readonly Kravpost[];
  trekker: readonly string[];
  /** Varslene etter § 34.1.2 totalentreprenøren selv viser til (VS-U164). */
  viser_til?: readonly VarselOmVederlaget[];
}

/** Vederlagskravet i kravet. */
export function innholdIVederlaget(krav: Pick<Krav, 'innhold'>): Vederlagsinnhold {
  const innhold = krav.innhold as Partial<Vederlagsinnhold>;
  return {
    kravposter: innhold.kravposter ?? [],
    trekker: innhold.trekker ?? [],
    ...(innhold.viser_til ? { viser_til: innhold.viser_til } : {}),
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

/** Kravpostene i en lagret kravversjon (OV-U115 punkt 19). */
export const kravposterI = (krav: Pick<Krav, 'innhold'>): readonly Kravpost[] =>
  innholdIVederlaget(krav).kravposter;

/** Et varsel et vederlagskrav bygger på. */
export type Vederlagsvarsel = Kravpostvarsel | VarselOmVederlaget;

/** Brevet eller dokumentet varselet står i. */
export const stedetForVarselet = ({
  henvisning: h,
}: Pick<Vederlagsvarsel, 'henvisning'>): string => ('dokument' in h ? h.dokument : h.hendelse);

/** Varslene vederlagskravene og de korte brevene i `d` viser til. */
export const vederlagsvarsleneI = (d: Pick<Dokument, 'krav' | 'utsagn'>): Vederlagsvarsel[] => [
  ...d.krav.flatMap((k) =>
    k.spor === 'vederlag'
      ? [
          ...(innholdIVederlaget(k).viser_til ?? []),
          ...kravposterI(k).flatMap((p) => p.varsler ?? []),
        ]
      : []
  ),
  ...d.utsagn.flatMap<Vederlagsvarsel>((x) =>
    x.art === 'viser_til_varsel'
      ? x.til
      : x.art === 'bytte_av_varsel'
        ? x.til.filter((v): v is Kravpostvarsel => v.hjemmel !== '32.2')
        : []
  ),
];

/** Varselet står i det samme brevet, og er kravet selv. */
export const erKravetSelv = (v: Pick<Vederlagsvarsel, 'henvisning'>, dokument: string): boolean =>
  stedetForVarselet(v) === dokument && v.henvisning.element === undefined;

/** Kravposten krever justerte enhetspriser (§ 34.3.2, KA-U68). */
export const justerteEnhetspriser = (post: Pick<Kravpost, 'oppgjoersform' | 'justert'>): boolean =>
  post.oppgjoersform === 'enhetspriser' && post.justert === true;

/** Varselet en kravpost med den oppgjørsformen trenger, eller `null` (VS-U48, KA-U68). */
export const varselhjemmel = (
  p: Pick<Kravpost, 'oppgjoersform' | 'justert'>
): Kravpostvarselhjemmel | null =>
  p.oppgjoersform === 'regningsarbeid' ? '34.4' : justerteEnhetspriser(p) ? '34.3.3' : null;

/** Varslene etter `hjemmel` kravposten bygger på. */
export const varsleneMedHjemmel = (p: Kravpost, hjemmel: Hjemmel): string[] =>
  (p.varsler ?? []).flatMap((v) => (v.hjemmel === hjemmel ? [v.id] : []));

/** Bestemmelsene kravposten trenger et varsel etter (VS-U146 punkt 9). */
export const varslenePostenTrenger = (
  p: Pick<Kravpost, 'oppgjoersform' | 'justert' | 'saerskilt'>
): Kravpostvarsel['hjemmel'][] => {
  const hjemmel = varselhjemmel(p);
  return [...(p.saerskilt ? ['34.1.3' as const] : []), ...(hjemmel ? [hjemmel] : [])];
};

/** Den andre beregningsregelen, som byggherren kan mene (OV-U115 punkt 1 og 5). */
export const denAndreRegelen = (r: Beregningsregel): Beregningsregel =>
  r === 'enhetspriser' ? 'regningsarbeid' : 'enhetspriser';

/** Det krevde beløpet i en kravpost med fast sum, i øre, eller `null` etter en beregningsregel. */
export const krevdIKravposten = (krav: MedInnhold, post: Kravpost): Oere | null =>
  post.oppgjoersform === 'tilbud' || post.saerskilt === 'rigg_og_drift'
    ? lesKrevd(krav, post.beloep)
    : null;

/** Kravet eller svaret på det for en kravpost, i øre. */
export interface BeloepIPosten {
  gjelder: string;
  saerskilt?: Kravpost['saerskilt'];
  bestrider?: string;
  beloep: Oere | null;
}

/** Det krevde per kravpost, med utsagnet den bestrider. */
export const krevdIVederlaget = (krav: Pick<Krav, 'innhold'>): BeloepIPosten[] =>
  kravposterI(krav).map((p) => ({
    gjelder: p.id,
    ...(p.saerskilt ? { saerskilt: p.saerskilt } : {}),
    bestrider: p.bestrider,
    beloep: krevdIKravposten(krav, p),
  }));

/**
 * Summen av de krevde faste beløpene i kravet, i øre. En kravpost etter en beregningsregel har ikke et krevd
 * beløp og regnes ikke med (OV-U115 punkt 2 og 19, OV-U73).
 */
export const krevdSamlet = (krav: Krav): Oere =>
  kravposterI(krav).reduce((sum, p) => sum + (krevdIKravposten(krav, p) ?? 0n), 0n);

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
    utenFastBeloep: kravposterI(krav).filter(etterBeregningsregel).length,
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

/** Utregningen i et svar på vederlaget. */
export const utregningIVederlaget = (utregning: Record<string, unknown>): Vederlagsutregning =>
  utregning as unknown as Vederlagsutregning;

/** OV-U155, MM-U79 og OV-U154. Les leddene i den rekkefølgen brevet ga dem.
 * Bare tap av hele posten går foran et krav om tilbud (#3560, svar 8A).
 */
export function oppgjoeretIKravpostene(
  utregning: Record<string, unknown>,
  kreverTilbud: (gjelder: string) => boolean,
  post?: string
) {
  const poster = 'poster' in utregning ? utregningIVederlaget(utregning).poster : [];
  const aktuelle = post === undefined ? poster : poster.filter((p) => p.gjelder === post);
  return aktuelle.map(({ gjelder, ledd }) => {
    const foerste = ledd[0]!;
    const tapt = foerste.oppgjoer?.form === 'tapt';
    const venter = !tapt && kreverTilbud(gjelder);
    // VS-U164 og #3631: tap gir 0 kr i oppgjøret for en fast sum.
    // Første ledd skiller fortsatt tap fra et uttrykkelig beløp på 0 kr.
    const godtatt = venter
      ? { venter_paa: 'tilbud' as const }
      : tapt && ledd.at(-1)?.beloep !== undefined
        ? { beloep: 0 }
        : (foerste.oppgjoer ?? { beloep: foerste.beloep });
    return { gjelder, ledd, tapt, venter, godtatt };
  });
}

export function svarenePaaKravpostene(
  svar: Pick<Svar, 'standpunkter' | 'utregning'>,
  post?: string
) {
  const oppgjoer = oppgjoeretIKravpostene(svar.utregning, (id) => harKrevdTilbud(svar, id), post);
  return oppgjoer.map(({ gjelder, ledd, tapt, venter, godtatt }) => {
    const foerste = ledd[0]!;
    const innsigelser = svar.standpunkter.filter(
      (s) =>
        s.art === 'rettidighet' &&
        erInnsigelseIVederlaget(s) &&
        (s.hjemmel === '34.1.2' ? foerste.foererFram.includes('34.1.2') : s.gjelder === gjelder)
    );
    // EO-U73: at posten skal bli null er ikke et avslag.
    const blirNull = svar.standpunkter.some(
      (s) => s.art === 'beloep' && s.gjelder === gjelder && s.blirNull
    );
    const avslaatt =
      !venter &&
      (girIkkeOppgjoer(foerste.oppgjoer) ||
        (foerste.beloep === 0 && (!blirNull || foerste.foererFram.length > 0)));
    return { gjelder, ledd, innsigelser, tapt, venter, avslaatt, godtatt };
  });
}

/** EO-U73 ledd 1. */
export const vederlagskravetErAvslaatt = (
  svar: Pick<Svar, 'standpunkter' | 'utregning'>,
  posten: string
): boolean => svarenePaaKravpostene(svar, posten).some((p) => p.avslaatt);

/**
 * Beløpet byggherren godkjente for hver post i svaret, ett per ledd fra det første. `null` der
 * posten ikke har et fast beløp. Tap gir 0 kr (VS-U164).
 */
export const beloepeneILagene = (
  utregning: Record<string, unknown>
): Map<string, (number | null)[]> =>
  new Map(
    utregningIVederlaget(utregning).poster.map((p) => [
      p.gjelder,
      p.ledd.map((l) => l.beloep ?? (l.oppgjoer?.form === 'tapt' ? 0 : null)),
    ])
  );

/** Svaret godkjenner et beløp for en post i et av leddene (HF-U23 punkt 1). */
export const godkjennerBeloepIEtLag = (utregning: Record<string, unknown>): boolean =>
  [...beloepeneILagene(utregning).values()].some((lagene) => lagene.some((b) => (b ?? 0) > 0));

/**
 * Kravposten et standpunkt i svaret på kravet gjelder, eller det `gjelder` ellers viser til, eller
 * `undefined`. Rettidigheten etter § 34.1.3, § 34.3.3 og § 34.4 gjelder kravposten.
 */
export const postenSomStandpunktetGjelder = (s: Standpunkt): string | undefined =>
  'gjelder' in s ? s.gjelder : undefined;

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
      const kravetsForm = e.kravets_form as Extract<
        Standpunkt,
        { art: 'oppgjoersform' }
      >['kravetsForm'];
      const hjemmel =
        OPPGJOERSHJEMMEL[kravetsForm === 'justerte_enhetspriser' ? 'enhetspriser' : kravetsForm];
      const kreverTilbud = e.krever_tilbud === true;
      const godkjenner = e.godkjenner as Extract<
        Standpunkt,
        { art: 'oppgjoersform' }
      >['godkjenner'];
      const hvisKravetsForm = e.hvis_kravets_oppgjoersform as
        | 'enhetspriser'
        | 'justerte_enhetspriser'
        | undefined;
      const aksepterer =
        hvisKravetsForm === undefined &&
        (godkjenner === kravetsForm ||
          (kravetsForm === 'justerte_enhetspriser' &&
            godkjenner === 'enhetspriser' &&
            !kreverTilbud));
      if (
        hvisKravetsForm !== undefined &&
        ((kravetsForm !== 'justerte_enhetspriser' &&
          !(kravetsForm === 'enhetspriser' && kreverTilbud)) ||
          godkjenner === kravetsForm)
      )
        throw new Uforstaatt(`${sti}: svaret for kravets oppgjørsform stemmer ikke med kravet`);
      if (kreverTilbud && (aksepterer || hjemmel === '34.2.2'))
        throw new Uforstaatt(
          `${sti}: kravet om tilbud står bare for en beregningsregel byggherren ikke godtar`
        );
      if (!aksepterer && godkjenner === 'tilbud')
        throw new Uforstaatt(`${sti}: svaret godkjenner et beløp for en kravpost uten fast sum`);
      if (!aksepterer && hjemmel === '34.2.2' && godkjenner === 'oppgjoersform_avslaatt')
        throw new Uforstaatt(`${sti}: svaret sier ikke hvilken oppgjørsform byggherren mener`);
      return {
        id,
        art,
        gjelder: e.gjelder as string,
        hjemmel,
        kravetsForm,
        godkjenner,
        aksepterer,
        ...(!aksepterer && godkjenner !== 'oppgjoersform_avslaatt' && godkjenner !== 'tilbud'
          ? {
              oensket:
                godkjenner === 'justerte_enhetspriser' ? ('enhetspriser' as const) : godkjenner,
            }
          : {}),
        ...(!aksepterer && godkjenner === 'justerte_enhetspriser'
          ? { oensketJustert: true as const }
          : {}),
        ...(hvisKravetsForm
          ? { hvisKravetsForm: true as const, hvisKravetsOppgjoersform: hvisKravetsForm }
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
      return {
        id,
        art,
        rekkefolge:
          (e.rekkefolge as Vederlagsvilkaar[] | undefined) ??
          vederlag.poster?.find((p) => p.gjelder === e.gjelder)?.ledd[0]?.foererFram,
        resultat: vederlag.subsidiaert_resultat ?? vederlag.resultat ?? 'delvis_godkjent',
        ...('beloep' in e ? { godkjent: e.beloep as number } : {}),
        ...(e.blir_null ? { blirNull: true } : {}),
        ...('hvis_for_sent' in e
          ? { hvisForSent: e.hvis_for_sent as number | 'gjelder_ikke' }
          : {}),
        ...(typeof e.staar_igjen === 'string' ? { staarIgjen: e.staar_igjen } : {}),
        gjelder: e.gjelder as string,
      };
    default:
      return null;
  }
}

/**
 * OV-U27, OV-U28, KA-U57, OV-U152: i vederlaget står § 34.1.2 først og høyst én gang, og så
 * standpunktene for hver kravpost, med ett beløp til slutt. OV-U31: postene summerer til det byggherren godkjenner om ingen påberopelse
 * fører fram.
 */
function kontrollerVederlagsstandpunktene(
  ut: Standpunkt[],
  utregning: Record<string, unknown>,
  sti: string
): void {
  if (svaretGjelderEtVarsel({ standpunkter: ut }))
    return kontrollerSvaretPaaVarselet(ut, utregning, sti);
  kontrollerSvaretPaaKravet(ut, sti);
}

/**
 * VS-U79, VS-U87 punkt 30–32: i svaret på et varsel som står alene står
 * rettidigheten og justeringen i brevets rekkefølge, hver høyst én gang for hvert varsel. Svaret har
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
        !['rettidighet', 'justering', 'rettidighet justering', 'justering rettidighet'].includes(
          g.arter.join(' ')
        )
    ) ||
    new Set(grupper.map((g) => g.gjelder)).size !== grupper.length
  )
    throw new Uforstaatt(
      `${sti}: standpunktene i svaret på varselet må stå samlet og høyst én gang hver`
    );
  if (ut[0]?.art === 'justering' && ut[0].godtar && ut[1]?.art === 'rettidighet')
    throw new Uforstaatt(`${sti}: en godtatt justering kan ikke stå foran varselet`);
  if (Object.keys(utregning).length)
    throw new Uforstaatt(`${sti}: svaret på et varsel har en utregning`);
  // VS-U87 punkt 32: svaret på varselet har ikke beløpet etter begrensningen (VS-U5).
  if (ut.some((s) => s.art === 'rettidighet' && s.begrenset !== undefined))
    throw new Uforstaatt(`${sti}: svaret på et varsel har beløpet etter begrensningen`);
}

/** Standpunktet til varselet etter § 34.1.2, som gjelder hele kravet (OV-U27). */
const erHovedvarselet = (s: Standpunkt): boolean =>
  s.art === 'rettidighet' && s.hjemmel === '34.1.2';

function kontrollerSvaretPaaKravet(ut: Standpunkt[], sti: string): void {
  if (!ut.some((s) => s.art === 'beloep'))
    throw new Uforstaatt(`${sti}: svaret på vederlag mangler standpunktet beloep`);
  const sett = new Set<string>();
  // KA-U64, KA-U68, OV-U152: for hver kravpost varselet etter § 34.1.3, oppgjørsformen, varselet etter
  // § 34.3.3 eller § 34.4 og justeringen, i den rekkefølgen og hver høyst én gang, rett foran
  // beløpet for samme kravpost.
  const rekkefoelgen = ['34.1.3', 'oppgjoersform', 'rettidighet', 'justering', 'beloep'];
  const plass = (s: Standpunkt): number =>
    rekkefoelgen.indexOf(s.art === 'rettidighet' && s.hjemmel === '34.1.3' ? s.hjemmel : s.art);
  /** Indeksen til beløpet som avslutter kravposten som begynner i `i`, eller -1. */
  const slutten = (i: number): number => {
    const g = postenSomStandpunktetGjelder(ut[i]!);
    if (g === undefined || sett.has(g) || plass(ut[i]!) < 0 || erHovedvarselet(ut[i]!)) return -1;
    sett.add(g);
    let n = i;
    while (ut[n]!.art !== 'beloep') {
      const neste = ut[n + 1];
      if (
        !neste ||
        erHovedvarselet(neste) ||
        postenSomStandpunktetGjelder(neste) !== g ||
        plass(neste) <= plass(ut[n]!)
      )
        return -1;
      n++;
    }
    return n;
  };
  for (let i = erHovedvarselet(ut[0]!) ? 1 : 0; i < ut.length; i++) {
    i = slutten(i);
    if (i < 0)
      throw new Uforstaatt(
        `${sti}: standpunktene i vederlaget står ikke i rekkefølgen § 34.1.2, og så varselet etter § 34.1.3, oppgjørsformen, varselet, justeringen og beløpet for hver kravpost`
      );
  }
  // KA-U72: standpunktet til beløpet står uten beløp når, og bare når, tilbudet ikke er akseptert
  // eller kravposten følger en beregningsregel (OV-U115 punkt 5).
  const utenBeloep = utenFastBeloep(ut);
  const regelposter = new Set(
    ut.flatMap((s) => (s.art === 'oppgjoersform' && s.hjemmel !== '34.2.2' ? [s.gjelder] : []))
  );
  for (const s of ut)
    if (s.art === 'beloep' && (s.godkjent === undefined) !== utenBeloep.has(s.gjelder))
      throw new Uforstaatt(
        s.godkjent === undefined
          ? `${sti}: standpunktet til beløpet står uten beløp, men byggherren aksepterer tilbudet for posten (KA-U72)`
          : regelposter.has(s.gjelder)
            ? `${sti}: standpunktet til beløpet har et beløp, men kravposten følger en beregningsregel (OV-U115 punkt 5)`
            : `${sti}: standpunktet til beløpet har et beløp, men byggherren aksepterer ikke tilbudet for posten (KA-U72)`
      );
  for (const begrenset of ut) {
    if (begrenset.art !== 'rettidighet' || begrenset.hjemmel !== '34.1.3') continue;
    // VS-U5, OV-U106: svaret på kravet har beløpet etter begrensningen når, og bare når, varselet
    // kom for sent og byggherren godkjenner fast sum for posten (OV-U89 punkt 8). Ellers er
    // begrensningen uten beløp.
    const fastSum = !utenBeloep.has(begrenset.gjelder);
    if ((!begrenset.iTide && fastSum) !== (begrenset.begrenset !== undefined))
      throw new Uforstaatt(
        begrenset.begrenset === undefined
          ? `${sti}: beløpet etter begrensningen mangler, men varselet etter § 34.1.3 kom for sent`
          : `${sti}: beløpet etter begrensningen står, men byggherren godkjenner ikke fast sum for posten, eller byggherren har ingen innsigelse mot varselet (OV-U106)`
      );
    // Valg 2 i #1047: beløpet etter begrensningen er høyst det byggherren godkjenner for posten.
    // Skjemaet har alt avvist et negativt beløp.
    const post = ut.find((s) => s.art === 'beloep' && s.gjelder === begrenset.gjelder);
    if (
      begrenset.begrenset !== undefined &&
      post?.art === 'beloep' &&
      beloep(begrenset.begrenset)! > beloep(post.godkjent)!
    )
      throw new Uforstaatt(
        `${sti}: beløpet etter begrensningen er høyere enn det byggherren godkjenner for posten`
      );
  }
}

/**
 * Kravpostene uten fast beløp i svaret: tilbudet er ikke akseptert
 * (KA-U72), eller posten følger en beregningsregel (OV-U115 punkt 5, OV-U106).
 */
export const utenFastBeloep = (ut: readonly Standpunkt[]): Set<string> =>
  new Set(
    ut.flatMap((s) =>
      s.art === 'oppgjoersform' && (!s.aksepterer || s.hjemmel !== '34.2.2') ? [s.gjelder] : []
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
 * En innsigelse i vederlaget som kan ramme et senere lag (OV-U32). Varslene etter § 34.1.3 og § 34.3.3 og
 * beregningsregelen gjelder kravposten `gjelder` (OV-U117).
 */
export type InnsigelseIVederlaget =
  | { innsigelse: '34.1.2' }
  | { innsigelse: '34.1.3' | '34.3.3'; gjelder: string }
  | { oppgjoersform: string }
  | { justering: string };

/** Forutsetningen for senere spørsmål i et ufullstendig svarutkast (OV-U33). */
export function innsigelsenIVederlaget(s: Standpunkt): InnsigelseIVederlaget | null {
  if (!erInnsigelseIVederlaget(s)) return null;
  if (s.art === 'oppgjoersform') return { oppgjoersform: s.gjelder };
  if (s.art === 'justering') return { justering: s.gjelder };
  if (s.art !== 'rettidighet') return null;
  if (s.hjemmel === '34.1.2') return { innsigelse: s.hjemmel };
  if (s.hjemmel === '34.1.3' && s.begrenset === undefined) return null;
  if (s.hjemmel === '34.1.3' || s.hjemmel === '34.3.3')
    return { innsigelse: s.hjemmel, gjelder: s.gjelder };
  return null;
}

/**
 * Om innsigelsen `i` rammer standpunktene til kravposten `post` (OV-U22, VS-U5, OV-U117). */
export function rammerKravposten(i: InnsigelseIVederlaget, post: string): boolean {
  if ('oppgjoersform' in i) return i.oppgjoersform === post;
  if ('justering' in i) return i.justering === post;
  return i.innsigelse === '34.1.2' || i.gjelder === post;
}

/**
 * Standpunktene til én kravpost, eller til ett varsel som står alene, avslår at enhetsprisene justeres
 * (`avslaarJusteringen`). Svaret på varselet har ikke oppgjørsformen.
 */
export function avslaarJusteringenISvaret(iPosten: readonly Standpunkt[]): boolean {
  const form = iPosten.find((s) => s.art === 'oppgjoersform');
  const justeringen = iPosten.find((s) => s.art === 'justering');
  return avslaarJusteringen({
    ...form,
    justert: form ? form.kravetsForm === 'justerte_enhetspriser' : justeringen !== undefined,
    godtar: justeringen?.godtar,
  });
}

/** Totalentreprenøren krever justerte enhetspriser, og byggherren mener at enhetsprisene gjelder uten justering. */
export const menerUtenJustering = (x: Extract<Standpunkt, { art: 'oppgjoersform' }>): boolean =>
  !x.aksepterer && x.kravetsForm === 'justerte_enhetspriser' && x.oensket === 'enhetspriser';

export type Standpunktsvilkaar = {
  vilkaar: Vederlagsvilkaar;
  standpunkt: Extract<Standpunkt, { art: 'rettidighet' | 'oppgjoersform' | 'justering' }>;
};

/**
 * MM-U79, OV-U155, LV-U107. Les vilkårene foran standpunktet fra postens ledd.
 * Et eget svar på et varsel har ingen utregning. Der står standpunktene i brevets rekkefølge.
 */
export function standpunkteneMedVilkaar(svar: Pick<Svar, 'standpunkter' | 'utregning'>) {
  const poster = new Map(svarenePaaKravpostene(svar).map((p) => [p.gjelder, p.ledd]));
  const hoved = svar.standpunkter.find(erHovedvarselet);
  const egne = new Map<string, Standpunktsvilkaar[]>();
  return svar.standpunkter.map((x) => {
    const gjelder = postenSomStandpunktetGjelder(x);
    const foran: Standpunktsvilkaar[] = [];
    if (!gjelder || erHovedvarselet(x)) return { x, foran };
    const tidligere = egne.get(gjelder) ?? [];
    const ledd = poster.get(gjelder);
    const form = formvilkaaret(x);
    const eget = form && vilkaarForForm(form);
    const innsigelse = eget && erInnsigelseIVederlaget(x);
    if (
      innsigelse &&
      (x.art === 'rettidighet' || x.art === 'oppgjoersform' || x.art === 'justering')
    ) {
      // VS-U158: oppgjørsformen kan være selve avslaget på justeringen.
      const vilkaar = x.art === 'oppgjoersform' && menerUtenJustering(x) ? 'avslag' : eget;
      egne.set(gjelder, [...tidligere, { vilkaar, standpunkt: x }]);
    }
    if (x.art === 'rettidighet' && (!innsigelse || x.hjemmel === '34.4')) return { x, foran };
    if (!ledd) {
      if (x.art === 'justering' || eget === '34.3.3')
        foran.push(...tidligere.filter((i) => i.vilkaar === 'avslag' || i.vilkaar === '34.3.3'));
      return { x, foran };
    }
    const foerste = ledd[0]!;
    if (hoved?.art === 'rettidighet' && foerste.foererFram.includes('34.1.2'))
      foran.push({ vilkaar: '34.1.2', standpunkt: hoved });
    // VS-U153 og VS-U160: uten fast sum gjelder begrensningen etter 34.1.3
    // uavhengig av beregningsregelen og justeringen.
    const fast = ledd.at(-1)!.beloep !== undefined;
    if (!fast && (x.art === 'oppgjoersform' || eget === '34.1.3')) return { x, foran };
    const egetLedd = innsigelse && ledd.find((l) => l.foererFram[0] === eget);
    // Også uten eget ledd gjelder 34.3.3 bare hvis enhetspriser legges til grunn.
    if (eget === '34.3.3' && !egetLedd) {
      foran.push(...tidligere.filter((i) => i.vilkaar === 'annen' || i.vilkaar === 'avslag'));
      return { x, foran };
    }
    const rad = egetLedd || ledd.at(-1)!;
    for (const v of rad.foererIkkeFram) {
      if (v === '34.1.2' || (!fast && v === '34.1.3')) continue;
      const i = tidligere.find((i) =>
        v === 'annen' ? i.standpunkt.art === 'oppgjoersform' : i.vilkaar === v
      );
      if (i) foran.push(i);
    }
    return { x, foran };
  });
}

/** Vilkåret i `formrekkefolgen` standpunktet er, eller `null` for beløpet og merknaden etter § 34.4. */
function formvilkaaret(s: Standpunkt): Formvilkaar | null {
  if (s.art === 'oppgjoersform') return 'annen';
  if (s.art === 'justering') return 'avslag';
  if (s.art !== 'rettidighet') return null;
  return s.hjemmel === '34.1.3' ? 'V6' : s.hjemmel === '34.3.3' ? 'V7' : null;
}

/**
 * Standpunktene i rekkefølgen svaret har dem (`formrekkefolgen`). De lagres i den faste rekkefølgen
 * i `kontrollerVederlagsstandpunktene`, som bare er en annen når byggherren avslår justeringen (VS-U158, VS-U160).
 */
function iRekkefolgen(standpunkter: Standpunkt[]): Standpunkt[] {
  const postene = new Map<string | null, Standpunkt[]>();
  for (const s of standpunkter) {
    const post = erHovedvarselet(s) || !('gjelder' in s) ? null : s.gjelder;
    postene.set(post, [...(postene.get(post) ?? []), s]);
  }
  return [...postene.values()].flatMap((sine) => {
    if (!avslaarJusteringenISvaret(sine)) return sine;
    // MM-U79: mangler rekkefølgen på beløpet, har posten ingen vilkår.
    const bel = sine.find((s) => s.art === 'beloep');
    if (!bel) return sine; // Et eget varselsvar står allerede i brevets rekkefølge.
    const rekke = bel.rekkefolge ?? [];
    const plassen = (s: Standpunkt) => {
      const v = formvilkaaret(s);
      if (v === null) return rekke.length + 1;
      const i = rekke.indexOf(vilkaarForForm(v));
      return i < 0 && v !== 'annen' ? rekke.length : i;
    };
    return [...sine].sort((a, b) => plassen(a) - plassen(b));
  });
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
  iRekkefolgen,
  // OV-U32, OV-U33: en beregningsregel byggherren ikke godtar og et tilbud byggherren ikke
  // aksepterer, er innsigelser som rammer bare posten (arbeidsvalg 1 punkt 2 i spørsmålsfila
  // 09.11 for #1663, #1760).
  innsigelserMotPosten: (standpunkter: Standpunkt[]) =>
    new Set(
      standpunkter.flatMap((s) => (s.art === 'oppgjoersform' && !s.aksepterer ? [s.id] : []))
    ),
} satisfies Svarlesing;

/** Byggherren har krevd tilbud for kravposten (OV-U115 punkt 5a), også når den er tapt. */
export const harKrevdTilbud = (svar: Pick<Svar, 'standpunkter'>, gjelder: string): boolean =>
  svar.standpunkter.some(
    (s) => s.art === 'oppgjoersform' && s.kreverTilbud === true && s.gjelder === gjelder
  );

/**
 * OV-U115 punkt 5a og 25: godtakelsen avgjør ikke en post byggherren krever tilbud for, med mindre
 * første ledd er at posten er tapt.
 */
export function venterPaaTilbud(
  svar: Pick<Svar, 'standpunkter' | 'utregning'>,
  gjelder?: string
): boolean {
  return svarenePaaKravpostene(svar, gjelder).some((p) => p.venter);
}
