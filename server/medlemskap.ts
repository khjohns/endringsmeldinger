import { korrelasjonsId, tilgangsfelter } from './logg.ts';
/**
 * Medlemskapet i SQL Server (#53, del 3b, DL-U7, DL-U8, DL-U9, DL-U10):
 * `koe_api.prosjektkobling`, `koe_api.synkroniser_medlemskap`,
 * `koe_api.koblede_prosjekter` og `koe_api.deaktiver_ved_innlogging`. Alderen på
 * medlemslisten leses i `autorisasjon.ts` (#638). Synkroniseringen og innloggingen er systemkall uten
 * aktør og prosjektkontekst (RB2-04), så de går utenom `transaksjon()`; prosedyrene
 * har sin egen transaksjon. Synkroniseringen tar applåsen `koe.medlemskap:<prosjekt>`
 * som `Exclusive`. Innloggingen tar først `koe.innlogging:<bruker>` og deretter
 * låsen som `Shared` for hvert aktive prosjekt som ikke er i brukerens liste.
 *
 * Tidskilden er basens klokke (B-04 punkt 1): kalleren tar `hentemerke()` før den
 * henter listen fra Catenda, og oppgir tidspunktet som `hentet`. Listene ordnes etter
 * merkene før og etter hentingen, ikke etter klokka (DL-U17 punkt 7, #1129), og innloggingen
 * ordnes mot listene på samme måte (#3124). Catenda-ID-en
 * til prosjektet hentes fra koblingen med `synkroniserProsjekt()`, eller med
 * `prosjektkobling()` før `synkroniserKobling()`, aldri fra forespørselen (#638).
 * Tilgangskontrollen og innloggingen kaller modulen (F0b-5b).
 */

import { feilnummer, sql, utenKontekst, type Pool } from './datalag.ts';

/** Ett medlem i Catenda-prosjektet. `subjekt` har `catendaId()`-formen. */
export interface Medlem {
  subjekt: string;
  epost: string;
  navn: string;
  rolle: 'admin' | 'member';
}

/** Basen avviste listen: ugyldig form, et subjekt som ikke er normalisert, et tidspunkt fram i tid eller hentemerker i feil rekkefølge. */
export class UgyldigMedlemsliste extends Error {}

/** Basen avviste innloggingen: ugyldig prosjektliste, et subjekt som ikke er normalisert, eller et tidspunkt fram i tid. */
export class UgyldigInnlogging extends Error {}

/** Prosjekt-ID-en er tom, lengre enn 100 tegn eller har mellomrom til slutt. */
export class UgyldigProsjekt extends Error {}

/** Prosjektet er ikke koblet til Catenda-prosjektet listen kom fra, eller koblingen er ikke aktiv. */
export class FeilCatendaProsjekt extends Error {}

/** Rekkefølgen mot den lagrede listen var fortsatt uavklart etter `FORSOEK_VED_UAVKLART` hentinger (#1129). */
export class UavklartRekkefoelge extends Error {}

/** Applåsen for medlemskapet i et prosjekt eller for innloggingen til brukeren ble ikke tatt innen 10 s. Forbigående; kallet kan gjentas. */
export class MedlemskapetLaast extends Error {}

const IKKE_NORMALISERT = 52022;
const FEIL_CATENDA_PROSJEKT = 52040;
const UGYLDIG_LISTE = 52041;
const UGYLDIG_TIDSPUNKT = 52042;
const UGYLDIG_PROSJEKT = 52043;
const LAAST = 52044;
const UGYLDIG_PROSJEKTLISTE = 52045;

/** Feilen er applåsen (52044), rå fra basen eller oversatt. */
export const erLaast = (feil: unknown): boolean =>
  feil instanceof MedlemskapetLaast || feilnummer(feil) === LAAST;

/** `ugyldig` er klassen for en ugyldig liste eller innlogging; uten den gis feilen videre. */
export function oversett(
  feil: unknown,
  ugyldig?: new (melding: string, valg: ErrorOptions) => Error
): unknown {
  const melding = (feil as Error)?.message ?? '';
  switch (feilnummer(feil)) {
    case FEIL_CATENDA_PROSJEKT:
      return new FeilCatendaProsjekt(melding, { cause: feil });
    case UGYLDIG_PROSJEKT:
      return new UgyldigProsjekt(melding, { cause: feil });
    case LAAST:
      return new MedlemskapetLaast(melding, { cause: feil });
    case IKKE_NORMALISERT:
    case UGYLDIG_LISTE:
    case UGYLDIG_TIDSPUNKT:
    case UGYLDIG_PROSJEKTLISTE:
      return ugyldig ? new ugyldig(melding, { cause: feil }) : feil;
    default:
      return feil;
  }
}

/** Basens klokke og et nytt merke fra sekvensen `koe.hentemerke`, som stiger strengt (#1129). */
export interface Hentemerke {
  hentet: Date;
  merke: number;
}

/**
 * Tas før og etter at en medlemsliste, eller brukerens prosjekter ved innloggingen, hentes fra
 * Catenda. `hentet` fra merket før hentingen er hentingens tidspunkt, og de to merkene ordner
 * den mot de andre hentingene.
 */
export async function hentemerke(pool: Pool): Promise<Hentemerke> {
  const svar = await utenKontekst(pool).execute<{ hentet: Date; merke: string | number }>(
    'koe_api.hentemerke'
  );
  const rad = svar.recordset[0];
  return { hentet: rad.hentet, merke: Number(rad.merke) };
}

/** Merkene fra `hentemerke()` før og etter hentingen. */
export interface Hentemerker {
  foer: number;
  etter: number;
}

export interface Kobling {
  /** UUID med små bokstaver. */
  catendaProsjekt: string;
  /** Er kontrakten inaktiv, leser medlemmene som før, og basen avviser handlingene (DL-U17 punkt 10). */
  kontraktAktiv: boolean;
}

/** Catenda-prosjektet et prosjekt er koblet til, og om kontrakten er aktiv, eller `null` uten aktiv kobling. */
export async function lesKobling(pool: Pool, prosjekt: string): Promise<Kobling | null> {
  const svar = await utenKontekst(pool)
    .input('prosjekt', sql.NVarChar(4000), prosjekt)
    .execute<{ catenda_prosjekt: string; aktivt: boolean }>('koe_api.prosjektkobling');
  const rad = svar.recordset[0];
  return rad
    ? { catendaProsjekt: rad.catenda_prosjekt.toLowerCase(), kontraktAktiv: rad.aktivt }
    : null;
}

/** Catenda-prosjektet i `lesKobling`, også når kontrakten er inaktiv (DL-U17 punkt 7–9). */
export const prosjektkobling = async (pool: Pool, prosjekt: string): Promise<string | null> =>
  (await lesKobling(pool, prosjekt))?.catendaProsjekt ?? null;

/**
 * Utfallet av en synkronisering: om listen ble skrevet, hvor mange den hadde, hvor
 * mange medlemskap den gjorde inaktive (0 når den ikke ble skrevet), og `hentet`,
 * basens klokke før den siste hentingen.
 */
export interface Synkronisering {
  skrevet: boolean;
  medlemmer: number;
  deaktivert: number;
  hentet: Date;
}

/**
 * Henter medlemmene fra Catenda-prosjektet prosjektet er koblet til, og skriver
 * listen som `synkroniserMedlemskap()`. Catenda-ID-en kommer fra koblingen, og
 * `hentet` fra basens klokke før hentingen (#638, B-04 punkt 1). Er koblingen
 * endret før listen skrives, avviser basen den.
 *
 * @throws FeilCatendaProsjekt uten aktiv kobling, ellers som `synkroniserMedlemskap()`
 */
export async function synkroniserProsjekt(
  pool: Pool,
  prosjekt: string,
  hentMedlemmer: (catendaProsjekt: string) => Promise<Medlem[]>
): Promise<Synkronisering> {
  const catendaProsjekt = await prosjektkobling(pool, prosjekt);
  if (!catendaProsjekt) throw new FeilCatendaProsjekt('Prosjektet har ingen aktiv kobling');
  return synkroniserKobling(pool, { prosjekt, catendaProsjekt }, hentMedlemmer);
}

/** Så mange hentinger gjøres før en uavklart rekkefølge gir `UavklartRekkefoelge`. */
export const FORSOEK_VED_UAVKLART = 3;

/**
 * Som `synkroniserProsjekt()`, for en kaller som alt har lest koblingen med
 * `prosjektkobling()` og skal bruke samme Catenda-prosjekt videre (#726 punkt 2).
 * Er koblingen endret siden, avviser basen listen. Overlappet hentingen med
 * hentingen av den lagrede listen, hentes listen på nytt (#1129).
 *
 * @throws UavklartRekkefoelge, ellers som `synkroniserMedlemskap()`
 */
export async function synkroniserKobling(
  pool: Pool,
  kobling: { prosjekt: string; catendaProsjekt: string },
  hentMedlemmer: (catendaProsjekt: string) => Promise<Medlem[]>
): Promise<Synkronisering> {
  for (let forsoek = 1; forsoek <= FORSOEK_VED_UAVKLART; forsoek++) {
    const foer = await hentemerke(pool);
    const medlemmer = await hentMedlemmer(kobling.catendaProsjekt);
    const etter = await hentemerke(pool);
    const { uavklart, ...utfall } = await synkroniserMedlemskap(pool, {
      ...kobling,
      hentet: foer.hentet,
      merker: { foer: foer.merke, etter: etter.merke },
      medlemmer,
    });
    if (!uavklart) return { ...utfall, medlemmer: medlemmer.length, hentet: foer.hentet };
  }
  throw new UavklartRekkefoelge(
    'Medlemslisten ble hentet samtidig med en annen liste hver gang, og rekkefølgen er uavklart'
  );
}

/**
 * De aktive prosjektene (`koe_sikkerhet.aktivt_prosjekt`) med kobling til ett av
 * `catendaProsjekter`, sortert. Hver ID
 * har `catendaId()`-formen.
 *
 * @throws UgyldigInnlogging
 */
export async function kobledeProsjekter(
  pool: Pool,
  catendaProsjekter: string[]
): Promise<string[]> {
  try {
    const svar = await utenKontekst(pool)
      .input('catenda_prosjekter', sql.NVarChar(sql.MAX), JSON.stringify(catendaProsjekter))
      .execute<{ prosjekt: string }>('koe_api.koblede_prosjekter');
    return svar.recordset.map((r) => r.prosjekt);
  } catch (feil) {
    throw oversett(feil, UgyldigInnlogging);
  }
}

/**
 * Skriver en fullstendig medlemsliste for prosjektet. Medlemmer som ikke står i
 * listen, blir inaktive. Returnerer om listen ble skrevet, og hvor mange
 * medlemskap den gjorde inaktive. Listen skrives bare når hentingen begynte etter
 * at den lagrede listen var hentet (DL-U17 punkt 7). Ble den lagrede listen
 * hentet senere, endres ingenting. Overlappet hentingene, endres heller ingenting,
 * og `uavklart` er `true`: da må listen hentes på nytt (#1129). Svaret er ellers
 * `skrevet: false` og 0. En bruker uten medlemskap, som en innlogging med en liste
 * hentet samtidig eller senere viste ikke er med i prosjektet, får ikke noe
 * medlemskap (DL-U9). `catendaProsjekt` kommer fra koblingen, og `hentet` og
 * `merker` fra `hentemerke()` før og etter hentingen.
 *
 * @throws UgyldigMedlemsliste, UgyldigProsjekt, FeilCatendaProsjekt, MedlemskapetLaast
 */
export async function synkroniserMedlemskap(
  pool: Pool,
  liste: {
    prosjekt: string;
    catendaProsjekt: string;
    hentet: Date;
    merker: Hentemerker;
    medlemmer: Medlem[];
  }
): Promise<{ skrevet: boolean; uavklart: boolean; deaktivert: number }> {
  const medlemmer = liste.medlemmer.map((m) => ({
    subject: m.subjekt,
    email: m.epost,
    name: m.navn,
    role: m.rolle,
  }));
  try {
    const svar = await utenKontekst(pool)
      .input('prosjekt', sql.NVarChar(4000), liste.prosjekt)
      .input('catenda_prosjekt', sql.UniqueIdentifier, liste.catendaProsjekt)
      .input('medlemmer', sql.NVarChar(sql.MAX), JSON.stringify(medlemmer))
      .input('hentet', sql.DateTime2(3), liste.hentet)
      .input('hentemerke_foer', sql.BigInt, liste.merker.foer)
      .input('hentemerke_etter', sql.BigInt, liste.merker.etter)
      .input('korrelasjon', sql.UniqueIdentifier, korrelasjonsId() ?? null)
      .input('aktor', sql.UniqueIdentifier, tilgangsfelter().aktor_id ?? null)
      .output('skrevet', sql.Bit)
      .output('uavklart', sql.Bit)
      .output('deaktivert', sql.Int)
      .execute('koe_api.synkroniser_medlemskap');
    return {
      skrevet: svar.output.skrevet === true,
      uavklart: svar.output.uavklart === true,
      deaktivert: svar.output.deaktivert ?? 0,
    };
  } catch (feil) {
    throw oversett(feil, UgyldigMedlemsliste);
  }
}

/**
 * Gjør brukerens medlemskap inaktivt i hvert prosjekt med aktiv kobling til et
 * Catenda-prosjekt som ikke står i `catendaProsjekter` (DL-U8). Hver ID har
 * `catendaId()`-formen, som `subjekt`; en annen form avvises (#637). Listen må være
 * hele listen over brukerens Catenda-prosjekter, med `hentet` og `merker` fra
 * `hentemerke()` før og etter hentingen; er den ufullstendig, kalles funksjonen ikke, og
 * innloggingen feiler (B-04 punkt 4). Et prosjekt med en medlemsliste som begynte å hentes
 * etter at innloggingens liste var hentet, endres ikke (DL-U17 punkt 7). Overlapper hentingene,
 * gjelder innloggingen (#3124). Har brukeren ikke noe medlemskap i prosjektet, føres det at
 * innloggingen viste at brukeren ikke er med, så en liste som ikke er nyere enn innloggingen,
 * ikke gir brukeren et nytt medlemskap (DL-U9). Returnerer prosjektene der
 * medlemskapet ble endret, sortert.
 *
 * @throws UgyldigInnlogging, MedlemskapetLaast
 */
export async function deaktiverVedInnlogging(
  pool: Pool,
  innlogging: { subjekt: string; catendaProsjekter: string[]; hentet: Date; merker: Hentemerker }
): Promise<string[]> {
  try {
    const svar = await utenKontekst(pool)
      .input('subjekt', sql.NVarChar(400), innlogging.subjekt)
      .input(
        'catenda_prosjekter',
        sql.NVarChar(sql.MAX),
        JSON.stringify(innlogging.catendaProsjekter)
      )
      .input('hentet', sql.DateTime2(3), innlogging.hentet)
      .input('hentemerke_foer', sql.BigInt, innlogging.merker.foer)
      .input('hentemerke_etter', sql.BigInt, innlogging.merker.etter)
      .input('korrelasjon', sql.UniqueIdentifier, korrelasjonsId() ?? null)
      .execute<{ prosjekt: string }>('koe_api.deaktiver_ved_innlogging');
    return svar.recordset.map((r) => r.prosjekt);
  } catch (feil) {
    throw oversett(feil, UgyldigInnlogging);
  }
}
