import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { feilnummer } from './sqlfeil.ts';

type Loggkontekst = {
  korrelasjons_id: string;
  aktor_id?: string;
  prosjekt_id?: string;
  jobb_id?: string;
  innkommende_hendelse_id?: string;
};

const lager = new AsyncLocalStorage<{ felt: Loggkontekst; mottaker?: Loggmottaker }>();

type Uuidfelt = 'korrelasjons_id' | 'aktor_id' | 'jobb_id';

/** SQL Server leser `uniqueidentifier` med store bokstaver; loggen bruker små, som `randomUUID()`. */
export function medLoggkontekst<T>(
  arbeid: () => T,
  kjent: Partial<Omit<Loggkontekst, Uuidfelt> & Record<Uuidfelt, string | null>> = {},
  mottaker: Loggmottaker | undefined = lager.getStore()?.mottaker
): T {
  const felt = {
    ...kjent,
    korrelasjons_id: kjent.korrelasjons_id?.toLowerCase() ?? randomUUID(),
    aktor_id: kjent.aktor_id?.toLowerCase(),
    jobb_id: kjent.jobb_id?.toLowerCase(),
  };
  return lager.run({ felt, mottaker }, arbeid);
}

export const korrelasjonsId = () => lager.getStore()?.felt.korrelasjons_id;

export function tilgangsfelter(): Pick<Loggkontekst, 'aktor_id' | 'prosjekt_id'> {
  const { aktor_id, prosjekt_id } = lager.getStore()?.felt ?? {};
  return { aktor_id, prosjekt_id };
}

export function kjenteLoggfelter(kjent: Pick<Loggkontekst, 'aktor_id' | 'prosjekt_id'>): void {
  const kontekst = lager.getStore();
  if (kontekst) Object.assign(kontekst.felt, kjent);
}

type Nivaa = 'info' | 'warn' | 'error';
export type Loggmottaker = Record<Nivaa, (linje: string) => void>;

type Loggfelter = {
  adresse?: string;
  antall?: number;
  utfall?: string;
  statuskode?: number;
  rute?: string;
  /** Prosjektet linjen gjelder, når det ikke er prosjektet i konteksten. */
  prosjekt_id?: string;
  alder_sekunder?: number;
  /** Teamet i Catenda linjen gjelder (#3282). */
  team_id?: string;
  /** Hvor mange som er lagt til i og fjernet fra lista over teamene (#3282). */
  lagt_til?: number;
  fjernet?: number;
  /** ID-ene Catenda svarte med, når kvitteringen for dem ble avvist. */
  catenda_svar?: Record<string, unknown>;
  hindringer?: string[];
  /** Filnavnene som ble anvendt av migreringsrunneren (#2683). */
  filer?: string[];
  /** Filnavnet som ble behandlet da migreringen stoppet (#2683). */
  feilet_fil?: string;
  /** Filnavnet der historikkraden feilet og utfallet ikke kunne leses (#2683). */
  uvisst_fil?: string;
  /** Tjeneren og basen migreringen går til, og de som rulles ut (#3335). */
  tjener?: string;
  base?: string;
  ventet_tjener?: string;
  ventet_base?: string;
  /** Hvorfor migreringen ble avvist. */
  aarsak?: string;
};

function skrivLogg(
  nivaa: Nivaa,
  sted: string,
  felt: Loggfelter & {
    feilklasse?: string;
    feilnummer?: number;
    feilkode?: string;
    kallstakk?: string[];
  }
): void {
  const kontekst = lager.getStore();
  (kontekst?.mottaker ?? console)[nivaa](
    JSON.stringify({
      tidspunkt: new Date().toISOString(),
      nivaa,
      sted,
      ...kontekst?.felt,
      ...felt,
    })
  );
}

export function loggInfo(sted: string, felt: Loggfelter = {}): void {
  skrivLogg('info', sted, felt);
}

export function loggAdvarsel(sted: string, felt: Loggfelter = {}): void {
  skrivLogg('warn', sted, felt);
}

/** Et varsel om alderen, høyst ett per prosjekt per terskel, så et langt brudd ikke fyller loggen. */
export function lagAldersvarsel(sted: string) {
  const sisteVarsel = new Map<string, number>();
  return (prosjekt: string, alderSekunder: number, terskelSekunder: number): void => {
    const naa = Date.now();
    if (
      alderSekunder < terskelSekunder ||
      naa - (sisteVarsel.get(prosjekt) ?? -Infinity) < terskelSekunder * 1000
    )
      return;
    sisteVarsel.set(prosjekt, naa);
    loggAdvarsel(sted, { prosjekt_id: prosjekt, alder_sekunder: alderSekunder });
  };
}

/** En kode fra Node, `tedious` eller `mssql`, som `ETIMEOUT` eller `UND_ERR_SOCKET`. */
const KODE = /^[A-Z][A-Z0-9_]{0,39}$/;

/**
 * Logger en feil serveren ikke kan svare på annet enn generelt: stedet,
 * feilklassen, feilnummeret fra basen, eller koden når feilen ikke har et nummer,
 * og kallstakken, uten meldingen. Meldingen kan bære et token, et navn eller et
 * svar fra Catenda (CLAUDE.md, #867 punkt 5). Koden skiller et tidsavbrudd fra en
 * lukket forbindelse og en parameterfeil (#926).
 */
export function loggFeil(
  hvor: string,
  feil: unknown,
  nivaa: 'error' | 'warn' = 'error',
  felt: Loggfelter = {}
): void {
  skrivLogg(nivaa, hvor, { ...felt, ...feilfelter(feil) });
}

function feilfelter(feil: unknown) {
  const standard = { feilklasse: typeof feil };
  try {
    const prototype = feil == null ? null : Object.getPrototypeOf(feil);
    const navn: unknown = prototype?.constructor?.name;
    const klasse =
      typeof navn === 'string' && /^[A-Za-z0-9_$]{1,64}$/.test(navn) ? navn : standard.feilklasse;
    const indre = (feil as { cause?: unknown } | null)?.cause;
    const nummer = feilnummer(feil) ?? feilnummer(indre);
    const kode =
      (feil as { code?: unknown } | null)?.code ?? (indre as { code?: unknown } | null)?.code;
    const rammer = rammene(feil);
    return {
      feilklasse: klasse,
      ...(nummer !== undefined
        ? { feilnummer: nummer }
        : typeof kode === 'string' && KODE.test(kode)
          ? { feilkode: kode }
          : {}),
      ...(rammer ? { kallstakk: rammer.split('\n') } : {}),
    };
  } catch {
    return standard;
  }
}

/**
 * En ramme fra V8: `at sted (fil:linje:kolonne)` eller `at fil:linje:kolonne`, også
 * med mellomrom i stien og som eval-ramme, `at eval (eval at f (fil:1:1), <anonymous>:1:1)`.
 */
const RAMME = /^\s+at (?:.* \((?:.+:\d+:\d+|<anonymous>|native|index \d+)\)|.+:\d+:\d+)$/;

/**
 * Rammene i kallstakken, uten hodet med navnet og meldingen, der en linje også kan
 * begynne med «at». Hodet lages som `Error.prototype.toString`, også i formen
 * `navn [kode]: melding` for Nodes egne feil. Står ikke et av dem alene på
 * første linje eller linjene, gis ingen rammer, og bare linjer med en plassering
 * regnes som rammer.
 */
function rammene(feil: unknown): string {
  try {
    const { stack, name, message, code } = feil as Error & { code?: unknown };
    if (typeof stack !== 'string') return '';
    const melding = message === undefined ? '' : String(message);
    const hode = (navn: string) => (!navn ? melding : !melding ? navn : `${navn}: ${melding}`);
    const navn = name === undefined ? 'Error' : String(name);
    const hoder = [hode(navn)];
    if (typeof code === 'string') hoder.push(hode(`${navn} [${code}]`));
    const funnet = hoder.find(
      (h) => stack.startsWith(h) && (stack.length === h.length || stack[h.length] === '\n')
    );
    if (funnet === undefined) return '';
    return stack
      .slice(funnet.length)
      .split('\n')
      .filter((l) => RAMME.test(l))
      .join('\n');
  } catch {
    return '';
  }
}
