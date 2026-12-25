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
/**
 * `deler` er kronene eller dagene for hvert varsel, lagt sammen. Bare i et svar (P15). `ikkeSagt` er bare det siste i et svar der byggherren avslår
 * at enhetsprisene justeres, og også gjør en innsigelse (VS-U158).
 */
export type Oppgjoer =
  | number
  | Form
  | 'ikkeSagt'
  | { begrenset: Form; etter: Punkt[] }
  | { deler: { varsel: Varsel; tall: number }[] };
export type Innsigelse = { forSent: Punkt; bareMot?: Varsel[] } | 'ikkeHindret' | 'annenForm' | 'ingenJustering';
/** Ett svar for hver innsigelse, i rekkefølge, og til slutt det som gjelder når ingen fører fram. */
export type Tilfeller<A> = { hvis: { innsigelse: Innsigelse; svar: A }[]; ellers: A };

export type Kravpost = {
  navn: number;
  oppgjoer: Oppgjoer;
  saerskilt: boolean;
  varsler: Varsel[];
};
/** `berOmTilbud` er OV-U115 punkt 5a. `merknad344` er varslene merknaden etter 34.4 gjelder, og en tom liste er alle. */
export type Ledd = Tilfeller<Oppgjoer> & { berOmTilbud?: boolean; merknad344?: Varsel[] | null };
export type Svar = Ledd[];
export type Bytte = { foer: Varsel; naa: Varsel };
export type Handling =
  | 'trekker'
  | 'godtar'
  | { krever: Kravpost[]; trekkerKravposter: number[] }
  | { viserTil: (Bytte & { navn: number })[] };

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
  foerstGitt: { sted: Sted; dato: number }[];
  /** Datoen totalentreprenøren oppgir eller retter for et dokument (P10 og P11). */
  datoer: Datert[];
  /** Dokumentene der byggherren ba om dagene, og varselet etter 33.4 de gjaldt (VS-U156). */
  spurtI: { dokument: number; varsel: Varsel }[];
};
export type BrevFraTe = Hode & {
  fra: 'TE';
  forholdet: OmForholdet | null;
  varsler: { punkt: Punkt; gjelder: number }[];
  /** Varslene etter 33.4 byggherren har spurt om, der dagene ikke kan beregnes ennå (33.6.2). */
  begrunner: Varsel[];
} & Record<Slag, Handling | null>;
export type BrevFraBh = Hode & {
  fra: 'BH';
  forholdet: Tilfeller<Standpunkt> | null;
  omVarsler: { varsel: Varsel; innsigelse: boolean }[];
  /** Varselet etter 33.4 forespørselen etter 33.6.2 gjelder (58). */
  spoer: Varsel | null;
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
export const samletTall = (o: Oppgjoer): number =>
  typeof o === 'number'
    ? o
    : typeof o === 'object' && 'deler' in o
      ? o.deler.reduce((n, d) => n + d.tall, 0)
      : 0;
/** Delene lagt sammen til ett tall. */
export const samlet = (o: Oppgjoer): Oppgjoer =>
  typeof o === 'object' && 'deler' in o ? samletTall(o) : o;
export const foerst = <A>(t: Tilfeller<A>): A => t.hvis[0]?.svar ?? t.ellers;
export const alle = <A>(t: Tilfeller<A>): A[] => [...t.hvis.map((h) => h.svar), t.ellers];
