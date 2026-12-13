import { opplistet, stor } from '#kjerne/frosset/brevdeler.ts';
import { VEDERLAGSVARSLENES_NAVN } from '#kjerne/frosset/brevtittel.ts';
import { KORRESPONDANSETYPEN, kroner } from '#kjerne/frosset/tekst.ts';
import type { Korrespondansetype } from '#kjerne/typer.ts';
import type { Brevref } from '../lesing';
import { BREVSTEG, brevref, brevrefStor } from './felles';
import { dato, kortDato, punkt, haerdet } from './format';
import { BREVTYPER } from './handlingene';

const GODTA = BREVTYPER.find((b) => b.type === 'godta')!.tekst;
const IKKE_VALGT = 'Ikke valgt ennå.';

/**
 * TEs krav om vederlagsjustering (BF-14, prototype v4, økt 3 i #1663). Ordene følger språkfila:
 * «vederlagsjustering» og «særskilt vederlagsjustering», partene fullt ut, «brev» og ikke
 * «versjon», og et trekk kalles ikke avkall (KA-U75, D-18).
 */
/** Varselet i spørsmålet etter U-7 i BF-37, etter bestemmelsen. */
const UBRUKT_VARSEL: Record<string, { spoersmaal: string; i: string; ett: string; flere: string }> =
  {
    '34.3.3': {
      spoersmaal: 'varsel om justering av enhetsprisene',
      i: 'om justering av enhetsprisene',
      ett: 'varsel om justering av enhetsprisene',
      flere: 'varsler om justering av enhetsprisene',
    },
    '34.4': {
      spoersmaal: 'varsel før regningsarbeidet',
      i: 'før regningsarbeidet',
      ett: 'varsel før regningsarbeidet settes i gang',
      flere: 'varsler før regningsarbeidet settes i gang',
    },
  };

export const KRAVSKJEMA = haerdet({
  forholdet: (navn: string, b: Brevref) =>
    `Forholdet: ${navn} · påberopt i ${brevref(b)} · ${kortDato(b.registrert)}`,
  paaberoptI: (b: Brevref) => `Forholdet er påberopt i ${brevref(b)}`,
  /** Svaret er byggherrens gjeldende svar på kravet (system.md, «Det samme utenfor tråden»). */
  folgerOpp: (krav: Brevref, svar: Brevref | null) =>
    `Oppdaterer kravet i ${brevref(krav)}.${svar ? ` Gjeldende svar på kravet er ${brevref(svar)}.` : ''}`,
  /** Den nye påberopelsen: påminnelsen om tilbudet gjelder kravene (MM-U34 punkt 1). */
  folgerOppPaaberopelsen: (paaberopelse: Brevref, svar: Brevref | null) =>
    `Oppdaterer påberopelsen i ${brevref(paaberopelse)}.${svar ? ` Gjeldende svar på påberopelsen er ${brevref(svar)}. Du kan ikke godta det svaret her etter at du har sendt brevet.` : ''}`,
  // 1. Vederlagsjusteringen.
  postene: 'Vederlagsjustering',
  posteneHjemmel: ['34.1.1', '34.1.2'],
  posteneIntro:
    'Del kravet i kravposter. Kravpostene får betegnelser som P1 og P2. Betegnelsene står også i nye brev og i endringsordren. Beløpene er eks. mva.',
  kolonner: ['Post', 'Oppgjørsform', 'PNS', 'Beløp'],
  nyPost: 'Ny kravpost',
  // Kjernen gir betegnelsen når kravet sendes (KA-U53).
  nyBetegnelse: 'Ny',
  beskrivelse: 'Beskrivelse av posten',
  beskrivelseHjelp: 'Står i brevet og i endringsordren.',
  form: 'Oppgjørsform',
  former: [
    {
      verdi: 'tilbud' as const,
      tekst: 'Fast sum',
      forklaring: 'Beløpet er et tilbud etter punkt 34.2.1. Byggherren kan godkjenne beløpet.',
    },
    {
      verdi: 'enhetspriser' as const,
      tekst: 'Enhetspriser',
      forklaring:
        'Oppgjør etter utførte mengder med kontraktens eller justerte enhetspriser (punkt 34.3). Posten har ikke et krevd beløp.',
    },
    {
      verdi: 'regningsarbeid' as const,
      tekst: 'Regningsarbeid',
      forklaring:
        'Kostnader og påslag etter punkt 30. Skal varsles før arbeidet settes i gang (punkt 34.4). Posten har ikke et krevd beløp.',
    },
  ],
  formnavn: { tilbud: 'Fast sum', enhetspriser: 'Enhetspriser', regningsarbeid: 'Regningsarbeid' },
  beloep: 'Beløpet du krever',
  beloepHjelp: 'Eks. mva.',
  justert: 'Enhetsprisene',
  justeringer: [
    { verdi: false, tekst: 'Kontraktens enhetspriser' },
    { verdi: true, tekst: 'Justerte enhetspriser (punkt 34.3.2)' },
  ],
  anslag: 'Anslag',
  anslagHjelp: 'En opplysning, ikke et tilbud.',
  overslag: 'Kostnadsoverslag',
  overslagKort: 'Overslag',
  overslagHjelp:
    'En opplysning, ikke et tilbud (punkt 30.2). Totalentreprenøren skal varsle byggherren hvis overslaget ser ut til å bli overskredet.',
  pns: 'PNS',
  pnsHjelp: 'Byggherren kan velge en annen PNS-kode i endringsordren.',
  /**
   * Varselet heter etter hva det gjelder (språkfila, «Navnet på et varsel»). Et navn som ender
   * med en leddsetning, får komma foran verbet. Uten valg er det stedet som ikke er valgt.
   */
  varsellinje: (hjemmel: string, tekst: string) => {
    const navn =
      VEDERLAGSVARSLENES_NAVN[hjemmel as keyof typeof VEDERLAGSVARSLENES_NAVN] ??
      `Varsel etter ${punkt(hjemmel)}`;
    if (tekst === IKKE_VALGT.toLowerCase()) return `${navn}: ${tekst}`;
    const komma = navn.endsWith('settes i gang') ? ',' : '';
    return `${navn}${komma} ${tekst.startsWith('gis ') ? '' : 'er '}${tekst}`;
  },
  tilVarslene: 'Se «Varslene»',
  ferdig: 'Ferdig',
  endre: 'Endre',
  endrePost: (post: string) => `Endre ${post}`,
  fjernNy: 'Fjern posten',
  trekk: (post: string) => `Trekk ${post}`,
  trekkes: 'Trekkes',
  trekket: (post: string) => `Kravet i ${post} trekkes i dette brevet. Du kan angre før du sender.`,
  angre: 'Angre',
  angreTrekk: (post: string) => `Angre trekket av ${post}`,
  utenBeloep: 'Uten beløp',
  anslaatt: (b: string) => `anslag ${b}`,
  overslaget: (b: string) => `overslag ${b}`,
  justerte: 'justerte',
  endretFra: (brev: Brevref, foer: string, naa: string) =>
    `Endret fra ${brevref(brev)}: ${foer} → ${naa}`,
  ny: 'Ny post i dette brevet',
  sumFaste: 'Sum faste beløp i kravpostene',
  leggTil: 'Legg til kravpost',
  taMedIgjen: (post: string, beskrivelse: string) => `Ta med igjen ${post} ${beskrivelse}`,
  // OV-U118 og OV-U119: et krav lagt til, sendt før det siste kravet i saken.
  eldre: (forrige: Brevref | null, sendt: string) =>
    forrige
      ? `Kravpostene er hentet fra ${brevref(forrige)}, det siste kravet sendt før ${dato(sendt)}. Trekk en kravpost bare når dokumentet du legger til, sier at den er trukket.`
      : `Ingen krav var sendt før ${dato(sendt)}, så kravet har ingen kravposter å ta med eller trekke.`,
  sammeKravpost: 'Er dette en kravpost i et annet krav i saken?',
  sammeKravpostHjelp: 'Da får den samme betegnelse, og byggherren ser at det er samme kravpost.',
  sammeNy: 'Nei, en ny kravpost',
  sammeSom: (post: string, beskrivelse: string) => `Ja, ${post} · ${beskrivelse}`,
  // 2. Den særskilte vederlagsjusteringen (OV-U89, OV-U106, OV-U115 punkt 3).
  saerskilt: 'Særskilt vederlagsjustering',
  saerskiltKort: 'Særskilt',
  saerskiltHjemmel: ['34.1.3 annet ledd'],
  saerskiltIntro:
    'Økte utgifter på grunn av nedsatt produktivitet eller forstyrrelser på annet arbeid.',
  leggTilSaerskilt: 'Legg til særskilt vederlagsjustering',
  fjernSaerskilt: 'Fjern den særskilte vederlagsjusteringen',
  trekkSaerskilt: 'Trekk den særskilte vederlagsjusteringen',
  saerskiltEneste:
    'Den særskilte vederlagsjusteringen er den eneste posten i kravet. Du trekker kravet på siden for vederlagsjusteringen hvis du ikke lenger vil kreve den særskilte.',
  // 3. Varslene (prototype v4).
  varslene: 'Varslene',
  varsleneIntro:
    'Varslene kravet trenger ut fra postene over. Et varsel du ikke har gitt før, gis i dette brevet.',
  varselkolonner: ['Punkt', 'Varselet', 'Slik står det i brevet'],
  // OV-U80: et krav lagt til har ingen brevtekst, så varselet står i dokumentet.
  varsleneIntroLagtTil:
    'Varslene kravet trenger ut fra postene over. Et varsel du ikke har gitt før, er gitt i dokumentet du legger til.',
  varselkolonnerLagtTil: ['Punkt', 'Varselet', 'Slik står det i dokumentet'],
  varselnavn: { ...VEDERLAGSVARSLENES_NAVN } as Record<string, string>,
  gjelderHele: 'Gjelder hele kravet',
  gjelderSaerskilt: 'Gjelder den særskilte posten',
  gjelderPost: (post: string) => `Gjelder ${post}`,
  ingenPostViserTil: 'Ingen kravpost viser til det',
  gisIBrevet: 'Gis i dette brevet.',
  // OV-U80, #2699.
  gittIDokumentetLagtTil: 'Gitt i dokumentet du legger til.',
  // Typen som i omtalen etter LV-U45 (arbeidsvalget 1 A 16.11 i #807).
  gittIDokumentet: (type: Korrespondansetype | null, d: string) =>
    `Gitt i ${KORRESPONDANSETYPEN[type ?? 'brev'].bestemt} av ${dato(d)}, som legges ved kravet.`,
  sammeDokument: (d: string) =>
    d ? `Dokumentet av ${dato(d)} legges ved én gang.` : 'Dokumentet legges ved én gang.',
  denSaerskilte: 'den særskilte vederlagsjusteringen',
  gittI: (b: Brevref) => `Gitt i ${brevref(b)}.`,
  gittMedKravet: (b: Brevref) => `Gitt med kravet i ${brevref(b)}.`,
  /** U-3 i BF-51: datoen varselet ble sendt, og om totalentreprenøren har oppgitt den (OV-U5). */
  sendtDato: (sendt: string, oppgitt: boolean) =>
    `Sendt ${dato(sendt)}${oppgitt ? ' (datoen er oppgitt)' : ''}.`,
  dagerEtterKlarOver: (dager: number, d: string) =>
    `${dager} kalenderdager etter at totalentreprenøren ble klar over forholdet ${dato(d)}`,
  utenKravpost: (hjemmel: string) =>
    `Saken har et varsel etter ${punkt(hjemmel)} som ingen kravpost viser til.`,
  seVarselet: (post: string) => `Se på varselet for ${post}`,
  endreVarselet: (post: string) => `Endre varselet for ${post}`,
  gittFoer: (post: string) => `Varselet for ${post} er gitt før`,
  hvorGitt: (post: string) => `Hvor står varselet for ${post}?`,
  varselvalg: {
    kravet: 'I dette brevet',
    saken: 'I et varsel som står i saken',
    dokument: 'I et brev, en e-post eller et referat',
    samme: (post: string) => `Samme dokument som for ${post}`,
  },
  hvilketVarsel: 'Varselet i saken',
  /** U-7 i BF-37: varslene i saken etter samme bestemmelse som ingen kravpost viser til. */
  hvilketAvVarslene: (hjemmel: string, post: string) =>
    `Hvilket ${UBRUKT_VARSEL[hjemmel].spoersmaal} gjelder ${post}?`,
  ubrukteVarsler: (hjemmel: string, antall: number, post: string) =>
    `Saken har ${antall === 1 ? `et ${UBRUKT_VARSEL[hjemmel].ett}` : `${antall} ${UBRUKT_VARSEL[hjemmel].flere}`} som ingen kravpost viser til. Velg det som gjelder arbeidet i ${post}.`,
  /** Oppdragsgiver 26.11 i PR #2461, etter raden «Varselet i kravet» i språkfila. */
  ingenAvDem: (hjemmel: string, antall: number, post: string) =>
    antall === 1
      ? `Nei, varselet ${UBRUKT_VARSEL[hjemmel].i} i ${post} gis i dette brevet.`
      : `Ingen av dem. Varselet ${UBRUKT_VARSEL[hjemmel].i} i ${post} gis i dette brevet.`,
  /** Hva brevet vil si om varselet for posten (U-7 i BF-37, VS-U87 punkt 23). */
  brevetSierKravet: (post: string, antall: number) =>
    `Brevet sier at varselet for ${post} gis i dette brevet. ${antall === 1 ? 'Varselet i saken gjelder' : 'Varslene i saken gjelder'} ikke ${post}.`,
  brevetSierGitt: (post: string, b: Brevref) =>
    `Brevet sier at varselet for ${post} ble gitt i ${brevref(b)}. Gjør byggherren gjeldende i svaret på det varselet at det kom for sent, står det bare mot kravpostene som gjelder varselet.`,
  ikkeValgt: IKKE_VALGT,
  nrIBrevet: (tekst: string, n: number, hjemmel: string) =>
    `${tekst}, varsel ${n} etter ${punkt(hjemmel)} i brevet`,
  manglerValget: 'Velg varselet posten gjelder, eller at varselet gis i dette brevet.',
  /** U-7 i BF-37: varselet i saken med brevet, datoen og arbeidet (VS-U87 punkt 27). */
  varseletMedArbeid: (b: Brevref & { sendt: string | null }, arbeid: string | undefined) =>
    `${b.nummer === null && b.omtale ? b.omtale : brevrefStor(b)}, ${dato(b.sendt ?? b.registrert)}${arbeid ? `: ${arbeid}` : ''}`,
  /** Lenken under «Varslene» i det første kravet (språkfila, «Korrespondanse»). */
  leggTilVarselet: 'Legg til et varsel om vederlagsjustering som er sendt på annen måte',
  ingenVarslerISaken: (hjemmel: string) =>
    `Saken har ikke noe varsel etter ${punkt(hjemmel)}. Legg til dokumentet i stedet.`,
  /** LV-U74. Forbeholdet er for det skjemaet ellers ikke fanger opp (oppdragsgiver 06.12, #1901). */
  forbeholdHjelp: 'Skriv forbehold som ikke står andre steder i skjemaet.',
  /** KA-U90: varselet i brevkontrollen når den nye versjonen har det byggherren godkjente (U-20 i BF-14). */
  sammeBeloep: (svar: Brevref) =>
    `Kravet har samme beløp som byggherren godkjente i ${brevref(svar)}.`,
  sammeDager: (svar: Brevref) =>
    `Kravet har samme antall dager som byggherren godkjente i ${brevref(svar)}.`,
  /** MM-U34 punkt 1: i brevkontrollen for en ny versjon, under «Når du sender» (U-20 i BF-14). */
  virkningNyttBrev: (svar: Brevref) =>
    `Du kan ikke godta svaret i ${brevref(svar)} etter at brevet er sendt. Vil du godta svaret, bruker du «${GODTA}» i stedet.`,
  // Det som mangler, med feltet (MM-U32, språkfila: «<Verb> <feltet>.»).
  mangler: 'Dette mangler før brevet kan lages:',
  iPosten: (post: string, tekst: string) => `${post}: ${tekst}`,
  iSaerskilt: (tekst: string) => `Særskilt vederlagsjustering: ${tekst}`,
  ingenPoster: 'Legg til en kravpost eller den særskilte vederlagsjusteringen.',
  manglerBeskrivelse: 'Beskriv posten.',
  manglerForm: 'Velg oppgjørsformen.',
  manglerBeloep: 'Skriv beløpet.',
  manglerJustert: 'Velg kontraktens eller justerte enhetspriser.',
  merEnnNull: 'Beløpet må være mer enn 0 kr.',
  manglerVarselet: 'Velg varselet i saken.',
  manglerSamme: 'Legg til dokumentet i den andre posten, eller velg et annet svar.',
  // Panelet til høyre (U-15, U-16).
  punktene: BREVSTEG.punktene,
  punkteneHjelp: 'Beløp eks. mva. Oppdateres mens du skriver.',
  antallPoster: (n: number) => (n === 1 ? '1 kravpost' : `${n} kravposter`),
  antallVarsler: (n: number, iBrevet: number, lagtTil = false) =>
    `${n === 1 ? '1 varsel' : `${n} varsler`}${iBrevet ? ` · ${iBrevet} ${lagtTil ? 'gitt i dokumentet' : 'gis i dette brevet'}` : ''}`,
  skrevet: 'Skrevet',
  ikkeSkrevet: 'Ikke skrevet',
  postenIkkeFerdig: 'Ikke ferdig',
  forbeholdPunkt: 'Forbehold',
  fasteBeloep: 'Faste beløp',
  anslagIkkeKrevd: 'Anslag og overslag, ikke krevd',
  fordelingPns: 'Fordeling på PNS',
  pnsRad: (faste: number, anslag: number) => {
    if (!anslag) return kroner(faste);
    const anslaatt = `${kroner(anslag)} anslått`;
    return faste ? `${kroner(faste)} + ${anslaatt}` : anslaatt;
  },
  // U-3: veiledningen etter Del II punkt 184 stopper ikke kravet.
  pnsOver: (pns: string[], grense: number) =>
    `${pns.length === 1 ? `PNS ${pns[0]} har` : `PNS ${pns.join(' og ')} har hver`} over ${kroner(grense)}. Ved fakturering etter endringsordren skal endringen da fordeles på PNS-kodene (Del II punkt 184). Byggherren kan velge en annen PNS-kode i endringsordren.`,
  tilbudet: (poster: string[]) =>
    `Kravet for ${opplistet(poster)} er et tilbud etter punkt 34.2.1. Byggherren kan godkjenne ${poster.length === 1 ? 'beløpet' : 'beløpene'}.`,
  regelen: (poster: string[]) =>
    `${stor(opplistet(poster))} gjøres opp etter en beregningsregel og har ikke et krevd beløp.`,
  trekkesListe: (poster: string[]) => `${stor(opplistet(poster))} trekkes.`,
  // Tidslinja (U-17).
  tidslinjeVarselet: (post: string) => `Varselet for ${post}`,
  oppgisIKravet: 'Oppgis i kravet',
  tidslinjeSendes: 'Kravet sendes',
  naarDuSender: 'I dag når du sender',
  tidslinjeSendt: 'Kravet ble sendt',
  iDokumentetLagtTil: 'I dokumentet du legger til',
  // Brevkontrollen og kvitteringen.
  forrigeKravet: (krav: Brevref) => `Kravet i ${brevref(krav)}`,
  seBrevet: 'Se brevet før sending',
  sendTekst: 'Send til byggherren',
  tilbakeTil: 'utkastet',
  kvittering: 'Brevet er sendt til byggherren.',
  kanIkkeLages: 'Brevet kan ikke lages ennå.',
  forkastTekst: 'Utkastet slettes med kravpostene og forbeholdet. Det kan ikke gjøres om.',
});
