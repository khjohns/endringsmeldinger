import { kroner, dager } from '#kjerne/frosset/tekst.ts';
import type { Brevref } from '../lesing';
import { I_EN_NY_SAK, brevref, brevrefStor } from './felles';
import { FEILET_VED_VARSELET, innsigelsesordene } from './svaret';
import { dato, kl, punkt, haerdet } from './format';
import type { MenerOmVarselet, Spor } from '#kjerne/typer.ts';

/**
 * Brevtypene kjernen kan tilby i sporet, i fast rekkefølge, med teksten de vises med. En
 * handling kjernen tilbyr som ikke står her, vises med `ukjentHandling`, så ingen faller bort.
 */
export const BREVTYPER: { type: string; tekst: string }[] = haerdet([
  { type: 'svare', tekst: 'Svar på kravet' },
  { type: 'revidere', tekst: 'Send nytt svar' },
  { type: 'godta', tekst: 'Godta svaret' },
  { type: 'krav', tekst: 'Oppdater kravet' },
  { type: 'sende_varsel', tekst: 'Send varsel' },
  { type: 'bytte_varsel', tekst: 'Bytt varselet påberopelsen bygger på' },
  { type: 'rette_varseldato', tekst: 'Rett datoen for varselet' },
  { type: 'vise_til_varsel', tekst: 'Vis til et varsel etter punkt 34.1.2' },
  { type: 'svare_paa_foresporsel', tekst: 'Svar på forespørselen om dagene' },
  // Står ved totalentreprenørens varsel etter punkt 33.4 (U-1 i BF-47).
  { type: 'sende_foresporsel', tekst: 'Be om antall dager' },
  // Forsering etter punkt 33.8 er ikke en handling i kjernen (U-6 i BF-45, OV-U2, svar 3 A).
  { type: 'forsering', tekst: 'Anse avslaget som pålegg om forsering' },
  { type: 'trekke', tekst: 'Trekk kravet' },
  // Står ved datoen, ikke i lista (skissen i BF-02A, #1615).
  { type: 'korrigere', tekst: 'Korriger datoen' },
]);

export const ukjentHandling = (noekkel: string) => `Handlingen ${noekkel}`;

/** Varselet med hjemmelen kjernen gir handlingen (OV-U5, #1703). */
export const varselet = (type: string, hjemmel: string) =>
  `${type === 'sende_varsel' ? 'Send varsel' : 'Registrer et varsel som er sendt på annen måte'} etter ${punkt(hjemmel)}`;

/** Kortet «Det du kan gjøre nå», som i prototypen `grunnlagsoversikt.html`. */
export const HANDLINGENE = haerdet({
  /** En brevtype som ikke er bygget i Varden (#1636). */
  ikkeBygget: 'Denne handlingen er ikke tilgjengelig ennå.',
  godta: (avslag: boolean) => `Godta ${avslag ? 'avslaget' : 'svaret'}`,
  /** Den nye kravversjonen etter byggherrens svar i vederlaget og fristen (oppdragsgiver 06.11, #1631). */
  revidertKrav: 'Oppdater kravet',
  /**
   * Linja under handlingen i lista, bare der et vedtak krever den: virkningen av et
   * trekk (GR-U5, GR-U25). Ellers står virkningen i skjemaet og i «Når du sender».
   */
  virkning: {
    // T-6 i BF-08.
    trekkForholdet:
      'Trekker også kravene om vederlag og frist, med det byggherren har godkjent. Saken avsluttes.',
    /** Etter byggherrens svar gir trekket også avkall på det byggherren har godkjent (prototypen v3). */
    trekkKravetEtterSvar: 'Du gir avkall på hele kravet, også det byggherren har godkjent.',
  },
});

/** «Når du sender» i brevkontrollen for trekket (#2013, KA-U51, T-6 i BF-08, D-6 i BF-44 og BF-45). */
export const TREKKET = haerdet({
  /** Når kjernen ikke kan lage trekket og ikke sier hvorfor. */
  kanIkkeLages: 'Trekket kan ikke lages nå.',
  paaberopelsen: (b: Brevref | null) =>
    `Du trekker påberopelsen av forholdet${b ? ` i ${brevref(b)}` : ''}.`,
  /** Kravene som er sendt i vederlaget og fristen, i den rekkefølgen (KA-U51 punkt 4). */
  ogKravene: (krav: { spor: 'vederlag' | 'frist'; brev: Brevref | null; besvart: boolean }[]) => {
    const navn = krav.map(
      (k) =>
        `kravet om ${k.spor === 'vederlag' ? 'vederlagsjustering' : 'fristforlengelse'}${k.brev ? ` i ${brevref(k.brev)}` : ''}`
    );
    return `Trekket omfatter også ${navn.join(' og ')}${krav.some((k) => k.besvart) ? ', med det byggherren har godkjent' : ''}.`;
  },
  kravet: (spor: 'vederlag' | 'frist', b: Brevref | null) =>
    `Du trekker kravet om ${spor === 'vederlag' ? 'vederlagsjustering' : 'fristforlengelse'}${b ? ` i ${brevref(b)}` : ''}.`,
  /** Avkallet, før og etter byggherrens svar (KA-U51 punkt 1). */
  avkall: (etterSvar: boolean) =>
    etterSvar
      ? 'Trekket er et avkall på hele kravet, også det byggherren har godkjent.'
      : 'Trekket er et avkall på kravet.',
  avkallForholdet: 'Trekket er et avkall på alle kravene i saken.',
  /** KA-U51 og T-6 i BF-08. */
  endelig: (forholdet: boolean) =>
    forholdet
      ? `Trekket kan ikke gjøres om, og saken avsluttes. ${I_EN_NY_SAK}`
      : 'Trekket kan ikke gjøres om.',
});

/** Byggherrens forespørsel etter punkt 33.6.2 i brevkontrollen (U-4 og U-6 i BF-47). */
export const FORESPORSELEN = haerdet({
  /** Når kjernen ikke kan lage forespørselen og ikke sier hvorfor. */
  kanIkkeLages: 'Forespørselen kan ikke lages nå.',
  svar: 'Totalentreprenøren skal svare uten ugrunnet opphold, med antall dager og begrunnelsen for dem, eller begrunne hvorfor grunnlaget for å beregne kravet ikke foreligger (punkt 33.6.2 annet ledd).',
  sendt: (b: Brevref, sendt: string, registrert: string, levert?: string | null) =>
    `${brevrefStor(b)}. Sendt ${dato(sendt)} ${kl(registrert)}.` +
    (levert ? ` Levert til Catenda ${dato(levert)} ${kl(levert)}.` : ''),
  rettelse: (d: string) => `Byggherren viser til den rettede versjonen datert ${dato(d)}.`,
  svarPaa: (d: string) => `Totalentreprenøren svarte på versjonen datert ${dato(d)}.`,
  utenDager: (d: string) => `Totalentreprenøren svarte uten dager ${dato(d)}.`,
  medDager: (svar: boolean, antall: number, frist: string | undefined, d: string) =>
    `Totalentreprenøren ${svar ? 'svarte på forespørselen og krevde' : 'krevde'} ${dager(antall)}${frist ? ' for ' + frist : ''} ${dato(d)}.`,
  gjelder: 'Hva gjelder forespørselen?',
  mangler: 'Skriv hva forespørselen gjelder.',
  velg: 'Hvilke forespørsler gjelder svaret?',
  manglerValg: 'Velg forespørselen eller forespørslene svaret gjelder.',
  fjernValget: 'Fjern det gamle valget',
  endret: 'En valgt forespørsel er endret eller kan ikke lenger velges. Velg på nytt.',
  mottak:
    'Partene vurderer når totalentreprenøren mottok forespørselen og om innsigelsen fører frem.',
  senere: 'Skriv i begrunnelsen hvis totalentreprenøren mottok forespørselen senere.',
  tredje:
    'Totalentreprenøren må svare uten ugrunnet opphold etter mottak. Kravet tapes hvis totalentreprenøren verken angir og begrunner antall dager eller begrunner hvorfor dagene ikke kan beregnes (punkt 33.6.2 tredje ledd).',
  dokument: 'Partene vurderer om dokumentet oppfyller kravet til brev.',
  visBrev: 'Se brevet før sending',
  avbryt: 'Avbryt',
});

export const STILLING = haerdet({
  /** Når kjernen ikke kan lage akseptbrevet og ikke sier hvorfor. */
  godta: 'Aksepten kan ikke lages nå.',
  // Etter § 34.3.3 står justeringen subsidiært, ikke beløpet (VS-U4, KA-U64), og i fristen
  // dagene (#2346). Punkt 33.6.2 gjelder svaret på forespørselen, ikke et varsel.
  // K-1 i #1290, KA-U64, VS-U63.
  omfatter: (hjemmel: string, spor: Spor, mener: MenerOmVarselet) =>
    hjemmel === '34.4'
      ? `Aksepten omfatter også at byggherren gjør gjeldende at ${mener === 'for_sent' ? innsigelsesordene('34.4', { henvisning: true }) : `varselet etter ${punkt('34.4')} ${FEILET_VED_VARSELET[mener]}`}. Hva påberopelsen betyr for kravet, er ikke vurdert her.`
      : `Aksepten omfatter også at byggherren gjør gjeldende at ${hjemmel === '33.6.2' ? 'svaret på forespørselen' : hjemmel === '33.6.1' ? 'kravet om antall dager' : 'varselet'} etter ${punkt(hjemmel)} ${FEILET_VED_VARSELET[mener]}${spor === 'frist' ? ', ikke bare de subsidiære dagene' : ''}.`,
  /** Innsigelsen etter punkt 32.2 i svaret på forholdet, der ingenting er subsidiært i beløp eller dager. */
  omfatterForholdet: (mener: MenerOmVarselet) =>
    `Aksepten omfatter også at byggherren gjør gjeldende at varselet etter ${punkt('32.2')} ${FEILET_VED_VARSELET[mener]}.`,
  /** OV-U69 */
  heleSvaret: (b: Brevref) =>
    `Aksepten gjelder hele svaret i ${brevref(b)} slik det står, også begrunnelsen. Begrunnelsen er ikke tolket her.`,
  /** U-4 i BF-46: aksepten sendes etter akseptfristen (HF-U23 punkt 7 og 8). */
  etterAkseptfristen: (frist: string) =>
    `Akseptfristen i byggherrens svar var ${dato(frist)}. Brevet sier at aksepten er sendt etter fristen.`,
  omfatterPost: (
    post: string,
    hjemmel: string,
    mener: MenerOmVarselet,
    kilder: { gjelder?: string; hendelse: string; dato: string }[],
    svar: string
  ): string => {
    const om = kilder
      .map((v) =>
        [
          v.gjelder ? `«${v.gjelder}»` : '',
          v.hendelse === svar ? '' : `først gjort gjeldende ${dato(v.dato)}`,
        ]
          .filter(Boolean)
          .join(', ')
      )
      .filter(Boolean);
    return `${post}${om.length ? ` (${om.join(' og ')})` : ''}. ${STILLING.omfatter(hjemmel, 'vederlag', mener)}`;
  },
  oppgjoer: (post: string, tekst: string) => `${post}. ${tekst}.`,
  vilkaarForVederlaget: 'Godtakelsen gjelder bare dersom forholdet gir grunnlag for kravet.',
  staarIgjen: (post: string, tekst: string) => `Dette står igjen for ${post}: ${tekst}`,
  tapt: (post: string) => `Kravet i ${post} er tapt.`,
  beloep: (beloep: number, b: Brevref) =>
    `Partene er enige om en vederlagsjustering på ${kroner(beloep)} hvis du godtar svaret i ${brevref(b)}.`,
  /** EO-U73 ledd 1: hele kravet mot postene i en endringsordre er avslått. */
  avslaget: (b: Brevref) =>
    `Partene er enige om at kravet er avslått hvis du godtar svaret i ${brevref(b)}.`,
  staarSomFoer: (p: { navn: string; endringsordre: string; beloep: number | null }) =>
    `${p.navn} i ${p.endringsordre} står ${p.beloep === null ? 'uten beløp' : `på ${kroner(p.beloep)}`} som før.`,
  /**
   * Beløpet i enigheten, og kravpostene uten fast beløp prinsipalt, som beløpet ikke regner med
   * (OV-U73, svar 6 A i #1663). Uten noe fast beløp står bare kravpostene, ikke 0 kr.
   */
  beloepet: (beloep: number | null, uten: string[], b: Brevref): string[] => {
    if (!uten.length) return beloep === null ? [] : [STILLING.beloep(beloep, b)];
    const liste = uten.length > 1 ? `${uten.slice(0, -1).join(', ')} og ${uten.at(-1)}` : uten[0];
    return beloep === null
      ? [
          `Godtar du, har ${liste} ikke et fast beløp prinsipalt, og dere er ikke enige om et beløp for ${uten.length > 1 ? 'dem' : 'den'}.`,
        ]
      : [
          STILLING.beloep(beloep, b),
          `${liste} har ikke et fast beløp prinsipalt og er ikke regnet med i beløpet.`,
        ];
  },
  vilkaar: 'Enigheten får virkning når forholdet er avklart.',
  /** VS-U146 punkt 20: aksepten av avslaget på forholdet. */
  avslutterSaken: (medKrav: boolean) =>
    `Saken avsluttes${medKrav ? ', og kravene i saken faller bort' : ''}. ${I_EN_NY_SAK}`,
  /** VS-U146 punkt 12: aksepten av svaret med innsigelsen etter punkt 32.2, når forholdet ikke er avslått. */
  innsigelsen: (medKrav: boolean) =>
    `${medKrav ? 'Kravene i saken faller bort, men saken' : 'Saken'} er fortsatt åpen.`,
  kilde: (b: Brevref) => `Virkningen er regnet ut fra ${brevref(b)} slik det ble sendt.`,
  godtarBrev: (b: Brevref) => `Du godtar hele svaret i ${brevref(b)}`,
});
