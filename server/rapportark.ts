/**
 * Arkene i Excel-fila for rapporten (#3099, U-20 i BF-53): sakene, kravene per spor, postene i
 * endringsordrene, summene og veiledningen. Tallene er de samme som ruten gir som JSON. Et ukjent
 * beløp er en tom celle, og kolonnen ved siden av sier at det er ukjent (MM-U45 punkt 2).
 */

import { sakensKode } from '../kjerne/format/brevet.ts';
import { kalenderdag } from '../kjerne/format/leser.ts';
import { norskDato } from '../kjerne/frosset/brevdeler.ts';
import { dager, liste as oppregning, liten, PARTEN, stor } from '../kjerne/frosset/ordlyd.ts';
import { kroner } from '../kjerne/frosset/tekst.ts';
import { beloep, NULL_OERE, tilTall } from '../kjerne/regler/beloep.ts';
import type { Underkategori } from '../kjerne/regler/typer.ts';
import { FORHOLDENES_NAVN } from '../kjerne/spor/forhold/ordlyd.ts';
import type { PrinsipaltFristlag } from '../kjerne/spor/frist/visning.ts';
import type { Vederlagslaget } from '../kjerne/spor/vederlag/visning.ts';
import type { Oppgjoersform } from '../kjerne/typer.ts';
import type {
  Endringsordrerad,
  Koerad,
  Utsagnsnavn,
  UtenSvar,
  Vederlagspostrad,
} from '../kjerne/utledning/rapport.ts';
import { harVarselEllerKrav, type IDokument } from '../kjerne/utledning/visning.ts';
import {
  AVSLAGET_GODTATT,
  avslaattOppgjoersform,
  FORBEHOLD_OM_FORHOLDET,
  posteneMedVilkaar,
  bestridtOmVederlaget,
  forholdssvaret,
  GRUPPENES_NAVN,
  KAN_IKKE_REGNES,
  omEnigheten,
  RAPPORTENS_FORBEHOLD,
  RAPPORTENS_SUMMER,
  RESULTAT,
  saksmerke,
  bleStaaende,
  STILLINGENE,
  SLIK_FOERES_POSTENE,
  SLIK_LESES_SUMMENE,
  utenSvarteksten,
  VARSEL_ELLER_KRAV_I_DOKUMENT,
  type Rapportsvaret,
} from '../src/lib/kontroll/rapport.ts';
import { arbeidsbok, type Ark, type Celle } from './xlsx.ts';

/** En kolonne med overskriften, bredden og cellen for en rad. */
interface Kolonne<R> {
  navn: string;
  bredde: number;
  celle: (r: R) => Celle;
}

const KR = '(kr eks. mva.)';
const UKJENT = 'Ukjent';

const FORMEN: Record<Oppgjoersform, string> = {
  tilbud: 'Fast sum',
  enhetspriser: 'Enhetspriser',
  regningsarbeid: 'Regningsarbeid',
};

const liste = (ledd: readonly string[]): string => ledd.join('; ');
const datoen = (dato: string | null | undefined): Celle => (dato ? { dato } : null);
/** Ett tall som tall, og flere som tekst i samme celle (U-6). */
const tallene = (t: readonly (number | null)[]): Celle => {
  const kjente = t.flatMap((x) => (x === null ? [] : [x]));
  return kjente.length > 1
    ? liste(kjente.map((x) => x.toLocaleString('nb-NO').replace(/\u00a0/g, ' ')))
    : (kjente[0] ?? null);
};

/** Datoene kravet ble sendt, med parten som oppga dem når de er ulike (U-9). */
function sendt(uten: UtenSvar | null): Celle {
  if (!uten) return null;
  const [foerste, ...andre] = uten.sendt;
  if (foerste && !andre.length) return foerste.dato ? { dato: foerste.dato } : UKJENT;
  return liste(
    uten.sendt.map(({ dato, oppgitt_av: part }) => {
      const dagen = dato ? dato.split('-').reverse().join('.') : UKJENT;
      return part ? `${dagen} (${PARTEN[part]})` : dagen;
    })
  );
}

/** Et beløp eller et antall dager, og hva som er ukjent i det. */
interface Mengden {
  kroner: number | null;
  dager: number | null;
  ukjent: string | null;
}
/** Hva byggherren har svart, og beløpet eller dagene som er godkjent. */
interface Svarcellene extends Mengden {
  resultat: string | null;
}
const INTET_SVAR: Svarcellene = { resultat: null, kroner: null, dager: null, ukjent: null };

/** En rad i arket «Krav»: vederlaget i en sak, eller én frist i den. */
interface Kravraden {
  koe: Koerad;
  krav: 'Vederlag' | 'Fristforlengelse';
  frist: string | null;
  med_i_summene: string;
  /** Kravet uten registrert svar, eller `null` for en frist som ikke er med i kravet nå. */
  uten_svar: UtenSvar | null;
  i_dokument: IDokument;
  krevd: Mengden;
  svar: Svarcellene;
  subsidiaert: Svarcellene;
  enigheter: Mengden[];
  om_enigheten: string[];
  bestrider: Utsagnsnavn[];
  uenighet: number | null;
  ukjent_uenighet: string | null;
}

const antallUten = (antall: number) =>
  antall ? `${antall} ${antall === 1 ? 'post' : 'poster'} uten beløp` : null;

/** Kravpostene uten beløp, og dem som venter på tilbud (OV-U115 punkt 5a og 25). */
const ukjentBeloep = (uten: number, venter: string[] | undefined): string | null =>
  liste(
    [antallUten(uten), venter ? `${oppregning(venter)} venter på tilbud` : null].filter(
      (x) => x !== null
    )
  ) || null;

function svarcelleneIVederlaget(v: Koerad['vederlag']): Pick<Kravraden, 'svar' | 'subsidiaert'> {
  const linjer = posteneMedVilkaar(v);
  const cellene = (lag: Vederlagslaget | null | undefined, subsidiaert: boolean): Svarcellene => {
    if (!lag) return INTET_SVAR;
    const forklaring =
      linjer?.filter((l) => !l.venter && l.subsidiaert === subsidiaert).map((l) => l.tekst) ?? [];
    if (!subsidiaert && v.svar_betinget) {
      if (v.svar_betinget === 'avvist') forklaring.push(RESULTAT.avslaatt);
      forklaring.push(FORBEHOLD_OM_FORHOLDET);
    }
    if (!forklaring.length) {
      forklaring.push(
        lag.venter_paa_tilbud && lag.beloep === null && !lag.antall_uten_fast_beloep
          ? 'Tilbud kreves'
          : RESULTAT[lag.resultat]
      );
    }
    // Når svaret er delt etter vilkår, er avslaget allerede med på linjen for posten.
    if (!linjer && lag.avslaatt_oppgjoersform)
      forklaring.push(avslaattOppgjoersform(lag.avslaatt_oppgjoersform));
    const ukjent = [
      ukjentBeloep(lag.antall_uten_fast_beloep, lag.venter_paa_tilbud),
      lag.avslaatt_justering && `Enhetspriser for ${oppregning(lag.avslaatt_justering)}`,
      lag.uavklart_oppgjoersform &&
        `Uavklart oppgjørsform for ${oppregning(lag.uavklart_oppgjoersform)}`,
      lag.betinget_tilbud && `Tilbud for ${oppregning(lag.betinget_tilbud)}`,
    ].filter((s): s is string => !!s);
    return {
      resultat: forklaring.join('\n'),
      kroner: lag.beloep,
      dager: null,
      ukjent: liste(ukjent) || null,
    };
  };
  return {
    svar: cellene(v.svar?.prinsipalt, false),
    subsidiaert: cellene(v.svar?.subsidiaert, true),
  };
}

function fristlaget(
  lag: PrinsipaltFristlag | null | undefined,
  betingelse?: Koerad['frist']['svar_betinget'],
  dagtall?: number[]
): Svarcellene {
  if (!lag) return INTET_SVAR;
  const { resultat, dager } = lag;
  return {
    resultat: [
      resultat && RESULTAT[resultat],
      betingelse && FORBEHOLD_OM_FORHOLDET,
      dagtall &&
        (betingelse || dagtall.length > 2) &&
        `Svaret oppgir ${oppregning(dagtall.map(String))} dager under ulike vilkår.`,
    ]
      .filter(Boolean)
      .join('\n'),
    kroner: null,
    dager,
    ukjent: null,
  };
}

/** Avslaget totalentreprenøren har godtatt, med postene som står (EO-U73 ledd 1). */
const omAvslaget = (staar: string[] | undefined): string[] =>
  staar ? [AVSLAGET_GODTATT, ...staar] : [];

/** Utsagnet i en endringsordre med koden til saken: «EO-2 V1», eller «EO-2, avslag». */
type Navngi = (u: Utsagnsnavn) => string;

/** Om kravet er med i summene, eller at et dokument har varselet eller kravet når ingen brev har det. */
const iSummene = ({ stilling, i_dokument }: Koerad['vederlag'] | Koerad['frist']): string =>
  stilling === 'ikke_krevd' && harVarselEllerKrav(i_dokument)
    ? `Nei, ${liten(VARSEL_ELLER_KRAV_I_DOKUMENT)}`
    : STILLINGENE[stilling].i_summene;

function vederlagsraden(koe: Koerad, navngi: Navngi): Kravraden {
  const v = koe.vederlag;
  const differansene = koe.bestrider?.differansene ?? [];
  const bestridt = bestridtOmVederlaget(koe);
  const utsagn = (koe.bestrider?.utsagn ?? []).filter((x) => bestridt.has(x.id));
  const uregnet = new Set(
    differansene.filter((d) => d.differanse === null).flatMap((d) => d.bestridt)
  );
  const regnet = differansene.flatMap((d) => (d.differanse === null ? [] : [d.differanse]));
  const uten = v.krav?.uten_fast_beloep ?? [];
  return {
    koe,
    krav: 'Vederlag',
    frist: null,
    med_i_summene: iSummene(v),
    uten_svar: v.uten_svar,
    i_dokument: v.i_dokument,
    krevd: {
      kroner: v.krav?.beloep ?? null,
      dager: null,
      ukjent: v.krav
        ? uten.length
          ? `${antallUten(uten.length)}: ${[...new Set(uten.map((f) => FORMEN[f].toLowerCase()))].join(' og ')}`
          : null
        : v.stilling === 'ikke_krevd'
          ? null
          : 'Varslet uten beløp',
    },
    ...svarcelleneIVederlaget(v),
    enigheter: v.enigheter.map((e) => ({
      kroner: e.beloep,
      dager: null,
      ukjent: ukjentBeloep(e.uten_fast_beloep.length, e.venter_paa_tilbud),
    })),
    om_enigheten: [
      ...v.enigheter.flatMap((e) =>
        omAvslaget(
          e.avslaatt?.map((p) => bleStaaende(p, p.beloep === null ? null : kroner(p.beloep)))
        )
      ),
      ...omEnigheten(v.enigheter),
    ],
    bestrider: utsagn,
    uenighet: regnet.length
      ? tilTall(regnet.reduce((sum, d) => sum + beloep(d)!, NULL_OERE))
      : null,
    ukjent_uenighet: uregnet.size
      ? `${KAN_IKKE_REGNES}: ${liste(utsagn.filter((x) => uregnet.has(x.id)).map(navngi))}`
      : null,
  };
}

/**
 * Én rad for hver frist kravet, svaret eller enigheten gjelder, og én rad for et krav uten frister. En
 * enighet om et eldre svar kan ha et annet navn på fristen, eller gjelde en frist som er trukket.
 */
function fristradene(koe: Koerad): Kravraden[] {
  const f = koe.frist;
  const etterId = <F extends { id: string }>(frister: readonly F[] = []) =>
    new Map(frister.map((x) => [x.id, x]));
  const krevde = etterId(f.krav?.frister);
  const svar = etterId(f.svar?.frister);
  const enigheter = f.enigheter.map((e) => ({ ...e, frister: etterId(e.frister) }));
  const fristene = [krevde, svar, ...enigheter.map((e) => e.frister)];
  const ider = new Set(fristene.flatMap((m) => [...m.keys()]));
  const vederlaget = bestridtOmVederlaget(koe);
  return (ider.size ? [...ider] : ['']).map((id) => {
    const enige = enigheter.flatMap(({ virkning, frister }) => {
      const frist = frister.get(id);
      return frist ? [{ virkning, ...frist }] : [];
    });
    const navn = (krevde.get(id) ?? svar.get(id))?.betegnelse ?? enige[0]?.siste_betegnelse ?? null;
    const gamleNavn = new Set(enige.map((e) => e.betegnelse).filter((b) => b !== navn));
    const trukket = f.krav !== null && !krevde.has(id);
    return {
      koe,
      krav: 'Fristforlengelse',
      frist: navn,
      med_i_summene: trukket ? 'Nei, fristen er ikke med i kravet nå' : iSummene(f),
      uten_svar: trukket ? null : f.uten_svar,
      i_dokument: f.i_dokument,
      krevd: {
        kroner: null,
        dager: krevde.get(id)?.dager ?? null,
        ukjent: !f.krav && f.stilling !== 'ikke_krevd' ? 'Varslet uten antall dager' : null,
      },
      svar: fristlaget(svar.get(id)?.prinsipalt, f.svar_betinget, svar.get(id)?.dagtall),
      subsidiaert: fristlaget(svar.get(id)?.subsidiaert),
      enigheter: enige.map(({ dager }) => ({ kroner: null, dager, ukjent: null })),
      om_enigheten: [
        ...enige.flatMap((e) => omAvslaget(e.avslaatt?.map((p) => bleStaaende(p, dager(p.dager))))),
        ...omEnigheten(enige),
        ...[...gamleNavn].map((b) => `Fristen het «${b}»`),
      ],
      bestrider: (koe.bestrider?.utsagn ?? []).filter((x) => !vederlaget.has(x.id)),
      uenighet: null,
      ukjent_uenighet: null,
    };
  });
}

const ark = <R>(navn: string, kolonner: readonly Kolonne<R>[], rader: readonly R[]): Ark => ({
  navn,
  bredder: kolonner.map((k) => k.bredde),
  rader: [
    kolonner.map((k): Celle => ({ tekst: k.navn, stil: 'overskrift' })),
    ...rader.map((r) => kolonner.map((k) => k.celle(r))),
  ],
  fastOverskrift: true,
});

const KLOKKA = new Intl.DateTimeFormat('nb-NO', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Oslo',
});
/** «22. desember 2026 kl. 10.42», i norsk tid. */
const norskTidspunkt = (tidspunkt: string): string =>
  `${norskDato(tidspunkt)} kl. ${KLOKKA.format(new Date(tidspunkt)).replace(':', '.')}`;

export function rapportark(r: Rapportsvaret, prosjektnavn: string): Ark[] {
  const lagret = new Map(r.saker.map((s) => [s.sak_id, s]));
  const kode = (sakId: string): string => {
    const s = lagret.get(sakId);
    return s?.kode && s.loepenummer !== null
      ? sakensKode({ kode: s.kode, loepenummer: s.loepenummer })
      : '';
  };
  const navngi: Navngi = (u) =>
    u.navn ? `${kode(u.sak_id)} ${u.navn}` : `${kode(u.sak_id)}, avslag`;

  type Saksrad = {
    sak: { sak_id: string; sakstittel: string | null };
    koe?: Koerad;
    eo?: Endringsordrerad;
  };
  const saksrader: Saksrad[] = [
    ...r.koene.map((koe) => ({ sak: koe, koe })),
    ...r.endringsordrene.map((eo) => ({ sak: eo, eo })),
    ...r.ikke_forstaatt.map((sak) => ({ sak })),
  ];
  const etterSak = new Map(saksrader.map((x) => [x.sak.sak_id, x]));
  const saker = ark<Saksrad>(
    'Saker',
    [
      { navn: 'Sak', bredde: 10, celle: (s) => kode(s.sak.sak_id) },
      { navn: 'Tittel', bredde: 40, celle: (s) => s.sak.sakstittel },
      {
        navn: 'Sakstype',
        bredde: 22,
        celle: (s) => (s.koe ? 'Krav om endringsordre' : s.eo ? 'Endringsordre' : null),
      },
      {
        navn: 'Gruppe',
        bredde: 40,
        celle: ({ koe, eo }) => {
          const gruppe = koe?.gruppe ?? eo?.gruppe;
          return gruppe ? GRUPPENES_NAVN[gruppe] : null;
        },
      },
      {
        navn: 'Forholdet',
        bredde: 34,
        celle: ({ koe }) =>
          koe?.underkategori ? FORHOLDENES_NAVN[koe.underkategori as Underkategori] : null,
      },
      {
        navn: 'Opprettet',
        bredde: 12,
        celle: (s) => datoen(kalenderdag(lagret.get(s.sak.sak_id)!.opprettet)),
      },
      { navn: 'Endringsordrens dato', bredde: 14, celle: (s) => datoen(s.eo?.dato) },
      { navn: 'Siste brev', bredde: 12, celle: (s) => datoen(s.koe?.siste_brev?.dato) },
      {
        navn: 'Siste brev fra',
        bredde: 20,
        celle: ({ koe }) => (koe?.siste_brev ? stor(PARTEN[koe.siste_brev.avsender]) : null),
      },
      {
        navn: 'Byggherrens svar på påberopelsen',
        bredde: 34,
        celle: ({ koe }) => (koe ? forholdssvaret(koe) : null),
      },
      {
        navn: 'Påberopelsen sendt',
        bredde: 14,
        celle: ({ koe }) => sendt(koe?.forhold.uten_svar ?? null),
      },
      {
        navn: 'Dager siden påberopelsen ble sendt',
        bredde: 16,
        celle: ({ koe }) => koe?.forhold.uten_svar?.dager ?? null,
      },
      { navn: 'Om påberopelsen', bredde: 38, celle: ({ koe }) => (koe ? saksmerke(koe) : null) },
      {
        navn: 'Inngår i',
        bredde: 10,
        celle: ({ koe }) => (koe?.inngaar_i ? kode(koe.inngaar_i.sak_id) : null),
      },
      { navn: 'Omfatter', bredde: 18, celle: ({ eo }) => liste((eo?.omfatter ?? []).map(kode)) },
      { navn: `I brevet ${KR}`, bredde: 16, celle: ({ eo }) => eo?.i_brevet ?? null },
      {
        navn: 'Ukjent beløp',
        bredde: 26,
        celle: ({ eo }) =>
          liste(
            (eo?.poster ?? []).flatMap((p) =>
              p.beloep === null
                ? [p.fradrag ? `Fradrag ${p.navn} uten beløp` : `${p.navn} uten beløp`]
                : []
            )
          ),
      },
      { navn: `Telles i summen ${KR}`, bredde: 16, celle: ({ eo }) => eo?.telles ?? null },
      {
        navn: 'Fristforlengelse i endringsordren',
        bredde: 34,
        celle: ({ eo }) =>
          liste(
            (eo?.fristposter ?? []).map(
              (p) =>
                `${p.navn}: ${p.frister.map((f) => `${f.betegnelse}, ${dager(f.dager)}`).join(', ')}${p.erstattet_av.length ? ` (erstattet av ${p.erstattet_av.map(navngi).join(' og ')})` : ''}`
            )
          ),
      },
    ],
    r.saker.flatMap((s) => etterSak.get(s.sak_id) ?? [])
  );

  const svarkolonner = (
    navn: { resultat: string; godkjent: string; ukjent: string },
    les: (x: Kravraden) => Svarcellene
  ): Kolonne<Kravraden>[] => [
    {
      navn: navn.resultat,
      bredde: 36,
      celle: (x) => {
        const tekst = les(x).resultat;
        return tekst ? { tekst, stil: 'brutt' } : null;
      },
    },
    { navn: `${navn.godkjent} ${KR}`, bredde: 16, celle: (x) => les(x).kroner },
    { navn: `${navn.godkjent} (dager)`, bredde: 14, celle: (x) => les(x).dager },
    { navn: navn.ukjent, bredde: 24, celle: (x) => les(x).ukjent },
  ];
  const krav = ark<Kravraden>(
    'Krav',
    [
      { navn: 'Sak', bredde: 10, celle: (x) => kode(x.koe.sak_id) },
      { navn: 'Tittel', bredde: 40, celle: (x) => x.koe.sakstittel },
      { navn: 'Krav', bredde: 18, celle: (x) => x.krav },
      { navn: 'Frist', bredde: 26, celle: (x) => x.frist },
      { navn: `Krevd ${KR}`, bredde: 16, celle: (x) => x.krevd.kroner },
      { navn: 'Krevd (dager)', bredde: 12, celle: (x) => x.krevd.dager },
      { navn: 'Ukjent i kravet', bredde: 30, celle: (x) => x.krevd.ukjent },
      { navn: 'Med i summene', bredde: 34, celle: (x) => x.med_i_summene },
      ...svarkolonner(
        { resultat: 'Byggherrens svar', godkjent: 'Godkjent', ukjent: 'Ukjent i svaret' },
        (x) => (x.uten_svar ? { ...x.svar, resultat: utenSvarteksten(x) } : x.svar)
      ),
      ...svarkolonner(
        {
          resultat: 'Subsidiært svar',
          godkjent: 'Subsidiært godkjent',
          ukjent: 'Ukjent i det subsidiære svaret',
        },
        (x) => x.subsidiaert
      ),
      {
        navn: `Registrert enighet ${KR}`,
        bredde: 18,
        celle: (x) => tallene(x.enigheter.map((e) => e.kroner)),
      },
      {
        navn: 'Registrert enighet (dager)',
        bredde: 16,
        celle: (x) => tallene(x.enigheter.map((e) => e.dager)),
      },
      {
        navn: 'Ukjent i enigheten',
        bredde: 24,
        celle: (x) => liste(x.enigheter.flatMap((e) => e.ukjent ?? [])),
      },
      { navn: 'Om enigheten', bredde: 32, celle: (x) => liste(x.om_enigheten) },
      { navn: 'Kravet sendt', bredde: 14, celle: (x) => sendt(x.uten_svar) },
      {
        navn: 'Dager siden kravet ble sendt',
        bredde: 14,
        celle: (x) => x.uten_svar?.dager ?? null,
      },
      {
        navn: 'Inngår i',
        bredde: 10,
        celle: (x) => (x.koe.inngaar_i ? kode(x.koe.inngaar_i.sak_id) : null),
      },
      { navn: 'Bestrider', bredde: 20, celle: (x) => liste(x.bestrider.map(navngi)) },
      { navn: `Uenighet ${KR}`, bredde: 16, celle: (x) => x.uenighet },
      { navn: 'Ukjent uenighet', bredde: 30, celle: (x) => x.ukjent_uenighet },
    ],
    r.koene.flatMap((k) => [vederlagsraden(k, navngi), ...fristradene(k)])
  );

  type Postraden = Vederlagspostrad & { eo: Endringsordrerad };
  /** Omtalen i brevet, eller kravpostene posten svarer på. */
  const beskrivelsen = (p: Postraden): string =>
    p.omtale ??
    liste(
      p.svarer_paa.map((k) =>
        [[kode(k.sak_id), k.betegnelse].filter(Boolean).join(' '), k.beskrivelse]
          .filter(Boolean)
          .join(': ')
      )
    );
  /** Tillegget, eller hvor det står når flere poster erstatter samlet (EO-U61). */
  const tilleggscellen = (p: Postraden): Celle => {
    if (p.tillegg) return p.tillegg.beloep ?? KAN_IKKE_REGNES;
    const erstatter = new Set(p.erstatter.map((x) => x.id));
    const ved = p.eo.poster.find((x) => x.tillegg?.erstattet.some((e) => erstatter.has(e.id)));
    return ved ? `Står ved ${ved.navn}` : null;
  };
  const poster = ark<Postraden>(
    'Poster',
    [
      { navn: 'Endringsordre', bredde: 14, celle: (p) => kode(p.eo.sak_id) },
      { navn: 'Dato', bredde: 12, celle: (p) => datoen(p.eo.dato) },
      { navn: 'Post', bredde: 8, celle: (p) => p.navn },
      { navn: 'Beskrivelse', bredde: 44, celle: beskrivelsen },
      {
        navn: 'Oppgjørsform',
        bredde: 20,
        celle: (p) => (p.justert ? 'Justerte enhetspriser' : FORMEN[p.oppgjoersform]),
      },
      { navn: `Beløp ${KR}`, bredde: 16, celle: (p) => p.beloep },
      {
        navn: 'Ukjent beløp',
        bredde: 20,
        celle: (p) =>
          p.beloep === null ? (p.fradrag ? 'Fradrag uten beløp' : 'Post uten beløp') : null,
      },
      { navn: `Overslag i brevet ${KR}`, bredde: 18, celle: (p) => p.overslag },
      { navn: 'Erstatter', bredde: 18, celle: (p) => liste(p.erstatter.map(navngi)) },
      { navn: `Tillegg ${KR}`, bredde: 18, celle: tilleggscellen },
      { navn: 'Erstattet av', bredde: 18, celle: (p) => liste(p.erstattet_av.map(navngi)) },
      { navn: `Telles i summen ${KR}`, bredde: 18, celle: (p) => p.telles },
    ],
    r.endringsordrene.flatMap((eo) => eo.poster.map((p) => ({ ...p, eo })))
  );

  const opphavet: Celle[][] = [
    ['Prosjekt', prosjektnavn],
    ['Regnet ut', norskTidspunkt(r.regnet_ut)],
    ['Regelversjon', r.regelversjon],
  ];
  const overskrift = (tekst: string): Celle => ({ tekst, stil: 'overskrift' });
  const brutt = (tekst: string): Celle => ({ tekst, stil: 'brutt' });
  const enheten = { kroner: 'kr eks. mva.', antall: 'antall' };
  const summer: Ark = {
    navn: 'Summer',
    bredder: [46, 26, 20, ...r.gruppene.map(() => 24)],
    rader: [
      ...opphavet,
      [],
      ['Sum', 'Enhet', 'Hele prosjektet', ...r.gruppene.map((g) => GRUPPENES_NAVN[g.gruppe])].map(
        overskrift
      ),
      ...RAPPORTENS_SUMMER.map((s): Celle[] => [
        s.navn,
        enheten[s.enhet],
        s.verdi(r.hele_prosjektet),
        ...r.gruppene.map((g) => s.verdi(g.summer)),
      ]),
    ],
  };
  const veiledning: Ark = {
    navn: 'Veiledning',
    bredder: [46, 110],
    rader: [
      ...opphavet,
      [],
      [overskrift('Før du leser tallene')],
      ...RAPPORTENS_FORBEHOLD.map((t): Celle[] => [null, brutt(t)]),
      [],
      [overskrift('Slik leses summene')],
      ...SLIK_LESES_SUMMENE.map((s): Celle[] => [brutt(s.spoersmaal), brutt(s.svar)]),
      [],
      [overskrift('Radene i arket «Summer»')],
      ...RAPPORTENS_SUMMER.map((s): Celle[] => [brutt(s.navn), brutt(s.forklaring)]),
      [],
      [overskrift('Slik føres postene i arket «Poster»')],
      ...SLIK_FOERES_POSTENE.map((t): Celle[] => [null, brutt(t)]),
    ],
  };
  return [saker, krav, poster, summer, veiledning];
}

export const rapportfila = (r: Rapportsvaret, prosjektnavn: string): Buffer =>
  arbeidsbok(rapportark(r, prosjektnavn));
