/**
 * TEKSTER (#1331). Spørsmålene, forklaringene og virkningstekstene Varden viser, samlet i
 * denne mappa med én fil per side eller skjema (#2117), så de kan kontrolleres med linse A i
 * `design-review` før brukertesten. Formateringen står i `format.ts`. Tekstene er
 * ikke vedtatt brevtekst eller produktdesign. Teksten i brevene kommer fra kjernen, og
 * teksten om svarets virkning er arbeidsvalget 26.10 (`./svaret.ts`).
 *
 * En tekst formulerer et strukturert resultat fra kjernen (et standpunkt, et beløp, et
 * brevnummer). Den finner ikke på virkningen.
 */

export * from './format';
export * from './typer';
// Hjelperne filene i mappa deler med hverandre, eksporteres ikke herfra.
export {
  BETEGNELSE,
  BREVSTEG,
  brevhode,
  brevref,
  brevrefFra,
  brevrefStor,
  brevtittel,
  formnavn,
  metodenavn,
  omtalenAvKorrespondansen,
  OPPGITT,
  klarOverUtgiftene,
  oppgittDato,
  SPORNAVN,
  VALG,
  VARSELNAVN,
} from './felles';
export {
  medInnsigelsene,
  grunntekst,
  leselinjene,
  leselinjeneMedVilkaar,
  type Leselinje,
  standpunkttekst,
} from './standpunkt';
export * from './svaret';
export * from './svarhistorikk';
export * from './hodet';
export * from './handlingene';
export * from './tidslinjen';
export * from './forholdet';
export * from './trekket';
export * from './forholdssvar';
export * from './traaden';
export * from './korrigering';
export * from './kunnskapsdato';
export * from './varselbrevet';
export * from './nyversjon';
export * from './saken';
export * from './korrespondansen';
export * from './nysak';
export * from './saksliste';
export * from './topplinja';
export * from './godkjenningen';
export * from './kravskjema';
export { VEDERLAGSVARSEL } from './vederlagsvarsel';
export { FRISTKRAV } from './fristkrav';
export * from './vederlaget';
export * from './veiledningen';
export * from './fristen';
export * from './tomtspor';
export * from './varslene';
export * from './varselvalget';
export * from './innlegget';
export * from './tidligeresvar';
export * from './endringsordre';
export * from './rapporten';
export * from './feilsiden';
export * from './usendt';
