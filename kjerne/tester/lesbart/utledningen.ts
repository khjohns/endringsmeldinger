/**
 * Radene i `LESBART` for området: utledningen (`utledning/`).
 * Klassene og formen står i `klasse.ts`, og testen i `../arkitektur.test.ts`.
 */

import type { Lesbar } from './klasse.ts';

/** Stedene som slår opp et svar etter ID-en i `Utledning.svar`. */
const SVARET_MED_ID = ['utledning/striden.ts:utsagnetStrider', 'kommandoer/nyttelast.ts:aksepten'];

const SPERREN_FOR_VARSELSVARET = 'spor/vederlag/kommando.ts:hindrerSvaretPaaVarselet';
const FOR_KRAVPOSTEN = 'spor/vederlag/utledning.ts:varseletForKravposten';

/** Når bare kravet er trukket. */
const TRUKKET_FOR_SEG = 'utledning/bortfallet.ts:falletVedEgetTrekk';
const INNSIGELSENE = 'utledning/innsigelser.ts';
const TIDLIGERE = `${INNSIGELSENE}:tidligereInnsigelser.vist`;
const GITT_ETTER = `${INNSIGELSENE}:gittEtter`;
const DET_SOM_ER_SAGT = `${INNSIGELSENE}:detSomErSagt`;

/** Stedene som skiller et trekk av kravet i sporet fra et trekk av påberopelsen. */
const FALT_BORT = [
  'utledning/bortfallet.ts:bortfalletISporet',
  'utledning/aksepten.ts:akseptenStrider',
  'utledning/striden.ts:svaretStrider',
];
const BORTFALLET = 'utledning/bortfallet.ts';
const SENDT_ETTER = `${BORTFALLET}:sendtEtter`;

export const UTLEDNINGEN: Lesbar[] = [
  // OV-U144 punkt 4 og VS-U146 punkt 20: trekket eller aksepten noe er falt bort ved, og det som er falt bort.
  [
    'Avslutning',
    'relasjon',
    'utsagn spor',
    [
      BORTFALLET,
      'utledning/utled.ts:utledSporene',
      'utledning/utled.ts:utledSporene.faltFoer',
      TRUKKET_FOR_SEG,
    ],
  ],
  ['Avslutning', 'utsagn', 'art', [BORTFALLET, 'kommandoer/forutsetninger.ts']],
  // OV-U104: rekkefølgen for brevene fra løsningen samme dag er rekkefølgen i journalen.
  ['utledning/bortfallet.ts', 'relasjon', 'sendtEtter', [GITT_ETTER]],
  ['Utledning', 'relasjon', 'elementer.*', [GITT_ETTER, TIDLIGERE]],
  ['utledning/typer.ts:Element', 'relasjon', 'hendelse', [GITT_ETTER, TIDLIGERE]],
  // Et brev kontrolleres mot det som sto da det ble skrevet.
  ['Bortfall', 'relasjon', 'versjon', ['utledning/utled.ts:utledSporene.faltFoer']],
  // OV-U144 punkt 3: kravene som falt bort ved det samme trekket eller den samme aksepten (#3450).
  ['Avslutning', 'relasjon', 'utsagn', ['utledning/utled.ts:utledSporene.iSammeRekke']],
  ['Sporelement', 'relasjon', 'id spor', [BORTFALLET]],
  ['Sporelement', 'utsagn', 'erKrav', [BORTFALLET]],
  // Et nytt krav regnes ikke av det som er falt bort: betegnelsene og fristene brukes ikke på nytt
  // (OV-U119), kategorien står (GR-U40), og bestridelsen er opphevet (EO-U59 regel 6).
  [
    'Utledning',
    'relasjon',
    'bortfalt',
    [
      BORTFALLET,
      'utledning/bestridelsen.ts',
      'utledning/telling.ts:stillingen',
      // VS-U84: kunnskapsdatoen kan oppgis i en avsluttet sak.
      'spor/vederlag/kommando.ts:varseletForKunnskapsdatoen',
    ],
  ],
  // Det er ikke noe å svare på eller godta når kravet er falt bort.
  ['Utledning', 'relasjon', 'bortfall', [...FALT_BORT, TRUKKET_FOR_SEG]],
  ['Utledning.bortfall', 'relasjon', '*', [...FALT_BORT]],
  ['spor/vederlag/kommando.ts:besvarteVederlagskrav', 'relasjon', 'krav svar'],
  // VS-U137 punkt 13: varslene slik saken var da svaret ble sendt.
  ['Utledning', 'relasjon', 'varsleneVedSvaret', [INNSIGELSENE, SPERREN_FOR_VARSELSVARET]],
  ['Utledning.varsleneVedSvaret', 'relasjon', '*', [INNSIGELSENE, SPERREN_FOR_VARSELSVARET]],
  [`${DET_SOM_ER_SAGT}(varsleneVedSvaret)`, 'relasjon', '*'],
  // Aksepten av avslaget på forholdet, uten et sammenfall (HF-U35 punkt 9, KA-U92).
  ['Enighet', 'utsagn', 'aksept', ['spor/forhold/utledning.ts:godtattForholdssvar']],
  ['Sporutledning', 'relasjon', 'sisteSvar', [BORTFALLET]],
  [
    'Sporutledning',
    'relasjon',
    'tidligereVarsler',
    [BORTFALLET, 'utledning/utfylling.ts:fyllSporene'],
  ],
  ['spor/forhold/utledning.ts', 'predikat', 'avslaarForholdet', [BORTFALLET]],
  [`${TRUKKET_FOR_SEG}(bortfall)`, 'relasjon', '*', [TRUKKET_FOR_SEG]],
  [
    'spor/vederlag/kommando.ts',
    'relasjon',
    'varseletForKunnskapsdatoen',
    ['kommandoer/handlinger.ts:kandidater'],
  ],
  ['Dokument', 'relasjon', 'id', [BORTFALLET]],
  ['Krav', 'relasjon', 'dokument', [BORTFALLET]],
  ['Utsagn', 'relasjon', 'dokument', [BORTFALLET]],
  [BORTFALLET, 'relasjon', 'avslutningeneI bortfalletVed', ['utledning/utled.ts']],
  [BORTFALLET, 'relasjon', 'del', ['utledning/utfylling.ts:delSporene']],
  [`${BORTFALLET}:del`, 'relasjon', 'staar bortfalt', ['utledning/utfylling.ts:delSporene']],
  [
    BORTFALLET,
    'relasjon',
    'beggeDelene alleKravene harInnhold varseletMedId varsleneI',
    [
      'kommandoer/handlinger.ts',
      'kommandoer/skriving.ts',
      'spor/frist/kommando.ts',
      'spor/vederlag/kommando.ts',
      'utledning/predikater.ts',
      'utledning/telling.ts:stillingen',
    ],
  ],
  [
    BORTFALLET,
    'predikat',
    'bortfalletISporet kravetErTrukketForSeg paaberopelsenErTrukket',
    [
      'kommandoer/endringsordre.ts:hindrer',
      'kommandoer/forutsetninger.ts',
      // MM-U68: datoen korrigeres ikke etter at påberopelsen er trukket.
      'spor/forhold/kommando.ts:korrigering',
      'utledning/predikater.ts',
      'utledning/telling.ts:stillingen',
    ],
  ],
  [
    'utledning/predikater.ts',
    'predikat',
    'avsluttetAvTe',
    [
      'kommandoer/endringsordre.ts:hindrer',
      // VS-U146 punkt 20.
      'kommandoer/forutsetninger.ts:sperret',
      'utledning/telling.ts:stillingen',
    ],
  ],
  // Utledningen (utled.ts).
  ['Utledning', 'predikat', 'forstaatt spor forholdAvvist frafalt'],
  // EO-U49 punkt 9 og 12, #2999: saken inngår i en sendt endringsordre, lest av henvisningsraden.
  // Sperren leser den, ikke merket (beslutningsdelen i EO-U49, EO-U13). Nøkkeltallene
  // teller ikke saken (MM-U38).
  [
    'Utledning',
    'relasjon',
    'inngaarIEndringsordre',
    [
      'kommandoer/forutsetninger.ts:sperret',
      'utledning/predikater.ts:kanInngaaIEo',
      'utledning/predikater.ts:venterPaaSvar',
      'utledning/predikater.ts:svarIkkeGodtatt',
    ],
  ],
  // EO-U49 punkt 7: saken i begrensningen når saken har to henvisninger til en endringsordre.
  ['InngaarIEndringsordre', 'relasjon', 'sak', ['utledning/utled.ts']],
  // Hvorfor saken ikke er forstått, i meldingen når kjernen ikke forstår det den skriver.
  ['Utledning', 'predikat', 'begrensninger', ['utledning/utled.ts:utledKravOmEndringsordre']],
  // «Avklart» etter GR-U7 brukes bare der vedtakene sier det (MM-U13): vilkåret for
  // enigheten (GR-U7) og at kravene er avgjort (KA-U11, som EO-U5 (opphevet av MM-U34) bygger på).
  [
    'Utledning',
    'predikat',
    'forholdAvklart',
    ['utledning/predikater.ts:enighetensVirkning', 'utledning/predikater.ts:kraveneErAvgjort'],
  ],
  // Hvem som sa hvert element, og hva det er (KA-U20, MM-U43).
  ['Utledning', 'relasjon', 'elementer'],
  ['utledning/typer.ts:Element', 'relasjon', 'art'],
  ['utledning/kontroller.ts:kontrollerHenvisningene(elementer)', 'relasjon', '*'],
  ['spor/frist/utledning.ts:kontrollerSvaretPaaForesporselen(elementer)', 'relasjon', '*'],
  // MM-U43 punkt 6: stridene ett dokument har med journalen før det.
  ['Sporutledning', 'predikat', 'krav svar gjeldendeKrav gjeldendeSvar enighet varsler'],
  // § 33.6.2 (VS-U17, VS-U19, VS-U27): hver forespørsel og kravet eller begrunnelsen som
  // svarte, utledet av rekkefølgen i journalen, og hvordan fristkravene står til den.
  ['Sporutledning', 'relasjon', 'foresporsler'],
  // VS-U48, VS-U52: varslene etter § 34.3.3 og § 34.4, utledet av utsagnene i journalen.
  ['Sporutledning', 'relasjon', 'kravpostvarsler'],
  // VS-U79: svarene på varslene etter § 34.3.3 og § 34.4, utledet av utsagnene i journalen.
  ['Sporutledning', 'relasjon', 'svarPaaVarsler'],
  // OV-U109: kravet sendt før forespørselen, utledet av datoene.
  ['ForesporselOgSvar', 'relasjon', 'foresporsel svar medKrav'],
  ['Foresporselsrelasjon', 'relasjon', 'art gjelder'],
  ['spor/frist/frysing.ts', 'relasjon', 'svarPaaForesporsler foresporselsrelasjon erUbesvart'],
  ['spor/frist/utledning.ts', 'relasjon', 'foresporselForFristsvar foresporselenKravetSvarerPaa'],
  [
    'Utledning',
    'utsagn',
    'journal',
    [
      'utledning/dagene.ts:datoenDetBleSendt',
      'utledning/varslene.ts:varsleneOgsaaEtter3412',
      // GR-U8, OV-U98: aksepten av et svar som ikke lenger er gjeldende, er alt godtatt.
      'utledning/aksepten.ts:akseptenStrider',
      'spor/frist/utledning.ts:fristkravErFremmet',
      SENDT_ETTER,
    ],
  ],
  // VS-U79: om svaret gjelder et varsel, og om det står alene.
  ['utledning/utled.ts:erSvarPaaVarselet(elementer)', 'relasjon', '*'],
  // VS-U96 punkt 38 og 39: svaret gjelder bare varselet i kravversjonen.
  ['Svar', 'utsagn', 'bareVarselet'],
  ['utledning/kontroller.ts:kontrollerSvarkjedene', 'relasjon', 'gjelder svarene'],
  // VS-U19: om TE har krevd dager i saken, kontrollert likt i kommandoene og utledningen.
  ['spor/frist/utledning.ts', 'predikat', 'fristkravErFremmet', ['spor/frist/kommando.ts']],
  // VS-U95: om svaret kan gjøre gjeldende at begrunnelsen etter § 33.6.2 annet ledd b ikke er et svar.
  [
    'spor/frist/utledning.ts',
    'predikat',
    'begrunnelsenKanAvvisesSomSvar',
    ['spor/frist/kommando.ts'],
  ],
  // KA-U76, KA-U79: versjonsregelen for fristene i kravet, og hvilken frist i kontrakten som har
  // stått med hvilken `id`.
  ['spor/frist/utledning.ts', 'predikat', 'stridenIFristene', ['spor/frist/kommando.ts']],
  [
    'spor/frist/utledning.ts',
    'relasjon',
    'fristeneISporet fristnoekkel',
    ['spor/frist/kommando.ts', 'spor/frist/tekst.ts'],
  ],
  ['spor/frist/utledning.ts:fristeneISporet', 'relasjon', 'forrige sist eier'],
  ['spor/frist/utledning.ts:stridenIFristene', 'kommando', 'frister trekker'],
  // #2763 4b: grunnen og fristen som står to ganger, så skjemaet kan markere raden.
  [
    'spor/frist/utledning.ts:stridenIFristene',
    'predikat',
    'grunn toGanger',
    ['spor/frist/utledning.ts:fristeneStrider', 'spor/frist/kommando.ts:fristeneIKravetStrider'],
  ],
  ['Fristinndata', 'kommando', 'id frist_id nummer navn', ['spor/frist/utledning.ts']],
  ['spor/frist/kommando.ts:fristeneSomLagres(innhold)', 'kommando', 'frister'],
  ['spor/frist/kommando.ts:fristeneSomLagres(p)', 'kommando', 'id frist_id dager'],
  ['spor/frist/kommando.ts:fristerIkkeRegistrert', 'kommando', 'frist_id'],
  // VS-U20, OV-U5, HF-U1, VS-U86 punkt 6: varselet en påberopelse i et nytt svar gjelder
  // (#496, #766).
  [
    'utledning/varslene.ts',
    'relasjon',
    'varseletForNyttSvar',
    ['spor/frist/kommando.ts', 'spor/vederlag/kommando.ts'],
  ],
  [
    'utledning/innsigelser.ts',
    'predikat',
    'varseletGjelderOgsaa3412',
    [
      'spor/vederlag/kommando.ts:feilIVurderingenePaaVarselet',
      'spor/vederlag/kommando.ts:feilIVurderingeneBarePaaVarselet',
      'kommandoer/lag.ts:stiltePaaVarselet',
      'kommandoer/lag.ts:lagForSvaretBarePaaVarslene',
    ],
  ],
  // #1824: varselet etter § 34.1.2 og § 34.1.3 før brevet, som vederlagskravet viser til.
  // VS-U85: det egne utsagnet om kunnskapsdatoen viser til det første varselet etter § 34.1.3.
  [
    'utledning/varslene.ts',
    'relasjon',
    'varseletFoerBrevet',
    [
      'kommandoer/skriving.ts:brevtekstFor',
      'spor/vederlag/kommando.ts:varseletForKunnskapsdatoen',
      // VS-U100.
      'utledning/innsigelser.ts:varseletGjelderOgsaa3412',
      // #1600: varselet innsigelsen etter § 32.2 står mot i et nytt svar.
      `${INNSIGELSENE}:varsleneSvaretGjelder.foerste`,
      'spor/vederlag/kommando.ts:kravetErDetFoersteVarselet',
      // VS-U96 punkt 38: varselet etter § 33.4 når kravet selv er varselet.
      'spor/frist/kommando.ts:fristvarseletIKravet',
    ],
  ],
  // VS-U60, VS-U66: kravet som er det første varselet, ved siden av et eget varsel.
  [
    'utledning/varslene.ts',
    'relasjon',
    'kravSomVarsler',
    [
      // OV-U135: et krav som har gitt det særskilte varselet, sperrer et nytt fra løsningen.
      'kommandoer/forutsetninger.ts:forutsetninger',
      'utledning/kontroller.ts',
    ],
  ],
  // VS-U38, OV-U102: påberopelsen som ble sendt først, som utledningen leser den.
  ['utledning/varslene.ts', 'relasjon', 'varseletFoerSvaret', ['utledning/kontroller.ts']],
  [
    'spor/vederlag/utledning.ts',
    'relasjon',
    'varseletForKravposten',
    ['spor/vederlag/kommando.ts'],
  ],
  ['utledning/utfylling.ts:settSubsidiaer(svar)', 'relasjon', '*'],
  ['spor/forhold/utledning.ts:forholdssvaretsVirkning(svar)', 'relasjon', '*'],
  // MM-U17, MM-U50: om svaret er registrert korrespondanse, for visningen.
  // Svaret med ID-en, også et svar utenfor rekken (OV-U103): det en aksept gjelder.
  ['Utledning', 'relasjon', 'svar', SVARET_MED_ID],
  ['Utledning.svar', 'relasjon', '*', SVARET_MED_ID],
  ['Svarberegning', 'relasjon', 'svar'],
  ['Enighet', 'predikat', 'grunnlag'],
  ['Enighetsgrunnlag', 'predikat', 'vilkaar'],
  ['utledning/utled.ts', 'predikat', 'utledKravOmEndringsordre', ['sakstyper/register.ts']],
  ['utledning/utled.ts', 'predikat', 'ikkeForstaatt', ['sakstyper/register.ts']],
  // #2997: registeret velger reglene etter sakstypen i saken.
  ['sakstyper/register.ts', 'predikat', 'utled utledJournal'],
  ['Sakstypemodul', 'predikat', 'utled', ['sakstyper/register.ts']],
  ['Domenehendelse', 'utsagn', 'sakstype', ['sakstyper/register.ts']],
  ['utledning/predikater.ts', 'relasjon', 'paaberopelseFor'],
  // OV-U89 punkt 13: svaret på varselet etter § 34.1.2 der saken gjelder en endring (#2464).
  [
    'Utledning',
    'predikat',
    'paaberopelserUtenVarsel3412',
    ['utledning/gjeldende.ts:varselEtter3412KrevesIkke'],
  ],
  [
    'utledning/gjeldende.ts',
    'predikat',
    'varselEtter3412KrevesIkke',
    [
      'spor/vederlag/kommando.ts:hindrerSvaretPaaVarselet',
      'utledning/innsigelser.ts:varseletGjelderOgsaa3412',
      'utledning/varslene.ts',
    ],
  ],
  ['utledning/predikater.ts:paaberopelseFor', 'relasjon', 'paaberopelse'],
  // Plassen hvert element har i journalen: dokumentet og saksversjonen (4.2 i designnotatet).
  ['utledning/utled.ts:utledSporene', 'relasjon', 'hendelse versjon'],
  ['utledning/utled.ts:utledSporene.plasser', 'relasjon', 'id versjon'],
  ['utledning/utled.ts:utledSporene.registrer', 'relasjon', 'id'],
  // VS-U114: varslene et krav kan vise til, sendt samme dag eller før det.
  ['Kravpostvarselet', 'relasjon', 'art varsel', [FOR_KRAVPOSTEN]],
  // VS-U87 punkt 22 og 23: om kravet ellers ville vært varselet for kravposten.
  [
    'spor/vederlag/utledning.ts',
    'relasjon',
    'kravetVilleVaertVarselet',
    ['spor/vederlag/kommando.ts:varselvalgetMangler'],
  ],
  // VS-U137: det byggherren har sagt om et varsel, varselet og det fristen for det regnes fra.
  ['Varselet', 'relasjon', 'hjemmel', [INNSIGELSENE]],
  ['Varselet', 'relasjon', 'post varsel', [INNSIGELSENE, SPERREN_FOR_VARSELSVARET]],
  ['VarseletVedSvaret', 'relasjon', 'sendt', [INNSIGELSENE]],
  ['VarseletOgFristen', 'relasjon', 'fristenFra', [INNSIGELSENE]],
  ['Uttalelsen', 'relasjon', 'sier foerst mot sist', [INNSIGELSENE]],
  ['SvaretIRekken', 'relasjon', 'nr', [INNSIGELSENE]],
  ['Vurderingen', 'predikat', 'utfall innsigelsen', [INNSIGELSENE]],
  ['TidligereInnsigelse', 'predikat', 'utfall', [INNSIGELSENE]],
  ['SvaretFoer', 'relasjon', 's'],
  ['SvaretFoer', 'relasjon', 'dag', [INNSIGELSENE]],
  [`${INNSIGELSENE}:innsigelsen`, 'relasjon', 'gjelder hjemmel'],
  [`${INNSIGELSENE}:lest`, 'relasjon', 'sagt varslene gjelder vurdert'],
  [`${INNSIGELSENE}:standpunkteneTilVarslene(?)`, 'relasjon', 'v'],
  [
    'spor/vederlag/utledning.ts',
    'relasjon',
    'varsleneForKravpostene',
    [INNSIGELSENE, 'utledning/utled.ts'],
  ],
  ['spor/vederlag/utledning.ts:varsleneForKravpostene', 'relasjon', 'post varsel'],
  // Dokumentet varselet står i, for datoen det ble sendt.
  [
    'utledning/typer.ts:Element',
    'relasjon',
    'hendelse',
    ['utledning/utled.ts:utledSporene.varsleneISvaret'],
  ],
  // #1877: lesere i modulene utled.ts ble delt i. De leste i samme modul før delingen.
  ['utledning/aksepten.ts', 'predikat', 'kontrollerAksepter', ['utledning/utled.ts']],
  ['utledning/gjeldende.ts', 'relasjon', 'sisteSvaret', ['utledning/utfylling.ts']],
  // KA-U92: svaret TE kan godta, og avslaget på forholdet TE har godtatt etter en ny versjon.
  [
    'Sporutledning',
    'relasjon',
    'sisteSvar',
    [
      'utledning/utfylling.ts',
      'utledning/gjeldende.ts:svaretSomKanGodtas',
      'spor/forhold/utledning.ts:godtattForholdssvar',
      'spor/forhold/utledning.ts:forholdssvaretsVirkning',
    ],
  ],
  ['Sporutledning', 'relasjon', 'enigheterOmEldreSvar', ['utledning/aksepten.ts:enighetenOm']],
  ['Enighetsgrunnlag', 'relasjon', 'svar', ['utledning/aksepten.ts:enighetenOm']],
  [
    'spor/forhold/utledning.ts',
    'predikat',
    'avslaarForholdet',
    ['utledning/gjeldende.ts:svaretSomKanGodtas'],
  ],
  [
    'utledning/aksepten.ts',
    'predikat',
    'enighetenOm',
    [
      'utledning/predikater.ts:svarIkkeGodtatt',
      'kommandoer/forutsetninger.ts:forutsetninger',
      'spor/forhold/utledning.ts:godtattForholdssvar',
    ],
  ],
  [
    'utledning/gjeldende.ts',
    'predikat',
    'svaretSomKanGodtas',
    [
      'utledning/predikater.ts:svarIkkeGodtatt',
      'kommandoer/forutsetninger.ts:forutsetninger',
      'kommandoer/nyttelast.ts:aksepten',
    ],
  ],
  ['utledning/kontroller.ts', 'predikat', 'kontrollerHenvisningene', ['utledning/utled.ts']],
  ['utledning/kontroller.ts', 'predikat', 'kontrollerHenvisningeneTilSvar', ['utledning/utled.ts']],
  [
    'utledning/kontroller.ts',
    'predikat',
    'kontrollerI',
    ['utledning/predikater.ts', 'utledning/utfylling.ts', 'utledning/utled.ts'],
  ],
  ['utledning/kontroller.ts', 'predikat', 'kontrollerKravkjedene', ['utledning/utled.ts']],
  ['utledning/kontroller.ts', 'predikat', 'kontrollerSvarene', ['utledning/utled.ts']],
  ['utledning/kontroller.ts', 'predikat', 'kontrollerSvarkjedene', ['utledning/utled.ts']],
  ['utledning/kontroller.ts', 'predikat', 'kontrollerTrekk', ['utledning/utled.ts']],
  ['utledning/kontroller.ts', 'predikat', 'kontrollerVarslene', ['utledning/utled.ts']],
  ['utledning/utfylling.ts', 'relasjon', 'delSporene', ['utledning/utled.ts']],
  ['utledning/utfylling.ts:delSporene', 'relasjon', 'staar bortfalt', ['utledning/utled.ts']],
  ['utledning/utfylling.ts', 'predikat', 'settDatoopplysningene', ['utledning/utled.ts']],
  ['utledning/utfylling.ts', 'predikat', 'settEnighetene', ['utledning/utled.ts']],
  ['utledning/utfylling.ts', 'predikat', 'settForholdssvarene', ['utledning/utled.ts']],
  ['utledning/utfylling.ts', 'predikat', 'settKunnskapsdatoene', ['utledning/utled.ts']],
  ['utledning/utfylling.ts', 'predikat', 'settSubsidiaer', ['utledning/utled.ts']],
  ['utledning/utfylling.ts', 'predikat', 'svarberegninger', ['utledning/utled.ts']],
  // #2999 del 1b: utledningen av EO-saken bak registeret.
  ['utledning/endringsordre.ts', 'predikat', 'utledEndringsordre', ['sakstyper/register.ts']],
  ['utledning/utled.ts', 'predikat', 'ikkeForstaatt', ['utledning/endringsordre.ts']],
  ['Domenehendelse', 'utsagn', 'sakstype', ['utledning/endringsordre.ts:grunnen']],
  ['typer.ts', 'skjema', 'ENDRINGSORDRE', ['utledning/endringsordre.ts']],
  // EO-U49 punkt 19 og EO-U22: forholdet er en endring etter kategorien i påberopelsen.
  [
    'spor/forhold/format.ts',
    'utsagn',
    'innholdIForholdet',
    ['spor/forhold/utledning.ts:forholdetErEnEndring'],
  ],
  // #3175: bestridelsen av utsagn i en endringsordre, erstatningen og telleregelen.
  ['Bestridelsen', 'utsagn', 'utsagn', ['utledning/bestridelsen.ts']],
  ['Differansen', 'predikat', 'beloep', ['utledning/telling.ts:summene']],
  ['Differansen.kravposter', 'relasjon', 'gjelder', ['utledning/telling.ts:krevdFor']],
  [
    'EndringsordrenITellingen.postene',
    'predikat',
    'fradragUtenBeloep utenBeloep',
    ['utledning/telling.ts'],
  ],
  ['EndringsordrenITellingen.postene', 'predikat', 'medBeloep', ['utledning/telling.ts:summene']],
  [
    'KoenITellingen',
    'predikat',
    'bestridelse frist kravposterUtenBeloep telles vederlag',
    ['utledning/telling.ts:summene'],
  ],
  [
    'KoenITellingen.bestridelse',
    'predikat',
    'differansene fristkrav',
    ['utledning/telling.ts:summene'],
  ],
  [
    'utledning/telling.ts:tilleggeneIEndringsordren',
    'predikat',
    'erstattet nye',
    ['utledning/telling.ts'],
  ],
  // EO-U61: det KOE-ene bestred før endringsordren gjorde det opp.
  ['InngaarIEndringsordre', 'relasjon', 'sak', ['utledning/telling.ts:bestridelseneGjortOpp']],
  [
    'utledning/endringsordre.ts',
    'predikat',
    'gjeldendeKravene',
    ['utledning/telling.ts:bestridelseneGjortOpp'],
  ],
  ['Kravet', 'relasjon', 'gjelder', ['utledning/telling.ts:bestridelseneGjortOpp']],
  ['utledning/predikater.ts', 'predikat', 'enighetensVirkning', ['utledning/telling.ts']],
  // EO-U49 punkt 69: kravene og kravpostene endringsordren tar stilling til.
  ['KrevdPost', 'predikat', 'krevd post', ['utledning/telling.ts']],
  ['BestridtUtsagn', 'frosset', 'id spor', ['utledning/bestridelsen.ts']],
  ['BestridtUtsagn', 'frosset', 'id spor', ['utledning/telling.ts']],
  ['Domenehendelse', 'brevtekst', 'henvisning', ['utledning/endringsordre.ts']],
  ['Domenehendelse', 'brevtekst', 'sakstype', ['utledning/telling.ts']],
  [
    'EndringsordrenITellingen',
    'predikat',
    'girFristforlengelse overslagene postene telles',
    ['utledning/telling.ts'],
  ],
  ['Endringsordrepost', 'utsagn', 'beloep frister id overslag spor', ['utledning/telling.ts']],
  ['FasteBeloep', 'utsagn', 'sum utenFastBeloep', ['utledning/telling.ts']],
  ['Henvisning', 'relasjon', 'art fraSak utsagn', ['utledning/endringsordre.ts']],
  ['Postfrist', 'utsagn', 'dager', ['utledning/telling.ts']],
  ['SakITellingen', 'predikat', 'lest sakId u', ['utledning/telling.ts']],
  [
    'Utledning',
    'utsagn',
    'bestridelsen forholdAvklart inngaarIEndringsordre',
    ['utledning/bestridelsen.ts'],
  ],
  ['Utledning', 'utsagn', 'inngaarIEndringsordre', ['utledning/telling.ts']],
  ['Utsagn', 'utsagn', 'endringsordre utsagn', ['utledning/utled.ts']],
  ['Vederlagsinnhold', 'utsagn', 'kravposter saerskilt', ['utledning/bestridelsen.ts']],
  ['Vederlagsinnhold.saerskilt', 'utsagn', 'produktivitet', ['utledning/bestridelsen.ts']],
  [
    'spor/vederlag/format.ts',
    'utsagn',
    'innholdIVederlaget vederlagskravetErAvslaatt',
    ['utledning/bestridelsen.ts'],
  ],
  [
    'spor/vederlag/format.ts',
    'utsagn',
    'fasteBeloepIKravet krevdIVederlaget',
    ['utledning/telling.ts'],
  ],
  ['typer.ts', 'skjema', 'ENDRINGSORDRE', ['utledning/telling.ts']],
  [
    'utledning/bestridelsen.ts',
    'predikat',
    'gjortOpp godtattAvslaatt kraveneSomStaar virksommeBestridelser',
    ['utledning/telling.ts'],
  ],
  [
    'utledning/endringsordre.ts',
    'predikat',
    'endringsordrebrevet gjeldendeKravene utsagneneIEndringsordren',
    ['utledning/telling.ts'],
  ],
  // EO-U49 punkt 21: navnet på posten er nummeret i sporet.
  ['Endringsordrepost', 'utsagn', 'spor', ['utledning/endringsordre.ts:postensNavn']],
  [
    'frosset/ordlyd.ts',
    'brevtekst',
    'ENDRINGSORDRENS_ORD',
    ['utledning/endringsordre.ts:postensNavn'],
  ],
  ['ENDRINGSORDRENS_ORD', 'brevtekst', 'poster', ['utledning/endringsordre.ts:postensNavn']],
  ['utledning/telling.ts:oere', 'utsagn', 'beloep', ['utledning/telling.ts']],
  ['utledning/telling.ts:telling', 'predikat', 'sak utsagn', ['utledning/telling.ts']],
  ['IGruppenForTillegget', 'utsagn', 'beloep justert oppgjoersform spor', ['utledning/telling.ts']],
  // #3280: oppgjøret av det som er bestridt (EO-U72–EO-U75).
  ['Bestridelsen', 'utsagn', 'utsagn', ['utledning/endringsordre.ts']],
  ['BestridtUtsagn', 'frosset', 'id', ['utledning/endringsordre.ts']],
  ['Kravpost', 'relasjon', 'bestrider', ['utledning/endringsordre.ts']],
  ['Utledning', 'utsagn', 'bestridelsen', ['utledning/endringsordre.ts']],
  ['utledning/oppgjoeret.ts', 'predikat', 'bestridtAvKravet', ['utledning/endringsordre.ts']],
  ['BestridtUtsagn', 'frosset', 'id saerskilt spor staar', ['utledning/oppgjoeret.ts']],
  ['Dagene', 'predikat', 'blir forskjellen', ['utledning/oppgjoeret.ts']],
  ['Endringsordrepost', 'utsagn', 'beloep frister spor', ['utledning/oppgjoeret.ts']],
  ['Postfrist', 'utsagn', 'dager', ['utledning/oppgjoeret.ts']],
  ['StaaendePost', 'frosset', 'id', ['utledning/oppgjoeret.ts']],
  ['spor/frist/utledning.ts', 'predikat', 'fristnoekkel', ['utledning/oppgjoeret.ts']],
  [
    'utledning/oppgjoeret.ts:dageneMotDetSomStaar(?)',
    'predikat',
    'frist',
    ['utledning/oppgjoeret.ts'],
  ],
  [
    'utledning/oppgjoeret.ts:erFradrag',
    'utsagn',
    'beloep fradrag spor',
    ['utledning/oppgjoeret.ts'],
  ],
  ['BestridtMedKravene', 'relasjon', 'b kravene', ['utledning/telling.ts']],
  ['Endringsordrepost', 'relasjon', 'erstatter gjelder', ['utledning/telling.ts']],
  ['Kravet', 'relasjon', 'gjelder', ['utledning/telling.ts']],
  [
    'utledning/oppgjoeret.ts',
    'predikat',
    'erFradrag gruppen kravetMotDetSomStaar somStaar summenAv',
    ['utledning/telling.ts'],
  ],
  [
    'utledning/oppgjoeret.ts:Oppgjoeret',
    'predikat',
    'blir foer forskjellen',
    ['utledning/telling.ts'],
  ],
  ['KravetOmPosten', 'predikat', 'krav staar', ['utledning/oppgjoeret.ts']],
  [
    'utledning/oppgjoeret.ts:Oppgjoeret',
    'predikat',
    'blir foer forskjellen',
    ['utledning/oppgjoeret.ts'],
  ],
  ['Endringsordrepost', 'relasjon', 'erstatter', ['utledning/endringsordre.ts']],
  ['BeloepIPosten', 'utsagn', 'beloep bestrider saerskilt', ['utledning/oppgjoeret.ts']],
  ['BeloepIPosten', 'utsagn', 'beloep gjelder saerskilt', ['utledning/telling.ts']],
  ['Sporutledning', 'predikat', 'enigheterOmEldreSvar', ['utledning/bestridelsen.ts']],
  ['Enighetsgrunnlag', 'relasjon', 'svar', ['utledning/bestridelsen.ts']],
  [
    'utledning/oppgjoeret.ts',
    'predikat',
    'avslaattOmFristen gruppen',
    ['utledning/bestridelsen.ts'],
  ],
  ['spor/frist/format.ts', 'frosset svar', 'dagsvarene', ['utledning/bestridelsen.ts']],
  [
    'utledning/endringsordre.ts',
    'predikat',
    'gjeldendeKravene kraveneIVersjonen',
    ['utledning/bestridelsen.ts'],
  ],
  ['Kravet', 'relasjon', 'bestrider', ['utledning/bestridelsen.ts']],
  ['spor/vederlag/format.ts', 'utsagn', 'innholdIVederlaget', ['utledning/endringsordre.ts']],
  ['Vederlagsinnhold', 'utsagn', 'kravposter saerskilt', ['utledning/endringsordre.ts']],
  ['Vederlagsinnhold.saerskilt', 'utsagn', 'produktivitet', ['utledning/endringsordre.ts']],
  ['Dagsvaret', 'frosset svar', 'avslaatt', ['utledning/oppgjoeret.ts']],
  [
    'utledning/oppgjoeret.ts:dageneEtterSvaret(?)',
    'predikat',
    'frist',
    ['utledning/oppgjoeret.ts'],
  ],
  ['StaaendePost', 'frosset', 'id', ['utledning/telling.ts']],
  ['Differansen.kravposter', 'relasjon', 'gjelder', ['utledning/telling.ts']],
  [
    'utledning/bestridelsen.ts:avslagetErGodtatt',
    'predikat',
    'e mot svaret versjonen',
    ['utledning/bestridelsen.ts'],
  ],
  // MM-U43 punkt 6: om brevet strider mot journalen før det.
  ['utledning/striden.ts', 'predikat', 'kanStride strid', ['utledning/utled.ts:utledBrevene']],
  ['utledning/kontroller.ts', 'predikat', 'kontrollerI', ['utledning/striden.ts:kravetStrider']],
  ['Sporskontroller', 'predikat', 'kravet', ['utledning/striden.ts:kravetStrider']],
  ['Utledning', 'relasjon', 'bortfalt', ['utledning/striden.ts:kravetStrider']],
  ['Utledning', 'relasjon', 'inngaarIEndringsordre', ['utledning/striden.ts:sperret']],
  [
    'utledning/aksepten.ts',
    'predikat',
    'akseptenStrider',
    ['utledning/striden.ts:utsagnetStrider'],
  ],
  // MM-U43: grunnene til at saken ikke er forstått. Kjernen må forstå raden den selv skriver.
  [
    'Utledning',
    'predikat',
    'begrensninger',
    ['kommandoer/skriving.ts:kontrollerAtRadenForstaas', 'utledning/utled.ts:utledBrevene'],
  ],
  [
    'Utledning.begrensninger',
    'predikat',
    'hendelse grunn',
    ['kommandoer/skriving.ts:kontrollerAtRadenForstaas'],
  ],
  // OV-U144, VS-U146 punkt 12 og 20 og V1: det som falt bort med trekket, avslaget eller innsigelsen.
  [
    'utledning/bortfallet.ts',
    'predikat',
    'utfalletIForholdet',
    ['kommandoer/skriving.ts:iForholdet'],
  ],
  [
    'utledning/bortfallet.ts',
    'predikat',
    'kravetFaltMedInnsigelsen',
    ['utledning/telling.ts:stillingen'],
  ],
  [
    'utledning/bortfallet.ts:utfalletIForholdet',
    'relasjon',
    'art gjelder',
    ['utledning/bortfallet.ts:utfalletIForholdet'],
  ],
  [
    'utledning/bortfallet.ts',
    'relasjon',
    'beggeDelene',
    ['utledning/gjeldende.ts:svaretPaaForholdet'],
  ],
  [
    'spor/forhold/frysing.ts',
    'frosset',
    'preklusjonPaaberopt',
    ['utledning/bortfallet.ts:akseptenIForholdet'],
  ],
  ['Avslutning', 'relasjon', 'art spor', ['spor/forhold/utledning.ts:varseletForForholdssvaret']],
  // OV-U115, VS-U88: kravpostene og fristene i kravene som er falt bort. Et nytt krav kan ikke bruke ID-ene til noe annet.
  [
    'Utledning',
    'relasjon',
    'bortfalt',
    ['spor/frist/kommando.ts:fristeneIKravetStrider', 'spor/vederlag/kommando.ts:kravpostsperre'],
  ],
  // LV-U85 (OV-U32): byggherrens siste svar på påberopelsen, som et svar på vederlag eller frist regnes med.
  [
    'utledning/gjeldende.ts',
    'relasjon',
    'svaretPaaForholdet',
    ['kommandoer/skriving.ts:frysSvarene', 'kommandoer/utkastlag.ts:lageneIUtkastet'],
  ],
  [
    'utledning/gjeldende.ts',
    'relasjon',
    'ikkeErstattet',
    ['utledning/utfylling.ts:settForholdssvarene'],
  ],
  // VS-U146 punkt 12 og 13, VS-U166: innsigelsen svaret gjentar eller frafaller, lest av svarene før det.
  [
    'utledning/innsigelser.ts',
    'predikat',
    'innsigelseneFoer',
    ['utledning/oversettelsen.ts:frafallerInnsigelsen'],
  ],
  [
    'utledning/innsigelser.ts:detSomErSagt',
    'relasjon',
    's',
    ['utledning/innsigelser.ts:detSomErSagt'],
  ],
  ['spor/forhold/format.ts', 'relasjon', 'standpunktId', ['utledning/oversettelsen.ts:oversatt']],
  // VS-U146 punkt 11: varslene påberopelsen bygde på da hvert svar ble sendt.
  ['utledning/utled.ts:utledSporene(svar)', 'relasjon', '*', ['utledning/utled.ts:utledSporene']],
  // VS-U88 punkt 3: svaret på forespørselen om fristkravet, mot kravene i saken.
  ['Saksutsagn', 'utsagn', 'alleKrav', ['spor/frist/utledning.ts']],
  // VS-U146 (VS-U86): kunnskapsdatoen og varselet kravposten bygger på.
  [
    'spor/vederlag/utledning.ts',
    'utsagn',
    'sisteKunnskapsdato',
    ['utledning/utfylling.ts:settKunnskapsdatoene'],
  ],
  [
    'spor/vederlag/utledning.ts:varseletForKravposten(kravpostvarsleneIKravet(u, x))',
    'relasjon',
    '*',
    ['spor/vederlag/utledning.ts:varseletForKravposten'],
  ],
  // GR-U46: svaret som ga endringsordren i saken, lest av de frosne svarene.
  [
    'spor/forhold/frysing.ts',
    'frosset',
    'godkjennerEndringen',
    ['frosset/frysing.ts:svaretBlirEndringsordre', 'spor/forhold/tekst.ts'],
  ],
  [
    'spor/forhold/frysing.ts',
    'frosset',
    'endringsordrenI',
    ['spor/forhold/tekst.ts', 'spor/forhold/utledning.ts:forholdssvaretsVirkning'],
  ],
  // OV-U150 punkt 1: brevene i journalen og dagen hvert av dem ble sendt. Dokumentene er ikke med.
  [
    'Utledning',
    'relasjon',
    'journal',
    [
      'kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes',
      'spor/forhold/utledning.ts:brevene',
      'spor/forhold/utledning.ts:varseletIBrevet',
      'spor/forhold/utledning.ts:varsleneEtterDato',
      'utledning/innsigelser.ts:detSomErSagt',
      'utledning/innsigelser.ts:gittEtter',
      'utledning/utled.ts:utledKravOmEndringsordre',
    ],
  ],
  [
    'format/leser.ts',
    'utsagn',
    'dokumenterI',
    [
      'kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes',
      'spor/forhold/utledning.ts:brevene',
      'spor/forhold/utledning.ts:varseletIBrevet',
      'utledning/innsigelser.ts:detSomErSagt',
      'utledning/innsigelser.ts:gittEtter',
    ],
  ],
  [
    'format/leser.ts',
    'kontekst',
    'registrertDato',
    [
      'kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes',
      'spor/forhold/kommando.ts:varselEtterPaaberopelsen',
      'spor/forhold/utledning.ts:varseletIBrevet',
      'spor/frist/frysing.ts:svarPaaForesporsler',
      'utledning/bortfallet.ts:avslutningeneI',
      'utledning/dagene.ts:datoenDetBleSendt',
      'utledning/innsigelser.ts:detSomErSagt',
      'utledning/utled.ts:utledSporene',
      'utledning/utled.ts:utledSporene.varsleneISvaret',
    ],
  ],
  [
    'Dokument',
    'relasjon',
    'id',
    [
      'kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes',
      'spor/forhold/format.ts',
      'spor/forhold/kommando.ts:varselEtterPaaberopelsen',
      'spor/forhold/utledning.ts:varseletEtter322',
      'spor/forhold/utledning.ts:varseletIBrevet',
      'utledning/innsigelser.ts:gittEtter',
      'utledning/utled.ts:utledSporene.varsleneVedForholdssvaret',
    ],
  ],
  [
    'Krav',
    'relasjon',
    'dokument',
    ['spor/forhold/kommando.ts:varsleneIByttet', 'utledning/utled.ts:utledSporene'],
  ],
  [
    'utledning/dagene.ts',
    'relasjon',
    'datoenDetBleSendt',
    ['spor/forhold/utledning.ts:datoenForVarselet', 'utledning/varslene.ts:varseletFoerBrevet'],
  ],
  ['Utledning.elementer', 'relasjon', '*', ['kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes']],
  [
    'utledning/typer.ts:Element',
    'relasjon',
    'hendelse',
    ['kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes'],
  ],
];
