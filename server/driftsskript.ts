/**
 * Driftsskriptet for registreringen (F-1, #820): flaggene, utskriften og feilene for kommandolinja.
 * Operasjonene det kaller, står i `registrering.ts`. Skriptet er ingen inngang i appen:
 *
 *   KOE_DRIFT_TILKOBLING=… node server/driftsskript.ts registrer \
 *     --prosjekt oslobygg --navn "Oslobygg" --organisasjon org-1 \
 *     --catenda-prosjekt <uuid> --bibliotek <uuid> [--mappe <uuid>] \
 *     [--board <uuid> | --opprett-board "Endringsmeldinger"] \
 *     [--beskrivelse …] [--bh <team> … --te <team> … --en-totalentreprenoer]
 *   KOE_DRIFT_TILKOBLING=… node server/driftsskript.ts webhooker oslobygg
 *   KOE_DRIFT_TILKOBLING=… node server/driftsskript.ts prosjektnavn oslobygg --navn "Oslobygg"
 *   KOE_DRIFT_TILKOBLING=… node server/driftsskript.ts kontraktsteam oslobygg \
 *     [--bh … --te … --en-totalentreprenoer [--lest <utgave>]]
 *   KOE_DRIFT_TILKOBLING=… node server/driftsskript.ts kontraktsparter oslobygg \
 *     [--byggherre "…" --totalentreprenoer "…" --kontraktsforkortelse K201
 *       --samme-totalentreprenoer --kontraktsnavn "…" --websak-saksnummer "…"
 *       --bh-representant "…" --bh-representant-stilling "…"
 *       --te-representant "…" --te-representant-stilling "…"
 *       --bh-kopiliste '[{"navn":"…","organisasjon":"…"}]' --te-kopiliste '[]'
 *       --bh-opplysninger '{"organisasjonsnummer":"…","postadresse":{"adresse":"…",
 *         "postnummer":"…","poststed":"…"}}' --te-opplysninger '{}']
 *   KOE_DRIFT_TILKOBLING=… node server/driftsskript.ts kontraktsfrister oslobygg \
 *     [kontraktssum <kroner> | dagmulktsats <fristtype> | ny | rett <frist-id> | fjern <frist-id>] \
 *     [--standardsats | --promille 1 --minstebeloep 3000 | --beloep-per-dag <kroner> | --uten-sats] \
 *     [--nummer E.1.2 | --uten-nummer] [--frist "Overtakelse"] [--dato 2027-06-30] \
 *     [--fristtype overtakelsesfrist|delfrist] [--ikke-dagmulktbelagt | --dagmulktbelagt] \
 *     [--delens-verdi <kroner>]
 *
 * `--mappe` kan bare utelates når prosjektet alt har en mappe i det samme biblioteket (LV-U106).
 * `KOE_DRIFT_TILKOBLING` er tilkoblingsstrengen for en bruker med
 * `koe_driftsrolle`. Med `--bh` og `--te` kontrolleres teamene mot Catenda-
 * prosjektet med integrasjonens token (`catendaFraMiljoe`), som i Python, og med
 * `--board` boardet (#836). `--opprett-board` oppretter boardet i Catenda-prosjektet, og
 * begge setter opp typene og statusene i boardet (`BOARDETS_OPPSETT`, #3050).
 * Uten dem viser `kontraktsteam` teamene som står, og utgaven av listen. Når kontrakten har team,
 * oppgis utgaven med `--lest`, så en liste en annen har endret siden, ikke overskrives (G-12). Som i Python kan én `--bh` eller
 * `--te` ha flere team (`--bh a b`). Med `--en-totalentreprenoer` bekrefter drift at
 * alle TE-teamene hører til samme totalentreprenør, og uten den avvises teamene (DL-U14).
 * Biblioteket og mappen kontrolleres mot Catenda-prosjektet. `registrer` og `webhooker`
 * oppretter webhookene for `WEBHOOKHENDELSER` som mangler, til adressen fra `AUTH_FRONTEND_URL`
 * og `WEBHOOK_SECRET_PATH` (G-9 i BF-54). Adressen skrives aldri ut (INT-01).
 * `prosjektnavn` retter prosjektets navn i brevene.
 * `kontraktsparter` setter navnene på byggherren og totalentreprenøren og
 * kontraktsforkortelsen samlet ved skriving. Med `--samme-totalentreprenoer` bekrefter drift at et
 * nytt navn gjelder samme totalentreprenør, som kreves når kontrakten har saker (DL-U19).
 * Brevhodeflagg som utelates, lar verdien stå.
 * En tom streng fjerner en opplysning. En kopiliste erstattes i oppgitt rekkefølge, og
 * `[]` tømmer den. Opplysningene om en part erstattes: et felt som utelates, fjernes, og
 * `{}` fjerner alle. Feltene er `organisasjonsnummer`, `organisasjonsform`,
 * `forretningsadresse` og `postadresse` med `adresse`, `postnummer` og `poststed`, `epost`
 * og `telefon` (#2937). Uten flagg vises innstillingene (LV-U88).
 * `kontraktsfrister` viser kontraktssummen, satsene og fristtabellen med dagmulkten, setter
 * kontraktssummen og satsen for en type frist, registrerer en ny frist, retter det som oppgis for en frist og
 * lar resten stå, eller fjerner en frist så lenge prosjektet ikke har saker (GFK-U29).
 * `dagmulktsats` gjelder alle fristene av typen (U-12 i BF-54). Promillen er av kontraktssummen for
 * overtakelsesfrister og av `--delens-verdi` for delfrister; `--beloep-per-dag` er et avtalt fast
 * beløp. `--standardsats` er `STANDARDSATSER`, skrevet som vanlige verdier.
 * `--nummer` er kontraktens nummer på fristen, som brevet viser med navnet. Fristens ID
 * er skriptets og basens nøkkel og står ikke i brevet.
 */

import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { kroner } from '../kjerne/frosset/tekst.ts';
import { betegnelsen } from '../kjerne/spor/frist/format.ts';
import { catendaFraMiljoe } from './catenda.ts';
import { opprettPool, sql, type Pool } from './datalag.ts';
import {
  FRISTTYPER,
  SATSGRUNNLAG,
  STANDARDSATSER,
  type Dagmulktsats,
  type Fristtabell,
  type Fristtype,
  type Kontraktsfrist,
} from './kontraktsfrister.ts';
import { lesKontraktsoversikt } from './kontraktsoversikt.ts';
import {
  BoardFinnes,
  endreKontraktsteam,
  erDato,
  fjernKontraktsfrist,
  koblingen,
  kontraktsteamFra,
  lesFristtabell,
  lesKontraktsparter,
  Registreringsfeil,
  registrerKontrakt,
  registrerWebhooker,
  rettKontraktsfrist,
  rettProsjektnavn,
  settDagmulktsatser,
  settKontraktsfrist,
  settKontraktsparter,
  settKontraktssum,
  type Avhengigheter,
  type Kontraktsteam,
  type NyFrist,
  type Registrering,
  type Teamvalg,
} from './registrering.ts';
import { sha256 } from './sjekksum.ts';
import { webhookadresseFraMiljoe } from './webhook.ts';

function beskrivSats(type: Fristtype, s: Dagmulktsats | null): string {
  if (!s) return '(ikke satt)';
  if ('beloepPerDag' in s) return `avtalt ${kroner(s.beloepPerDag)} per dag`;
  return `${s.promille} ‰ av ${SATSGRUNNLAG[type]}, minst ${kroner(s.minstebeloep)}`;
}

function beskrivDagmulkt(f: Kontraktsfrist, { satser }: Fristtabell): string {
  if (!f.dagmulktbelagt) return 'ikke dagmulktbelagt';
  const verdi = f.delensVerdi === null ? '' : `, verdien av delen er ${kroner(f.delensVerdi)}`;
  const mangler = !satser[f.fristtype]
    ? 'satsen er ikke registrert'
    : `${SATSGRUNNLAG[f.fristtype]} mangler`;
  return `dagmulktbelagt${verdi}: ${f.sats === null ? mangler : `${kroner(f.sats)} per dag`}`;
}

function fristtypen(verdi: string | undefined): Fristtype {
  const type = FRISTTYPER.find((t) => t === verdi);
  if (!type)
    throw new Registreringsfeil(
      `Typen frist er «overtakelsesfrist» eller «delfrist», ikke ${verdi ?? '(mangler)'}.`
    );
  return type;
}

/**
 * Et tall med punktum som desimaltegn, i formen kolonnen tar: et beløp har høyst 13
 * sifre før og 2 etter, en promille høyst 5 før og 4 etter.
 */
function desimaltall(verdi: string, navn: string, form: 'beloep' | 'promille'): number {
  const [foer, etter] = form === 'beloep' ? [13, 2] : [5, 4];
  if (!new RegExp(`^\\d{1,${foer}}(\\.\\d{1,${etter}})?$`).test(verdi))
    throw new Registreringsfeil(
      `--${navn} er ikke et tall med høyst ${foer} sifre, ${etter} desimaler og punktum: ${verdi}`
    );
  return Number(verdi);
}

type Satsflagg = {
  standardsats?: boolean;
  'uten-sats'?: boolean;
  promille?: string;
  minstebeloep?: string;
  'beloep-per-dag'?: string;
};

/** Satsen fra flaggene, eller `null` med `--uten-sats`. `koe.satsen_passer` har regelen for verdiene. */
function satsenFra(v: Satsflagg, type: Fristtype): Dagmulktsats | null {
  const former = [
    v.standardsats,
    v['uten-sats'],
    v['beloep-per-dag'] !== undefined,
    v.promille !== undefined || v.minstebeloep !== undefined,
  ];
  if (former.filter(Boolean).length !== 1)
    throw new Registreringsfeil(
      'Oppgi enten --standardsats, --promille med --minstebeloep, --beloep-per-dag eller --uten-sats.'
    );
  if (v['uten-sats']) return null;
  if (v.standardsats) return STANDARDSATSER[type];
  if (v['beloep-per-dag'] !== undefined)
    return { beloepPerDag: desimaltall(v['beloep-per-dag'], 'beloep-per-dag', 'beloep') };
  if (v.promille === undefined || v.minstebeloep === undefined)
    throw new Registreringsfeil('Både --promille og --minstebeloep må oppgis.');
  return {
    promille: desimaltall(v.promille, 'promille', 'promille'),
    minstebeloep: desimaltall(v.minstebeloep, 'minstebeloep', 'beloep'),
  };
}

function fristId(verdi: string | undefined): number {
  if (!verdi || !/^[1-9]\d{0,8}$/.test(verdi))
    throw new Registreringsfeil(`Fristens ID er ikke et positivt heltall: ${verdi ?? '(mangler)'}`);
  return Number(verdi);
}

/** Utgaven av kontraktsteamene i driftsskriptet, uavhengig av rekkefølgen. */
export function teamutgave(team: readonly Kontraktsteam[]): string {
  const linjer = team.map((t) => `${t.contract_role}:${t.team_id}`).sort();
  return sha256(linjer.join('\n')).slice(0, 12);
}

const VALG = {
  prosjekt: { type: 'string' },
  navn: { type: 'string' },
  beskrivelse: { type: 'string' },
  organisasjon: { type: 'string' },
  'catenda-prosjekt': { type: 'string' },
  bibliotek: { type: 'string' },
  mappe: { type: 'string' },
  board: { type: 'string' },
  'opprett-board': { type: 'string' },
  bh: { type: 'string', multiple: true },
  te: { type: 'string', multiple: true },
  'en-totalentreprenoer': { type: 'boolean' },
  lest: { type: 'string' },
  byggherre: { type: 'string' },
  totalentreprenoer: { type: 'string' },
  kontraktsforkortelse: { type: 'string' },
  'samme-totalentreprenoer': { type: 'boolean' },
  kontraktsnavn: { type: 'string' },
  'websak-saksnummer': { type: 'string' },
  'bh-representant': { type: 'string' },
  'bh-representant-stilling': { type: 'string' },
  'te-representant': { type: 'string' },
  'te-representant-stilling': { type: 'string' },
  'bh-kopiliste': { type: 'string' },
  'te-kopiliste': { type: 'string' },
  'bh-opplysninger': { type: 'string' },
  'te-opplysninger': { type: 'string' },
  frist: { type: 'string' },
  dato: { type: 'string' },
  nummer: { type: 'string' },
  'uten-nummer': { type: 'boolean' },
  dagmulktbelagt: { type: 'boolean' },
  standardsats: { type: 'boolean' },
  'ikke-dagmulktbelagt': { type: 'boolean' },
  promille: { type: 'string' },
  minstebeloep: { type: 'string' },
  'delens-verdi': { type: 'string' },
  'beloep-per-dag': { type: 'string' },
  'uten-sats': { type: 'boolean' },
  fristtype: { type: 'string' },
} as const;

type Valg = keyof typeof VALG;
const FELLES = ['prosjekt', 'navn', 'bh', 'te', 'en-totalentreprenoer', 'lest'];
const PARTER: Valg[] = [
  'byggherre',
  'totalentreprenoer',
  'kontraktsforkortelse',
  'samme-totalentreprenoer',
  'kontraktsnavn',
  'websak-saksnummer',
  'bh-representant',
  'bh-representant-stilling',
  'te-representant',
  'te-representant-stilling',
  'bh-kopiliste',
  'te-kopiliste',
  'bh-opplysninger',
  'te-opplysninger',
];
const SATSER: Valg[] = ['standardsats', 'promille', 'minstebeloep', 'beloep-per-dag', 'uten-sats'];
const FRISTER: Valg[] = [
  'nummer',
  'uten-nummer',
  'frist',
  'dato',
  'fristtype',
  'dagmulktbelagt',
  'ikke-dagmulktbelagt',
  'delens-verdi',
];
const BARE_REGISTRER = (Object.keys(VALG) as Valg[]).filter(
  (navn) => ![...FELLES, ...PARTER, ...SATSER, ...FRISTER].includes(navn)
);

/** `--bh a b` blir `--bh a --bh b`, som `nargs="+"` i `catenda_admin.py`. */
function flereTeam(argv: string[]): string[] {
  const ut: string[] = [];
  let flagg: string | null = null;
  let utenVerdi = false;
  for (const arg of argv) {
    const nyttFlagg = arg.startsWith('-');
    if (nyttFlagg && flagg && utenVerdi) ut.push(flagg);
    if (arg === '--bh' || arg === '--te') {
      [flagg, utenVerdi] = [arg, true];
    } else if (nyttFlagg) {
      flagg = null;
      ut.push(arg);
    } else if (flagg) {
      ut.push(flagg, arg);
      utenVerdi = false;
    } else ut.push(arg);
  }
  if (flagg && utenVerdi) ut.push(flagg);
  return ut;
}

function paakrevd(verdi: string | undefined, navn: string): string {
  if (!verdi) throw new Registreringsfeil(`--${navn} må oppgis.`);
  return verdi;
}

/** Kjører kommandoen i `argv` (uten `node` og skriptet). */
export async function kjoer(argv: string[], a: Avhengigheter): Promise<void> {
  const { values: v, positionals } = parseArgs({
    args: flereTeam(argv),
    options: VALG,
    allowPositionals: true,
  });
  const [kommando, ...argumenter] = positionals;
  const [prosjektArgument] = argumenter;
  // `kontraktsfrister` tar handlingen og ID-en etter prosjektet.
  const ekstra = argumenter.slice(kommando === 'kontraktsfrister' ? 3 : 1);
  if (ekstra.length) throw new Registreringsfeil(`Ukjente argumenter: ${ekstra.join(' ')}`);
  const oppgittTeam: Teamvalg | null =
    v.bh || v.te
      ? { bh: v.bh ?? [], te: v.te ?? [], enTotalentreprenoer: v['en-totalentreprenoer'] === true }
      : null;
  // Operasjonene avviser også, uten å nevne flaggene.
  if (oppgittTeam && (!oppgittTeam.bh.length || !oppgittTeam.te.length))
    throw new Registreringsfeil('Både --bh og --te må oppgis for å sette kontraktsteamene.');
  if (oppgittTeam) kontraktsteamFra(oppgittTeam.bh, oppgittTeam.te);
  // Operasjonen avviser uten bekreftelsen; her nevnes flagget (DL-U17 punkt 3).
  if (oppgittTeam && !v['en-totalentreprenoer'])
    throw new Registreringsfeil(
      'Bekreft med --en-totalentreprenoer at alle TE-teamene hører til samme totalentreprenør (DL-U14).'
    );
  if (!oppgittTeam && v['en-totalentreprenoer'])
    throw new Registreringsfeil('--en-totalentreprenoer gjelder bare sammen med --bh og --te.');

  const avvisFlagg = (flagg: Valg[], kommando: string) => {
    const oppgitt = flagg.filter((navn) => v[navn] !== undefined);
    if (oppgitt.length)
      throw new Registreringsfeil(
        `${oppgitt.map((navn) => `--${navn}`).join(', ')} gjelder bare «${kommando}».`
      );
  };

  function prosjektFra(): string {
    if (prosjektArgument && v.prosjekt)
      throw new Registreringsfeil(
        `Prosjektet er oppgitt to ganger: ${prosjektArgument} og --prosjekt ${v.prosjekt}.`
      );
    const prosjekt = prosjektArgument ?? v.prosjekt;
    if (!prosjekt) throw new Registreringsfeil('Prosjektet må oppgis.');
    return prosjekt;
  }

  /** Prosjektet til en kommando som verken tar teamene eller flaggene til «registrer». */
  function prosjektUtenTeam(): string {
    const prosjekt = prosjektFra();
    avvisFlagg(BARE_REGISTRER, 'registrer');
    if (oppgittTeam) throw new Registreringsfeil('--bh og --te gjelder bare «kontraktsteam».');
    return prosjekt;
  }

  if (kommando !== 'registrer' && kommando !== 'prosjektnavn')
    avvisFlagg(['navn'], 'registrer» og «prosjektnavn');
  if (kommando !== 'kontraktsparter') avvisFlagg(PARTER, 'kontraktsparter');
  if (kommando !== 'kontraktsfrister') avvisFlagg([...SATSER, ...FRISTER], 'kontraktsfrister');
  if (kommando !== 'kontraktsteam' || !oppgittTeam)
    avvisFlagg(['lest'], 'kontraktsteam» med «--bh og --te');

  if (kommando === 'registrer') {
    if (prosjektArgument) throw new Registreringsfeil('Prosjektet oppgis med --prosjekt.');
    const board = v.board === undefined ? null : { id: v.board };
    const opprett = v['opprett-board'];
    if (opprett !== undefined && !opprett.trim())
      throw new Registreringsfeil('--opprett-board må ha et navn.');
    if (opprett !== undefined && board)
      throw new Registreringsfeil('Oppgi --board eller --opprett-board, ikke begge.');
    const r: Registrering = {
      prosjekt: paakrevd(v.prosjekt, 'prosjekt'),
      navn: paakrevd(v.navn, 'navn'),
      beskrivelse: v.beskrivelse ?? null,
      organisasjon: paakrevd(v.organisasjon, 'organisasjon'),
      catendaProsjekt: paakrevd(v['catenda-prosjekt'], 'catenda-prosjekt'),
      bibliotek: paakrevd(v.bibliotek, 'bibliotek'),
      mappe: v.mappe ?? null,
      board: opprett === undefined ? board : { opprett },
      team: oppgittTeam,
      samleprosjekt: null,
      parter: null,
      kontraktssum: null,
      satser: null,
      frister: [],
    };
    const utfall = await registrerKontrakt(a, r).catch((feil: unknown) => {
      if (!(feil instanceof BoardFinnes)) throw feil;
      const { cause } = feil;
      const ukjent =
        cause instanceof Error && !(cause instanceof Registreringsfeil) ? ` ${cause.message}` : '';
      throw new Registreringsfeil(`${feil.message}${ukjent} Bruk --board ${feil.board}.`, {
        cause,
      });
    });
    a.skriv(`Prosjektet ${r.prosjekt} er registrert${r.team ? ' med kontraktsteamene' : ''}.`);
    if (!utfall.nytt && utfall.organisasjon_id !== r.organisasjon)
      a.skriv(
        `Virksomheten er uendret: ${utfall.organisasjon_id}. En ny registrering endrer den ikke (KR-01).`
      );
    if (!utfall.board)
      a.skriv(
        'Prosjektet har ikke noe board: nye saker avvises (51412) til det registreres med --board.'
      );
    if (r.board)
      a.skriv(
        'Tilgangsstyringen i boardet settes i Catenda etter oppskriften i docs/catenda-board.md.'
      );
    if (utfall.webhookfeil)
      a.skriv(
        `Webhookene er ikke registrert. ${utfall.webhookfeil} Kjør «webhooker ${r.prosjekt}» når feilen er rettet.`
      );
    return;
  }

  if (kommando === 'prosjektnavn') {
    const prosjekt = prosjektUtenTeam();
    const navn = paakrevd(v.navn, 'navn');
    const pool = await a.pool();
    const lest = (await lesKontraktsoversikt(pool)).find((k) => k.prosjekt === prosjekt);
    if (!lest) throw new Registreringsfeil(`Prosjektet ${prosjekt} er ikke registrert.`);
    await rettProsjektnavn(pool, prosjekt, navn, lest.navn);
    a.skriv(`Prosjektets navn i brevene er rettet fra «${lest.navn}» til «${navn}».`);
    return;
  }

  if (kommando === 'webhooker') {
    const prosjekt = prosjektUtenTeam();
    await registrerWebhooker(a, prosjekt);
    a.skriv(`Webhookene for ${prosjekt} er registrert i Catenda.`);
    return;
  }

  if (kommando === 'kontraktsparter') {
    const prosjekt = prosjektUtenTeam();
    if (PARTER.every((flagg) => v[flagg] === undefined)) {
      const parter = await lesKontraktsparter(await a.pool(), prosjekt);
      a.skriv(`Byggherre: ${parter?.byggherre_navn ?? '(ikke satt)'}`);
      a.skriv(`Totalentreprenør: ${parter?.totalentreprenor_navn ?? '(ikke satt)'}`);
      a.skriv(`Kontraktsforkortelse: ${parter?.kontraktsforkortelse ?? '(ikke satt)'}`);
      a.skriv(`Kontraktsnavn: ${parter?.kontraktsnavn ?? '(ikke satt)'}`);
      a.skriv(`Saksnummer i Websak: ${parter?.websak_saksnummer ?? '(ikke satt)'}`);
      a.skriv(`Byggherrens representant: ${parter?.byggherre_representant_navn ?? '(ikke satt)'}`);
      a.skriv(
        `Byggherrens representants stilling: ${parter?.byggherre_representant_stilling ?? '(ikke satt)'}`
      );
      a.skriv(
        `Totalentreprenørens representant: ${parter?.totalentreprenor_representant_navn ?? '(ikke satt)'}`
      );
      a.skriv(
        `Totalentreprenørens representants stilling: ${parter?.totalentreprenor_representant_stilling ?? '(ikke satt)'}`
      );
      a.skriv(`Byggherrens kopiliste: ${parter?.bh_kopiliste ?? '[]'}`);
      a.skriv(`Totalentreprenørens kopiliste: ${parter?.te_kopiliste ?? '[]'}`);
      a.skriv(`Opplysningene om byggherren: ${parter?.bh_opplysninger ?? '{}'}`);
      a.skriv(`Opplysningene om totalentreprenøren: ${parter?.te_opplysninger ?? '{}'}`);
      return;
    }
    const parter = {
      byggherre_navn: paakrevd(v.byggherre, 'byggherre'),
      totalentreprenor_navn: paakrevd(v.totalentreprenoer, 'totalentreprenoer'),
      kontraktsforkortelse: paakrevd(v.kontraktsforkortelse, 'kontraktsforkortelse'),
      kontraktsnavn: v.kontraktsnavn ?? null,
      websak_saksnummer: v['websak-saksnummer'] ?? null,
      byggherre_representant_navn: v['bh-representant'] ?? null,
      byggherre_representant_stilling: v['bh-representant-stilling'] ?? null,
      totalentreprenor_representant_navn: v['te-representant'] ?? null,
      totalentreprenor_representant_stilling: v['te-representant-stilling'] ?? null,
      bh_kopiliste: v['bh-kopiliste'] ?? null,
      te_kopiliste: v['te-kopiliste'] ?? null,
      bh_opplysninger: v['bh-opplysninger'] ?? null,
      te_opplysninger: v['te-opplysninger'] ?? null,
    };
    const pool = await a.pool();
    await settKontraktsparter(pool, prosjekt, parter, await lesKontraktsparter(pool, prosjekt), {
      sammeTotalentreprenoer: v['samme-totalentreprenoer'] === true,
    });
    a.skriv(`Kontraktsopplysningene i ${prosjekt} er lagret.`);
    return;
  }

  if (kommando === 'kontraktsfrister') {
    // Med --prosjekt er handlingen det første argumentet etter kommandoen.
    const [prosjekt, hva, argument, ...ukjente] = v.prosjekt
      ? [v.prosjekt, ...argumenter]
      : argumenter;
    if (ukjente.length) throw new Registreringsfeil(`Ukjente argumenter: ${ukjente.join(' ')}`);
    if (!prosjekt) throw new Registreringsfeil('Prosjektet må oppgis.');
    avvisFlagg(BARE_REGISTRER, 'registrer');
    if (oppgittTeam) throw new Registreringsfeil('--bh og --te gjelder bare «kontraktsteam».');
    const medFrist = hva === 'ny' || hva === 'rett';
    if (!medFrist) avvisFlagg(FRISTER, 'kontraktsfrister ny» og «kontraktsfrister rett');
    if (hva !== 'dagmulktsats') avvisFlagg(SATSER, 'kontraktsfrister dagmulktsats');
    if ((hva === 'ny' || hva === undefined) && argument !== undefined)
      throw new Registreringsfeil(`Ukjente argumenter: ${argument}`);
    const pool = await a.pool();

    if (hva === undefined) {
      const tabell = await lesFristtabell(pool, prosjekt);
      a.skriv(
        `Kontraktssum: ${tabell.kontraktssum === null ? '(ikke satt)' : kroner(tabell.kontraktssum)}`
      );
      for (const type of FRISTTYPER)
        a.skriv(`Sats for ${type}: ${beskrivSats(type, tabell.satser[type])}`);
      if (!tabell.frister.length) a.skriv('Ingen frister er registrert.');
      for (const f of tabell.frister)
        a.skriv(
          `ID ${f.fristId}: ${betegnelsen(f)}, ${f.dato}, ${f.fristtype}, ${beskrivDagmulkt(f, tabell)}`
        );
      return;
    }
    if (hva === 'kontraktssum') {
      const sum = desimaltall(argument ?? '', 'kontraktssum', 'beloep');
      const { kontraktssum } = await lesFristtabell(pool, prosjekt);
      await settKontraktssum(pool, prosjekt, sum, kontraktssum);
      a.skriv(`Kontraktssummen i ${prosjekt} er lagret: ${kroner(sum)}.`);
      return;
    }
    if (hva === 'dagmulktsats') {
      const type = fristtypen(argument);
      const sats = satsenFra(v, type);
      const { satser } = await lesFristtabell(pool, prosjekt);
      await settDagmulktsatser(pool, prosjekt, { ...satser, [type]: sats }, satser);
      a.skriv(`Satsen for ${type} i ${prosjekt} er lagret: ${beskrivSats(type, sats)}.`);
      return;
    }
    if (hva === 'fjern') {
      const id = fristId(argument);
      await fjernKontraktsfrist(pool, prosjekt, id);
      a.skriv(`Frist ${id} i ${prosjekt} er fjernet.`);
      return;
    }
    if (!medFrist)
      throw new Registreringsfeil(
        'Handlingen for kontraktsfrister er «kontraktssum», «dagmulktsats», «ny», «rett» eller «fjern».'
      );
    if (v.dagmulktbelagt && v['ikke-dagmulktbelagt'])
      throw new Registreringsfeil('Oppgi enten --dagmulktbelagt eller --ikke-dagmulktbelagt.');
    if (v.dato !== undefined && !erDato(v.dato))
      throw new Registreringsfeil(`--dato er ikke en dato på formen ÅÅÅÅ-MM-DD: ${v.dato}`);
    const delensVerdi =
      v['delens-verdi'] === undefined
        ? undefined
        : desimaltall(v['delens-verdi'], 'delens-verdi', 'beloep');
    const oppgittDagmulkt = v.dagmulktbelagt ? true : v['ikke-dagmulktbelagt'] ? false : undefined;
    if (v.nummer !== undefined && v['uten-nummer'])
      throw new Registreringsfeil('Oppgi enten --nummer eller --uten-nummer.');
    const oppgittNummer = v['uten-nummer'] ? null : v.nummer;

    if (hva === 'rett') {
      const id = fristId(argument);
      if (FRISTER.every((navn) => v[navn] === undefined))
        throw new Registreringsfeil('Oppgi det som skal rettes.');
      const lest = (await lesFristtabell(pool, prosjekt)).frister.find((f) => f.fristId === id);
      if (!lest) throw new Registreringsfeil(`Prosjektet har ingen frist med ID-en ${id}.`);
      const endring: Partial<NyFrist> = {
        nummer: oppgittNummer,
        navn: v.frist,
        dato: v.dato,
        fristtype: v.fristtype === undefined ? undefined : fristtypen(v.fristtype),
        dagmulktbelagt: oppgittDagmulkt,
        delensVerdi,
      };
      await rettKontraktsfrist(pool, prosjekt, endring, lest);
      a.skriv(`Frist ${id} i ${prosjekt} er rettet.`);
      return;
    }
    if (oppgittDagmulkt === undefined)
      throw new Registreringsfeil('Oppgi --dagmulktbelagt eller --ikke-dagmulktbelagt.');
    const ny: NyFrist = {
      nummer: oppgittNummer ?? null,
      navn: paakrevd(v.frist, 'frist'),
      dato: paakrevd(v.dato, 'dato'),
      fristtype: fristtypen(paakrevd(v.fristtype, 'fristtype')),
      dagmulktbelagt: oppgittDagmulkt,
      delensVerdi: delensVerdi ?? null,
    };
    const id = await settKontraktsfrist(pool, prosjekt, ny, null);
    a.skriv(`Frist ${id} i ${prosjekt} er registrert.`);
    return;
  }

  if (kommando === 'kontraktsteam') {
    const prosjekt = prosjektFra();
    avvisFlagg(BARE_REGISTRER, 'registrer');
    if (oppgittTeam) {
      const { team: lest } = await koblingen(await a.pool(), prosjekt);
      if (lest.length && v.lest !== teamutgave(lest))
        throw new Registreringsfeil(
          v.lest === undefined
            ? `Prosjektet har kontraktsteam: vis dem med «kontraktsteam ${prosjekt}», og oppgi utgaven med --lest.`
            : `Kontraktsteamene er endret etter at de ble lest: vis dem på nytt med «kontraktsteam ${prosjekt}».`
        );
      await endreKontraktsteam(a, prosjekt, oppgittTeam, lest);
      a.skriv(`Kontraktsteamene i ${prosjekt} er lagret.`);
      return;
    }
    const naa = await koblingen(await a.pool(), prosjekt);
    for (const side of ['BH', 'TE'] as const) {
      const ider = naa.team.filter((t) => t.contract_role === side).map((t) => t.team_id);
      a.skriv(`${side}: ${ider.join(', ') || '(ingen)'}`);
    }
    if (naa.team.length) a.skriv(`Utgave: ${teamutgave(naa.team)}`);
    if (!naa.aktiv) a.skriv('Koblingen til Catenda er inaktiv.');
    if (naa.harSaker) a.skriv('Prosjektet har saker: kontraktsteamene kan bare få nye team.');
    return;
  }

  throw new Registreringsfeil(
    'Kommandoen er «registrer», «prosjektnavn», «webhooker», «kontraktsteam», «kontraktsparter» eller «kontraktsfrister».'
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let pool: Pool | null = null;
  try {
    await kjoer(process.argv.slice(2), {
      pool: async () => {
        const tilkobling = process.env.KOE_DRIFT_TILKOBLING;
        if (!tilkobling) throw new Registreringsfeil('KOE_DRIFT_TILKOBLING er ikke satt.');
        pool = await opprettPool(sql.ConnectionPool.parseConnectionString(tilkobling), { maks: 1 });
        return pool;
      },
      catenda: () => {
        const { oauth, integrasjonsnokkel } = catendaFraMiljoe();
        return { oauth, token: () => integrasjonsnokkel.token() };
      },
      webhookadresse: webhookadresseFraMiljoe,
      skriv: (linje) => process.stdout.write(`${linje}\n`),
    });
  } catch (feil) {
    process.stderr.write(`${feil instanceof Error ? feil.message : String(feil)}\n`);
    process.exitCode = 1;
  } finally {
    await (pool as Pool | null)?.close();
  }
}
