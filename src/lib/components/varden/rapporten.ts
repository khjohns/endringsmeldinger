/**
 * Radene og cellene på rapportsiden (BF-53, #3101), lest av svaret fra ruten. Kjernen har regnet
 * summene, klassifiseringen og differansene, og her velges bare ordene og plassen.
 */
import type {
  Endringsordrerad,
  Fristpostrad,
  Koerad,
  Rapportgruppe,
  Rapportsummer,
  Utsagnsnavn,
  Utsagnsrad,
  UtenSvar,
  Vederlagspostrad,
} from '#kjerne/utledning/rapport.ts';
import type { Fristlaget } from '#kjerne/spor/frist/visning.ts';
import type { Part, Spor } from '#kjerne/typer.ts';
import { harVarselEllerKrav } from '#lib/kjernesak/kontekst.svelte.ts';
import { kroner, sakensKode } from '#lib/kjernesak/endringsordre.ts';
import {
  AVSLAGET_GODTATT,
  posteneMedVilkaar,
  dagerMedVilkaar,
  FORBEHOLD_OM_FORHOLDET,
  bestridtOmVederlaget,
  forholdssvaret,
  omEnigheten,
  RESULTAT,
  saksmerke,
  bleStaaende,
  STILLINGENE,
  utenSvarteksten,
  VARSEL_ELLER_KRAV_I_DOKUMENT,
  type Rapportsvaret,
} from '#lib/kontroll/rapport.ts';
import {
  MED_I_TALLET,
  REGNESTYKKET,
  sakeneI,
  sakeneMed,
  sortertEtterTallet,
  staar,
  staarUtenBeloep,
  type Sakslenken,
  type Tekstledd,
} from './rapportutvalg';
import {
  soekerEllerFiltrerer,
  STANDARDVALG,
  type Kolonnevalg,
  type Rapportvalg,
  type Utvalg,
} from './rapportvalg';
import { forholdetsNavn, soekeTreff } from './saksliste';
import { formnavn, liten, medSkille, oppramset, RAPPORTEN as T } from './tekster';

/** Kolonnene i rekkefølgen et krav går (U-3), med endringsordren i to kolonner utenom «Samlet» (U-16). */
export type Kolonne =
  | 'krevdVederlag'
  | 'svarVederlag'
  | 'enighetVederlag'
  | 'iBrevet'
  | 'telles'
  | 'krevdFrist'
  | 'svarFrist'
  | 'enighetFrist'
  | 'fristIEo';
const VEDERLAGET: Kolonne[] = [
  'krevdVederlag',
  'svarVederlag',
  'enighetVederlag',
  'iBrevet',
  'telles',
];
const FRISTEN: Kolonne[] = ['krevdFrist', 'svarFrist', 'enighetFrist', 'fristIEo'];
export const KOLONNENE: Record<Kolonnevalg, Kolonne[]> = {
  samlet: ['krevdVederlag', 'telles', 'krevdFrist', 'fristIEo'],
  vederlag: VEDERLAGET,
  frist: FRISTEN,
  alle: [...VEDERLAGET, ...FRISTEN],
};
/** Kolonnevalget i tabellen, eller lista på smal skjerm, der svarene som mangler, står som setninger. */
export type Visningsvalg = Kolonnevalg | 'liste';
/** Kolonnen «I brevet» står ikke, så det den sier, står i linjene under beløpet (U-15 og U-16). */
const utenIBrevet = (valg: Visningsvalg) => valg === 'samlet' || valg === 'liste';
export const gjelderVederlaget = (k: Kolonne) => VEDERLAGET.includes(k);

/** En linje under verdien. `viktig` er mørkere, og `merke` er et stempel (U-2, U-8). */
export interface Linje {
  tekst: string;
  art?: 'viktig' | 'merke';
}
/** En verdi i en celle. En celle kan ha flere, som en for hver frist eller enighet (U-6). */
export interface Verdi {
  tekst: string;
  /** Ikke med i summene, eller ikke krevd. */
  dempet?: boolean;
  /** «Svar ikke registrert» er en opplysning og ikke et tall. */
  liten?: boolean;
  linjer: Linje[];
  /** Andelen av det største kravet i summen, i prosent (U-13). */
  stolpe?: number;
}

export interface Rapportrad {
  sakId: string;
  kode: string | null;
  tittel: string;
  /** Koden til endringsordren raden står innrykket under (U-8). */
  under: string | null;
  info: Tekstledd[][];
  merker: string[];
  koe?: Koerad;
  eo?: Endringsordrerad;
}

export interface Gruppen {
  gruppe: Rapportgruppe;
  summer: Rapportsummer;
  /** Radene som vises. */
  rader: Rapportrad[];
  /** Antallet saker i gruppen, også dem utvalget, søket eller filteret ikke viser. */
  antall: number;
}

export interface Rapportvisning {
  /** Gruppene med en sak som vises. */
  grupper: Gruppen[];
  /** Radene uten «Grupper etter forhold»: kravene, og endringsordrene i en egen del (U-5). */
  utenGrupper: { krav: Rapportrad[]; endringsordrer: Rapportrad[] };
  /** Forholdene uten saker, som står i én linje under tabellen (U-2). */
  tomme: Rapportgruppe[];
  /** Sakene utenfor gruppene, uten tall: ikke påberopt (KT-U12 punkt 4) og ikke forstått (U-10). */
  utenforGruppene: Rapportrad[];
  /** Hvor en sak som er med i en gruppe, står, også når den ikke vises. */
  gruppeFor: ReadonlyMap<string, Rapportgruppe>;
  /** Sakene som vises, og antallet saker i alt. */
  vises: ReadonlySet<string>;
  antall: number;
  /** Regnestykket bak nøkkeltallet leseren har valgt (U-5 og U-15). */
  regnestykket: Tekstledd[] | null;
  celle: (rad: Rapportrad, kolonne: Kolonne, valg: Visningsvalg) => Verdi[];
  /** «Svar ikke registrert» som setninger, for lista på smal skjerm (U-9, U-12). */
  utenSvar: (koe: Koerad) => string[];
}

const PARTENE: Record<Part, string> = { TE: 'totalentreprenøren', BH: 'byggherren' };

const stor = (tekst: string) => tekst.charAt(0).toUpperCase() + tekst.slice(1);
const merke = (tekst: string): Linje => ({ tekst, art: 'merke' });
export const linjer = (...tekster: (string | null | false | undefined)[]): Linje[] =>
  tekster.flatMap((tekst) => (tekst ? [{ tekst }] : []));

/** Datoen kravet ble sendt, og begge datoene med parten når de er ulike (U-9). */
const sendt = ({ sendt: datoer }: UtenSvar): string[] =>
  datoer.map(({ dato, oppgitt_av: part }) =>
    part ? T.sendtIfoelge(dato, PARTENE[part]) : T.sendt(dato)
  );
const dagene = ({ dager }: UtenSvar): string | null => (dager === null ? null : T.dager(dager));

type Svaret = Pick<Koerad['forhold'], 'uten_svar' | 'i_dokument'>;

/** «Svar ikke registrert på vederlagskravet, sendt 12. nov. 2026» og dagene, eller at et dokument har svaret. */
function utenSvarPaa(spor: Spor, { uten_svar: u, i_dokument }: Svaret): (string | null)[] {
  if (!u) return [];
  if (i_dokument.svar) return [T.svarIDokumentPaa[spor]];
  return [[T.svarIkkeRegistrertPaa[spor], ...sendt(u).map(liten)].join(', '), dagene(u)];
}

const utenSvarverdi = (s: Svaret, u: UtenSvar): Verdi => ({
  tekst: utenSvarteksten(s),
  liten: true,
  // Datoen gjelder kravet, og ville vært lest som datoen for svaret i dokumentet.
  linjer: s.i_dokument.svar ? [] : linjer(...sendt(u), dagene(u)),
});

const ikkeKrevd = ({ i_dokument }: Svaret): Verdi =>
  harVarselEllerKrav(i_dokument)
    ? { tekst: VARSEL_ELLER_KRAV_I_DOKUMENT, liten: true, linjer: [] }
    : { tekst: T.ikkeKrevd, dempet: true, linjer: [] };

/** Beløpet i et svar eller en enighet. Et ukjent beløp står med ordet og aldri som 0 (U-7). */
function beloepet(
  beloep: number | null,
  uten: number,
  ellers: string
): { tekst: string; uten: string | null } {
  return {
    tekst: beloep === null ? ellers : kroner(beloep),
    uten: uten ? T.kravposterUtenBeloep(uten) : null,
  };
}

function vederlagslaget(
  lag: NonNullable<Koerad['vederlag']['svar']>['prinsipalt'],
  avvist: boolean
) {
  const { tekst, uten } = beloepet(lag.beloep, lag.antall_uten_fast_beloep, RESULTAT[lag.resultat]);
  const detaljer = [
    uten,
    lag.venter_paa_tilbud && T.venterPaaTilbud(lag.venter_paa_tilbud),
    lag.avslaatt_oppgjoersform && T.avslaattOppgjoersform(lag.avslaatt_oppgjoersform),
  ].filter((s): s is string => !!s);
  if (lag.beloep === null && !lag.antall_uten_fast_beloep && detaljer.length) return detaljer;
  const hovedtekst = lag.resultat === 'avslaatt' ? RESULTAT.avslaatt : tekst;
  return [avvist ? T.subsidiaert(hovedtekst) : hovedtekst, ...detaljer];
}

const fristresultat = ({ resultat, dager }: Fristlaget & { dager: number }) =>
  resultat === 'avslaatt' ? RESULTAT.avslaatt : T.dager(dager);

/** Valgene som avgjør hvilke rader som står, og rekkefølgen. */
type Radvalg = Pick<Rapportvalg, 'utvalg' | 'filter' | 'finn' | 'sortering'>;

export function rapportvisning(r: Rapportsvaret, valg: Radvalg = STANDARDVALG): Rapportvisning {
  const lagret = new Map(r.saker.map((s) => [s.sak_id, s]));
  const kodene = new Map(
    r.saker.flatMap((s) =>
      s.kode && s.loepenummer !== null
        ? [[s.sak_id, sakensKode({ kode: s.kode, loepenummer: s.loepenummer })] as const]
        : []
    )
  );
  const titlene = new Map(
    [...r.koene, ...r.endringsordrene, ...r.ikke_forstaatt].map((s) => [s.sak_id, s.sakstittel])
  );
  /** Koden, eller tittelen før saken har fått et brev herfra (LV-U47). */
  const kodeEllerTittel = (sakId: string) =>
    kodene.get(sakId) ?? titlene.get(sakId) ?? T.utenTittel;
  const lenken = (sakId: string): Sakslenken => ({ sakId, kode: kodeEllerTittel(sakId) });
  // Uendelig minus uendelig er NaN, så to saker uten nummer beholder rekkefølgen.
  const nummeret = (s: { sak_id: string }) => lagret.get(s.sak_id)?.loepenummer ?? Infinity;
  const etterNummer = (a: { sak_id: string }, b: { sak_id: string }) =>
    nummeret(a) - nummeret(b) || 0;

  const stoerste = Math.max(
    0,
    ...r.koene.flatMap((k) =>
      k.vederlag.stilling === 'krevd' ? [k.vederlag.krav?.beloep ?? 0] : []
    )
  );

  // Linja under tittelen

  function koeinfo(koe: Koerad): Tekstledd[][] {
    if (!koe.gruppe) return [[T.ikkePaaberopt]];
    const svaret = forholdssvaret(koe);
    return [
      forholdetsNavn(koe.underkategori),
      ...(koe.forhold.uten_svar
        ? utenSvarPaa('forhold', koe.forhold)
        : [svaret && T.byggherrensSvar(svaret)]),
    ].flatMap((ledd) => (ledd ? [[ledd]] : []));
  }

  /** Hva utsagnet erstatter og er erstattet av, med tillegget der det står (U-16). */
  function erstatningen(
    x: Vederlagspostrad | Fristpostrad | Utsagnsrad,
    navn: string,
    beloep: number | null
  ): Tekstledd[][] {
    const om = (u: Utsagnsnavn) => T.medBeloepet(u.navn ?? T.avslaget, u.beloep);
    const tillegget = 'tillegg' in x ? x.tillegg : null;
    return [
      ...x.erstattet_av.map((u) => [
        T.erErstattetAv(T.medBeloepet(navn, beloep), u.navn ?? T.avslaget),
        lenken(u.sak_id),
      ]),
      ...x.erstatter.map((u, i) => [
        T.erstatter(navn, om(u)),
        lenken(u.sak_id),
        ...(tillegget && i === x.erstatter.length - 1 ? [T.tillegg(tillegget.beloep)] : []),
      ]),
    ];
  }

  function eoinfo(eo: Endringsordrerad): Tekstledd[][] {
    return [
      eo.omfatter.length
        ? [`${T.omfatter} ${oppramset(eo.omfatter.map(kodeEllerTittel))}`]
        : [T.utenKrav],
      ...eo.poster.flatMap((p) => [
        ...erstatningen(p, p.navn, p.beloep),
        ...(staarUtenBeloep(p)
          ? [
              [
                p.fradrag
                  ? T.erFradrag(p.navn)
                  : T.erUtenBeloep(p.navn, formnavn(p.oppgjoersform), p.overslag),
              ],
            ]
          : []),
      ]),
      ...eo.fristposter.flatMap((p) => erstatningen(p, p.navn, null)),
      ...eo.avslag.flatMap((a) => erstatningen(a, T.avslagetStor, null)),
    ];
  }

  // Cellene

  /** Kravet uten svar i kortform under «Krevd», i «Samlet» (U-9). */
  const utenSvarILinja = (s: Svaret, valg: Visningsvalg) =>
    s.uten_svar && valg === 'samlet'
      ? linjer(utenSvarteksten(s), !s.i_dokument.svar && dagene(s.uten_svar))
      : [];

  const bestridelsen = (koe: Koerad, spor: 'vederlag' | 'frist') => {
    const omVederlaget = bestridtOmVederlaget(koe);
    return (koe.bestrider?.utsagn ?? []).filter(
      (u) => omVederlaget.has(u.id) === (spor === 'vederlag')
    );
  };

  function differansene(koe: Koerad, valg: Visningsvalg): Linje[] {
    const utsagn = new Map(koe.bestrider?.utsagn.map((u) => [u.id, u]));
    return (koe.bestrider?.differansene ?? []).map(({ bestridt, differanse }) => {
      if (differanse === null) return { tekst: T.differansenKanIkkeRegnes };
      const poster = bestridt.map((id) => utsagn.get(id)?.beloep ?? null);
      const postene =
        utenIBrevet(valg) && poster.every((b) => b !== null)
          ? `${T.postenErPaa(poster.map(kroner))} · ${T.differanse(differanse).toLowerCase()}`
          : T.differanse(differanse);
      return { tekst: postene };
    });
  }

  function stillingen(koe: Koerad, spor: 'vederlag' | 'frist', valg: Visningsvalg): Linje[] {
    const { stilling } = koe[spor];
    if (stilling === 'trukket') return [merke(T.trukket)];
    if (
      spor === 'vederlag' &&
      (stilling === 'avslaget_paa_forholdet_godtatt' || stilling === 'paaberopelsen_trukket')
    )
      return [merke(T.faltBort)];
    if (stilling === 'falt_bort') return [merke(T.faltBort)];
    if (stilling !== 'bestrider') return [];
    return [
      ...bestridelsen(koe, spor).map((u) =>
        merke(T.bestrider(T.utsagnI(u.navn, kodeEllerTittel(u.sak_id))))
      ),
      ...(spor === 'vederlag' ? differansene(koe, valg) : []),
    ];
  }

  function krevdVederlag(koe: Koerad, valg: Visningsvalg): Verdi[] {
    const { krav, stilling } = koe.vederlag;
    if (stilling === 'ikke_krevd') return [ikkeKrevd(koe.vederlag)];
    const former = [...new Set(krav?.uten_fast_beloep.map((f) => formnavn(f)))];
    return [
      {
        tekst: !krav
          ? T.bareVarslet
          : krav.beloep !== null
            ? kroner(krav.beloep)
            : stor(oppramset(former)),
        dempet: !STILLINGENE[stilling].telles,
        ...(stilling === 'krevd' && krav?.beloep && stoerste
          ? { stolpe: Math.max(3, Math.round((krav.beloep / stoerste) * 100)) }
          : {}),
        linjer: [
          ...linjer(
            krav &&
              krav.beloep !== null &&
              krav.uten_fast_beloep.length > 0 &&
              T.kravposterUtenBeloep(krav.uten_fast_beloep.length)
          ),
          ...stillingen(koe, 'vederlag', valg),
          ...utenSvarILinja(koe.vederlag, valg),
        ],
      },
    ];
  }

  function svarVederlag({ vederlag }: Koerad): Verdi[] {
    const { svar, uten_svar } = vederlag;
    if (uten_svar) return [utenSvarverdi(vederlag, uten_svar)];
    if (!svar) return [];
    const betinget = vederlag.svar_betinget;
    const medVilkaar = posteneMedVilkaar(vederlag);
    const innhold = medVilkaar
      ? medVilkaar.map((l) => l.tekst)
      : vederlagslaget(
          betinget && svar.subsidiaert ? svar.subsidiaert : svar.prinsipalt,
          betinget === 'avvist'
        );
    if (betinget === 'avvist') innhold.unshift(RESULTAT.avslaatt);
    if (betinget) innhold.push(FORBEHOLD_OM_FORHOLDET);
    return [{ tekst: innhold[0]!, linjer: linjer(...innhold.slice(1)) }];
  }

  const enighetVederlag = ({ vederlag }: Koerad): Verdi[] =>
    vederlag.enigheter.map((e) => {
      const { tekst, uten } = beloepet(e.beloep, e.uten_fast_beloep.length, T.beloepMangler);
      const staar = e.avslaatt?.map((p) =>
        bleStaaende(p, p.beloep === null ? null : kroner(p.beloep))
      );
      // OV-U115 punkt 5a og 25: enigheten gjelder ikke kravpostene som venter på tilbud.
      const venter = e.venter_paa_tilbud && T.venterPaaTilbud(e.venter_paa_tilbud);
      if (staar && e.beloep === null && !uten)
        return { tekst: AVSLAGET_GODTATT, linjer: linjer(...staar, venter, ...omEnigheten([e])) };
      return {
        tekst,
        linjer: linjer(
          e.beloep === null ? null : uten,
          ...(staar ?? []).map((s) => `${AVSLAGET_GODTATT}: ${s}`),
          venter,
          ...omEnigheten([e])
        ),
      };
    });

  /** Fristene står hver for seg, med navnet når saken har flere (KA-U74). */
  const medNavn = ({ frist }: Koerad): boolean =>
    new Set(
      [frist.krav, frist.svar, ...frist.enigheter].flatMap((x) => x?.frister.map((f) => f.id) ?? [])
    ).size > 1;

  function krevdFrist(koe: Koerad, valg: Visningsvalg): Verdi[] {
    const { krav, stilling } = koe.frist;
    if (stilling === 'ikke_krevd') return [ikkeKrevd(koe.frist)];
    const dempet = !STILLINGENE[stilling].telles;
    const sist = [...stillingen(koe, 'frist', valg), ...utenSvarILinja(koe.frist, valg)];
    if (!krav) return [{ tekst: T.bareVarslet, dempet, linjer: sist }];
    return krav.frister.map((f, i) => ({
      tekst: T.dager(f.dager),
      dempet,
      linjer: [
        ...linjer(medNavn(koe) && f.betegnelse),
        ...(i === krav.frister.length - 1 ? sist : []),
      ],
    }));
  }

  function svarFrist(koe: Koerad): Verdi[] {
    const { svar, uten_svar, svar_betinget } = koe.frist;
    if (uten_svar) return [utenSvarverdi(koe.frist, uten_svar)];
    if (!svar) return [];
    return svar.frister.map(({ betegnelse, prinsipalt, subsidiaert, dagtall }, i) => {
      const hoved = prinsipalt.dager === null ? subsidiaert : prinsipalt;
      return {
        tekst: hoved ? fristresultat(hoved) : '',
        linjer: linjer(
          medNavn(koe) && betegnelse,
          prinsipalt.dager !== null && subsidiaert && T.subsidiaert(fristresultat(subsidiaert)),
          svar_betinget && i === svar.frister.length - 1 && FORBEHOLD_OM_FORHOLDET,
          dagerMedVilkaar(dagtall, svar_betinget)
        ),
      };
    });
  }

  const enighetFrist = (koe: Koerad): Verdi[] =>
    koe.frist.enigheter.flatMap((e) =>
      e.frister.map((f, i) => ({
        tekst: f.dager === null ? AVSLAGET_GODTATT : T.dager(f.dager),
        linjer: linjer(
          medNavn(koe) && f.betegnelse,
          ...(f.avslaatt ?? []).map((p) => bleStaaende(p, T.dager(p.dager))),
          ...(i === e.frister.length - 1 ? omEnigheten([e]) : [])
        ),
      }))
    );

  /** Posten kravet bestrider, ved siden av kravet (U-15). */
  const detBestridte = (koe: Koerad): Verdi[] =>
    koe.vederlag.stilling !== 'bestrider'
      ? []
      : bestridelsen(koe, 'vederlag').map((u) => ({
          tekst:
            u.beloep !== null ? kroner(u.beloep) : u.navn === null ? T.avslag : T.beloepMangler,
          dempet: true,
          linjer: u.navn === null ? [] : linjer(T.utsagnI(u.navn, kodeEllerTittel(u.sak_id))),
        }));

  const bestridtI = (x: { bestridt_i: string | null }, navn: string | null): Linje[] =>
    x.bestridt_i ? [merke(T.bestridtI(navn, kodeEllerTittel(x.bestridt_i)))] : [];

  /** Postene i brevet uten beløp, og det som er bestridt (U-16). */
  const omBrevet = (eo: Endringsordrerad): Linje[] => [
    ...eo.poster
      .filter(staarUtenBeloep)
      .map(
        (p): Linje =>
          p.fradrag
            ? { tekst: T.fradragPostUtenBeloep(p.navn), art: 'viktig' }
            : { tekst: T.postUtenBeloep(p.navn) }
      ),
    ...eo.poster.flatMap((p) => bestridtI(p, p.navn)),
    ...eo.avslag.flatMap((a) => bestridtI(a, null)),
  ];

  const ingen: Verdi = { tekst: T.ingen, dempet: true, linjer: [] };

  const iBrevet = (eo: Endringsordrerad): Verdi[] =>
    eo.poster.length
      ? [
          {
            tekst: eo.i_brevet === null ? T.beloepMangler : kroner(eo.i_brevet),
            linjer: omBrevet(eo),
          },
        ]
      : [{ ...ingen, linjer: omBrevet(eo) }];

  function telles(eo: Endringsordrerad, valg: Visningsvalg): Verdi[] {
    const medBrevet = utenIBrevet(valg);
    if (!eo.poster.length) return [{ ...ingen, linjer: medBrevet ? omBrevet(eo) : [] }];
    const staaende = eo.poster.filter(staar);
    const ukjent = staaende.length > 0 && staaende.every(staarUtenBeloep);
    return [
      {
        tekst: ukjent ? T.beloepMangler : kroner(eo.telles),
        linjer: medBrevet
          ? [
              ...linjer(
                eo.i_brevet !== null &&
                  eo.i_brevet !== eo.telles &&
                  T.iBrevetErDet(kroner(eo.i_brevet))
              ),
              ...omBrevet(eo),
            ]
          : [],
      },
    ];
  }

  function fristIEo(eo: Endringsordrerad): Verdi[] {
    const frister = eo.fristposter
      .filter(staar)
      .flatMap((p) => p.frister.map((f, i) => ({ ...f, sist: i === p.frister.length - 1, p })));
    if (!frister.length) return [ingen];
    return frister.map(({ betegnelse, dager, sist, p }) => ({
      tekst: T.dager(dager),
      linjer: [...linjer(frister.length > 1 && betegnelse), ...(sist ? bestridtI(p, p.navn) : [])],
    }));
  }

  function celle({ koe, eo }: Rapportrad, kolonne: Kolonne, valg: Visningsvalg): Verdi[] {
    if (koe?.gruppe)
      switch (kolonne) {
        case 'krevdVederlag':
          return krevdVederlag(koe, valg);
        case 'svarVederlag':
          return svarVederlag(koe);
        case 'enighetVederlag':
          return enighetVederlag(koe);
        case 'iBrevet':
          return detBestridte(koe);
        case 'krevdFrist':
          return krevdFrist(koe, valg);
        case 'svarFrist':
          return svarFrist(koe);
        case 'enighetFrist':
          return enighetFrist(koe);
      }
    if (eo)
      switch (kolonne) {
        case 'iBrevet':
          return iBrevet(eo);
        case 'telles':
          return telles(eo, valg);
        case 'fristIEo':
          return fristIEo(eo);
      }
    return [];
  }

  const utenSvar = (koe: Koerad): string[] =>
    (['vederlag', 'frist'] as const).flatMap((spor) => {
      const ledd = utenSvarPaa(spor, koe[spor]);
      return ledd.length ? [medSkille(...ledd)] : [];
    });

  // Radene i gruppene

  const raden = (s: { sak_id: string; sakstittel: string | null }): Rapportrad => ({
    sakId: s.sak_id,
    kode: kodene.get(s.sak_id) ?? null,
    tittel: s.sakstittel ?? T.utenTittel,
    under: null,
    info: [],
    merker: [],
  });
  const koerad = (koe: Koerad, under: string | null = null): Rapportrad => ({
    ...raden(koe),
    koe,
    under,
    info: koeinfo(koe),
    merker: [
      koe.inngaar_i && !under ? T.inngaarI(kodeEllerTittel(koe.inngaar_i.sak_id)) : null,
      saksmerke(koe),
    ].filter((m) => m !== null),
  });

  const { etter, synkende } = valg.sortering;
  const etterKoden = <X extends { sak_id: string }>(sakene: readonly X[]): X[] =>
    [...sakene].sort((a, b) => etterNummer(a, b) * (etter === 'sak' && synkende ? -1 : 1));

  /**
   * Kravene og så endringsordrene, etter koden, med kravene som inngår i en endringsordre, innrykket
   * under den (U-8). Sortert etter et beløp eller dagene står kravene flatt (T-9).
   */
  function radene(
    koene: readonly Koerad[],
    eoene: readonly Endringsordrerad[],
    innrykk: boolean
  ): { krav: Rapportrad[]; endringsordrer: Rapportrad[] } {
    const her = new Set(innrykk && etter === 'sak' ? eoene.map((e) => e.sak_id) : []);
    const inngaarHer = (k: Koerad) => k.inngaar_i !== null && her.has(k.inngaar_i.sak_id);
    const frie = etterKoden(koene.filter((k) => !inngaarHer(k)));
    return {
      krav: (etter === 'sak' ? frie : sortertEtterTallet(frie, etter, synkende)).map((k) =>
        koerad(k)
      ),
      endringsordrer: etterKoden(eoene).flatMap((eo) => [
        { ...raden(eo), eo, info: eoinfo(eo) },
        ...etterKoden(koene.filter((k) => inngaarHer(k) && k.inngaar_i!.sak_id === eo.sak_id)).map(
          (k) => koerad(k, kodeEllerTittel(eo.sak_id))
        ),
      ]),
    };
  }

  // Sakene som vises

  const utvalget = valg.utvalg && sakeneI(valg.utvalg, r);
  const filtrert = valg.filter && sakeneMed(valg.filter, r);
  const underkategorien = new Map(r.koene.map((k) => [k.sak_id, k.underkategori]));
  const vises = new Set(
    [...r.koene, ...r.endringsordrene, ...r.ikke_forstaatt]
      .filter(
        (s) =>
          (!utvalget || utvalget.has(s.sak_id)) &&
          (!filtrert || filtrert.has(s.sak_id)) &&
          soekeTreff(valg.finn, [
            kodene.get(s.sak_id),
            s.sakstittel,
            forholdetsNavn(underkategorien.get(s.sak_id) ?? null),
          ])
      )
      .map((s) => s.sak_id)
  );
  const medISiden = (s: { sak_id: string }) => vises.has(s.sak_id);
  const paaberopte = r.koene.filter((k) => k.gruppe !== null);

  const alle = r.gruppene.map((g) => {
    const koene = paaberopte.filter((k) => k.gruppe === g.gruppe);
    const eoene = r.endringsordrene.filter((e) => e.gruppe === g.gruppe);
    const { krav, endringsordrer } = radene(koene.filter(medISiden), eoene.filter(medISiden), true);
    return {
      ...g,
      rader: [...krav, ...endringsordrer],
      antall: koene.length + eoene.length,
    };
  });
  const flatt = radene(r.koene.filter(medISiden), r.endringsordrene.filter(medISiden), false);
  const ikkeForstaatt = etterKoden(r.ikke_forstaatt.filter(medISiden)).map(raden);
  return {
    grupper: alle.filter((g) => g.rader.length),
    // Uten grupper står en sak uten påberopelse blant kravene, etter koden.
    utenGrupper: { ...flatt, krav: [...flatt.krav, ...ikkeForstaatt] },
    // «Flere forhold» og «uten krav» er ikke forhold, så de nevnes ikke når de er tomme.
    tomme: alle
      .filter((g) => !g.antall && g.gruppe !== 'flere_forhold' && g.gruppe !== 'uten_krav')
      .map((g) => g.gruppe),
    utenforGruppene: [
      ...etterKoden(r.koene.filter((k) => k.gruppe === null && medISiden(k))).map((k) => koerad(k)),
      ...ikkeForstaatt,
    ],
    gruppeFor: new Map(
      [...paaberopte, ...r.endringsordrene].map((s) => [s.sak_id, s.gruppe as Rapportgruppe])
    ),
    vises,
    antall: r.koene.length + r.endringsordrene.length + r.ikke_forstaatt.length,
    regnestykket:
      valg.utvalg &&
      REGNESTYKKET[valg.utvalg](
        {
          ...r,
          koene: r.koene.toSorted(etterNummer),
          endringsordrene: r.endringsordrene.toSorted(etterNummer),
        },
        lenken
      ),
    celle,
    utenSvar,
  };
}

// Utvalget i radene og delsummene

interface Utvalgskolonner {
  /** Kolonnen med summen utvalget forklarer. Uenigheten har ingen, fordi den ikke legges til noen sum. */
  sum: Kolonne | null;
  /** Kolonnene som markeres i radene som er med i tallet. */
  markert: readonly Kolonne[];
  med: (rad: Rapportrad) => boolean;
  /** Det raden sier når den står i utvalget uten å være med i tallet (T-3). */
  ikkeMed?: string;
}
const koeMed = (med: (koe: Koerad) => boolean) => (rad: Rapportrad) => !!rad.koe && med(rad.koe);
const eoMed = (med: (eo: Endringsordrerad) => boolean) => (rad: Rapportrad) =>
  !!rad.eo && med(rad.eo);
const UTVALGET: Record<Utvalg, Utvalgskolonner> = {
  krevd: {
    sum: 'krevdVederlag',
    markert: ['krevdVederlag'],
    med: koeMed(MED_I_TALLET.krevd),
    ikkeMed: T.ikkeMedIBeloepet,
  },
  'i-eo': { sum: 'telles', markert: ['telles'], med: eoMed(MED_I_TALLET['i-eo']) },
  uenighet: {
    sum: null,
    markert: ['krevdVederlag', 'iBrevet'],
    med: koeMed(MED_I_TALLET.uenighet),
  },
  frist: {
    sum: 'krevdFrist',
    markert: ['krevdFrist'],
    med: koeMed(MED_I_TALLET.frist),
    ikkeMed: T.ikkeMedIAntallet,
  },
  'frist-i-eo': {
    sum: 'fristIEo',
    markert: ['fristIEo'],
    med: eoMed(MED_I_TALLET['frist-i-eo']),
  },
};

/** Delsummen står når radene er det den summerer, og i et utvalg bare summen det forklarer (U-5). */
export const delsummenStaar = (valg: Radvalg, kolonne: Kolonne): boolean =>
  !soekerEllerFiltrerer(valg) && (!valg.utvalg || UTVALGET[valg.utvalg].sum === kolonne);
/** Sumraden for hele prosjektet står ikke når ingen av delsummene gjør det (U-5 og U-15). */
export const sumradenStaar = (valg: Radvalg, kolonnene: readonly Kolonne[]): boolean =>
  kolonnene.some((k) => delsummenStaar(valg, k));

/** Feltet er med i tallet utvalget forklarer (U-5). */
export const inngaarITallet = (rad: Rapportrad, kolonne: Kolonne, utvalg: Utvalg | null): boolean =>
  !!utvalg && UTVALGET[utvalg].markert.includes(kolonne) && UTVALGET[utvalg].med(rad);

/** Kravet uten beløp og varselet står i utvalget uten å være med i tallet, og sier det (T-3). */
export function ikkeITallet(
  rad: Rapportrad,
  kolonne: Kolonne,
  utvalg: Utvalg | null
): string | null {
  if (!utvalg || UTVALGET[utvalg].sum !== kolonne || UTVALGET[utvalg].med(rad)) return null;
  return UTVALGET[utvalg].ikkeMed ?? null;
}

// Delsummene

/** Antallene ved et vederlag krevd: med beløp, uten beløp, varslet og bestrider en EO (U-2). */
export const antalleneIKrevd = (s: Rapportsummer, medBeloep = T.krav): string =>
  medSkille(
    s.krevd.krav && medBeloep(s.krevd.krav),
    s.krevd.uten_beloep && T.utenBeloep(s.krevd.uten_beloep),
    s.krevd.varslet && T.varslet(s.krevd.varslet),
    s.krevd.bestrider && T.bestriderEo(s.krevd.bestrider)
  );

export const antalleneIFristen = (s: Rapportsummer): string =>
  medSkille(
    s.frist.varslet && T.varslet(s.frist.varslet),
    s.frist.bestrider && T.bestriderEo(s.frist.bestrider)
  );

/**
 * Delsummen i kolonnen den summerer. En delsum av bare krav uten beløp er antallet og ikke 0 kr
 * (U-7), og svarene og enigheten har ingen (U-6).
 */
export function delsum(s: Rapportsummer, kolonne: Kolonne): Verdi | null {
  const verdi = (tekst: string, ...under: Linje[]): Verdi | null =>
    tekst || under.length ? { tekst, linjer: under } : null;
  switch (kolonne) {
    case 'krevdVederlag':
      return verdi(s.krevd.krav ? kroner(s.krevd.sum) : '', ...linjer(antalleneIKrevd(s)));
    case 'telles': {
      const { sum, poster, uten_beloep, fradrag_uten_beloep: fradrag } = s.i_endringsordrer;
      return verdi(
        poster ? kroner(sum) : '',
        ...linjer(
          medSkille(poster && T.medBeloep(poster), uten_beloep && T.utenBeloep(uten_beloep))
        ),
        ...(fradrag ? [{ tekst: T.fradragUtenBeloep(fradrag), art: 'viktig' as const }] : [])
      );
    }
    case 'krevdFrist':
      return verdi(s.frist.krav ? T.krav(s.frist.krav) : '', ...linjer(antalleneIFristen(s)));
    case 'fristIEo':
      return verdi(s.frist.endringsordrer ? T.endringsordrer(s.frist.endringsordrer) : '');
    default:
      return null;
  }
}

/** Antallet saker i gruppen, som «12 krav om endringsordre · 2 endringsordrer». */
export const antalletSaker = ({ saker }: Rapportsummer): string =>
  medSkille(
    saker.krav && T.kravOmEndringsordre(saker.krav),
    saker.endringsordrer && T.endringsordrer(saker.endringsordrer)
  );
