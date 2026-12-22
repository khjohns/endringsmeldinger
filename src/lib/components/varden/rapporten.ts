/**
 * Radene og cellene på rapportsiden (BF-53, #3101), lest av svaret fra ruten. Kjernen har regnet
 * summene, klassifiseringen og differansene, og her velges bare ordene og plassen.
 */
import type {
  Avslagsrad,
  Endringsordrerad,
  Fristpostrad,
  Koerad,
  Rapportgruppe,
  Rapportsummer,
  Utsagnsnavn,
  UtenSvar,
  Vederlagspostrad,
} from '#kjerne/utledning/rapport.ts';
import type { Part } from '#kjerne/typer.ts';
import { kroner, sakensKode } from '#lib/kjernesak/endringsordre.ts';
import {
  bestridtOmVederlaget,
  forholdssvaret,
  omEnigheten,
  RESULTAT,
  SVAR_IKKE_REGISTRERT,
  type Rapportsvaret,
} from '#lib/kontroll/rapport.ts';
import { forholdetsNavn } from './saksliste';
import { formnavn, oppramset, RAPPORTEN as T } from './tekster';

export type Kolonnevalg = 'samlet' | 'vederlag' | 'frist' | 'alle';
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

/** En sak linja viser til, som fører til raden i rapporten (U-16). */
export interface Sakslenken {
  sakId: string;
  kode: string;
}
export type Infoledd = (string | Sakslenken)[];

export interface Rapportrad {
  sakId: string;
  kode: string | null;
  tittel: string;
  /** Koden til endringsordren raden står innrykket under (U-8). */
  under: string | null;
  info: Infoledd[];
  merker: string[];
  koe?: Koerad;
  eo?: Endringsordrerad;
}

export interface Gruppen {
  gruppe: Rapportgruppe;
  summer: Rapportsummer;
  rader: Rapportrad[];
}

export interface Rapportvisning {
  grupper: Gruppen[];
  /** Forholdene uten saker, som står i én linje under tabellen (U-2). */
  tomme: Rapportgruppe[];
  /** Sakene utenfor gruppene, uten tall: ikke påberopt (KT-U12 punkt 4) og ikke forstått (U-10). */
  utenforGruppene: Rapportrad[];
  /** Hvor en sak som er med i en gruppe, står. */
  gruppeFor: ReadonlyMap<string, Rapportgruppe>;
  celle: (rad: Rapportrad, kolonne: Kolonne, valg: Kolonnevalg) => Verdi[];
  /** «Svar ikke registrert» som setninger, for lista på smal skjerm (U-9, U-12). */
  utenSvar: (koe: Koerad) => string[];
}

const PARTENE: Record<Part, string> = { TE: 'totalentreprenøren', BH: 'byggherren' };

const stor = (tekst: string) => tekst.charAt(0).toUpperCase() + tekst.slice(1);
const merke = (tekst: string): Linje => ({ tekst, art: 'merke' });
const linjer = (...tekster: (string | null | false | undefined)[]): Linje[] =>
  tekster.flatMap((tekst) => (tekst ? [{ tekst }] : []));

/** Datoen kravet ble sendt, og begge datoene med parten når de er ulike (U-9). */
const sendt = ({ sendt: datoer }: UtenSvar): string[] =>
  datoer.map(({ dato, oppgitt_av: part }) =>
    part ? T.sendtIfoelge(dato, PARTENE[part]) : T.sendt(dato)
  );
const dagene = ({ dager }: UtenSvar): string | null => (dager === null ? null : T.dager(dager));

const utenSvarverdi = (u: UtenSvar): Verdi => ({
  tekst: SVAR_IKKE_REGISTRERT,
  liten: true,
  linjer: linjer(...sendt(u), dagene(u)),
});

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

function vederlagslaget(lag: NonNullable<Koerad['vederlag']['svar']>['prinsipalt']) {
  if (lag.resultat === 'avslaatt') return { tekst: RESULTAT.avslaatt, uten: null };
  return beloepet(lag.beloep, lag.antall_uten_fast_beloep, RESULTAT[lag.resultat]);
}

const fristlaget = ({
  resultat,
  dager,
}: NonNullable<Koerad['frist']['svar']>['frister'][number]['prinsipalt']) =>
  resultat === 'avslaatt' ? RESULTAT.avslaatt : dager === null ? T.dagerMangler : T.dager(dager);

export function rapportvisning(r: Rapportsvaret): Rapportvisning {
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

  function koeinfo(koe: Koerad): Infoledd[] {
    if (!koe.gruppe) return [[T.ikkePaaberopt]];
    const uten = koe.forhold.uten_svar;
    const svaret = forholdssvaret(koe);
    return [
      forholdetsNavn(koe.underkategori),
      uten
        ? [
            T.svarIkkeRegistrertPaa.forhold,
            ...sendt(uten).map((s) => s.charAt(0).toLowerCase() + s.slice(1)),
          ].join(', ')
        : svaret && T.byggherrensSvar(svaret),
      uten && dagene(uten),
    ].flatMap((ledd) => (ledd ? [[ledd]] : []));
  }

  /** Hvorfor kravene i saken ikke er med i summene, når grunnen gjelder hele saken (U-8). */
  function koemerker(koe: Koerad): string[] {
    const stillinger = [koe.vederlag.stilling, koe.frist.stilling];
    return [
      stillinger.includes('paaberopelsen_trukket') && T.paaberopelsenTrukket,
      stillinger.includes('avslaget_paa_forholdet_godtatt') && T.avslagetGodtatt,
    ].filter((m) => m !== false);
  }

  /** Hva utsagnet erstatter og er erstattet av, med tillegget der det står (U-16). */
  function erstatningen(
    x: Vederlagspostrad | Fristpostrad | Avslagsrad,
    navn: string,
    beloep: number | null
  ): Infoledd[] {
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

  const staar = (x: { erstattet_av: unknown[] }) => !x.erstattet_av.length;

  function eoinfo(eo: Endringsordrerad): Infoledd[] {
    return [
      eo.omfatter.length
        ? [`${T.omfatter} ${oppramset(eo.omfatter.map(kodeEllerTittel))}`]
        : [T.utenKrav],
      ...eo.poster.flatMap((p) => [
        ...erstatningen(p, p.navn, p.beloep),
        ...(staar(p) && p.beloep === null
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
  const utenSvarILinja = (u: UtenSvar | null, valg: Kolonnevalg) =>
    u && valg === 'samlet' ? linjer(SVAR_IKKE_REGISTRERT, dagene(u)) : [];

  const bestridelsen = (koe: Koerad, spor: 'vederlag' | 'frist') => {
    const omVederlaget = bestridtOmVederlaget(koe);
    return (koe.bestrider?.utsagn ?? []).filter(
      (u) => omVederlaget.has(u.id) === (spor === 'vederlag')
    );
  };

  function differansene(koe: Koerad, valg: Kolonnevalg): Linje[] {
    const utsagn = new Map(koe.bestrider?.utsagn.map((u) => [u.id, u]));
    return (koe.bestrider?.differansene ?? []).map(({ bestridt, differanse }) => {
      if (differanse === null) return { tekst: T.differansenKanIkkeRegnes };
      const poster = bestridt.map((id) => utsagn.get(id)?.beloep ?? null);
      const postene =
        valg === 'samlet' && poster.every((b) => b !== null)
          ? `${T.postenErPaa(poster.map(kroner))} · ${T.differanse(differanse).toLowerCase()}`
          : T.differanse(differanse);
      return { tekst: postene };
    });
  }

  function stillingen(koe: Koerad, spor: 'vederlag' | 'frist', valg: Kolonnevalg): Linje[] {
    const { stilling } = koe[spor];
    if (stilling === 'trukket') return [merke(T.trukket)];
    if (stilling !== 'bestrider') return [];
    return [
      ...bestridelsen(koe, spor).map((u) =>
        merke(T.bestrider(T.utsagnI(u.navn, kodeEllerTittel(u.sak_id))))
      ),
      ...(spor === 'vederlag' ? differansene(koe, valg) : []),
    ];
  }

  const teller = (koe: Koerad, spor: 'vederlag' | 'frist') =>
    ['krevd', 'uten_beloep', 'varslet'].includes(koe[spor].stilling);

  function krevdVederlag(koe: Koerad, valg: Kolonnevalg): Verdi[] {
    const { krav, stilling, uten_svar } = koe.vederlag;
    if (stilling === 'ikke_krevd') return [{ tekst: T.ikkeKrevd, dempet: true, linjer: [] }];
    const former = [...new Set(krav?.uten_fast_beloep.map((f) => formnavn(f)))];
    return [
      {
        tekst: !krav
          ? T.bareVarslet
          : krav.beloep !== null
            ? kroner(krav.beloep)
            : stor(oppramset(former)),
        dempet: !teller(koe, 'vederlag'),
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
          ...utenSvarILinja(uten_svar, valg),
        ],
      },
    ];
  }

  function svarVederlag({ vederlag: { svar, uten_svar } }: Koerad): Verdi[] {
    if (uten_svar) return [utenSvarverdi(uten_svar)];
    if (!svar) return [];
    const prinsipalt = vederlagslaget(svar.prinsipalt);
    const subsidiaert = svar.subsidiaert && vederlagslaget(svar.subsidiaert);
    return [
      {
        tekst: prinsipalt.tekst,
        linjer: linjer(
          prinsipalt.uten,
          subsidiaert && T.subsidiaert(subsidiaert.tekst),
          subsidiaert?.uten
        ),
      },
    ];
  }

  const enighetVederlag = ({ vederlag }: Koerad): Verdi[] =>
    vederlag.enigheter.map((e) => {
      const { tekst, uten } = beloepet(e.beloep, e.uten_fast_beloep.length, T.beloepMangler);
      return {
        tekst,
        linjer: linjer(e.beloep === null ? null : uten, ...omEnigheten([e])),
      };
    });

  /** Fristene står hver for seg, med navnet når saken har flere (KA-U74). */
  const medNavn = ({ frist }: Koerad): boolean =>
    new Set(
      [frist.krav, frist.svar, ...frist.enigheter].flatMap((x) => x?.frister.map((f) => f.id) ?? [])
    ).size > 1;

  function krevdFrist(koe: Koerad, valg: Kolonnevalg): Verdi[] {
    const { krav, stilling, uten_svar } = koe.frist;
    if (stilling === 'ikke_krevd') return [{ tekst: T.ikkeKrevd, dempet: true, linjer: [] }];
    const dempet = !teller(koe, 'frist');
    const sist = [...stillingen(koe, 'frist', valg), ...utenSvarILinja(uten_svar, valg)];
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
    const { svar, uten_svar } = koe.frist;
    if (uten_svar) return [utenSvarverdi(uten_svar)];
    return (svar?.frister ?? []).map((f) => ({
      tekst: fristlaget(f.prinsipalt),
      linjer: linjer(
        medNavn(koe) && f.betegnelse,
        f.subsidiaert && T.subsidiaert(fristlaget(f.subsidiaert))
      ),
    }));
  }

  const enighetFrist = (koe: Koerad): Verdi[] =>
    koe.frist.enigheter.flatMap((e) =>
      e.frister.map((f, i) => ({
        tekst: f.dager === null ? T.dagerMangler : T.dager(f.dager),
        linjer: linjer(
          medNavn(koe) && f.betegnelse,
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
      .filter((p) => p.beloep === null && staar(p))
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

  function telles(eo: Endringsordrerad, valg: Kolonnevalg): Verdi[] {
    const samlet = valg === 'samlet';
    if (!eo.poster.length) return [{ ...ingen, linjer: samlet ? omBrevet(eo) : [] }];
    const staaende = eo.poster.filter(staar);
    const ukjent = staaende.length > 0 && staaende.every((p) => p.beloep === null);
    return [
      {
        tekst: ukjent ? T.beloepMangler : kroner(eo.telles),
        linjer: samlet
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

  function celle({ koe, eo }: Rapportrad, kolonne: Kolonne, valg: Kolonnevalg): Verdi[] {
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
      const u = koe[spor].uten_svar;
      if (!u) return [];
      const datoene = sendt(u).map((s) => s.charAt(0).toLowerCase() + s.slice(1));
      return [
        [[T.svarIkkeRegistrertPaa[spor], ...datoene].join(', '), dagene(u)]
          .filter(Boolean)
          .join(' · '),
      ];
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
      ...(koe.inngaar_i && !under ? [T.inngaarI(kodeEllerTittel(koe.inngaar_i.sak_id))] : []),
      ...koemerker(koe),
    ],
  });

  /** Kravene etter koden, og så endringsordrene med kravene som inngår i dem, innrykket (U-8). */
  function radene(gruppe: Rapportgruppe): Rapportrad[] {
    const koene = r.koene.filter((k) => k.gruppe === gruppe).sort(etterNummer);
    const eoene = r.endringsordrene.filter((e) => e.gruppe === gruppe).sort(etterNummer);
    const her = new Set(eoene.map((e) => e.sak_id));
    const inngaar = (k: Koerad) => k.inngaar_i !== null && her.has(k.inngaar_i.sak_id);
    return [
      ...koene.filter((k) => !inngaar(k)).map((k) => koerad(k)),
      ...eoene.flatMap((eo) => [
        { ...raden(eo), eo, info: eoinfo(eo) },
        ...koene
          .filter((k) => k.inngaar_i?.sak_id === eo.sak_id)
          .map((k) => koerad(k, kodeEllerTittel(eo.sak_id))),
      ]),
    ];
  }

  const alle = r.gruppene.map((g) => ({ ...g, rader: radene(g.gruppe) }));
  const grupper = alle.filter((g) => g.rader.length);
  return {
    grupper,
    // «Flere forhold» og «uten krav» er ikke forhold, så de nevnes ikke når de er tomme.
    tomme: alle
      .filter((g) => !g.rader.length && g.gruppe !== 'flere_forhold' && g.gruppe !== 'uten_krav')
      .map((g) => g.gruppe),
    utenforGruppene: [
      ...r.koene
        .filter((k) => k.gruppe === null)
        .sort(etterNummer)
        .map((k) => koerad(k)),
      ...[...r.ikke_forstaatt].sort(etterNummer).map(raden),
    ],
    gruppeFor: new Map(grupper.flatMap((g) => g.rader.map((x) => [x.sakId, g.gruppe]))),
    celle,
    utenSvar,
  };
}

// Delsummene

/** Antallene ved et vederlag krevd: med beløp, uten beløp, varslet og bestrider en EO (U-2). */
export const antalleneIKrevd = (s: Rapportsummer, medBeloep = T.krav): string =>
  [
    s.krevd.krav && medBeloep(s.krevd.krav),
    s.krevd.uten_beloep && T.utenBeloep(s.krevd.uten_beloep),
    s.krevd.varslet && T.varslet(s.krevd.varslet),
    s.krevd.bestrider && T.bestriderEo(s.krevd.bestrider),
  ]
    .filter(Boolean)
    .join(' · ');

export const antalleneIFristen = (s: Rapportsummer): string =>
  [
    s.frist.varslet && T.varslet(s.frist.varslet),
    s.frist.bestrider && T.bestriderEo(s.frist.bestrider),
  ]
    .filter(Boolean)
    .join(' · ');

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
      const antallene = [
        poster && T.medBeloep(poster),
        uten_beloep && T.utenBeloep(uten_beloep),
      ].filter(Boolean);
      return verdi(
        poster ? kroner(sum) : '',
        ...linjer(antallene.join(' · ')),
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
  [
    saker.krav && T.kravOmEndringsordre(saker.krav),
    saker.endringsordrer && T.endringsordrer(saker.endringsordrer),
  ]
    .filter(Boolean)
    .join(' · ');
