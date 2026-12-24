/**
 * Radene i `LESBART` for området: utledningen (`utledning/`).
 * Klassene og formen står i `klasse.ts`, og testen i `../arkitektur.test.ts`.
 */

import type { Lesbar } from './klasse.ts';

/** Stedene som slår opp et svar etter ID-en i `Utledning.svar`. */
const SVARET_MED_ID = [
  'utledning/predikater.ts:vurdertVedRegistreringen',
  'utledning/registreringen.ts:registreringenStrider',
  'utledning/registreringen.ts:utsagnetStrider',
  'kommandoer/nyttelast.ts:aksepten',
];

const LEST = 'spor/vederlag/utledning.ts:lestPaaDagen';
const SPERREN_FOR_VARSELSVARET = 'spor/vederlag/kommando.ts:hindrerSvaretPaaVarselet';
const VARSLER_I_ELDRE_KRAV = 'spor/vederlag/utledning.ts:varslerIEldreKrav';
const I_KRAVVERSJONEN = 'spor/vederlag/utledning.ts:varsleneIKravversjonen';
const FOR_KRAVPOSTEN = 'spor/vederlag/utledning.ts:varseletForKravposten';

/** Når bare kravet er trukket. */
const TRUKKET_FOR_SEG = 'utledning/bortfallet.ts:falletVedEgetTrekk';
const SLIK_DEN_STO = 'utledning/slikdensto.ts';
const INNSIGELSENE = 'utledning/innsigelser.ts';
const MED_FRISTEN = `${INNSIGELSENE}:medFristen`;
const TIDLIGERE = `${INNSIGELSENE}:tidligereInnsigelser.vist`;
const GITT_ETTER = `${INNSIGELSENE}:gittEtter`;
const DET_SOM_ER_SAGT = `${INNSIGELSENE}:detSomErSagt`;

/** Stedene som skiller et trekk av kravet i sporet fra et trekk av påberopelsen. */
const FALT_BORT = [
  'utledning/bortfallet.ts:bortfalletISporet',
  'utledning/aksepten.ts:akseptenStrider',
  'utledning/registreringen.ts:svaretStrider',
];
const BORTFALLET = 'utledning/bortfallet.ts';
const KJEDEN_PAA_DAGEN = 'utledning/gjeldende.ts:kjedenPaaDagen';
const AKSEPTEN = `${BORTFALLET}:akseptenAvAvslaget`;
const SENDT_ETTER = `${BORTFALLET}:sendtEtter`;

export const UTLEDNINGEN: Lesbar[] = [
  // OV-U144 punkt 2–4 og OV-U146: trekket eller aksepten noe er falt bort ved, og det som er falt bort.
  [
    'Avslutning',
    'relasjon',
    'utsagn spor',
    [
      BORTFALLET,
      'utledning/utled.ts:utledSporene',
      'utledning/utled.ts:utledSporene.faltFoer',
      'kommandoer/forutsetninger.ts:ingenKrav',
      TRUKKET_FOR_SEG,
    ],
  ],
  ['Avslutning', 'utsagn', 'art sendt', [BORTFALLET, 'kommandoer/forutsetninger.ts']],
  // VS-U137 punkt 6: fristen for varselet begynner på nytt når påberopelsen er trukket.
  ['Avslutning', 'relasjon', 'art spor utsagn', [MED_FRISTEN]],
  ['Utledning', 'relasjon', 'bortfall', [MED_FRISTEN]],
  ['Bortfall', 'relasjon', 'versjon', [MED_FRISTEN]],
  [`${MED_FRISTEN}(bortfall)`, 'relasjon', '*', [MED_FRISTEN]],
  // OV-U104: rekkefølgen for brevene fra løsningen samme dag er rekkefølgen i journalen.
  ['Avslutning', 'relasjon', 'dokument', [BORTFALLET]],
  ['utledning/bortfallet.ts', 'relasjon', 'sendtEtter', [GITT_ETTER]],
  ['Utledning', 'relasjon', 'elementer.*', [GITT_ETTER, TIDLIGERE]],
  ['utledning/typer.ts:Element', 'relasjon', 'hendelse', [GITT_ETTER, TIDLIGERE]],
  ['Bortfall', 'relasjon', 'fra', [BORTFALLET]],
  // Et brev kontrolleres mot det som sto da det ble skrevet.
  ['Bortfall', 'relasjon', 'versjon', ['utledning/utled.ts:utledSporene.faltFoer']],
  ['Sporelement', 'relasjon', 'id dokument spor', [BORTFALLET]],
  ['Sporelement', 'utsagn', 'erKrav', [BORTFALLET]],
  // Et nytt krav regnes ikke av det som er falt bort: betegnelsene og fristene brukes ikke på nytt
  // (OV-U119), kategorien står (GR-U40), og bestridelsen er opphevet (EO-U59 regel 6).
  [
    'Utledning',
    'relasjon',
    'bortfalt',
    [
      BORTFALLET,
      'utledning/gjeldende.ts:kravversjoneneKravetProevesMot',
      'utledning/bestridelsen.ts',
      'utledning/telling.ts:stillingen',
      // VS-U84: kunnskapsdatoen kan oppgis i en avsluttet sak.
      'spor/vederlag/kommando.ts:varseletForKunnskapsdatoen',
    ],
  ],
  // Det er ikke noe å svare på eller godta når kravet er falt bort.
  [
    'Utledning',
    'relasjon',
    'bortfall',
    // OV-U144 punkt 3: det før aksepten faller bort når forholdet er tatt opp igjen.
    [...FALT_BORT, `${BORTFALLET}:tattOppIgjen`, TRUKKET_FOR_SEG, SLIK_DEN_STO, KJEDEN_PAA_DAGEN],
  ],
  ['Utledning.bortfall', 'relasjon', '*', [...FALT_BORT, KJEDEN_PAA_DAGEN, SLIK_DEN_STO]],
  // OV-U123 punkt 16, OV-U143: et svar lagt til prøves mot det som sto da det ble sendt.
  [
    BORTFALLET,
    'relasjon',
    'kunneBesvares',
    [
      KJEDEN_PAA_DAGEN,
      SLIK_DEN_STO,
      'utledning/registreringen.ts:svaretStrider',
      'utledning/utled.ts:utledSporene.stod',
    ],
  ],
  [
    'utledning/slikdensto.ts',
    'relasjon',
    'sakenDaSvaretBleSendt',
    ['kommandoer/handlinger.ts:tilbudteLagtTil.saken', 'kommandoer/lag.ts:lagForUtkastet'],
  ],
  [
    'utledning/slikdensto.ts',
    'relasjon',
    'sakenDaSvareneBleSendt',
    ['kommandoer/avvisning.ts:sakenForKommandoen'],
  ],
  ['Svaretgjelder', 'kommando', 'spor gjelder bare_varselet', [SLIK_DEN_STO]],
  // Sporene brevet svarer på noe som står i, er uendret (#3448).
  ['Utledning', 'relasjon', 'bortfalt', [SLIK_DEN_STO]],
  ['utledning/gjeldende.ts', 'relasjon', 'kravversjonenPaaDagen kjedenPaaDagen', [SLIK_DEN_STO]],
  // OV-U123 punkt 15 og 16: et eldre krav lagt til etter at kravene falt bort.
  [
    'utledning/dagene.ts',
    'relasjon',
    'iRekkefoelgenSendt',
    [KJEDEN_PAA_DAGEN, SLIK_DEN_STO, 'utledning/utled.ts:utledSporene'],
  ],
  // OV-U123 punkt 14: rekkefølgen i journalen når to krav er sendt samme dag.
  ['Dokument', 'relasjon', 'id', ['utledning/dagene.ts:iRekkefoelgenIJournalen']],
  ['Krav', 'relasjon', 'dokument', ['utledning/dagene.ts:iRekkefoelgenIJournalen.i']],
  [
    'Utledning',
    'relasjon',
    'journal',
    [KJEDEN_PAA_DAGEN, SLIK_DEN_STO, 'utledning/varslene.ts:varseletFoerBrevet'],
  ],
  // HF-U1, #3448: alle varslene etter bestemmelsen i saken et svar lagt til prøves mot.
  [
    'utledning/dagene.ts',
    'relasjon',
    'iRekkefoelgenIJournalen',
    ['utledning/varslene.ts:varseletFoerBrevet'],
  ],
  [BORTFALLET, 'relasjon', 'varsleneI', ['utledning/varslene.ts:varseletFoerBrevet']],
  ['utledning/typer.ts:Element', 'relasjon', 'hendelse', ['utledning/utled.ts:utledSporene.stod']],
  // OV-U104: et svar lagt til, sendt samme dag som trekket eller aksepten kravet falt bort ved.
  ['Utledning', 'relasjon', 'bortfall', ['utledning/registreringen.ts:registreringenStrider']],
  ['Utledning.bortfall', 'relasjon', '*', ['utledning/registreringen.ts:registreringenStrider']],
  ['Avslutning', 'relasjon', 'utsagn sendt', ['utledning/registreringen.ts:registreringenStrider']],
  ['spor/vederlag/kommando.ts:besvarteVederlagskrav', 'relasjon', 'krav svar'],
  // VS-U137 punkt 13: varslene slik saken var da svaret ble sendt.
  ['Utledning', 'relasjon', 'varsleneVedSvaret', [INNSIGELSENE, SPERREN_FOR_VARSELSVARET]],
  ['Utledning.varsleneVedSvaret', 'relasjon', '*', [INNSIGELSENE, SPERREN_FOR_VARSELSVARET]],
  [`${DET_SOM_ER_SAGT}(varsleneVedSvaret)`, 'relasjon', '*'],
  ['utledning/utled.ts:utledSporene(varsleneVedSvaret)', 'relasjon', '*'],
  ['utledning/slikdensto.ts', 'relasjon', 'slikDenSto', ['utledning/innsigelser.ts']],
  [`${BORTFALLET}:tattOppIgjen(bortfall)`, 'relasjon', '*', [`${BORTFALLET}:tattOppIgjen`]],
  // Aksepten av avslaget på forholdet, uten et sammenfall (HF-U35 punkt 9, KA-U92).
  [
    'Enighet',
    'utsagn',
    'aksept',
    [
      BORTFALLET,
      'spor/forhold/utledning.ts:godtattForholdssvar',
      'spor/forhold/utledning.ts:godtattAvslag',
    ],
  ],
  ['Enighet', 'relasjon', 'holder', [BORTFALLET, 'spor/forhold/utledning.ts:godtattAvslag']],
  ['Sporutledning', 'relasjon', 'sisteSvar', [BORTFALLET]],
  [
    'Sporutledning',
    'relasjon',
    'tidligereVarsler',
    [BORTFALLET, 'utledning/utfylling.ts:fyllSporene'],
  ],
  ['spor/forhold/utledning.ts', 'predikat', 'avslaarForholdet', [BORTFALLET]],
  ['spor/forhold/utledning.ts', 'relasjon', 'godtattAvslag', [AKSEPTEN]],
  [`${TRUKKET_FOR_SEG}(bortfall)`, 'relasjon', '*', [TRUKKET_FOR_SEG]],
  [BORTFALLET, 'relasjon', 'stoPaaDagen', [SLIK_DEN_STO, 'utledning/utled.ts:utledSporene.stod']],
  [BORTFALLET, 'relasjon', 'svareneI kraveneI', [INNSIGELSENE]],
  ['format/leser.ts', 'kontekst', 'dagenSendt', [BORTFALLET]],
  ['utledning/dagene.ts', 'relasjon', 'datoenDetBleSendt', [BORTFALLET, SLIK_DEN_STO]],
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
    'beggeDelene alleKravene alleKraveneMedEldre harInnhold kraveneI varseletMedId varsleneI',
    [
      SLIK_DEN_STO,
      // EO-U55: bestridelsen står i den første påberopelsen.
      'kommandoer/bestridelse.ts:bestridelsen',
      'kommandoer/handlinger.ts',
      'kommandoer/rettingen.ts',
      'kommandoer/skriving.ts',
      'spor/forhold/kommando.ts:kategorisperre',
      'spor/frist/kommando.ts',
      'spor/vederlag/kommando.ts',
      'utledning/gjeldende.ts:kravversjoneneKravetProevesMot',
      KJEDEN_PAA_DAGEN,
      'utledning/gjeldende.ts:sendtFoerGjeldendeSvar',
      'utledning/gjeldende.ts:svaretPaaForholdetPaaDagen',
      'utledning/predikater.ts',
      'utledning/registreringen.ts:registreringenStrider',
      'utledning/telling.ts:stillingen',
    ],
  ],
  [
    BORTFALLET,
    'predikat',
    'bortfalletISporet kravetErTrukketForSeg paaberopelsenErTrukket paaberopesPaaNytt varsletPaaNytt',
    [
      'kommandoer/endringsordre.ts:hindrer',
      'kommandoer/forutsetninger.ts',
      'kommandoer/skriving.ts',
      // MM-U68: datoen korrigeres ikke etter at påberopelsen er trukket.
      'spor/forhold/kommando.ts:korrigering',
      // OV-U144 punkt 3: datoen oppgis på nytt når forholdet påberopes på nytt.
      'spor/forhold/kommando.ts:datosperre',
      // OV-U144 punkt 3: varselet etter aksepten gjelder ikke påberopelsen før den.
      'spor/forhold/kommando.ts:varseletEtter322',
      'utledning/predikater.ts',
      'utledning/telling.ts:stillingen',
    ],
  ],
  [
    'utledning/predikater.ts',
    'predikat',
    'avsluttetAvTe',
    ['kommandoer/endringsordre.ts:hindrer', 'utledning/telling.ts:stillingen'],
  ],
  // OV-U144 punkt 3: forholdet må påberopes på nytt før et krav sendes fra løsningen.
  [
    'utledning/predikater.ts',
    'predikat',
    'maaPaaberopesPaaNytt',
    ['kommandoer/forutsetninger.ts:paaberopelsenMangler'],
  ],
  // Utledningen (utled.ts).
  ['Utledning', 'predikat', 'forstaatt spor opplysninger forholdAvvist preklusjonGodtatt frafalt'],
  // § 31.3 for godkjenningen av forholdet (GR-U13, KA-U14): ja, nei eller ikke avklart,
  // utledet av opplysningene. Leses bare av sperren mot trekk (OV-U6).
  [
    'Utledning',
    'predikat',
    'endringsordre',
    ['spor/forhold/utledning.ts:trekkAvPaaberopelsenErSperret'],
  ],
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
      'utledning/registreringen.ts:sperret',
    ],
  ],
  // EO-U49 punkt 7: saken i begrensningen når saken har to henvisninger til en endringsordre.
  ['InngaarIEndringsordre', 'relasjon', 'sak', ['utledning/utled.ts']],
  // Hvorfor saken ikke er forstått, i meldingen når kjernen ikke forstår det den skriver.
  [
    'Utledning',
    'predikat',
    'begrensninger',
    ['kommandoer/skriving.ts:skriv', 'utledning/utled.ts:utledKravOmEndringsordre'],
  ],
  ['Utledning.begrensninger', 'predikat', 'grunn hendelse', ['kommandoer/skriving.ts:skriv']],
  // «Avklart» etter GR-U7 brukes bare der vedtakene sier det (MM-U13): vilkåret for
  // enigheten (GR-U7) og at kravene er avgjort (KA-U11, som EO-U5 (opphevet av MM-U34) bygger på).
  [
    'Utledning',
    'predikat',
    'forholdAvklart',
    ['utledning/predikater.ts:enighetensVirkning', 'utledning/predikater.ts:kraveneErAvgjort'],
  ],
  ['Utledning.opplysninger', 'utsagn', 'opplysning'],
  // Hvem som sa hvert element, og hva det er (KA-U20, MM-U43).
  ['Utledning', 'relasjon', 'elementer'],
  ['utledning/typer.ts:Element', 'relasjon', 'art'],
  ['utledning/kontroller.ts:kontrollerHenvisningene(elementer)', 'relasjon', '*'],
  ['spor/frist/utledning.ts:kontrollerSvaretPaaForesporselen(elementer)', 'relasjon', '*'],
  // MM-U43 punkt 6: stridene ett dokument har med journalen før det.
  [
    'Strid',
    'predikat',
    'element grunn utenforRekken',
    ['utledning/utled.ts:utledKravOmEndringsordre'],
  ],
  [
    'Sporutledning',
    'predikat',
    'krav kravUtenforRekken svar svarUtenforRekken gjeldendeKrav gjeldendeSvar enighet varsler',
  ],
  // § 33.6.2 (VS-U17, VS-U19, VS-U27): hver forespørsel og kravet eller begrunnelsen som
  // svarte, utledet av rekkefølgen i journalen, og hvordan fristkravene står til den.
  ['Sporutledning', 'relasjon', 'foresporsler'],
  // VS-U48, VS-U52: varslene etter § 34.3.3 og § 34.4, utledet av utsagnene i journalen.
  ['Sporutledning', 'relasjon', 'kravpostvarsler'],
  // VS-U79: svarene på varslene etter § 34.3.3 og § 34.4, utledet av utsagnene i journalen.
  ['Sporutledning', 'relasjon', 'svarPaaVarsler'],
  // OV-U109: kravet sendt før forespørselen, utledet av datoene.
  ['ForesporselOgSvar', 'relasjon', 'foresporsel svar medKrav kravFoer'],
  // OV-U98: dagen forespørselen ble sendt.
  ['ForesporselOgSvar', 'utsagn', 'sendt'],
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
      // OV-U104: om svaret med standpunktet etter § 34.4 er lagt til.
      'utledning/innsigelser.ts:tilOgMedDagen',
      AKSEPTEN,
      SENDT_ETTER,
      'spor/vederlag/kommando.ts:besvarteVederlagskrav',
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
    ['spor/frist/kommando.ts', 'spor/vederlag/kommando.ts', 'spor/forhold/kommando.ts'],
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
  // VS-U96 punkt 33: svarene på kravene sendt til og med dagen, som sperrer svaret på varselet.
  [
    'utledning/innsigelser.ts',
    'relasjon',
    'svarenePaaKravFoer',
    [
      'spor/frist/kommando.ts:hindrerSvaretPaaFristvarselet',
      'spor/vederlag/kommando.ts:besvarteVederlagskrav',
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
      'utledning/utfylling.ts',
    ],
  ],
  // VS-U98, VS-U117: varslene som også regnes som varsel etter § 34.1.2, som
  // datokontrollene leser fra utledningen.
  [
    'utledning/varslene.ts',
    'relasjon',
    'varsleneOgsaaEtter3412',
    ['kommandoer/nyttelast.ts:varslerOmForholdet'],
  ],
  ['kommandoer/nyttelast.ts:varslerOmForholdet', 'relasjon', 'varsler krav'],
  // VS-U60, VS-U66: kravet som er det første varselet, ved siden av et eget varsel.
  [
    'utledning/varslene.ts',
    'relasjon',
    'kravSomVarsler',
    [
      'kommandoer/nyttelast.ts:varslerOmForholdet',
      'spor/forhold/kommando.ts:varseletEtter322',
      'kommandoer/vedlegg.ts:kravetErVarselet',
      // OV-U135: et krav som har gitt det særskilte varselet, sperrer et nytt fra løsningen.
      'kommandoer/forutsetninger.ts:forutsetninger',
      'utledning/kontroller.ts',
    ],
  ],
  // VS-U38, OV-U102: påberopelsen som ble sendt først, som utledningen leser den.
  [
    'utledning/varslene.ts',
    'relasjon',
    'varseletFoerSvaret',
    ['spor/forhold/kommando.ts:varseletEtter322', 'utledning/kontroller.ts'],
  ],
  // Punkt 19 i samlevedtaket for retting av sendt brev (MM-U59): datoen som gjelder etter en
  // retting, for de samme kontrollene.
  [
    'utledning/dagene.ts',
    'utsagn',
    'datoenSomGjelder',
    [
      'spor/forhold/kommando.ts:varseletEtter322.dagen',
      'kommandoer/nyttelast.ts:korrigeringEtterVarslene',
      // VS-U86 punkt 9: et vederlagskrav lagt til, sendt før varselet etter § 34.1.3.
      'spor/vederlag/kommando.ts:datoenForVarselet',
      'utledning/utfylling.ts',
    ],
  ],
  // Punkt 8 og 18 i samlevedtaket for retting av sendt brev (MM-U59) og MM-U63: TEs
  // retting av datoen for et varsel eller et krav lagt til, og datoen som gjelder, som premiss
  // for nye svar og for det første varselet (VS-U86). Hva som var gjeldende, leser den oppgitte
  // datoen (punkt 18).
  ['Utledning', 'utsagn', 'rettinger'],
  ['Retting', 'relasjon', 'id gjelder'],
  // D-9 i BF-50 og LV-U83: brevet med den siste rettingen, som brevteksten viser til.
  [
    'Retting',
    'relasjon',
    'dokument',
    ['kommandoer/skriving.ts:brevtekstFor', 'utledning/utled.ts:utledSporene'],
  ],
  ['Retting', 'utsagn', 'dato'],
  // OV-U98: dagen brevet med rettingen ble sendt, mot dagen et svar lagt til oppgir.
  ['Retting', 'utsagn', 'sendt'],
  ['utledning/rettingen.ts:sakenPaaDagen', 'relasjon', 'rettinger'],
  // MM-U59 punkt 8, OV-U98: saken slik den var dagen brevet ble sendt. Oppslagene som avhenger av
  // dagen, tar den, og den lages bare der dagen er kjent (#2762).
  ['SakenPaaDagen', 'relasjon', 'dag rettinger saken'],
  [
    'utledning/rettingen.ts',
    'relasjon',
    'sakenPaaDagen',
    [
      'kommandoer/avvisning.ts:sakenForKommandoen',
      'kommandoer/handlinger.ts:tilbudteLagtTil',
      'kommandoer/skriving.ts:frysBrev',
      // A1 i #2509: saken før handlingen på dagen et krav lagt til ble sendt.
      'spor/vederlag/kommando.ts:varselvalgetMangler',
      // A3 i #2509: saken på dagen et svar ble sendt, med rettingene før det.
      'utledning/utled.ts:utledSporene.sakenForSvaret',
      'utledning/registreringen.ts:registreringenStrider',
    ],
  ],
  // Det som med vilje leser saken nå, med alle rettingene.
  [
    'utledning/rettingen.ts',
    'relasjon',
    'sakenNaa',
    [
      // VS-U117: datokontrollene leser varslene i saken nå.
      'kommandoer/nyttelast.ts:kontrolleresMotPaaberopelsen',
      'kommandoer/nyttelast.ts:varslerOmForholdet',
      'kommandoer/handlinger.ts:tilbudte',
      'kommandoer/skriving.ts:brevtekstFor',
      // OV-U104: brevet fra løsningen sendes nå.
      'spor/vederlag/kommando.ts:kravpostvarslerIBrevet',
      // VS-U113: svaret bare på varselet sendes fra løsningen.
      'spor/vederlag/kommando.ts:varselForKravposteneISvaret',
      'spor/vederlag/kommando.ts:kravposteneSomVarsler',
      // EO-U68: en kravversjon fra løsningen sendes nå.
      'spor/vederlag/utledning.ts:kraveneEtterDatoen',
      'spor/vederlag/kommando.ts:kravetErDetFoersteVarselet',
      'spor/vederlag/kommando.ts:varseletForKunnskapsdatoen',
      // MM-U70: datoen for varselet et krav viser til, etter TEs rettinger.
      'spor/vederlag/utledning.ts:varslerSendtTilOgMed',
      'utledning/utfylling.ts',
      'utledning/varslene.ts',
    ],
  ],
  [
    'utledning/rettingen.ts',
    'utsagn',
    'datoEtterRettingene',
    [
      'utledning/dagene.ts:datoenSomGjelder',
      'utledning/dagene.ts:datoenPaaDagen',
      // MM-U63: datoen som gjaldt for et eldre krav på dagen saken leses (A1 og A2 i #2509).
      LEST,
      // LV-U83: datoen som gjelder for varselet i fristkravet.
      'kommandoer/nyttelast.ts:fristvarseletVedKravet',
    ],
  ],
  [
    'utledning/rettingen.ts',
    'relasjon',
    'sisteRettingFor',
    [
      'utledning/utled.ts:utledSporene',
      'utledning/utled.ts:utledSporene.rettingVedSvaret',
      // MM-U70, VS-U114: datoen for varselet med rettingene før kravet.
      'utledning/utled.ts:utledSporene.sendtFoerKravet',
    ],
  ],
  [
    'spor/vederlag/utledning.ts',
    'relasjon',
    'varseletForKravposten',
    ['spor/vederlag/kommando.ts'],
  ],
  ['utledning/kontroller.ts:kontrollerRettingene(elementer)', 'relasjon', '*'],
  [
    'utledning/typer.ts:Element',
    'relasjon',
    'hendelse part',
    ['utledning/kontroller.ts:kontrollerRettingene'],
  ],
  // Brevet rettingen står i (`Retting.dokument`).
  ['utledning/typer.ts:Element', 'relasjon', 'hendelse', ['utledning/utled.ts:utledSporene']],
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
  ['spor/forhold/utledning.ts', 'predikat', 'trekkAvPaaberopelsenErSperret'],
  // GR-U7, GR-U34 punkt 12: enigheten om vederlag og frist får ingen virkning.
  [
    'spor/forhold/utledning.ts',
    'predikat',
    'forholdetErAvvistVedEnighet',
    ['utledning/predikater.ts:enighetensVirkning', 'spor/frist/utledning.ts:forlengelseneISaken'],
  ],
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
      // VS-U117: datokontrollen for varslene etter VS-U98.
      'kommandoer/nyttelast.ts:kontrolleresMotPaaberopelsen',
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
  // OV-U120: et krav utenfor rekken som varsel for en kravpost, og standpunktene i svarene før
  // det eldre kravet ble lagt til.
  ['format/leser.ts', 'rad', 'dokumenterI', [LEST]],
  ['format/leser.ts', 'kontekst', 'dagenSendt', [LEST]],
  ['Utledning', 'utsagn', 'journal', [LEST]],
  [
    'Dokument',
    'relasjon',
    'id',
    [
      LEST,
      // GR-U34 punkt 6: korrespondansen henvisningen viser til, før henvisningen.
      'utledning/kontroller.ts:kontrollerHenvisningeneTilSvar',
    ],
  ],
  ['Krav', 'relasjon', 'dokument', [LEST, VARSLER_I_ELDRE_KRAV]],
  [`${LEST}.kjent`, 'relasjon', 'dokument', [`${LEST}.kjent`]],
  // OV-U120: kravene i vederlaget og datoen som gjelder for dem på dagen saken leses.
  [
    LEST,
    'relasjon',
    'krav utenfor sendt',
    [
      'spor/vederlag/utledning.ts:eldreKravFoer',
      'spor/vederlag/utledning.ts:kraveneEtterDatoen',
      'spor/vederlag/utledning.ts:varslerSendtTilOgMed',
      'spor/vederlag/utledning.ts:etterDatoen',
      I_KRAVVERSJONEN,
      VARSLER_I_ELDRE_KRAV,
      FOR_KRAVPOSTEN,
    ],
  ],
  // VS-U115: kravversjonene etter datoen som gjelder, for varslene i brevet med et nytt krav.
  [
    'spor/vederlag/utledning.ts',
    'relasjon',
    'kravEtterDatoen',
    ['spor/vederlag/kommando.ts:kravpostvarslerIBrevet'],
  ],
  // VS-U114: varslene et krav kan vise til, sendt samme dag eller før det.
  [
    'spor/vederlag/utledning.ts',
    'relasjon',
    'varslerSendtTilOgMed',
    ['spor/vederlag/kommando.ts:kravpostsperre', 'spor/vederlag/kommando.ts:varselvalgetMangler'],
  ],
  [
    'spor/vederlag/utledning.ts:sendtFoer',
    'relasjon',
    'k sendt',
    ['spor/vederlag/utledning.ts:sendtFoer'],
  ],
  [`${VARSLER_I_ELDRE_KRAV}(varslene)`, 'relasjon', '*', [VARSLER_I_ELDRE_KRAV]],
  ['Kravpostvarselet', 'relasjon', 'art varsel', [VARSLER_I_ELDRE_KRAV, FOR_KRAVPOSTEN]],
  [`${FOR_KRAVPOSTEN}(varsleneIKravversjonen(l, x))`, 'relasjon', '*', [FOR_KRAVPOSTEN]],
  // VS-U115: kravversjonene i rekken med datoen som gjelder, og plassen i rekken for samme dag.
  [
    'spor/vederlag/utledning.ts:etterDatoen',
    'relasjon',
    'x j sendt',
    ['spor/vederlag/utledning.ts:etterDatoen'],
  ],
  // A3 i #2509: kravene og rettingene før svaret.
  [
    'utledning/utled.ts:utledSporene.sakenForSvaret.foer',
    'relasjon',
    'id',
    ['utledning/utled.ts:utledSporene.sakenForSvaret.foer'],
  ],
  [
    'spor/vederlag/utledning.ts',
    'relasjon',
    'eldreKravFoer',
    [
      'spor/vederlag/kommando.ts:kravpostsperre',
      'spor/vederlag/kommando.ts:kravpostvarslerIBrevet',
      'spor/vederlag/kommando.ts:varselvalgetMangler',
    ],
  ],
  // VS-U87 punkt 22 og 23: om kravet ellers ville vært varselet for kravposten.
  [
    'spor/vederlag/utledning.ts',
    'relasjon',
    'kravetVilleVaertVarselet',
    ['spor/vederlag/kommando.ts:varselvalgetMangler'],
  ],
  // VS-U137: det byggherren har sagt om et varsel, varselet og det fristen for det regnes fra.
  ['Varselet', 'relasjon', 'hjemmel', [INNSIGELSENE]],
  [
    'Varselet',
    'relasjon',
    'post varsel',
    [INNSIGELSENE, 'utledning/utled.ts', SPERREN_FOR_VARSELSVARET],
  ],
  ['VarseletVedSvaret', 'relasjon', 'sendt', [INNSIGELSENE]],
  ['VarseletOgFristen', 'relasjon', 'fristenFra', [INNSIGELSENE]],
  ['Uttalelsen', 'relasjon', 'sier foerst mot sist', [INNSIGELSENE]],
  ['SvaretIRekken', 'relasjon', 'nr', [INNSIGELSENE]],
  ['Vurderingen', 'predikat', 'utfall innsigelsen', [INNSIGELSENE]],
  ['TidligereInnsigelse', 'predikat', 'utfall', [INNSIGELSENE]],
  ['SvaretFoer', 'relasjon', 's'],
  ['SvaretFoer', 'relasjon', 'dag lagtTil', [INNSIGELSENE]],
  [`${INNSIGELSENE}:innsigelsen`, 'relasjon', 'gjelder hjemmel'],
  [`${INNSIGELSENE}:lest`, 'relasjon', 'p sagt varslene gjelder vurdert'],
  ['utledning/bortfallet.ts', 'relasjon', 'svaretGjelder', ['utledning/utled.ts']],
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
  [
    'utledning/dagene.ts',
    'relasjon',
    'datoenDetBleSendt',
    ['utledning/gjeldende.ts', 'utledning/registreringen.ts', 'utledning/utfylling.ts'],
  ],
  ['utledning/dagene.ts', 'relasjon', 'datoenPaaDagen', ['utledning/varslene.ts']],
  ['utledning/dagene.ts', 'relasjon', 'kunnskapsdatoenSendtTil', ['utledning/utfylling.ts']],
  ['utledning/gjeldende.ts', 'relasjon', 'forholdssvaretPaaDagen', ['utledning/utfylling.ts']],
  ['utledning/gjeldende.ts', 'relasjon', 'sisteSvaret', ['utledning/utfylling.ts']],
  ['utledning/gjeldende.ts', 'predikat', 'kravversjonenGjaldt', ['utledning/registreringen.ts']],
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
    ['utledning/gjeldende.ts:svaretSomKanGodtas', 'utledning/gjeldende.ts:svaretKunneGodtas'],
  ],
  [
    'utledning/aksepten.ts',
    'predikat',
    'enighetenOm',
    [
      'utledning/predikater.ts:svarIkkeGodtatt',
      'kommandoer/forutsetninger.ts:forutsetninger',
      'spor/forhold/utledning.ts:godtattForholdssvar',
      'spor/forhold/utledning.ts:godtattAvslag',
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
    [
      'utledning/predikater.ts',
      'utledning/registreringen.ts',
      'utledning/utfylling.ts',
      'utledning/utled.ts',
    ],
  ],
  ['utledning/kontroller.ts', 'predikat', 'kontrollerKravkjedene', ['utledning/utled.ts']],
  ['utledning/kontroller.ts', 'predikat', 'kontrollerRettingene', ['utledning/utled.ts']],
  ['utledning/kontroller.ts', 'predikat', 'kontrollerSvarene', ['utledning/utled.ts']],
  ['utledning/kontroller.ts', 'predikat', 'kontrollerSvarkjedene', ['utledning/utled.ts']],
  ['utledning/kontroller.ts', 'predikat', 'kontrollerTrekk', ['utledning/utled.ts']],
  ['utledning/kontroller.ts', 'predikat', 'kontrollerVarslene', ['utledning/utled.ts']],
  ['utledning/registreringen.ts', 'predikat', 'dokumentasjonIBrevet', ['utledning/utled.ts']],
  ['utledning/registreringen.ts', 'predikat', 'ikkeVurderte', ['utledning/utled.ts']],
  ['utledning/registreringen.ts', 'predikat', 'kanStride', ['utledning/utled.ts']],
  ['utledning/registreringen.ts', 'predikat', 'registreringer', ['utledning/utled.ts']],
  ['utledning/registreringen.ts', 'predikat', 'strid', ['utledning/utled.ts']],
  ['utledning/utfylling.ts', 'predikat', 'dagene', ['utledning/utled.ts']],
  ['utledning/utfylling.ts', 'relasjon', 'delSporene', ['utledning/utled.ts', SLIK_DEN_STO]],
  [
    'utledning/utfylling.ts:delSporene',
    'relasjon',
    'staar bortfalt',
    ['utledning/utled.ts', SLIK_DEN_STO],
  ],
  ['utledning/utfylling.ts', 'predikat', 'settAnnetVarsel', ['utledning/utled.ts']],
  ['utledning/utfylling.ts', 'predikat', 'settDatoopplysningene', ['utledning/utled.ts']],
  ['utledning/utfylling.ts', 'predikat', 'settEnighetene', ['utledning/utled.ts']],
  ['utledning/utfylling.ts', 'predikat', 'settForholdssvarene', ['utledning/utled.ts']],
  ['utledning/utfylling.ts', 'predikat', 'settKunnskapsdatoene', ['utledning/utled.ts']],
  ['utledning/utfylling.ts', 'predikat', 'settSubsidiaer', ['utledning/utled.ts']],
  ['utledning/utfylling.ts', 'predikat', 'svarberegninger', ['utledning/utled.ts']],
  ['utledning/varslene.ts', 'relasjon', 'egneVarsler', ['utledning/registreringen.ts']],
  ['utledning/varslene.ts', 'predikat', 'sammenliknesMedVarselet', ['utledning/registreringen.ts']],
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
  ['BestridtUtsagn', 'frosset', 'id saerskilt spor', ['utledning/bestridelsen.ts']],
  ['BestridtUtsagn', 'frosset', 'id spor', ['utledning/telling.ts']],
  ['Domenehendelse', 'brevtekst', 'henvisning', ['utledning/endringsordre.ts']],
  ['Domenehendelse', 'brevtekst', 'sakstype', ['utledning/telling.ts']],
  [
    'EndringsordrenITellingen',
    'predikat',
    'girFristforlengelse overslagene postene telles',
    ['utledning/telling.ts'],
  ],
  [
    'Endringsordrepost',
    'utsagn',
    'beloep frister id justert oppgjoersform overslag spor',
    ['utledning/telling.ts'],
  ],
  ['FasteBeloep', 'utsagn', 'sum utenFastBeloep', ['utledning/telling.ts']],
  ['Henvisning', 'relasjon', 'art fraHendelse fraSak utsagn', ['utledning/endringsordre.ts']],
  ['Postfrist', 'utsagn', 'dager', ['utledning/telling.ts']],
  ['SakITellingen', 'predikat', 'lest sakId u', ['utledning/telling.ts']],
  [
    'Utledning',
    'utsagn',
    'bestridelsen forholdAvklart inngaarIEndringsordre',
    ['utledning/bestridelsen.ts'],
  ],
  ['Utledning', 'utsagn', 'bestridelsen inngaarIEndringsordre', ['utledning/telling.ts']],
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
    'fasteBeloepIKravet kravposterI krevdIKravposten krevdIVederlaget krevdProduktivitet produktivitetspostI',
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
  ['Kravet', 'relasjon', 'bestrider gjelder spor', ['utledning/telling.ts']],
  [
    'utledning/oppgjoeret.ts',
    'predikat',
    'beloepetSomStaar erFradrag gruppen kravetMotDetSomStaar somStaar summenAv',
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
  ['Dagsvaret', 'frosset svar', 'avslaatt dager', ['utledning/oppgjoeret.ts']],
  [
    'utledning/oppgjoeret.ts:dageneEtterSvaret(?)',
    'predikat',
    'frist',
    ['utledning/oppgjoeret.ts'],
  ],
  ['utledning/oppgjoeret.ts:dageneEtterSvaret', 'predikat', 'dager', ['utledning/oppgjoeret.ts']],
  ['StaaendePost', 'frosset', 'id', ['utledning/telling.ts']],
  ['Differansen.kravposter', 'relasjon', 'gjelder', ['utledning/telling.ts']],
  [
    'utledning/bestridelsen.ts:avslagetErGodtatt',
    'predikat',
    'e mot svaret versjonen',
    ['utledning/bestridelsen.ts'],
  ],
];
