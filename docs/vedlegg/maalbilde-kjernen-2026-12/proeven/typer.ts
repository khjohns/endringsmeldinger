/** Typene i prøven. Navnene er modellens (JSON-formatet i README for modellen). Prøvekode, ikke produksjon. */

export type Punkt =
  | 'p32_2'
  | 'p33_4'
  | 'p33_6_1'
  | 'p33_6_2'
  | 'p34_1_2'
  | 'p34_1_3'
  | 'p34_3_3'
  | 'p34_4';
/** Brevene og dokumentene har det samme nummeret i alle sakene. */
export type Sted = { brev: number } | { dokument: number };
/** Datoen er ikke med. Et brev har dagen det ble sendt, og et dokument den totalentreprenøren sist oppga. */
export type Varsel = { punkt: Punkt; sted: Sted; gjelder: number };
export type Form = 'enhetspriser' | 'justerteEnhetspriser' | 'regning';
/** Det som er krevd: et tall eller en form. Ellers bare i et svar. `staarIgjen` er nummeret på teksten byggherren skrev om det som står igjen (77 D). */
export type Oppgjoer =
  | number
  | Form
  | 'tapt'
  | 'formenAvslaatt'
  | 'ikkeSagt'
  | { begrenset: Form; etter: Punkt[] }
  | { staarIgjen: number; av: Oppgjoer };
export type Innsigelse =
  | { forSent: Punkt; mot?: Varsel[] }
  | { forSent: 'p33_6_2'; forespoersler: Sted[] }
  | 'ikkeHindret'
  | 'annenForm'
  | 'ingenJustering';
/** Ett svar for hver innsigelse, i rekkefølge, og til slutt det som gjelder når ingen fører fram. */
export type Tilfeller<A> = { hvis: { innsigelse: Innsigelse; svar: A }[]; ellers: A };

export type Kravpost = {
  navn: number;
  oppgjoer: Oppgjoer;
  saerskilt: boolean;
  varsler: Varsel[];
};
/** `berOmTilbud` er OV-U115 punkt 5a. `merknad344` er varslene merknaden etter 34.4 gjelder. Ingen varsler er at varselet mangler (83 A). */
export type Ledd = Tilfeller<Oppgjoer> & { berOmTilbud: boolean; merknad344: Varsel[] | null };
export type Svar = Ledd[];
export type Bytte = { foer: Varsel; naa: Varsel };
export type Handling =
  | 'trekker'
  | 'godtar'
  /** Kravet viser til varslene etter 33.4 eller 34.1.2 som er sendt i saken, og til dem i `viserTil`. `selvVarsel` er at kravet selv er et varsel. */
  | { krever: Kravpost[]; trekkerKravposter: number[]; viserTil: Varsel[]; selvVarsel: boolean }
  | { bytter: (Bytte & { navn: number })[]; viserTil: Varsel[] };

export type Grunn =
  | 'paaleggFraByggherren'
  | 'paaleggFraMyndighet'
  | 'samordning'
  | 'lovEllerGebyr'
  | 'sviktEllerAnnet';
export type Paaberopelse = { grunn: Grunn; dato: number; varsler: Varsel[] };
export type OmForholdet =
  | 'trekker'
  | 'godtarAvslaget'
  | { paaberoper: Paaberopelse }
  | { viserTil: Bytte[] }
  | { korrigererDatoen: number };
export type Standpunkt = 'godkjent' | 'avslaatt' | 'frafalt';

export type Slag = 'vederlaget' | 'fristen';
export const SLAG: Slag[] = ['vederlaget', 'fristen'];

export type Datert = { nr: number; dato: number };
type Hode = {
  nr: number;
  dato: number;
  /** Datoen parten oppgir for et dokument: totalentreprenøren for det de viser til eller retter (P10 og P11), og byggherren for en forespørsel (83 A). */
  datoer: Datert[];
};
export type BrevFraTe = Hode & {
  fra: 'TE';
  forholdet: OmForholdet | null;
  varsler: { punkt: Punkt; gjelder: number }[];
  /** Forespørslene etter 33.6.2 brevet svarer på (76 D punkt 4). Uten et krav om dager sier det hvorfor de ikke kan beregnes. */
  svarerPaa: Sted[];
} & Record<Slag, Handling | null>;
export type BrevFraBh = Hode & {
  fra: 'BH';
  forholdet: Tilfeller<Standpunkt> | null;
  omVarsler: { varsel: Varsel; innsigelse: boolean }[];
  /** Byggherren ber om dagene etter 33.6.2. */
  spoer: boolean;
} & Record<Slag, Svar | null>;
export type Brev = BrevFraTe | BrevFraBh;
export type Ordre = { paaPapir: boolean; fristen: { navn: number; dager: number }[] };

/** Det siste kravet, det siste svaret på det, og om totalentreprenøren har godtatt det eller et tidligere. */
export type Spor = {
  krav: Kravpost[] | null;
  svar: Svar | null;
  godtatt: boolean;
  harGodtatt: boolean;
};
export type Forhold = {
  paaberopt: Paaberopelse | null;
  svar: Tilfeller<Standpunkt> | null;
  besvart: boolean;
  avslagetGodtatt: boolean;
};
/** Det utfallet leses av. */
export type Stillingen = { forhold: Forhold; ordre: Ordre | null } & Record<Slag, Spor>;

export const er = <T>(a: T, b: T): boolean => JSON.stringify(a) === JSON.stringify(b);
/** En form uten beløp teller 0. */
export const tallet = (o: Oppgjoer): number => (typeof o === 'number' ? o : 0);
export const foerst = <A>(t: Tilfeller<A>): A => t.hvis[0]?.svar ?? t.ellers;
export const alle = <A>(t: Tilfeller<A>): A[] => [...t.hvis.map((h) => h.svar), t.ellers];
