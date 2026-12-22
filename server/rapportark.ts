/**
 * Arkene i Excel-fila for rapporten (#3099, U-20 i BF-53): sakene, kravene per spor, postene i
 * endringsordrene, summene og veiledningen. Tallene er de samme som ruten gir som JSON. Et ukjent
 * beløp er en tom celle, og kolonnen ved siden av sier at det er ukjent (MM-U45 punkt 2).
 */

import { sakensKode } from '../kjerne/format/brevet.ts';
import { kalenderdag } from '../kjerne/format/leser.ts';
import { norskDato } from '../kjerne/frosset/brevdeler.ts';
import { dager, PARTEN, stor } from '../kjerne/frosset/ordlyd.ts';
import { beloep, NULL_OERE, tilTall } from '../kjerne/regler/beloep.ts';
import type { Underkategori } from '../kjerne/regler/typer.ts';
import { FORHOLDENES_NAVN } from '../kjerne/spor/forhold/ordlyd.ts';
import type { Fristlaget } from '../kjerne/spor/frist/visning.ts';
import type { Vederlagslaget } from '../kjerne/spor/vederlag/visning.ts';
import type { Oppgjoersform } from '../kjerne/typer.ts';
import type {
  Endringsordrerad,
  Koerad,
  Utsagnsnavn,
  UtenSvar,
  Vederlagspostrad,
} from '../kjerne/utledning/rapport.ts';
import type { Stilling } from '../kjerne/utledning/telling.ts';
import type { Enighetsvirkning } from '../kjerne/utledning/visning.ts';
import {
  forholdssvaret,
  GRUPPENES_NAVN,
  KAN_IKKE_REGNES,
  RAPPORTENS_FORBEHOLD,
  RAPPORTENS_SUMMER,
  SLIK_FOERES_POSTENE,
  SLIK_LESES_SUMMENE,
  SVAR_IKKE_REGISTRERT,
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
const RESULTAT = { godkjent: 'Godkjent', delvis_godkjent: 'Delvis godkjent', avslaatt: 'Avslått' };
const UKJENT = 'Ukjent';

const FORMEN: Record<Oppgjoersform, string> = {
  tilbud: 'Fast sum',
  enhetspriser: 'Enhetspriser',
  regningsarbeid: 'Regningsarbeid',
};

/** Om kravet er med i summene, og hvorfor det ikke er det (MM-U45 punkt 2 og 8). */
const MED_I_SUMMENE: Record<Stilling, string> = {
  krevd: 'Ja',
  uten_beloep: 'Nei, uten beløp',
  varslet: 'Nei, bare varslet',
  bestrider: 'Nei, bestrider en endringsordre',
  inngaar_i_endringsordre: 'Nei, inngår i en endringsordre',
  trukket: 'Nei, trukket',
  paaberopelsen_trukket: 'Nei, påberopelsen er trukket',
  avslaget_paa_forholdet_godtatt: 'Nei, avslaget på forholdet er godtatt',
  ikke_krevd: 'Ikke krevd',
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
  spor: Koerad['vederlag'] | Koerad['frist'];
  /** `null` for en frist som ikke står med samme betegnelse i kravet nå. */
  med_i_summene: string | null;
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

function vederlagslaget(lag: Vederlagslaget | null | undefined): Svarcellene {
  if (!lag) return INTET_SVAR;
  return {
    resultat: RESULTAT[lag.resultat],
    kroner: lag.beloep,
    dager: null,
    ukjent: antallUten(lag.antall_uten_fast_beloep),
  };
}

function fristlaget(lag: Fristlaget | null | undefined): Svarcellene {
  if (!lag) return INTET_SVAR;
  const { resultat, dager } = lag;
  return {
    resultat: resultat === null ? UKJENT : RESULTAT[resultat],
    kroner: null,
    dager,
    ukjent: dager === null ? 'Antall dager er ikke oppgitt' : null,
  };
}

/** Hva leseren må vite om en registrert enighet (KA-U88 punkt 12 og 13). */
const OM_ENIGHETEN: Record<Enighetsvirkning, string | null> = {
  virksom: null,
  betinget: 'Betinget til forholdet er avklart',
  uten_virkning: 'Uten virkning',
};
const omEnigheten = (enigheter: readonly { virkning: Enighetsvirkning | null }[]): string[] =>
  enigheter.flatMap(
    ({ virkning }) =>
      (virkning === null ? 'Gjelder et tidligere svar' : OM_ENIGHETEN[virkning]) ?? []
  );

/** De bestridte utsagnene i endringsordrene som gjelder vederlaget. De andre gjelder fristen. */
const bestridtOmVederlaget = (koe: Koerad) =>
  new Set(koe.bestrider?.differansene.flatMap((d) => d.bestridt));

/** Utsagnet i en endringsordre med koden til saken: «EO-2 V1», eller «EO-2, avslag». */
type Navngi = (u: Utsagnsnavn) => string;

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
    spor: v,
    med_i_summene: MED_I_SUMMENE[v.stilling],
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
    svar: vederlagslaget(v.svar?.prinsipalt),
    subsidiaert: vederlagslaget(v.svar?.subsidiaert),
    enigheter: v.enigheter.map((e) => ({
      kroner: e.beloep,
      dager: null,
      ukjent: antallUten(e.uten_fast_beloep.length),
    })),
    om_enigheten: omEnigheten(v.enigheter),
    bestrider: utsagn,
    uenighet: regnet.length
      ? tilTall(regnet.reduce((sum, d) => sum + beloep(d)!, NULL_OERE))
      : null,
    ukjent_uenighet: uregnet.size
      ? `${KAN_IKKE_REGNES}: ${liste(utsagn.filter((x) => uregnet.has(x.id)).map(navngi))}`
      : null,
  };
}

/** Fristene etter betegnelsen, og nummeret når flere frister i lista har samme betegnelse. */
function etterBetegnelsen<F extends { betegnelse: string }>(
  frister: readonly F[] = []
): Map<string, F> {
  const antall = new Map<string, number>();
  return new Map(
    frister.map((f) => {
      const nr = (antall.get(f.betegnelse) ?? 0) + 1;
      antall.set(f.betegnelse, nr);
      return [`${f.betegnelse}\u0000${nr}`, f];
    })
  );
}

/**
 * Én rad for hver frist kravet, svaret eller enigheten gjelder, og én rad for et krav uten frister. En
 * enighet om et eldre svar kan gjelde en frist som ikke er i kravet nå (KA-U79, MM-U50).
 */
function fristradene(koe: Koerad): Kravraden[] {
  const f = koe.frist;
  const krevde = etterBetegnelsen(f.krav?.frister);
  const svar = etterBetegnelsen(f.svar?.frister);
  const enigheter = f.enigheter.map((e) => ({
    virkning: e.virkning,
    frister: etterBetegnelsen(e.frister),
  }));
  const fristene = [krevde, svar, ...enigheter.map((e) => e.frister)];
  const noekler = new Set(fristene.flatMap((m) => [...m.keys()]));
  const vederlaget = bestridtOmVederlaget(koe);
  return (noekler.size ? [...noekler] : ['']).map((n) => {
    const enige = enigheter.flatMap(({ virkning, frister }) => {
      const frist = frister.get(n);
      return frist ? [{ virkning, dager: frist.dager }] : [];
    });
    return {
      koe,
      krav: 'Fristforlengelse',
      frist: fristene.flatMap((m) => m.get(n)?.betegnelse ?? [])[0] ?? null,
      spor: f,
      med_i_summene: f.krav && !krevde.has(n) ? null : MED_I_SUMMENE[f.stilling],
      krevd: {
        kroner: null,
        dager: krevde.get(n)?.dager ?? null,
        ukjent: !f.krav && f.stilling !== 'ikke_krevd' ? 'Varslet uten antall dager' : null,
      },
      svar: fristlaget(svar.get(n)?.prinsipalt),
      subsidiaert: fristlaget(svar.get(n)?.subsidiaert),
      enigheter: enige.map(({ dager }) => ({
        kroner: null,
        dager,
        ukjent: dager === null ? UKJENT : null,
      })),
      om_enigheten: omEnigheten(enige),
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
    { navn: navn.resultat, bredde: 20, celle: (x) => les(x).resultat },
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
        (x) => (x.spor.uten_svar ? { ...x.svar, resultat: SVAR_IKKE_REGISTRERT } : x.svar)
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
      { navn: 'Kravet sendt', bredde: 14, celle: (x) => sendt(x.spor.uten_svar) },
      {
        navn: 'Dager siden kravet ble sendt',
        bredde: 14,
        celle: (x) => x.spor.uten_svar?.dager ?? null,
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
      p.svarer_paa.map((k) => {
        const hva = k.saerskilt ? 'Særskilt vederlagsjustering' : k.beskrivelse;
        return [[kode(k.sak_id), k.betegnelse].filter(Boolean).join(' '), hva]
          .filter(Boolean)
          .join(': ');
      })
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
