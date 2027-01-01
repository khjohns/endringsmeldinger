import { liste, stor } from '#kjerne/frosset/brevdeler.ts';
import { dager } from '#kjerne/frosset/tekst.ts';
import type { Brevref } from '../lesing';
import { BREVSTEG, brevref } from './felles';
import { dato, haerdet, kalenderdager } from './format';
import { hvorOgsaaVarslet, hvorVarslet } from './varselvalget';

/** TEs krav om fristforlengelse (G-3 i BF-20, prototypen `fristkrav-te.html#nytt-krav`). */
const DAGMULKT = 'dagmulkt';

/** Første bokstav liten, ikke i en forkortelse som «PBE». */
export const liten = (t: string) =>
  t.length > 1 && t[1] === t[1]!.toUpperCase() ? t : t.charAt(0).toLowerCase() + t.slice(1);

export const FRISTKRAV = haerdet({
  titler: {
    krav: 'Krav om fristforlengelse',
    varsel: 'Varsel om fristforlengelse etter punkt 33.4',
    svar: 'Svar på byggherrens forespørsel etter punkt 33.6.2',
  },
  nyVersjon: (krav: Brevref) => `Oppdaterer kravet i ${brevref(krav)}`,
  // 1. Varselet.
  varselTittel: 'Varselet om fristforlengelse',
  kravetErVarselet: 'Gis i dette brevet.',
  varselvalg: (harVarslet: boolean) => (harVarslet ? hvorOgsaaVarslet : hvorVarslet)('33.4'),
  /** Når varselet er sendt i et brev, og saken ikke har andre varsler å vise til. */
  paaNytt: 'Vil du varsle på nytt?',
  paaNyttIBrevet: 'Ja, i dette brevet',
  nyttVarselHjelp: 'Velg dette hvis du varsler på nytt.',
  sammeAarsak: 'Er årsaken til at fremdriften hindres den samme som i et tidligere varsel?',
  nySak: 'Vi foreslår at du oppretter en ny sak. Du kan også varsle i denne saken.',
  varseldato: 'Datoen varselet ble sendt',
  // U-6: varselet gitt før, utenfor løsningen (OV-U5, VS-U16).
  gittFoer: 'Varselet er gitt før',
  /** Kilden i raden for datoen TE ble klar over forholdet. */
  oppgittI: (b: Brevref) => `oppgitt i ${brevref(b)}`,
  // U-11: svaret på forespørselen etter punkt 33.6.2 (VS-U17, VS-U19).
  // #2485: dagene regnes fra datoen brevet ble sendt, og et brev lagt til har også datoen det ble
  // lagt til (designdelen i VS-U97). Løsningen sier ikke når brevet kom fram (LV-U86 punkt 1).
  foresporsel: (b: Brevref, sendt: string, dagerSiden: number, lagtTil: string | null) =>
    `Byggherren ber deg angi og begrunne antall dager (${brevref(b)}, sendt ${dato(sendt)}, ${dagerSiden <= 0 ? 'i dag' : `for ${dagerSiden} ${dagerSiden === 1 ? 'dag' : 'dager'} siden`}${lagtTil ? `, lagt til ${dato(lagtTil)}` : ''}). Svarer du ikke uten ugrunnet opphold, tapes kravet på fristforlengelse (punkt 33.6.2 tredje ledd).`,
  // #3082: «Ja» angir og begrunner dagene (annet ledd a), «Nei, ikke ennå» begrunner hvorfor
  // de ikke kan beregnes (annet ledd b).
  svarer: 'Svarer du på en forespørsel om antall dager?',
  manglerSvar: 'Velg om brevet svarer på en forespørsel.',
  kanBeregne: 'Kan du beregne dagene nå?',
  manglerKanBeregne: 'Svar på om du kan beregne dagene nå.',
  bokstavValg: [
    { verdi: 'a' as const, tekst: 'Ja' },
    { verdi: 'b' as const, tekst: 'Nei, ikke ennå' },
  ],
  grunnBTittel: 'Hvorfor du ennå ikke kan beregne dagene',
  grunnBHjelp:
    'Du skal uten ugrunnet opphold angi og begrunne dagene når du kan beregne dem. Da gjelder punkt 33.6.1 for kravet (punkt 33.6.2 femte ledd).',
  /** Linja i panelet for varselet alene. */
  dette: {
    varsel: 'Varselet etter punkt 33.4. Antall dager er ikke oppgitt.',
  },
  virkningB:
    'Svaret er en begrunnelse etter punkt 33.6.2 annet ledd b. For kravet du sender senere, gjelder punkt 33.6.1 (punkt 33.6.2 femte ledd).',
  virkningVarsel: (klarOver: string | undefined, iDag: string) =>
    klarOver === undefined
      ? 'Varselet etter punkt 33.4 sendes i dag. Kravet kan tapes hvis varselet kommer for sent.'
      : `Varselet etter punkt 33.4 sendes i dag. Det er ${kalenderdager(klarOver, iDag)} kalenderdager etter at totalentreprenøren ble klar over forholdet. Kravet kan tapes hvis varselet kommer for sent.`,
  // 2. Fristene.
  fristerTittel: 'Fristforlengelse',
  fristerHjelp: 'Oppgi kalenderdager for hver frist. Dagene legges ikke sammen.',
  delAvArbeidene:
    'Skriv i begrunnelsen hvilke deler av arbeidene forlengelsen gjelder, hvis den ikke gjelder alle.',
  fristEtikett: 'Fristen',
  ikkeRegistrert: 'En frist som ikke er registrert',
  // Hvorfor fristen ikke har ny dato, står ved den (`FRISTEN.ikkeRegistrert`, KA-U79).
  ikkeRegistrertHjelp: 'Skriv nummeret og navnet kontrakten gir den.',
  /** Cellen for ny dato i raden for en frist som ikke er registrert (KA-U79). */
  ikkeRegistrertKort: 'Ikke registrert',
  /** Cellen for ny dato når gjeldende frist ikke kan regnes (MM-U2). */
  kanIkkeRegnes: 'Kan ikke regnes nå',
  nummerEtikett: 'Nummeret i kontrakten',
  navnEtikett: 'Navnet i kontrakten',
  dagerEtikett: 'Antall dager du krever',
  /** Raden før fristen er valgt, uten et tall som kan leses som nummeret i E.1 (U-1). */
  nyFrist: (n: number, av: number) => (av === 1 ? 'Ny frist' : `Ny frist ${n}`),
  nyIBrevet: 'Ny i dette brevet',
  trekkes: 'Trekkes',
  trekkTekst: 'Trekk fristen',
  angre: 'Angre',
  angreTrekk: (navn: string) => `Angre trekket av ${navn}`,
  fjern: 'Fjern fristen',
  leggTil: 'Legg til frist',
  // Tabellen med fristene, én åpen rad om gangen (prototypen `#nytt-krav`).
  kolonner: ['Nr.', 'Frist', 'Dato før kravet', 'Dager', 'Ny dato'],
  dagmulkt: DAGMULKT,
  dagmulktMerke: stor(DAGMULKT),
  endre: 'Endre',
  endreFrist: (navn: string) => `Endre ${navn}`,
  fyllUt: 'Fyll ut',
  fyllUtFrist: (navn: string) => `Fyll ut ${navn}`,
  ferdig: 'Ferdig',
  dagerMangler: 'Ikke oppgitt',
  /** Etter forlengelsene ved gjeldende frist (U-2, D-9). */
  iTillegg: 'Den nye datoen forutsetter at dagene du krever, kommer i tillegg til forlengelsen.',
  erstatter: (n: number) => `Dagene du krever, erstatter ${dager(n)} som allerede er med i datoen.`,
  endretTil: (foer: number, naa: number) => `krevd endret fra ${dager(foer)} til ${dager(naa)}`,
  /** Forlengelsene under navnet i raden (U-2): «forlenget 10 dager i endringsordre EO-1». */
  forlengetI: (f: { dager: number; sak: string }[]) =>
    `forlenget ${liste(f.map((x) => `${dager(x.dager)} i endringsordre ${x.sak}`))}`,
  /** Dagene som ikke flytter fristen ennå, under navnet i raden (EO-U77 punkt 2). */
  utenforDatoen: (f: { dager: number; sak: string; subsidiaert: boolean }[]) =>
    `${liste(f.map((x) => `${dager(x.dager)}${x.subsidiaert ? ' subsidiært godkjent' : ''} i sak ${x.sak}`))} flytter ikke fristen ennå`,
  /** I tidslinja når gjeldende frist ikke kan regnes (MM-U2). */
  nyDatoUkjent: 'ny dato kan ikke regnes nå',
  /** Ny dato ved dagene, regnet fra gjeldende frist (U-1, D-9). */
  nyDato: (d: string, dagmulkt: boolean) =>
    `Ny dato: ${dato(d)}.${dagmulkt ? ' Fristen er dagmulktbelagt.' : ''}`,
  fristvalg: (navn: string, d: string, dagmulkt: boolean) =>
    `${navn} · ${dato(d)}${dagmulkt ? ` · ${DAGMULKT}` : ''}`,
  trukketMerk: (navn: string) =>
    `Kravet om forlengelse av ${navn} trekkes i dette brevet. Du kan angre før du sender.`,
  /** Fristen omtalt i en setning: «frist 2 (overtakelse)». */
  omtale: (nummer: string | null, navn: string) =>
    nummer ? `frist ${nummer} (${liten(navn)})` : liten(navn),
  // U-4: snarveien for de senere fristene i kontrakten.
  snarvei: (d: string, senere: string[], kilde: string) =>
    `Krev også ${d} for ${liste(senere)}, som for ${kilde}`,
  // U-5: fristene i tidslinja, med datoen den nye datoen er regnet fra.
  krevd: (d: string, fra: string | null) => `krevd forlenget ${d}${fra ? ` fra ${dato(fra)}` : ''}`,
  trekkHjelp:
    'En frist du tar ut av kravet, trekkes i brevet. Fristen kan kreves igjen i et senere brev.',
  // 3. Begrunnelsen.
  begrunnelseTittel: 'Begrunnelse',
  begrunnelseHjelp:
    'Vis virkningen forholdet har hatt på fremdriften, gjerne med fremdriftsplanen.',
  // Panelet.
  punktene: BREVSTEG.punktene,
  // Det som mangler.
  manglerFrist: 'Velg fristen kravet gjelder.',
  toGanger: 'Fristen står allerede i kravet. Velg en annen frist, eller fjern denne raden.',
  sammeNavn:
    'En frist med samme nummer og navn står allerede i kravet. Endre nummeret eller navnet, eller fjern denne raden.',
  /** KA-U79: raden fristen har stått i før, har fått et annet nummer eller navn (#2763 4b). */
  harStaattFoer:
    'Fristen har stått i en annen rad i kravet før. Endre nummeret eller navnet, eller fjern denne raden.',
  /** KA-U76, KA-U79: kjernens grunn når avvisningen av fristene ikke gjelder én rad (#2763 4b). */
  fristeneStrider: (grunn: string) => `Kravet ${grunn}. Rett fristene før du sender.`,
  ingenFristtabell:
    'Fristtabellen for prosjektet kunne ikke hentes. Du kan ikke velge en frist fra den nå.',
  manglerNavn: 'Skriv navnet kontrakten gir fristen.',
  manglerDager: 'Skriv et helt antall dager.',
  nullDager: 'Et krav på 0 dager er ikke et krav. Skriv dagene du krever.',
  manglerBegrunnelse: 'Skriv begrunnelsen for kravet.',
  manglerGrunnB: 'Skriv hvorfor du ennå ikke kan beregne dagene.',
  ingenFristerMangler: 'Kravet må gjelde minst én frist.',
  forkastTekst: 'Utkastet slettes med fristene og begrunnelsen. Det kan ikke gjøres om.',
  forkastVarselet: 'Det du har fylt ut i varselet, slettes. Det kan ikke gjøres om.',
  // «Når du sender» (U-9, U-10).
  virkningVarseletIBrevet:
    'Varselet etter punkt 33.4 gis i dette brevet. Kravet på fristforlengelse kan tapes hvis varselet kommer for sent.',
});
