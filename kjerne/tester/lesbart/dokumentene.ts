/**
 * Radene i `LESBART` for området: dokumentene og utsagnene i dem (`typer.ts`).
 * Klassene og formen står i `klasse.ts`, og testen i `../arkitektur.test.ts`.
 */

import type { Lesbar } from './klasse.ts';

/** GFK-U26: lesingen av forlengelsene i en sak. */
const FORLENGELSENE = 'spor/frist/utledning.ts:forlengelseneISaken';

export const DOKUMENTENE: Lesbar[] = [
  // Dokumentene og utsagnene i dem (typer.ts).
  ['Dokument', 'relasjon', 'avsender'],
  ['Dokument', 'utsagn', 'krav svar utsagn'],
  ['Domenehendelse', 'relasjon', 'art id versjon dokument grunn'],
  // #2998: henvisningen fra en annen sak. KOE-saken leser den som at saken inngår i en
  // endringsordre (EO-U49 punkt 12, #2999).
  ['Domenehendelse', 'relasjon', 'henvisning', ['utledning/utled.ts']],
  [
    'Henvisning',
    'relasjon',
    'art fraSak fraHendelse',
    ['kommandoer/henvisning.ts', 'utledning/utled.ts'],
  ],
  // MM-U2, #2079: tittelen fra opprettelsen, til sakslisten og saksbildet.
  ['Domenehendelse', 'utsagn', 'tittel', ['format/leser.ts:sakstittelen']],
  ['Krav', 'relasjon', 'id spor erstatter gjelder'],
  ['Krav', 'utsagn', 'innhold'],
  // #1707, #1711: kravinnholdet leses gjennom den typede tilgangen i formatfila for sporet (#1783).
  ['Krav.innhold', 'utsagn', 'frister trekker', ['spor/frist/format.ts']],
  [
    'Krav.innhold',
    'utsagn',
    'hovedkategori underkategori endringsordre paalegg_mottatt klar_over_forholdet',
    ['spor/forhold/format.ts:innholdIForholdet'],
  ],
  ['Forholdsinnhold', 'utsagn', 'hovedkategori underkategori'],
  [
    'Forholdsinnhold',
    'utsagn',
    'endringsordre',
    ['spor/forhold/tekst.ts', 'spor/forhold/kommando.ts:kategorisperre'],
  ],
  // KA-U74, KA-U76, KA-U79: fristene i fristkravet med dagene for hver, og fristene TE trekker.
  ['Fristinnhold', 'utsagn', 'frister trekker'],
  ['FristIKravet', 'relasjon', 'id frist_id'],
  ['FristIKravet', 'utsagn', 'dager'],
  ['spor/frist/format.ts:betegnelsen', 'utsagn', 'nummer navn'],
  // #2857: en frist med nummer heter «frist 3 Tett bygg» i kravet, en uten bare navnet.
  ['FristIKravet', 'utsagn', 'nummer', ['spor/frist/tekst.ts']],
  // OV-U115 punkt 19–22 og arbeidsvalget 07.11 i domenetabellen: kravpostene i vederlagskravet, og kravpostene
  // fra forrige versjon TE trekker (KA-U56).
  [
    'Vederlagsinnhold',
    'utsagn',
    'kravposter',
    ['spor/vederlag/format.ts:innholdIVederlaget', 'spor/vederlag/format.ts:kravposterI'],
  ],
  [
    'Vederlagsinnhold',
    'utsagn',
    'trekker',
    ['spor/vederlag/format.ts:innholdIVederlaget', 'spor/vederlag/tekst.ts'],
  ],
  ['Kravpost', 'relasjon', 'id betegnelse'],
  [
    'Kravpost',
    'utsagn',
    'oppgjoersform beloep',
    ['spor/vederlag/format.ts', 'spor/vederlag/tekst.ts'],
  ],
  // VS-U87 punkt 22 og 23: om kravet er varselet for posten.
  ['Kravpost', 'utsagn', 'oppgjoersform', ['spor/vederlag/format.ts:varselhjemmel']],
  // VS-U87 punkt 23 og beslutningsdelen: valget av varsel på kravposten, en relasjon til et varsel
  // i saken eller til kravet selv.
  [
    'Kravpost',
    'relasjon',
    'varsel',
    [
      'spor/vederlag/format.ts:varseletPostenViserTil',
      'spor/vederlag/utledning.ts:kravpostvarseletStrider',
      'spor/vederlag/utledning.ts:valgetRettes',
      'spor/vederlag/kommando.ts:varselvalgetMangler',
    ],
  ],
  [
    'Kravpostvarselet',
    'relasjon',
    'art varsel',
    [
      'spor/vederlag/format.ts:varseletPostenViserTil',
      'spor/vederlag/utledning.ts:kravpostvarseletStrider',
    ],
  ],
  [
    'spor/vederlag/format.ts',
    'relasjon',
    'varseletPostenViserTil',
    [
      'spor/vederlag/utledning.ts:kravpostvarslene',
      'spor/vederlag/utledning.ts:kravpostvarseletStrider',
      'spor/vederlag/utledning.ts:valgetRettes',
      'spor/vederlag/kommando.ts:varselvalgetMangler',
    ],
  ],
  // OV-U115 punkt 5: om kravposten følger en beregningsregel, og ikke en fast sum (#2844).
  ['typer.ts:etterBeregningsregel', 'utsagn', 'oppgjoersform'],
  [
    'typer.ts',
    'predikat',
    'etterBeregningsregel',
    [
      'regler/vederlag.ts',
      'spor/vederlag/format.ts',
      'spor/vederlag/frysing.ts',
      'spor/vederlag/kommando.ts',
      'spor/vederlag/utledning.ts',
    ],
  ],
  // KA-U54, KA-U64, KA-U68, OV-U115 punkt 5: svaret på en kravpost etter en beregningsregel.
  [
    'Kravpost',
    'utsagn',
    'oppgjoersform',
    ['spor/vederlag/frysing.ts', 'spor/vederlag/kommando.ts', 'spor/vederlag/utledning.ts'],
  ],
  [
    'Kravpost',
    'utsagn',
    'anslag beskrivelse bestrider justert kostnadsoverslag pns',
    ['spor/vederlag/tekst.ts'],
  ],
  // OV-U89 punkt 17: rigg og drift i forlenget byggetid, utenfor kravpostene.
  [
    'Vederlagsinnhold.saerskilt',
    'utsagn',
    'rigg_og_drift rigg_og_drift.beloep',
    ['spor/vederlag/format.ts:krevdRigg'],
  ],
  // OV-U23: posten etter § 34.1.3 annet ledd i vederlagskravet.
  ['Vederlagsinnhold', 'utsagn', 'saerskilt', ['spor/vederlag/format.ts']],
  // KA-U83: den særskilte vederlagsjusteringen tas med eller trekkes uttrykkelig.
  [
    'Vederlagsinnhold',
    'utsagn',
    'saerskilt saerskilt.produktivitet trekker_saerskilt',
    ['spor/vederlag/utledning.ts:saerskiltStrider'],
  ],
  [
    'Vederlagsinnhold',
    'utsagn',
    'trekker_saerskilt',
    ['spor/vederlag/format.ts:innholdIVederlaget', 'spor/vederlag/tekst.ts'],
  ],
  [
    'Vederlagsinnhold.saerskilt',
    'utsagn',
    'produktivitet',
    [
      'spor/vederlag/format.ts:harProduktivitetspost',
      'spor/vederlag/format.ts:produktivitetspostI',
    ],
  ],
  ['Svar', 'relasjon', 'id spor gjelder erstatter dokument paaberopelse'],
  ['Svar', 'utsagn', 'standpunkter'],
  ['Svar', 'frosset', 'beslutningsgrunnlag'],
  [
    'Svar',
    'frosset svar',
    'utregning',
    ['spor/frist/frysing.ts:fristenGodkjent', 'spor/vederlag/frysing.ts:godkjennerHeleKravet'],
  ],
  [
    'Vederlagsutregning',
    'frosset svar',
    'resultat',
    ['spor/vederlag/frysing.ts:godkjennerHeleKravet'],
  ],
  ['Fristutregning', 'frosset svar', 'frister', ['spor/frist/frysing.ts:fristenGodkjent']],
  ['Fristrad', 'frosset svar', 'resultat', ['spor/frist/frysing.ts:fristenGodkjent']],
  // GFK-U26: dagene i første lag i byggherrens gjeldende svar, og dagene TE har godtatt.
  ['Svar', 'frosset svar', 'utregning', [FORLENGELSENE]],
  ['spor/frist/format.ts', 'frosset svar', 'utregningIFristen', [FORLENGELSENE]],
  ['Fristutregning', 'frosset svar', 'frister', [FORLENGELSENE]],
  ['Fristrad', 'frosset svar', 'gjelder lag', [FORLENGELSENE]],
  ['Fristlag', 'frosset svar', 'dager', [FORLENGELSENE]],
  ['Enighetsgrunnlag', 'frosset svar', 'utfall', [FORLENGELSENE]],
  ['Utfall', 'frosset svar', 'frister frister.gjelder frister.dager', [FORLENGELSENE]],
  // MM-U9: et fristsvar som er subsidiært til avslaget av forholdet, tas ikke med (GFK-U27, GFK-U28).
  ['Sporutledning', 'relasjon', 'subsidiaer', [FORLENGELSENE]],
  // FO-U1, #2120: forseringen leser om svaret er subsidiært til forholdet, og dagene i første lag.
  ['Sporutledning', 'relasjon', 'subsidiaer', ['spor/frist/utledning.ts:prinsipaltAvslaatteDager']],
  ['Svar', 'frosset svar', 'utregning', ['spor/frist/utledning.ts:prinsipaltAvslaatteDager']],
  [
    'spor/frist/format.ts',
    'frosset svar',
    'utregningIFristen',
    ['spor/frist/utledning.ts:prinsipaltAvslaatteDager'],
  ],
  [
    'Fristutregning',
    'frosset svar',
    'frister',
    ['spor/frist/utledning.ts:prinsipaltAvslaatteDager'],
  ],
  [
    'Fristrad',
    'frosset svar',
    'gjelder godkjent_dager',
    ['spor/frist/utledning.ts:prinsipaltAvslaatteDager'],
  ],
  // GFK-U19: fristen etter dagene i de andre sakene som forlenger den.
  [
    'Forlengelse',
    'frosset svar',
    'fristId dager',
    ['spor/frist/utledning.ts:fristenEtterForlengelsene'],
  ],
  [
    'regler/hverdager.ts',
    'regelsett',
    'forlengetFrist',
    ['spor/frist/utledning.ts:fristenEtterForlengelsene'],
  ],
  ['Utsagn', 'relasjon', 'id art gjelder'],
  // OV-U5: bestemmelsen TEs varsel er gitt etter, § 33.4 eller § 34.1.2.
  ['Utsagn', 'utsagn', 'hjemmel'],
  ['Standpunkt', 'relasjon', 'id art gjelder'],
  [
    'Standpunkt',
    'utsagn',
    'hjemmel iTide resultat godkjent oppfylt vurdert aksepterer oensket godtar kreverTilbud',
  ],
  // D-5, KA-U74: dagene byggherren måtte forstå, for hver frist i kravet.
  ['Standpunkt', 'utsagn', 'maatteForstaa'],
  ['Standpunkt.maatteForstaa', 'relasjon', 'frist'],
  ['Standpunkt.maatteForstaa', 'utsagn', 'dager'],
  // OV-U26, OV-U31, VS-U5: posten beløpet gjelder, og beløpet etter begrensningen etter § 34.1.3.
  ['Standpunkt', 'utsagn', 'saerskilt begrenset'],
  ['Beslutningsgrunnlag', 'frosset', 'regelversjon virkninger sammenfall varslingsplikt'],
  // MM-U69: innsigelsene svaret ble lest med, frosset med svaret.
  ['Beslutningsgrunnlag', 'frosset', 'innsigelser_lest_med'],
  // GR-U32, LV-U41: ordene for standpunktet til forholdet, lest av det frosne svaret og påberopelsen.
  ['Forholdsordene', 'frosset', 'endringsordre varslingsplikt risiko', ['spor/forhold/tekst.ts']],
  ['Standpunktsvirkning', 'frosset', 'standpunkt art virkning'],
  // EO-U49 beslutningsdelen (EO-U41) og EO-U50: dagene i postene, og KOE-saken i endringsordren.
  [
    'Endringsordrepost',
    'utsagn',
    'spor frister gjengir',
    ['spor/frist/utledning.ts:forlengelseneIPostene'],
  ],
  ['Postfrist', 'utsagn', 'frist_id dager', ['spor/frist/utledning.ts:forlengelseneIPostene']],
  ['Enighet', 'relasjon', 'holder', [FORLENGELSENE, 'spor/frist/utledning.ts:enighetenOmDagene']],
  ['Enighetsgrunnlag', 'frosset svar', 'utfall', ['spor/frist/utledning.ts:enighetenOmDagene']],
  [
    'Utfall',
    'frosset svar',
    'frister frister.gjelder frister.dager',
    ['spor/frist/utledning.ts:enighetenOmDagene'],
  ],
  ['Utledning', 'relasjon', 'inngaarIEndringsordre', [FORLENGELSENE]],
  ['Forlengelse', 'frosset svar', 'grunnlag', [FORLENGELSENE]],
  ['spor/frist/utledning.ts:forlengelseneISaken', 'predikat', 'tattMed', [FORLENGELSENE]],
  ['Utledning', 'relasjon', 'journal', ['spor/frist/utledning.ts:forlengelseneISakene']],
  [
    'spor/frist/utledning.ts:forlengelseneISakene',
    'relasjon',
    'sakId u',
    ['spor/frist/utledning.ts:forlengelseneISakene'],
  ],
  [
    'spor/frist/utledning.ts:forlengelseneIPostene',
    'predikat',
    'tattMed gjengitt',
    ['spor/frist/utledning.ts:forlengelseneISakene'],
  ],
  [
    'spor/frist/utledning.ts:forlengelseneISaken',
    'predikat',
    'tattMed ikkeTattMed',
    ['spor/frist/utledning.ts:forlengelseneISakene'],
  ],
  // #3175: bestridelsen av utsagn i en endringsordre, erstatningen og telleregelen.
  ['BestridtUtsagn', 'frosset', 'id', ['format/leser.ts']],
  ['Journalrad.data', 'rad', 'utsagn', ['format/leser.ts']],
  ['Utsagn', 'utsagn', 'utsagn', ['format/leser.ts']],
  ['spor/forhold/format.ts', 'utsagn', 'innholdIForholdet', ['format/leser.ts']],
  // OV-U150 punkt 1 og 2: dokumentene partene har lagt til. Utfallet leser dem ikke. Rettingene, henvisningene
  // til dem og omtalen i brevet gjør det (OV-U130 til OV-U134, VS-U146 punkt 10).
  [
    'Domenehendelse',
    'utsagn',
    'lagtTil',
    [
      'frosset/brevdeler.ts',
      'utledning/dokumentene.ts:avvikIHenvisningene',
      'utledning/dokumentene.ts:dokumenteneI',
    ],
  ],
  ['Domenehendelse', 'relasjon', 'retter lagtTilAv', ['utledning/dokumentene.ts:dokumenteneI']],
  [
    'LagtTil',
    'relasjon',
    'id',
    [
      'kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes',
      'kommandoer/nyttelast.ts:punkteneIRettingen',
      'kommandoer/nyttelast.ts:retting',
      'kommandoer/nyttelast.ts:sammeKorrespondansen',
      'kommandoer/nyttelast.ts:svaretUtenforLoesningen',
      'kommandoer/skriving.ts:lagtTil',
      'spor/forhold/kommando.ts:valgtVarsel',
      'utledning/dokumentene.ts:dokumenteneI',
      'utledning/dokumentene.ts:dokumenteneI.rett',
      'utledning/dokumentene.ts:sammeKorrespondanse',
    ],
  ],
  [
    'LagtTil',
    'relasjon',
    'lagtTilAv',
    [
      'kommandoer/nyttelast.ts:retting',
      'kommandoer/nyttelast.ts:sammeKorrespondansen',
      'utledning/dokumentene.ts:dokumenteneI',
      'utledning/dokumentene.ts:dokumenteneI.rett',
      'utledning/dokumentene.ts:sammeKorrespondanse',
      'utledning/dokumentene.ts:sammeKorrespondanseFeil',
    ],
  ],
  ['LagtTil', 'relasjon', 'retter', ['utledning/dokumentene.ts:dokumenteneI']],
  [
    'LagtTil',
    'relasjon',
    'sammeKorrespondanse',
    ['utledning/dokumentene.ts:dokumenteneI', 'utledning/dokumentene.ts:sammeKorrespondanse'],
  ],
  [
    'LagtTil',
    'utsagn',
    'innhold',
    [
      'format/blanketten.ts',
      'frosset/brevdeler.ts',
      'kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes',
      'kommandoer/nyttelast.ts:punkteneIRettingen',
      'kommandoer/skriving.ts:lagtTil',
      'spor/forhold/kommando.ts:valgtVarsel',
      'utledning/dokumentene.ts:fellesAvsender',
      'utledning/dokumentene.ts:harSagtNoe',
      'utledning/dokumentene.ts:varseletIDokumentet',
    ],
  ],
  [
    'LagtTil',
    'utsagn',
    'sendt',
    [
      'frosset/brevdeler.ts',
      'kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes',
      'utledning/dokumentene.ts:sammeKorrespondanse',
    ],
  ],
  ['LagtTil', 'utsagn', 'korrespondansetype', ['frosset/brevdeler.ts']],
  [
    'Dokumentpunkt',
    'relasjon',
    'id',
    [
      'format/blanketten.ts',
      'format/leser.ts',
      'kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes',
      'kommandoer/nyttelast.ts:punkteneIRettingen',
      'kommandoer/skriving.ts:lagtTil',
    ],
  ],
  [
    'Dokumentpunkt',
    'relasjon',
    'varsel_id',
    [
      'format/leser.ts',
      'kommandoer/skriving.ts:lagtTil',
      'spor/forhold/kommando.ts:valgtVarsel',
      'utledning/dokumentene.ts:varseletIDokumentet',
    ],
  ],
  [
    'Dokumentpunkt',
    'relasjon',
    'avsender',
    [
      'frosset/brevdeler.ts',
      'kommandoer/nyttelast.ts:sammeKorrespondansen',
      'spor/forhold/kommando.ts:valgtVarsel',
      'utledning/dokumentene.ts:fellesAvsender',
      'utledning/dokumentene.ts:harSagtNoe',
      'utledning/dokumentene.ts:varseletIDokumentet',
    ],
  ],
  ['Dokumentpunkt', 'relasjon', 'spor', ['kommandoer/kommando.ts:dokumentet']],
  ['Dokumentpunkt', 'relasjon', 'svarer_paa', ['kommandoer/nyttelast.ts:detPunkteneSvarerPaa']],
  [
    'Dokumentpunkt',
    'utsagn',
    'art',
    ['format/leser.ts', 'kommandoer/kommando.ts:dokumentet', 'kommandoer/skriving.ts:lagtTil'],
  ],
  [
    'Dokumentpunkt',
    'utsagn',
    'hjemmel',
    ['kommandoer/kommando.ts:dokumentet', 'spor/forhold/kommando.ts:valgtVarsel'],
  ],
  [
    'DokumentISaken',
    'relasjon',
    'rettetAv',
    [
      'kommandoer/nyttelast.ts:retting',
      'kommandoer/nyttelast.ts:sammeKorrespondansen',
      'spor/forhold/kommando.ts:valgtVarsel',
      'utledning/dokumentene.ts:dokumenteneI.rett',
      'utledning/dokumentene.ts:gjeldendeDokumenter',
      'utledning/dokumentene.ts:sammeKorrespondanse',
      'utledning/dokumentene.ts:sammeKorrespondanse.siste',
      'utledning/dokumentene.ts:sammeKorrespondanseFeil',
    ],
  ],
  [
    'Utledning',
    'utsagn',
    'dokumentene',
    [
      'kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes',
      'kommandoer/nyttelast.ts:punkteneIRettingen',
      'kommandoer/nyttelast.ts:retting',
      'kommandoer/nyttelast.ts:sammeKorrespondansen',
      'kommandoer/skriving.ts:lagtTil',
      'spor/forhold/kommando.ts:valgtVarsel',
      'utledning/dokumentene.ts:gjeldendeDokumenter',
    ],
  ],
  [
    'HenvisningTilHendelse',
    'relasjon',
    'hendelse element dato',
    ['kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes'],
  ],
  ['Dokumentet', 'relasjon', 'korrespondanse', ['utledning/dokumentene.ts:avvikIHenvisningene']],
  [
    'Punktutkast',
    'kommando',
    'id',
    [
      'kommandoer/kommando.ts:dokumentet',
      'kommandoer/nyttelast.ts:punkteneIRettingen',
      'kommandoer/skriving.ts:lagtTil',
    ],
  ],
  [
    'utledning/dokumentene.ts',
    'predikat',
    'harSagtNoe',
    [
      'kommandoer/nyttelast.ts:korrespondansenFraByggherren',
      'kommandoer/nyttelast.ts:sammeKorrespondansen',
    ],
  ],
  [
    'utledning/dokumentene.ts',
    'predikat',
    'gjeldendeDokumenter',
    [
      'kommandoer/nyttelast.ts:henvisningenIInnlegget',
      'kommandoer/nyttelast.ts:korrespondansenFraByggherren',
    ],
  ],
  [
    'utledning/dokumentene.ts',
    'predikat',
    'varseletIDokumentet',
    ['spor/forhold/kommando.ts:valgtVarsel'],
  ],
  [
    'utledning/dokumentene.ts',
    'predikat',
    'dokumenteneI avvikIHenvisningene',
    ['utledning/utled.ts:utledKravOmEndringsordre'],
  ],
  [
    'utledning/dokumentene.ts:dokumenteneI',
    'utsagn',
    'dokumentene samme feil',
    ['utledning/utled.ts:utledKravOmEndringsordre'],
  ],
  [
    'format/blanketten.ts',
    'relasjon',
    'avvikIKildene',
    ['utledning/dokumentene.ts:avvikIHenvisningene'],
  ],
  // VS-U146 punkt 9, 10 og 17: varslene påberopelsen bygger på, og stedet hvert av dem står.
  [
    'Krav',
    'utsagn',
    'varsler',
    [
      'spor/forhold/format.ts',
      'spor/forhold/tekst.ts',
      'spor/forhold/utledning.ts:varseletEtter322',
      'spor/forhold/utledning.ts:varseletIBrevet',
      'utledning/dokumentene.ts:avvikIHenvisningene',
    ],
  ],
  [
    'VarselIPaaberopelsen',
    'relasjon',
    'id',
    [
      'kommandoer/handlinger.ts:kandidater',
      'spor/forhold/format.ts',
      'spor/forhold/kommando.ts:byttet',
      'spor/forhold/kommando.ts:harVarselet',
      'spor/forhold/kommando.ts:valgtVarsel',
      'spor/forhold/kommando.ts:varsleneIByttet',
      'spor/forhold/tekst.ts',
      'spor/forhold/utledning.ts:varselendringene',
      'spor/forhold/utledning.ts:varseletEtter322',
      'spor/forhold/utledning.ts:varseletIBrevet',
      'utledning/dokumentene.ts:avvikIHenvisningene',
      'utledning/dokumentene.ts:varseletIDokumentet',
    ],
  ],
  [
    'VarselIPaaberopelsen',
    'relasjon',
    'henvisning',
    [
      'spor/forhold/format.ts',
      'spor/forhold/kommando.ts:kontrollerRettingen',
      'spor/forhold/kommando.ts:rettingen',
      'spor/forhold/kommando.ts:valgtVarsel',
      'spor/forhold/kommando.ts:varselendringen',
      'spor/forhold/kommando.ts:varsleneIByttet',
      'spor/forhold/tekst.ts',
      'spor/forhold/utledning.ts:varselendringene',
      'spor/forhold/utledning.ts:varsleneEtterDato',
      'spor/forhold/utledning.ts:varsleneEtterDato.plassen',
      'utledning/dokumentene.ts:avvikIHenvisningene',
      'utledning/dokumentene.ts:varseletIDokumentet',
    ],
  ],
  [
    'VarselIPaaberopelsen.henvisning',
    'relasjon',
    'element',
    [
      'spor/forhold/kommando.ts:valgtVarsel',
      'spor/forhold/tekst.ts',
      'spor/forhold/utledning.ts:elementetMedVarselet',
      'utledning/dokumentene.ts:varseletIDokumentet',
      'utledning/kontroller.ts:viserPaaberopelsenTil',
    ],
  ],
  [
    'VarselIPaaberopelsen.henvisning',
    'utsagn',
    'dato',
    [
      'spor/forhold/kommando.ts:kontrollerRettingen',
      'spor/forhold/kommando.ts:valgtVarsel',
      'spor/forhold/kommando.ts:varselendringen',
      'spor/forhold/kommando.ts:varsleneIByttet',
      'spor/forhold/tekst.ts',
      'spor/forhold/utledning.ts:varselendringene',
      'spor/forhold/utledning.ts:varsleneEtterDato',
    ],
  ],
  [
    'Varselsted',
    'relasjon',
    'dokument',
    [
      'spor/forhold/format.ts',
      'utledning/dokumentene.ts:avvikIHenvisningene',
      'utledning/utled.ts:utledSporene.registrerVarselet',
    ],
  ],
  [
    'Varselsted',
    'relasjon',
    'hendelse',
    [
      'spor/forhold/format.ts',
      'spor/forhold/utledning.ts:avvikIVarslene',
      'spor/forhold/utledning.ts:elementetMedVarselet',
      'spor/forhold/utledning.ts:varsleneEtterDato.plassen',
    ],
  ],
  [
    'spor/forhold/format.ts',
    'relasjon',
    'stedet',
    [
      'spor/forhold/kommando.ts:harVarselet',
      'spor/forhold/tekst.ts',
      'spor/forhold/utledning.ts:avvikIVarslene',
      'spor/forhold/utledning.ts:varseletEtter322',
      'spor/forhold/utledning.ts:varseletIBrevet',
      'utledning/kontroller.ts:viserPaaberopelsenTil',
      'utledning/utled.ts:utledSporene.lesBrevet',
    ],
  ],
  [
    'spor/forhold/format.ts',
    'relasjon',
    'varsleneEtter',
    [
      'spor/forhold/tekst.ts',
      'spor/forhold/utledning.ts:avvikIVarslene',
      'spor/forhold/utledning.ts:varsleneEtterDato',
      'utledning/utled.ts:utledSporene',
      'utledning/utled.ts:utledSporene.varsleneVedForholdssvaret',
    ],
  ],
  [
    'spor/forhold/format.ts',
    'relasjon',
    'kjenteVarsler',
    ['spor/forhold/tekst.ts', 'spor/forhold/utledning.ts:varsleneISaken'],
  ],
  ['spor/forhold/format.ts:varsleneEtter', 'relasjon', 'id', ['spor/forhold/format.ts']],
  [
    'spor/forhold/utledning.ts',
    'relasjon',
    'varsleneEtterDato',
    [
      'kommandoer/handlinger.ts:kandidater',
      'spor/forhold/kommando.ts:byttet',
      'spor/forhold/kommando.ts:harVarselvalget',
      'spor/forhold/kommando.ts:varsleneIByttet',
    ],
  ],
  [
    'spor/forhold/utledning.ts',
    'relasjon',
    'varsleneISaken',
    [
      'kommandoer/handlinger.ts:elementenesSpor',
      'kommandoer/handlinger.ts:kandidater',
      'spor/forhold/kommando.ts:kontrollerRettingen',
      'spor/forhold/kommando.ts:rettingen',
      'spor/forhold/kommando.ts:valgtVarsel',
      'spor/forhold/kommando.ts:varselendringen',
    ],
  ],
  [
    'spor/forhold/utledning.ts',
    'relasjon',
    'varseletIBrevet',
    ['spor/forhold/kommando.ts:valgtVarsel'],
  ],
  [
    'spor/forhold/utledning.ts',
    'relasjon',
    'brevene',
    ['spor/forhold/kommando.ts:varselEtterPaaberopelsen'],
  ],
  [
    'spor/forhold/utledning.ts:varseletEtter322',
    'relasjon',
    'id',
    ['spor/forhold/utledning.ts:elementetMedVarselet'],
  ],
  [
    'spor/forhold/utledning.ts:varseletIBrevet',
    'relasjon',
    'id',
    ['spor/forhold/kommando.ts:valgtVarsel'],
  ],
  // VS-U146 punkt 11: byttet av varselet og rettingen av datoen, og det som er endret siden svaret.
  [
    'Utsagn',
    'relasjon',
    'poster fra varsel',
    ['spor/forhold/format.ts', 'spor/forhold/tekst.ts', 'spor/forhold/utledning.ts:avvikIVarslene'],
  ],
  [
    'Utsagn',
    'relasjon',
    'til',
    [
      'spor/forhold/format.ts',
      'spor/forhold/tekst.ts',
      'spor/forhold/utledning.ts:avvikIVarslene',
      'utledning/dokumentene.ts:avvikIHenvisningene',
      'utledning/utled.ts:utledSporene.sorter',
    ],
  ],
  [
    'KjentVarsel',
    'relasjon',
    'varsel',
    [
      'spor/forhold/format.ts',
      'spor/forhold/kommando.ts:kontrollerRettingen',
      'spor/forhold/kommando.ts:rettingen',
      'spor/forhold/kommando.ts:valgtVarsel',
      'spor/forhold/kommando.ts:varselendringen',
      'spor/forhold/tekst.ts',
      'spor/forhold/utledning.ts:avvikIVarslene',
    ],
  ],
  ['KjentVarsel', 'relasjon', 'paaberopelsen', ['spor/forhold/kommando.ts:kontrollerRettingen']],
  ['KjentVarsel', 'relasjon', 'oppgittI', ['spor/forhold/tekst.ts']],
  [
    'spor/forhold/utledning.ts',
    'predikat',
    'varselendringene',
    ['utledning/utled.ts:utledSporene'],
  ],
  // VS-U146 punkt 12 og 20 (FM-77): det trekket eller aksepten førte til, frosset i brevet. Bare teksten leser det.
  ['Utsagn', 'frosset', 'utfall', ['frosset/brevtekst.ts']],
  ['Forholdsutfall', 'frosset', 'faller_bort', ['frosset/brevtekst.ts']],
  // VS-U146 punkt 14: varselet mangler, kom for sent, eller begge deler.
  ['Standpunkt', 'utsagn', 'mener', ['frosset/linje.ts', 'spor/forhold/tekst.ts']],
  [
    'typer.ts',
    'utsagn',
    'MENER_OM_VARSELET',
    ['format/format.ts', 'regler/svarkontroll.ts:kontrollerForholdet', 'spor/forhold/format.ts'],
  ],
];
