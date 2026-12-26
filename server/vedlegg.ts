/**
 * Vedleggsinngangene (V-1, del av #790): opplasting til mellomlageret, lista over
 * sakens vedlegg, nedlasting og sletting av et ubundet vedlegg. Vedlegget ligger hos
 * oss til Catenda har kvittert for det (spørsmål 1 A i #790, 18.10), og leveres av
 * jobbkjøreren etter at en hendelse viser til det (V-2 og V-3).
 *
 * Hver inngang krever kontraktsrolle («Vedlegg er kontraktskorrespondanse», og
 * spørsmål 2 A i #790 for lesingen i appen). Hvem som ser og sletter, avgjør
 * radsikkerheten i `20261018193000_vedlegg.sql`: et ubundet vedlegg finnes bare for
 * teamet som lastet det opp.
 *
 * Innholdskontrollen er den samme som `backend/lib/vedlegg_innhold.py`. Den er ikke
 * virusskanning (arbeidsvalg 5 i #790).
 */

import type { IncomingMessage } from 'node:http';
import {
  medSide,
  type Avhengigheter,
  type Forespoersel,
  type Opprettelsesforespoersel,
  type Opprettelsesrute,
  type Saksrute,
  type Svar,
} from './rutetyper.ts';
import { Nektet, sesjonskontekst, type Kontraktstilgang } from './autorisasjon.ts';
import { feilsvar, kontraktInaktiv, lagret, lesInntil } from './inngang.ts';
import {
  BLOKKERT,
  feilnummer,
  KONFLIKT,
  NEKTET,
  sql,
  transaksjon,
  UUID,
  type Kontekst,
  type Pool,
} from './datalag.ts';
import { tegnSomIkkeKanVises, ulagringsbarTekst } from '../kjerne/format/skjema.ts';
import { sha256 } from './sjekksum.ts';

/** Under grensen i Python (arbeidsvalg 5 i #790); `stoerrelse` i tabellen har samme grense. */
export const STOERSTE_VEDLEGG = 15 * 1024 * 1024;

const STOERSTE_FILNAVN = 200;

/** 51403 fra `lagre_vedlegg`: konteksten har ikke noe team eller ingen lagret form, eller saken er ukjent i prosjektet. */
const LAGRING_NEKTET = NEKTET;

/** 51409 fra `slett_vedlegg`: en hendelse har bundet vedlegget. */
const VEDLEGGET_ER_BUNDET = KONFLIKT;
/** 52112 fra `slett_vedlegg`: et svar som venter på godkjenning, viser til vedlegget. */
const VEDLEGGET_VENTER = 52112;

/** Bytene i kroppen og filnavnet fra hodet `X-Filnavn`, kodet med `encodeURIComponent`. */
export interface Fil {
  innhold: Buffer;
  filnavn: string;
}

/**
 * Leser kroppen som bytes, etter tilgangskontrollen. Teamet og hodet `X-Filnavn`
 * kontrolleres før kroppen leses (#815 punkt 1). Over grensen: 413.
 */
export async function lesFil(
  foresporsel: IncomingMessage,
  side: Kontraktstilgang | null
): Promise<Fil> {
  if (!side?.teamId) throw new Nektet(403, 'MANGLER_TEAM', UTEN_TEAM_MELDING);
  const filnavn = foresporsel.headers['x-filnavn'];
  if (typeof filnavn !== 'string')
    throw new Nektet(400, 'MANGLER_FILNAVN', 'Hodet X-Filnavn med filnavnet mangler.');
  const innhold = await lesInntil(foresporsel, STOERSTE_VEDLEGG);
  if (!innhold) throw new Nektet(413, 'FOR_STOR_FIL', 'Filen er større enn 15 MB.');
  return { innhold, filnavn };
}

/**
 * Filnavnet uten sti og uten tegn som ikke hører hjemme i et filnavn, som
 * `secure_filename` i Python, men med bokstavene i alle språk og de kombinerende tegnene
 * som står på en bokstav. Usynlige tegn blir `_`. `null` når ingenting er igjen.
 */
export function rensetFilnavn(kodet: string): string | null {
  let navn: string;
  try {
    navn = decodeURIComponent(kodet);
  } catch {
    return null;
  }
  if (ulagringsbarTekst(navn)) return null;
  const renset = (navn.split(/[/\\]/).pop() ?? '')
    .normalize('NFC')
    .replace(/\p{Default_Ignorable_Code_Point}|[^\p{L}\p{M}\p{N} ._()-]/gu, '_')
    .replace(/(?<![\p{L}\p{M}])\p{M}+/gu, '_')
    .replace(/\s+/g, ' ')
    .replace(/^[ ._]+|[ .]+$/g, '');
  if (!renset || !/[\p{L}\p{N}]/u.test(renset) || renset.length > STOERSTE_FILNAVN) return null;
  return renset;
}

/**
 * Meldingen når filnavnet har et tegn PDF-en av brevet ikke kan vise, eller `null`. Navnet
 * står i brevet som binder vedlegget, så det avvises ved opplastingen (#1138 punkt 2,
 * oppdragsgiver 22.10), med samme kontroll som kjernen (#801).
 */
export function filnavnSomIkkeKanVises(filnavn: string): string | null {
  const avvist = tegnSomIkkeKanVises(filnavn, 'Filnavnet');
  return avvist && `${avvist.melding} Gi filen et nytt navn og last den opp igjen.`;
}

const KJOERBARE: readonly [Buffer, string][] = [
  [Buffer.from('MZ'), 'Windows-kjørbar'],
  [Buffer.from([0x7f, 0x45, 0x4c, 0x46]), 'Linux-kjørbar'],
  [Buffer.from([0xfe, 0xed, 0xfa, 0xce]), 'macOS-kjørbar'],
  [Buffer.from([0xfe, 0xed, 0xfa, 0xcf]), 'macOS-kjørbar'],
  [Buffer.from([0xcf, 0xfa, 0xed, 0xfe]), 'macOS-kjørbar'],
  [Buffer.from([0xca, 0xfe, 0xba, 0xbe]), 'Java-klasse eller macOS-kjørbar'],
  [Buffer.from('#!'), 'skript'],
];

const ZIP = [Buffer.from([0x50, 0x4b, 0x03, 0x04])];
const FORMATER: Record<string, Buffer[]> = {
  pdf: [Buffer.from('%PDF-')],
  png: [Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
  jpg: [Buffer.from([0xff, 0xd8, 0xff])],
  jpeg: [Buffer.from([0xff, 0xd8, 0xff])],
  gif: [Buffer.from('GIF87a'), Buffer.from('GIF89a')],
  docx: ZIP,
  xlsx: ZIP,
  pptx: ZIP,
  zip: ZIP,
};

/** Hva som er galt med innholdet, eller `null`. Ukjente endelser kontrolleres ikke mot innholdet. */
export function innholdsfeil(filnavn: string, innhold: Buffer): string | null {
  for (const [signatur, hva] of KJOERBARE)
    if (innhold.subarray(0, signatur.length).equals(signatur))
      return `Filen ser ut til å være et program (${hva}) og kan ikke lastes opp som vedlegg.`;
  // Som `rpartition('.')` i Python: et navn uten punktum er selve endelsen. Kombinerende
  // tegn og bredde tas bort, så «pdf» med aksent eller i full bredde kontrolleres som .pdf.
  const endelse = filnavn.split('.').pop()!.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const forventet = FORMATER[endelse];
  if (forventet && !forventet.some((s) => innhold.subarray(0, s.length).equals(s)))
    return `Innholdet stemmer ikke med filtypen .${endelse}. Last opp filen i det formatet navnet oppgir.`;
  return null;
}

const finnesIkke = () => feilsvar(404, 'VEDLEGG_FINNES_IKKE', 'Vedlegget finnes ikke i saken.');
const UTEN_TEAM_MELDING =
  'Du må være med i nøyaktig ett team på din side i prosjektet for å bruke vedlegg.';
const UTEN_TEAM = feilsvar(403, 'MANGLER_TEAM', UTEN_TEAM_MELDING);

/** Konteksten for radsikkerheten. Uten team ses bare bundne vedlegg. */
const kontekst = ({ bruker, prosjekt, side }: Forespoersel): Kontekst =>
  sesjonskontekst(bruker.id, prosjekt.prosjektId, medSide(side));

interface Vedleggsrad {
  vedlegg_id: string;
  filnavn: string;
  stoerrelse: number;
  innhold_sha256: string;
  lastet_opp_side: string;
  lastet_opp: Date;
  bundet_av_event_id: string | null;
}

const KOLONNER = `LOWER(CONVERT(nvarchar(36), vedlegg_id)) AS vedlegg_id, filnavn, stoerrelse,
  innhold_sha256, lastet_opp_side, lastet_opp, bundet_av_event_id`;

const somSvar = (r: Vedleggsrad) => ({
  vedlegg_id: r.vedlegg_id,
  filnavn: r.filnavn,
  stoerrelse: r.stoerrelse,
  innhold_sha256: r.innhold_sha256,
  lastet_opp_side: r.lastet_opp_side,
  lastet_opp: r.lastet_opp.toISOString(),
  bundet_av_event_id: r.bundet_av_event_id,
});

/** Filnavnet og innholdet kontrollert, eller avvisningen. */
function kontrollertFil(fil: Fil): { filnavn: string; sum: string } | Svar {
  const filnavn = rensetFilnavn(fil.filnavn);
  if (filnavn === null) return feilsvar(400, 'UGYLDIG_FILNAVN', 'Filnavnet kan ikke brukes.');
  const ikkeVist = filnavnSomIkkeKanVises(filnavn);
  if (ikkeVist) return feilsvar(400, 'UGYLDIG_FILNAVN', ikkeVist);
  if (!fil.innhold.length) return feilsvar(400, 'TOM_FIL', 'Filen er tom.');
  const galt = innholdsfeil(filnavn, fil.innhold);
  if (galt) return feilsvar(400, 'UGYLDIG_INNHOLD', galt);
  return { filnavn, sum: sha256(fil.innhold) };
}

async function lastOpp(f: Forespoersel, avh: Required<Avhengigheter>): Promise<Svar> {
  // `lesFil` har avvist en forespørsel uten team eller uten filnavn.
  const fil = f.fil!;
  const kontrollert = kontrollertFil(fil);
  if (Array.isArray(kontrollert)) return kontrollert;
  const { filnavn, sum } = kontrollert;
  const vedleggId = avh.nyId();
  try {
    const rad = await transaksjon(avh.datalag, kontekst(f), async (foresp) => {
      await foresp()
        .input('vedlegg_id', sql.UniqueIdentifier, vedleggId)
        .input('sak_id', sql.NVarChar(36), f.sakId)
        .input('filnavn', sql.NVarChar(STOERSTE_FILNAVN), filnavn)
        .input('innhold', sql.VarBinary(sql.MAX), fil.innhold)
        .input('innhold_sha256', sql.NVarChar(64), sum)
        .execute('koe_api.lagre_vedlegg');
      const svar = await foresp()
        .input('id', sql.UniqueIdentifier, vedleggId)
        .query<Vedleggsrad>(`SELECT ${KOLONNER} FROM koe.vedlegg WHERE vedlegg_id = @id`);
      return svar.recordset[0];
    });
    return lagret([201, { success: true, vedlegg: somSvar(rad) }]);
  } catch (feil) {
    const nr = feilnummer(feil);
    if (nr === LAGRING_NEKTET || nr === BLOKKERT)
      return feilsvar(403, 'FORBIDDEN', 'Du har ikke tilgang.');
    throw feil;
  }
}

const listVedlegg = (f: Forespoersel, avh: Required<Avhengigheter>) =>
  vedleggISaken(avh.datalag, kontekst(f), f.sakId);

/** Vedleggene i saken som aktøren i konteksten når. */
export async function vedleggISaken(datalag: Pool, k: Kontekst, sakId: string): Promise<Svar> {
  const rader = await transaksjon(datalag, k, async (foresp) => {
    const svar = await foresp()
      .input('sak', sql.NVarChar(36), sakId)
      .query<Vedleggsrad>(
        `SELECT ${KOLONNER} FROM koe.vedlegg WHERE sak_id = @sak ORDER BY lastet_opp, vedlegg_id`
      );
    return svar.recordset;
  });
  return [200, { success: true, vedlegg: rader.map(somSvar) }];
}

/**
 * `filename` som ASCII-reserve etter RFC 6266, 4.3, for en klient som ikke leser
 * `filename*`: aksentene tas bort, og andre tegn utenfor ASCII blir `_` (#815 punkt 4).
 */
const asciiReserve = (navn: string) =>
  navn
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\x20-\x7e]|["\\]/g, '_');

/** `filename*` etter RFC 8187: `encodeURIComponent` lar `'()*` stå, men de er ikke attr-char. */
const attrTegn = (navn: string) =>
  encodeURIComponent(navn).replace(
    /['()*]/g,
    (t) => `%${t.charCodeAt(0).toString(16).toUpperCase()}`
  );

/** Hodet `Content-Disposition` for nedlasting av en fil med navnet, med reserve etter RFC 6266. */
export const innholdsdisposisjon = (navn: string) =>
  `attachment; filename="${asciiReserve(navn)}"; filename*=UTF-8''${attrTegn(navn)}`;

/** Vedlegg-ID-en fra stien med små bokstaver, eller `null` når den ikke er en UUID (#815 punkt 3). */
const vedleggId = (f: { ressurs: string | null }): string | null => {
  const id = f.ressurs?.toLowerCase();
  return id && UUID.test(id) ? id : null;
};

const lastNed = (f: Forespoersel, avh: Required<Avhengigheter>) =>
  vedleggsfil(avh.datalag, kontekst(f), f.sakId, f.ressurs);

/** Filen til vedlegget `ressurs` i saken, når aktøren i konteksten når det. */
export async function vedleggsfil(
  datalag: Pool,
  k: Kontekst,
  sakId: string,
  ressurs: string | null
): Promise<Svar> {
  const id = vedleggId({ ressurs });
  if (!id) return finnesIkke();
  const rad = await transaksjon(datalag, k, async (foresp) => {
    const svar = await foresp()
      .input('sak', sql.NVarChar(36), sakId)
      .input('id', sql.UniqueIdentifier, id)
      .query<{
        filnavn: string;
        innhold: Buffer | null;
      }>('SELECT filnavn, innhold FROM koe.vedlegg WHERE vedlegg_id = @id AND sak_id = @sak');
    return svar.recordset[0];
  });
  if (!rad) return finnesIkke();
  // Etter levering ligger filen bare i Catenda (spørsmål 1 A); nedlastingen derfra kommer i V-3.
  if (!rad.innhold)
    return feilsvar(409, 'VEDLEGG_I_CATENDA', 'Vedlegget er levert og ligger i Catenda.');
  return [
    200,
    rad.innhold,
    {
      'content-type': 'application/octet-stream',
      'content-disposition': innholdsdisposisjon(rad.filnavn),
    },
  ];
}

async function slett(f: Forespoersel, avh: Required<Avhengigheter>): Promise<Svar> {
  if (!f.side?.teamId) return UTEN_TEAM;
  const id = vedleggId(f);
  if (!id) return finnesIkke();
  try {
    const slettet = await transaksjon(avh.datalag, kontekst(f), async (foresp) => {
      const svar = await foresp()
        .input('vedlegg_id', sql.UniqueIdentifier, id)
        .input('sak_id', sql.NVarChar(36), f.sakId)
        .execute<{ slettet: number }>('koe_api.slett_vedlegg');
      return svar.recordset[0].slettet;
    });
    return slettet ? lagret([200, { success: true }]) : finnesIkke();
  } catch (feil) {
    if (feilnummer(feil) === VEDLEGGET_ER_BUNDET)
      return feilsvar(
        409,
        'VEDLEGG_BUNDET',
        'En hendelse viser til vedlegget, så det er del av saken og kan ikke slettes.'
      );
    if (feilnummer(feil) === VEDLEGGET_VENTER)
      return feilsvar(
        409,
        'VEDLEGG_TIL_GODKJENNING',
        'Vedlegget hører til et svar som venter på godkjenning, så det kan ikke slettes før svaret er returnert eller trukket.'
      );
    throw feil;
  }
}

const VEDLEGG = '/api/kjerne/saker/([^/]+)/vedlegg';
const ID = '([^/]+)';
const EKSEMPEL_ID = '00000000-0000-4000-8000-000000000000';

export const VEDLEGGSRUTER: readonly Saksrute[] = [
  {
    metode: 'POST',
    sti: new RegExp(`^${VEDLEGG}$`),
    eksempel: (s) => `/api/kjerne/saker/${s}/vedlegg`,
    tilgang: { prosjektrolle: 'member', kontraktsrolle: 'kreves' },
    fil: true,
    behandle: lastOpp,
  },
  {
    metode: 'GET',
    sti: new RegExp(`^${VEDLEGG}$`),
    eksempel: (s) => `/api/kjerne/saker/${s}/vedlegg`,
    tilgang: { prosjektrolle: 'viewer', kontraktsrolle: 'kreves' },
    behandle: listVedlegg,
  },
  {
    metode: 'GET',
    sti: new RegExp(`^${VEDLEGG}/${ID}$`),
    eksempel: (s) => `/api/kjerne/saker/${s}/vedlegg/${EKSEMPEL_ID}`,
    tilgang: { prosjektrolle: 'viewer', kontraktsrolle: 'kreves' },
    behandle: lastNed,
  },
  {
    metode: 'DELETE',
    sti: new RegExp(`^${VEDLEGG}/${ID}$`),
    eksempel: (s) => `/api/kjerne/saker/${s}/vedlegg/${EKSEMPEL_ID}`,
    tilgang: { prosjektrolle: 'member', kontraktsrolle: 'kreves' },
    behandle: slett,
  },
];

/**
 * Vedlegg til en sak som ennå ikke finnes (#1037, #1487): vedleggene i den første
 * påberopelsen og dokumentet med varselet etter punkt 32.2 (VS-U38). De ligger i
 * `koe.vedlegg_uten_sak` til saken opprettes, og flyttes da inn i saken og bindes i samme
 * transaksjon (`opprettSakMedPaaberopelse` i `kommandoer.ts`). Bare TE laster opp, fordi
 * bare TE oppretter en sak (KT-U10), og radsikkerheten viser et slikt vedlegg bare for
 * teamet som lastet det opp.
 */
const kontekstUtenSak = ({ bruker, prosjekt, side }: Opprettelsesforespoersel): Kontekst =>
  sesjonskontekst(bruker.id, prosjekt.prosjektId, side);

/** Teamet for et vedlegg uten sak, eller avvisningen uten entydig team. Ruteren har avvist BH. */
function teamUtenSak(f: Opprettelsesforespoersel): string | Svar {
  if (!f.side.teamId) return UTEN_TEAM;
  if (!f.prosjekt.oppsett.kontraktAktiv) return kontraktInaktiv();
  return f.side.teamId;
}

async function lastOppUtenSak(
  f: Opprettelsesforespoersel,
  avh: Required<Avhengigheter>
): Promise<Svar> {
  const team = teamUtenSak(f);
  if (typeof team !== 'string') return team;
  // `lesFil` har avvist en forespørsel uten filnavn.
  const fil = f.fil!;
  const kontrollert = kontrollertFil(fil);
  if (Array.isArray(kontrollert)) return kontrollert;
  const { filnavn, sum } = kontrollert;
  const vedleggId = avh.nyId();
  try {
    const rad = await transaksjon(avh.datalag, kontekstUtenSak(f), async (foresp) => {
      await foresp()
        .input('vedlegg_id', sql.UniqueIdentifier, vedleggId)
        .input('filnavn', sql.NVarChar(STOERSTE_FILNAVN), filnavn)
        .input('innhold', sql.VarBinary(sql.MAX), fil.innhold)
        .input('innhold_sha256', sql.NVarChar(64), sum)
        .execute('koe_api.lagre_vedlegg_uten_sak');
      const svar = await foresp()
        .input('id', sql.UniqueIdentifier, vedleggId)
        .query<Vedleggsrad>(
          `SELECT ${KOLONNER_UTEN_SAK} FROM koe.vedlegg_uten_sak WHERE vedlegg_id = @id`
        );
      return svar.recordset[0];
    });
    return lagret([201, { success: true, vedlegg: somSvar(rad) }]);
  } catch (feil) {
    const nr = feilnummer(feil);
    if (nr === LAGRING_NEKTET || nr === BLOKKERT)
      return feilsvar(403, 'FORBIDDEN', 'Du har ikke tilgang.');
    throw feil;
  }
}

const KOLONNER_UTEN_SAK = `LOWER(CONVERT(nvarchar(36), vedlegg_id)) AS vedlegg_id, filnavn, stoerrelse,
  innhold_sha256, lastet_opp_side, lastet_opp, CAST(NULL AS nvarchar(36)) AS bundet_av_event_id`;

async function slettUtenSak(
  f: Opprettelsesforespoersel,
  avh: Required<Avhengigheter>
): Promise<Svar> {
  const id = vedleggId(f);
  const finnesIkkeUtenSak = () =>
    feilsvar(404, 'VEDLEGG_FINNES_IKKE', 'Vedlegget finnes ikke blant vedleggene til en ny sak.');
  const team = teamUtenSak(f);
  if (typeof team !== 'string') return team;
  if (!id) return finnesIkkeUtenSak();
  const slettet = await transaksjon(avh.datalag, kontekstUtenSak(f), async (foresp) => {
    const svar = await foresp()
      .input('vedlegg_id', sql.UniqueIdentifier, id)
      .execute<{ slettet: number }>('koe_api.slett_vedlegg_uten_sak');
    return svar.recordset[0].slettet;
  });
  return slettet ? lagret([200, { success: true }]) : finnesIkkeUtenSak();
}

const UTEN_SAK = '/api/kjerne/vedlegg';
const BARE_TE =
  'Du er på byggherrens side. Vedlegg til en ny sak lastes opp og slettes av totalentreprenøren, som oppretter saken.';
const NY_SAK_BEGRUNNELSE =
  'Vedlegget til en sak som ennå ikke finnes: saken opprettes med påberopelsen, så stien har ingen sak. Prosjektet er det i `X-Project-ID`, og bare TE laster opp (KT-U10, #1037).';

export const VEDLEGG_FOER_SAKEN: readonly Opprettelsesrute[] = [
  {
    metode: 'POST',
    sti: new RegExp(`^${UTEN_SAK}$`),
    eksempel: () => UTEN_SAK,
    tilgang: { prosjektrolle: 'member', kontraktsrolle: 'kreves', nySak: NY_SAK_BEGRUNNELSE },
    fil: true,
    bareTE: BARE_TE,
    behandle: lastOppUtenSak,
  },
  {
    metode: 'DELETE',
    sti: new RegExp(`^${UTEN_SAK}/${ID}$`),
    eksempel: () => `${UTEN_SAK}/${EKSEMPEL_ID}`,
    tilgang: { prosjektrolle: 'member', kontraktsrolle: 'kreves', nySak: NY_SAK_BEGRUNNELSE },
    bareTE: BARE_TE,
    behandle: slettUtenSak,
  },
];
