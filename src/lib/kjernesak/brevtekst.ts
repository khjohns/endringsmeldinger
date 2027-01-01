import {
  forhaandsvis,
  inndelingen,
  vurder,
  utledJournal,
  type Kontekst,
  type Vedleggsoppslag,
} from '#kjerne/kommandoer/skriving.ts';
import type { Avsnittsinndeling, ForhaandsvistBrev } from '#kjerne/kommandoer/kommando.ts';
import { maaGodkjennes } from '#kjerne/innganger/godkjenning.ts';
import { opprettelse as opprett } from '#kjerne/kommandoer/opprettelse.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import type { Fristtabellinje } from '#kjerne/spor/frist/visning.ts';
import type { Kjerne } from '#kjerne/versjon.ts';
import { blankettrammeI, brevhodeI, brevtekstI, rammetekstI } from '#kjerne/format/leser.ts';
import type {
  Avsnitt,
  Avvisning,
  Blankettramme,
  Brevhode,
  Journalrad,
  Part,
  Rammetekst,
  Sakskode,
  Underskriver,
} from '#kjerne/typer.ts';
import { DOKUMENTET_I_NY_SAK, dokumentetINySak, medVarseletI } from '#lib/kontroll/nysak.ts';

/**
 * Brevet kjernen lager for kommandoen mot journalen slik den er lastet (B-15):
 * avsnittene, eller avvisningen. `avsnitt` er `null` når kommandoen ikke lager
 * en tekst, som et registrert brev; da trenger kjernen vedleggene kommandoen viser
 * til (`vedlegg`). Kommandoen bærer hodet og avsnittene avsenderen så (MM-U58, LV-U2). `brevnummer` og `brevtittel` er det kjernen fryser i
 * raden (LV-U44, LV-U27), så nettleseren ikke regner dem ut selv. Med `sendes` vurderes kommandoen med teksten slik
 * serveren vurderer den, med kravet til begrunnelse og beskrivelse, så et brev serveren
 * vil avvise, ikke vises til kontroll (#1254). Uten den kan teksten vises før
 * begrunnelsen er skrevet (A1). En programfeil i kjernen kastes videre (#695).
 */
export type Brev =
  | {
      /** Avsnittene slik kjernen fryser dem, med punktene og utdypningene (#1824). */
      avsnitt: Avsnitt[] | null;
      brevnummer: number | null;
      brevtittel: string | null;
      brevhode?: Brevhode;
      /** Vår ref. og Deres ref. slik kjernen fryser dem i hodet (LV-U27, LV-U49, U-4 i BF-07). */
      merking: string | null;
      deresRef: string[];
      /** Ordene rundt brevteksten slik kjernen fryser dem i format 3 (LV-U100). */
      rammetekst?: Rammetekst;
      /** Ordene rundt et brev i blankettform (#3160). */
      blankettramme?: Blankettramme;
      /** Inndelingen av avsnittene slik kjernen laget dem, til serverkontrollen (#3164). */
      inndeling: Avsnittsinndeling[];
    }
  | { avvisning: Avvisning };

/** Brevet med avsnittene kjernen lager, ikke en avvisning eller et brev uten tekst. */
export type BrevMedTekst = Extract<Brev, { avsnitt: unknown }> & { avsnitt: Avsnitt[] };

/** Om kjernen ga brevet en tekst: ikke en avvisning, en programfeil eller et registrert brev. */
export const harTekst = (b: Brev | { programfeil: string } | null | undefined): b is BrevMedTekst =>
  !!b && 'avsnitt' in b && b.avsnitt !== null;

/** Feltene som sendes fra det samme brevet som vises i brevkontrollen (MM-U58). */
export const brevfeltene = (
  brev: Pick<
    BrevMedTekst,
    | 'avsnitt'
    | 'brevtittel'
    | 'brevhode'
    | 'merking'
    | 'deresRef'
    | 'rammetekst'
    | 'blankettramme'
    | 'inndeling'
  >
): ForhaandsvistBrev => ({
  brevtittel: brev.brevtittel,
  ...(brev.brevhode === undefined ? {} : { brevhode: brev.brevhode }),
  merking: brev.merking,
  deres_ref: brev.deresRef,
  brevtekst: brev.avsnitt.map((a) => a.laast),
  ...(brev.rammetekst === undefined
    ? {}
    : {
        rammetekst: brev.rammetekst,
        ledetekster: brev.avsnitt.map((a) => a.ledetekst ?? null),
      }),
  inndeling: brev.inndeling,
  ...(brev.blankettramme === undefined ? {} : { blankettramme: brev.blankettramme }),
});

/** Brevet slik det ble vist, av feltene det ble sendt med (`brevfeltene`). */
export const brevAvFeltene = (felt: ForhaandsvistBrev): BrevMedTekst => ({
  avsnitt: felt.brevtekst.map((laast, i) => {
    const ledetekst = felt.ledetekster?.[i];
    return { ...felt.inndeling[i]!, laast, ...(ledetekst == null ? {} : { ledetekst }) };
  }),
  brevnummer: null,
  brevtittel: felt.brevtittel,
  brevhode: felt.brevhode,
  merking: felt.merking,
  deresRef: felt.deres_ref,
  rammetekst: felt.rammetekst,
  blankettramme: felt.blankettramme,
  inndeling: felt.inndeling,
});

/**
 * Sakens kode og kontraktsforkortelsen, lest fra serveren før forhåndsvisningen. Teksten
 * omtaler saken med koden og et tidligere brev med merkingen (S3 i #1497, LV-U44). Med fristtabellen for prosjektet (KA-U79, `KONTRAKTSFRISTRUTER` i `server/kontraktsfrister.ts`),
 * som serveren lager teksten med. Uten den avviser forhåndsvisningen et krav om en registrert
 * frist, som for en ny sak.
 */
export type Saksmerking = Pick<Kontekst, 'sakskode' | 'kontraktsforkortelse'> &
  Partial<Pick<Kontekst, 'kontraktsfrister' | 'brevhode' | 'endringsordren'>> & {
    fristdatoer?: readonly Fristdato[];
    /** Sakene i prosjektet kjernen ikke forstår, som kan ha forlenget en frist (MM-U2, KA-U77). */
    sakerIkkeForstaatt?: readonly string[];
    /**
     * Klokka i basen, som serveren daterer brevet med, og nettleserens klokke da den ble lest
     * (U-5 i BF-46, svar C 25.11 i #2340). Demoruta gir klokka i demoen. Uten den brukes nettleserens
     * klokke.
     */
    klokka?: { iBasen: string; iNettleserenVedLastingen: number };
  };

/**
 * Datoen og dagmulkten for en frist i fristtabellen, som skjemaet viser ved fristen (BF-20 U-4 og
 * U-5). Kjernen lager ikke teksten med dem.
 */
export type Fristdato = {
  fristId: number;
  dato: string;
  dagmulktbelagt: boolean;
  /** ID-ene til sakene der ny frist ikke vises ved kravet om fristen (FT-96). */
  sakerUtenNyFrist?: readonly string[];
  /** Dagene i de sendte endringsordrene i prosjektet, også i denne saken (EO-U77 punkt 1). */
  forlengelser?: readonly {
    sakId: string;
    sakskode: Sakskode | null;
    dager: number;
    /** ID-ene til sakene der kravet sier hva dagene skal bli, og til dem som bestrider posten nå. */
    erstattesAv: readonly string[];
    bestridtAv: readonly string[];
  }[];
  /** Dagene som ikke flytter datoen, med grunnen, også i denne saken (EO-U77 punkt 2). */
  utenforDatoen?: readonly {
    sakId: string;
    sakskode: Sakskode | null;
    dager: number;
    grunnlag: Fristtabellinje['ikke_tatt_med'][number]['grunnlag'];
  }[];
};

/**
 * En frist i fristtabellen med gjeldende frist uten dagene i saken (KA-U77, HF-U5), eller `null`
 * når en annen sak kjernen ikke forstår, kan ha forlenget den (MM-U2), og forlengelsene i de andre
 * sakene som datoen er regnet med. Lesepunktet regner begge av samme utvalg.
 */
export type GjeldendeFristdato = Fristdato & {
  /** Saken fristen vises i. */
  sakId: string;
  gjeldende: string | null;
  /** Ny frist vises ikke ved kravet i saken (FT-96). */
  utenNyFrist: boolean;
  forlengelserIAndreSaker: NonNullable<Fristdato['forlengelser']>;
  /** Dagene i de andre sakene som ikke er med i `gjeldende` (EO-U77 punkt 2). */
  utenforDatoenIAndreSaker: NonNullable<Fristdato['utenforDatoen']>;
};

/**
 * Tidspunktet brevkontrollen lager teksten med: klokka i basen ved lastingen pluss tiden som har
 * gått i nettleseren siden (U-5 i BF-46, svar C 25.11 i #2340). En maskinklokke som går feil,
 * flytter da ikke datoen.
 */
const tidspunktFor = ({ klokka }: Saksmerking): Date =>
  klokka
    ? new Date(Date.parse(klokka.iBasen) + Date.now() - klokka.iNettleserenVedLastingen)
    : new Date();

/** Konteksten nettleseren lager brevteksten med; serveren stempler aktøren og ID-ene. */
export const stemplet = (sakId: string, part: Part, merking: Saksmerking): Kontekst => ({
  // Aktøren, klokkeslettet og ID-ene settes av serveren og endrer ikke den låste teksten.
  sakskode: merking.sakskode,
  kontraktsforkortelse: merking.kontraktsforkortelse,
  brevhode: merking.brevhode,
  sakId,
  aktoerId: '',
  part,
  teamId: null,
  tidspunkt: () => tidspunktFor(merking),
  nyId: () => crypto.randomUUID(),
  kontraktsfrister: merking.kontraktsfrister ?? [],
  endringsordren: merking.endringsordren,
});

/** Brevet slik kjernen frøs det i raden. */
export const brevFraRad = (rad: Journalrad): Extract<Brev, { avsnitt: unknown }> => {
  const avsnitt = brevtekstI(rad);
  return {
    avsnitt,
    inndeling: inndelingen(rad, avsnitt ?? []),
    brevhode: brevhodeI(rad) ?? undefined,
    brevnummer: typeof rad.data.brevnummer === 'number' ? rad.data.brevnummer : null,
    brevtittel: typeof rad.data.brevtittel === 'string' ? rad.data.brevtittel : null,
    merking: typeof rad.data.merking === 'string' ? rad.data.merking : null,
    deresRef: Array.isArray(rad.data.deres_ref) ? (rad.data.deres_ref as string[]) : [],
    rammetekst: rammetekstI(rad) ?? undefined,
    blankettramme: blankettrammeI(rad) ?? undefined,
  };
};

export function brevFor(
  kommando: Record<string, unknown>,
  sakId: string,
  part: Part,
  merking: Saksmerking,
  journal: Journalrad[],
  kjerne: Kjerne,
  vedlegg?: Vedleggsoppslag,
  sendes = false
): Brev {
  const kontekst = stemplet(sakId, part, merking);
  const vist = forhaandsvis(kommando, kontekst, journal, kjerne, vedlegg);
  if (!vist.godtatt) return { avvisning: vist.avvisning };
  // Brevet er den siste raden; et dokument fra kravskjemaet står som varsel foran (VS-U53).
  const rad = vist.hendelser.at(-1)!;
  const brev = brevFraRad(rad);
  if (!sendes) return brev;
  const medBrev = harTekst(brev) ? { ...kommando, ...brevfeltene(brev) } : kommando;
  const vurdert = vurder(medBrev, kontekst, journal, kjerne, vedlegg ?? new Map());
  return vurdert.godtatt ? brev : { avvisning: vurdert.avvisning };
}

/**
 * Brevet godkjenneren sender når svaret i pakken godkjennes, med begge underskriverne (GFK-U34 punkt
 * 6). Serveren lager det samme brevet og avviser et annet (LV-U2). Saksbehandleren ser det med
 * `godkjenner` som avsender før det legges fram.
 */
export function brevTilGodkjenning(
  kommando: Record<string, unknown>,
  sakId: string,
  merking: Saksmerking,
  journal: Journalrad[],
  kjerne: Kjerne,
  {
    utarbeidetAv,
    stilling,
    godkjenner,
  }: { utarbeidetAv: Underskriver; stilling: string | null; godkjenner?: string }
): Brev {
  const { brevhode } = merking;
  const kontekst = stemplet(
    sakId,
    'BH',
    brevhode && godkjenner !== undefined
      ? {
          ...merking,
          brevhode: { ...brevhode, avsender: { ...brevhode.avsender, navn: godkjenner } },
        }
      : merking
  );
  const godkjentAv = { navn: godkjenner ?? brevhode?.avsender.navn ?? null, stilling };
  const vist = forhaandsvis(
    kommando,
    { ...kontekst, godkjenning: { utarbeidetAv, godkjentAv } },
    journal,
    kjerne
  );
  return vist.godtatt ? brevFraRad(vist.hendelser.at(-1)!) : { avvisning: vist.avvisning };
}

/** Kommandoen lager et svar som går gjennom byggherrens godkjenning (`maaGodkjennes`). */
export function gaarTilGodkjenning(
  kommando: Record<string, unknown>,
  sakId: string,
  part: Part,
  merking: Saksmerking,
  journal: Journalrad[],
  kjerne: Kjerne,
  vedlegg?: Vedleggsoppslag
): boolean {
  const vist = forhaandsvis(kommando, stemplet(sakId, part, merking), journal, kjerne, vedlegg);
  return vist.godtatt && maaGodkjennes(vist.hendelser.at(-1)!);
}

/**
 * Saken utledet med raden kommandoen ville gitt, uten å lagre den, eller `null` når kjernen
 * avviser kommandoen. Skjemaet leser vilkårene i svaret herfra, som brevet gjør (#1261).
 * `vedlegg` er vedleggene kommandoen viser til, som i `brevFor`.
 */
export function utledetMed(
  kommando: Record<string, unknown>,
  sakId: string,
  part: Part,
  merking: Saksmerking,
  journal: Journalrad[],
  kjerne: Kjerne,
  vedlegg?: Vedleggsoppslag
): Utledning | null {
  const vist = forhaandsvis(kommando, stemplet(sakId, part, merking), journal, kjerne, vedlegg);
  return vist.godtatt ? utledJournal([...journal, ...vist.hendelser], kjerne) : null;
}

/**
 * Brevet kjernen lager for kravet mot en ny sak med bare opprettelsen: teksten, eller
 * avvisningen. Kravet vurderes med `sendes` slik serveren vurderer det, med kravet til
 * beskrivelsen (GR-U15) og vedleggene kommandoen viser til, så en avvisning står ved
 * feltet før brevkontrollen og etterlater ingen sak uten krav (#711, #1271, KT-U11).
 * Teksten har sakens kode, så den gjelder bare for koden saken faktisk får (LV-U46). Med `varsel`
 * bygger påberopelsen på varselet i dokumentet, som er lagt til i saken før den (VS-U146 punkt 10).
 */
export function kravMotNySak(
  opprettelse: Record<string, unknown>,
  krav: Record<string, unknown>,
  part: Part,
  merking: Saksmerking,
  kjerne: Kjerne,
  vedlegg: Vedleggsoppslag = new Map(),
  sakId: string = crypto.randomUUID(),
  varsel?: Record<string, unknown>
): Brev {
  const rad = opprettelsesrad(opprettelse, part, merking, sakId);
  if ('avvisning' in rad) return rad;
  if (!varsel) return brevFor(krav, sakId, part, merking, [rad], kjerne, vedlegg, true);
  const vist = forhaandsvis(
    dokumentetINySak(varsel),
    stemplet(sakId, part, merking),
    [rad],
    kjerne,
    vedlegg
  );
  if (!vist.godtatt) return { avvisning: vist.avvisning };
  const dokumentet = { ...vist.hendelser[0], event_id: DOKUMENTET_I_NY_SAK };
  return brevFor(
    medVarseletI(krav, dokumentet),
    sakId,
    part,
    merking,
    [rad, dokumentet],
    kjerne,
    vedlegg,
    true
  );
}

/** Første rad i en midlertidig journal til brevkontrollen. */
export function opprettelsesrad(
  opprettelse: Record<string, unknown>,
  part: Part,
  merking: Saksmerking,
  sakId: string
): Journalrad | { avvisning: Avvisning } {
  const opprettet = opprett(opprettelse, part);
  if (!opprettet.godtatt) return { avvisning: opprettet.avvisning };
  return {
    event_id: crypto.randomUUID(),
    sak_id: sakId,
    event_type: 'sak_opprettet',
    versjon: 1,
    tidsstempel: tidspunktFor(merking).toISOString(),
    aktor_id: '',
    aktor_rolle: part,
    aktor_team_id: null,
    refererer_til_event_id: null,
    format: opprettet.format,
    data: opprettet.data,
  };
}
