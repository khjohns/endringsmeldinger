/**
 * Radene i `LESBART` for området: utregningen av svaret, standpunktene og det brevet fryser (`frosset/`).
 * Klassene og formen står i `klasse.ts`, og testen i `../arkitektur.test.ts`.
 */

import type { Lesbar } from './klasse.ts';

const UTREGNINGEN_FRA_STANDPUNKTENE = 'spor/vederlag/frysing.ts:utregningenFraStandpunktene';

export const UTREGNINGEN: Lesbar[] = [
  // Utregningen av svaret (utregning.ts), standpunktene (standpunkt.ts) og det brevet fryser.
  ['frosset/utregning.ts', 'regelsett', `regnUtSvar avvikIResultatet utenforOmfanget`],
  // GR-U11: varslingsplikten etter § 32.2 gjelder kategorien. KA-46: innsigelsen mot
  // varselet etter § 34.1.2 avvises der § 34.1.2 ikke gjelder kategorien.
  [
    'frosset/byggeklosser.ts',
    'regelsett',
    'gjelderVarslingsplikten',
    [
      'spor/forhold/kommando.ts:utdypningIForholdet',
      'spor/forhold/kommando.ts:begrunnelseIForholdet',
    ],
  ],
  ['frosset/byggeklosser.ts', 'utsagn', 'standpunktet'],
  // Standpunktene til oppgjørsformen etter § 34.2.2, ett per kravpost (KA-U57 (d)).
  ['frosset/standpunkt.ts', 'predikat', 'enighetsgrunnlag'],
  // Vedtaket 05.10: hvorfor svaret i sporet er subsidiært til forholdet. Brevteksten sier
  // det samme (A2).
  [
    'spor/forhold/frysing.ts',
    'predikat',
    'grunnerFraForholdet',
    ['utledning/utfylling.ts:settSubsidiaer', 'frosset/brevtekst.ts:innsigelseneIForesporselen'],
  ],
  // MM-U13, HF-U35 punkt 10: utledningen regner `preklusjonGodtatt` av den.
  [
    'spor/forhold/frysing.ts',
    'predikat',
    'preklusjonPaaberopt',
    ['spor/forhold/utledning.ts:forholdssvaretsVirkning'],
  ],
  // MM-U43 punkt 8: sammenfallet stemmer med standpunktene i samme frosne brev.
  [
    'frosset/standpunkt.ts',
    'frosset',
    'sammenfallStemmer',
    ['utledning/kontroller.ts:kontrollerSvarene'],
  ],
  ['frosset/utregning.ts:regnUtSvar', 'utsagn', 'krav paaberopelse'],
  [
    'frosset/byggeklosser.ts',
    'regelsett',
    'avvisUkjenteFelt',
    ['spor/frist/frysing.ts', 'spor/forhold/frysing.ts', 'spor/vederlag/frysing.ts'],
  ],
  // #1783: det som er sporets eget i utregningen av svaret.
  ['Svarsutregning', 'regelsett', 'regnUt utenforOmfanget', ['frosset/utregning.ts']],
  ['Utregningsgrunnlag', 'utsagn', 'krav paaberopelse'],
  ['Utregningsgrunnlag', 'relasjon', 'foresporsel'],
  [
    'spor/vederlag/frysing.ts',
    'regelsett',
    'UTREGNING_I_VEDERLAGET SAMMENLIKNES_I_VEDERLAGET',
    ['frosset/utregning.ts'],
  ],
  ['spor/forhold/frysing.ts', 'regelsett', 'UTREGNING_I_FORHOLDET', ['frosset/utregning.ts']],
  [
    'spor/frist/frysing.ts',
    'regelsett',
    'UTREGNING_I_FRISTEN SAMMENLIKNES_I_FRISTEN',
    ['frosset/utregning.ts'],
  ],
  ['frosset/utregning.ts:regnUtSvar', 'relasjon', 'foresporsel'],
  // OV-U115 punkt 19–22: kravpostene og beløpene i dem, som brevet og versjonsreglene leser,
  // og utledningen, som prøver postene i svaret mot dem (OV-U23).
  [
    'spor/vederlag/format.ts',
    'utsagn',
    'kravposterI',
    [
      'spor/vederlag/tekst.ts',
      'frosset/brevdeler.ts',
      'spor/vederlag/utledning.ts',
      'spor/vederlag/kommando.ts',
    ],
  ],
  // KA-U68, OV-U115 punkt 1 og 5: justerte enhetspriser og den andre beregningsregelen, for
  // utfyllingen av lagene i et svarutkast (#1925) og kontrollen av oppgjørsformen (#2025 punkt 2).
  ['Kravpost', 'utsagn', 'justert', ['spor/vederlag/format.ts:justerteEnhetspriser']],
  [
    'spor/vederlag/format.ts',
    'predikat',
    'justerteEnhetspriser denAndreRegelen',
    [
      'spor/vederlag/kommando.ts',
      'regler/vederlag.ts:kontrollerOppgjoersformen',
      'regler/vederlag.ts:ubesvartIKravposten',
      'regler/vederlag.ts:stiltIKravposten',
    ],
  ],
  // KA-U64, KA-U68: varselet og justeringen gjelder justerte enhetspriser (#2025 punkt 2).
  ['spor/vederlag/format.ts', 'predikat', 'justerteEnhetspriser', ['spor/vederlag/utledning.ts']],
  // KA-U64: varselet en kravpost trenger, for standpunktet til varselet i svaret.
  [
    'spor/vederlag/format.ts',
    'predikat',
    'varselhjemmel',
    ['spor/vederlag/kommando.ts', 'spor/vederlag/utledning.ts'],
  ],
  [
    'spor/vederlag/format.ts',
    'regelsett',
    'postenSomStandpunktetGjelder',
    ['spor/vederlag/tekst.ts'],
  ],
  [
    'spor/vederlag/format.ts',
    'regelsett',
    'krevdIKravposten',
    // KA-U72: en kravpost der tilbudet ikke er akseptert, regnes ikke med i beløpet.
    ['spor/vederlag/tekst.ts', 'spor/vederlag/frysing.ts'],
  ],
  // OV-U23, OV-U26: det samlede krevde beløpet og beløpet byggherren godkjenner for hver post.
  ['spor/vederlag/frysing.ts', 'regelsett', 'vederlagsposter', ['spor/vederlag/kommando.ts']],
  ['spor/vederlag/frysing.ts:vederlagsposter', 'regelsett', 'godkjent gjelder svar'],
  // KA-U57 (c) og (d), KA-U59: svaret på hver kravpost i kommandoen, lest ett sted.
  ['spor/vederlag/frysing.ts', 'regelsett', 'kravpostvurderinger', ['spor/vederlag/kommando.ts']],
  ['spor/vederlag/frysing.ts:kravpostvurderinger', 'regelsett', 'post svar'],
  [
    'Kravpostvurdering',
    'utsagn',
    'gjelder vurdering godkjent_beloep aksepterer oensket_oppgjoersform krever_tilbud varslet_i_tide godtar_justering',
  ],
  // #814: standpunktene og utregningen nyttelastkontrollen leste, er de brevet lagrer.
  ['Bygde', 'regelsett', 'standpunkter utregning', ['kommandoer/skriving.ts:svar']],
  // #342, #2011: påberopelsen nyttelastkontrollen regnet svaret mot, er den brevet lagrer.
  ['Bygde', 'relasjon', 'paaberopelse', ['kommandoer/skriving.ts:svar']],
  ['spor/forhold/format.ts:kategori', 'utsagn', 'hovedkategori underkategori'],
  // OV-U23, OV-U115 punkt 19: kravet har kravposter i vederlagsjusteringen.
  ['spor/vederlag/format.ts', 'regelsett', 'kravposterI', ['spor/vederlag/frysing.ts']],
  [
    'Svarvurdering',
    'utsagn',
    'resultat grunnlag_varslet_i_tide hovedkrav_varslet_i_tide kravposter frist_varsel_ok spesifisert_krav_ok foresporsel_svar_ok begrunnelse_ikke_svar vilkar_oppfylt frister hold_tilbake',
  ],
  // #1663, 2a-1b: kommandoens felt oversatt til postene i regelen, og feilene tilbake.
  ['spor/vederlag/frysing.ts:svaretFraVurderingene', 'regelsett', 'svar felt'],
  [
    'regler/vederlag.ts',
    'regelsett',
    'stilteSpoersmaal stiltIKravposten ubesvartIKravposten',
    ['spor/vederlag/kommando.ts:spoersmaaleneIVederlaget', 'spor/vederlag/kommando.ts:besvart'],
  ],
  ['UbesvartIVederlaget', 'regelsett', 'post felt'],
  // #2279: spørsmålene regelen stiller i utkastet, besvart eller ikke.
  ['StiltIVederlaget', 'regelsett', 'besvart'],
  [
    'regler/vederlag.ts:ubesvartIKravposten',
    'utsagn',
    'aksepterer oensket_oppgjoersform krever_tilbud godtar_justering',
  ],
  [
    'UgyldigVurdering',
    'regelsett',
    'feil',
    [
      'spor/vederlag/frysing.ts',
      'regler/vederlag.ts',
      'regler/vederlag.ts:kontrollerSvaretPaaVarselet',
    ],
  ],
  // Kontrollene av vurderingene i svaret, med feltene fra `Svarvurdering` (#1695).
  ['regler/svarkontroll.ts', 'regelsett', 'kontrollerSpesifiseringen', ['spor/frist/frysing.ts']],
  [
    'regler/svarkontroll.ts:maatteForstaaUbesvart',
    'utsagn',
    'spesifisert_krav_ok dager_maatte_forstaa',
  ],
  ['regler/svarkontroll.ts', 'regelsett', 'kontrollerForholdet', ['spor/forhold/frysing.ts']],
  [
    'regler/vederlag.ts',
    'regelsett',
    'kontrollerVarseletForVederlag kontrollerOppgjoersformen',
    [
      'spor/vederlag/frysing.ts',
      'spor/vederlag/kommando.ts:ugyldigIVederlaget',
      'spor/vederlag/kommando.ts:feilIOppgjoersformen',
    ],
  ],
  ['regler/vederlag.ts:kontrollerOppgivelsenEtter344', 'utsagn', 'varslet_i_tide oppgjoersform'],
  // VS-U80: et svar fra løsningen gjentar innsigelsen som står, eller gir den opp.
  [
    'regler/vederlag.ts',
    'regelsett',
    'kontrollerInnsigelsenSomStaar',
    ['spor/vederlag/kommando.ts:feilIVurderingenePaaVarselet'],
  ],
  [
    'regler/vederlag.ts:kontrollerInnsigelsenSomStaar',
    'utsagn',
    'varslet_i_tide hovedkrav_varslet_i_tide',
  ],
  // VS-U79: varselet svaret på et varsel gjelder, og dagen kravene ble sendt.
  [
    'spor/vederlag/kommando.ts',
    'relasjon',
    'hindrerSvaretPaaVarselet',
    ['kommandoer/forutsetninger.ts:henvisning'],
  ],

  // VS-U96 punkt 32 og 33: svaret på varselet etter § 33.4 som står alene.
  [
    'spor/frist/kommando.ts',
    'relasjon',
    'hindrerSvaretPaaFristvarselet',
    ['kommandoer/forutsetninger.ts:henvisning'],
  ],
  [
    'spor/frist/kommando.ts',
    'relasjon',
    'standpunkterPaaFristvarselet',
    ['kommandoer/standpunkter.ts:standpunkter'],
  ],
  [
    'spor/frist/kommando.ts',
    'relasjon',
    'vurderingeneISvaretPaaFristvarselet',
    ['kommandoer/nyttelast.ts:kontrollerSvaretPaaVarselet'],
  ],
  [
    'regler/frist.ts',
    'regelsett',
    'kontrollerSvaretPaaFristvarselet',
    ['spor/frist/kommando.ts:feilIVurderingenePaaFristvarselet'],
  ],
  ['regler/frist.ts:kontrollerSvaretPaaFristvarselet(v)', 'utsagn', 'varslet_i_tide'],
  [
    'spor/frist/format.ts',
    'predikat',
    'svaretGjelderFristvarselet',
    ['spor/frist/frysing.ts', 'spor/frist/tekst.ts'],
  ],
  // VS-U79, VS-U77 punkt 30 og 31: standpunktene i svaret på et varsel som står alene.
  [
    'spor/vederlag/kommando.ts:standpunkterPaaVarselet(v)',
    'utsagn',
    'varslet_i_tide godtar_justering',
  ],
  [
    'spor/vederlag/kommando.ts',
    'relasjon',
    'standpunkterPaaVarselet',
    ['kommandoer/standpunkter.ts:standpunkter'],
  ],
  [
    'spor/vederlag/kommando.ts',
    'relasjon',
    'vurderingeneISvaretPaaVarselet',
    ['kommandoer/nyttelast.ts:kontrollerSvaretPaaVarselet'],
  ],
  [
    'regler/vederlag.ts',
    'regelsett',
    'kontrollerSvaretPaaVarselet',
    ['spor/vederlag/kommando.ts:feilIVurderingenePaaVarselet'],
  ],
  [
    'regler/vederlag.ts:kontrollerSvaretPaaVarselet(v)',
    'utsagn',
    'varslet_i_tide godtar_justering',
  ],
  ['regler/vederlag.ts:kontrollerSvaretPaaVarselet(feil)', 'regelsett', '*'],
  [
    'spor/vederlag/format.ts',
    'predikat',
    'svaretGjelderEtVarsel',
    // VS-U79: tittelen på svaret på varselet.
    ['spor/vederlag/frysing.ts', 'spor/vederlag/tekst.ts', 'frosset/brevtittel.ts'],
  ],
  ['regler/svarkontroll.ts:kontrollerForholdet', 'utsagn', 'resultat grunnlag_varslet_i_tide'],
  // D-7, #2035: når svaret på forholdet må ha en begrunnelse, og punktene den kan stå i.
  ['regler/forhold.ts:begrunnelseskravet', 'utsagn', 'resultat grunnlag_varslet_i_tide'],
  // Vedtaket 05.10 for #235, #2120: frafallet etter kategorien og påberopelsen av § 32.2.
  ['regler/forhold.ts:kanFrafalle', 'regelsett', 'resultater'],
  [
    'regler/forhold.ts',
    'regelsett',
    'begrunnelseskravet BEGRUNNELSESPUNKTENE',
    ['spor/forhold/kommando.ts'],
  ],
  ['regler/vederlag.ts:kontrollerVarseletForVederlag', 'utsagn', 'hovedkrav_varslet_i_tide'],
  [
    'regler/vederlag.ts:kontrollerOppgjoersformen',
    'utsagn',
    'aksepterer oensket_oppgjoersform krever_tilbud varslet_i_tide godtar_justering',
  ],
  ['regler/vederlag.ts:kontrollerOppgjoersformen', 'utsagn', 'oppgjoersform'],
  // #2171: spørsmålene om oppgjørsformen for kravposten, gitt svaret så langt.
  ['regler/vederlag.ts:stiltIKravposten', 'utsagn', 'aksepterer oppgjoersform'],
  [
    'regler/svarkontroll.ts:kontrollerSpesifiseringen',
    'utsagn',
    'spesifisert_krav_ok dager_maatte_forstaa dager',
  ],
  ['spor/vederlag/frysing.ts:utenforOmfanget(v)', 'utsagn', 'hold_tilbake'],
  // KA-U74: byggherrens vurdering av dagene for hver frist, i kravets rekkefølge.
  ['spor/frist/frysing.ts:fristvurderinger(x)', 'utsagn', 'dager dager_maatte_forstaa'],
  ['Dagvurdering', 'relasjon', 'gjelder'],
  ['Dagvurdering', 'utsagn', 'dager dager_maatte_forstaa'],
  ['spor/frist/frysing.ts', 'regelsett', 'fristvurderinger', ['spor/frist/kommando.ts']],
  // #3280: oppgjøret av det som er bestridt (EO-U72–EO-U75).
  ['Fristvurdering', 'utsagn', 'blir_null', ['regler/frist.ts']],
  ['Postbeloep', 'regelsett', 'blir_null', ['regler/vederlag.ts']],
  ['Dagvurdering', 'utsagn', 'blir_null', ['spor/frist/frysing.ts']],
  [
    'Standpunkt',
    'utsagn',
    'blirNull',
    ['spor/frist/frysing.ts', 'kommandoer/handlinger.ts:veienEtterSvaret'],
  ],
  ['spor/frist/frysing.ts:fristvurderinger(x)', 'utsagn', 'blir_null', ['spor/frist/frysing.ts']],
  ['Kravpostvurdering', 'utsagn', 'blir_null', ['spor/vederlag/frysing.ts']],

  // Standpunktene, rekkefølgen og godkjenningen i brevet som ble sendt (MM-U79).
  [
    'Beslutningsgrunnlag',
    'frosset',
    'godkjenner_hele_kravet maa_godtas_paa_nytt',
    ['frosset/standpunkt.ts:sammenfallStemmer'],
  ],
  ['Beslutningsgrunnlag', 'frosset', 'uten_virkning', ['spor/frist/frysing.ts:virksomInnsigelse']],
  ['Dagvurdering', 'regelsett', 'gjelder_ikke', ['spor/frist/frysing.ts:standpunkterIFristen']],
  [
    'Dagvurdering',
    'regelsett',
    'hvis_tapt',
    ['spor/frist/frysing.ts:regnUtFrist', 'spor/frist/frysing.ts:standpunkterIFristen'],
  ],
  ['FRYSING', 'frosset', 'forhold', ['frosset/standpunkt.ts:enighetsgrunnlag']],
  [
    'FRYSING',
    'frosset',
    'frist vederlag',
    ['frosset/frysing.ts:frys', 'frosset/standpunkt.ts:enighetsgrunnlag'],
  ],
  ['FRYSING_I_FORHOLDET', 'frosset', 'utfall vilkaar', ['frosset/standpunkt.ts:enighetsgrunnlag']],
  ['FRYSING_I_VEDERLAGET', 'frosset', 'godkjennerHeleKravet', ['frosset/frysing.ts:frys']],
  [
    'FellesSvar',
    'frosset',
    'beslutningsgrunnlag',
    [
      'frosset/standpunkt.ts:enighetsgrunnlag',
      'frosset/standpunkt.ts:sammenfallStemmer',
      'spor/forhold/frysing.ts:endringsordrenI',
      'spor/frist/frysing.ts:virksomInnsigelse',
    ],
  ],
  [
    'FellesSvar',
    'frosset svar',
    'utregning',
    [
      'spor/frist/frysing.ts:standpunkteneGodkjennerFristen',
      'spor/frist/frysing.ts:utfallIFristen',
      'spor/vederlag/frysing.ts:utfallIVederlaget',
      'spor/vederlag/frysing.ts:standpunkteneGodkjennerVederlaget',
    ],
  ],
  ['FellesSvar', 'relasjon', 'id', ['frosset/standpunkt.ts:enighetsgrunnlag']],
  [
    'FellesSvar',
    'utsagn',
    'standpunkter',
    [
      'frosset/byggeklosser.ts:standpunktet',
      'spor/frist/frysing.ts:standpunkteneGodkjennerFristen',
      'spor/vederlag/frysing.ts:standpunkteneGodkjennerVederlaget',
      UTREGNINGEN_FRA_STANDPUNKTENE,
    ],
  ],
  [
    'Foresporselsrelasjon',
    'relasjon',
    'foresporsler',
    ['spor/frist/frysing.ts:standpunktTilSvaret'],
  ],
  ['Fristrad', 'frosset svar', 'gjelder godkjent_dager', ['spor/frist/frysing.ts:utfallIFristen']],
  [
    'Fristrad',
    'frosset svar',
    'resultat',
    ['spor/frist/frysing.ts:standpunkteneGodkjennerFristen'],
  ],
  [
    'Fristrad.alternativer',
    'frosset svar',
    'dager',
    ['spor/frist/frysing.ts:dageneFraStandpunktene'],
  ],
  [
    'Fristutregning',
    'frosset svar',
    'frister',
    [
      'spor/frist/frysing.ts:standpunkteneGodkjennerFristen',
      'spor/frist/frysing.ts:utfallIFristen',
    ],
  ],
  ['Kravpost', 'utsagn', 'beloep', [UTREGNINGEN_FRA_STANDPUNKTENE]],
  ['Kravpost', 'utsagn', 'justert', ['spor/vederlag/frysing.ts:beregningsregelen']],
  ['Kravpost', 'utsagn', 'saerskilt', ['spor/vederlag/frysing.ts:svaretFraVurderingene']],
  [
    'Kravpostvurdering',
    'regelsett',
    'begrenset_beloep hvis_for_sent oensket_justert saerskilt_mener_om_varselet saerskilt_varslet_i_tide staar_igjen',
    ['spor/vederlag/frysing.ts:svaretFraVurderingene'],
  ],
  [
    'Kravpostvurdering',
    'regelsett',
    'hvis_kravets_form',
    [
      'spor/vederlag/frysing.ts:kravpostvurderinger',
      'spor/vederlag/frysing.ts:svaretFraVurderingene',
    ],
  ],
  ['Postresultat', 'regelsett', 'ledd', ['spor/vederlag/frysing.ts:posteneMedLedd']],
  ['Standpunkt', 'relasjon', 'motVarslene', [UTREGNINGEN_FRA_STANDPUNKTENE]],
  [
    'Standpunkt',
    'utsagn',
    'alleVarslene blirNull godkjenner hvisForSent hvisKravetsForm hvisKravetsOppgjoersform mener oensketJustert rekkefolge staarIgjen',
    [UTREGNINGEN_FRA_STANDPUNKTENE],
  ],
  [
    'Standpunkt',
    'utsagn',
    'dagerMaatteForstaa gjelderIkke hvisTapt',
    ['spor/frist/frysing.ts:dageneFraStandpunktene'],
  ],
  ['SvarPaaForholdet', 'utsagn', 'godkjenner', ['spor/forhold/frysing.ts:avslaarForholdet']],
  ['SvarPaaForholdet', 'utsagn', 'innsigelser', ['spor/forhold/frysing.ts:preklusjonPaaberopt']],
  [
    'SvarPaaForholdet.godkjenner',
    'utsagn',
    'resultat',
    ['spor/forhold/frysing.ts:avslaarForholdet'],
  ],
  [
    'Svarvurdering',
    'regelsett',
    'mener_om_svaret',
    ['spor/frist/frysing.ts:standpunktTilSvaret', 'spor/frist/frysing.ts:vurderingenAvFristen'],
  ],
  [
    'Svarvurdering',
    'regelsett',
    'mener_om_varselet',
    ['spor/frist/frysing.ts:standpunkterIFristen', 'spor/frist/frysing.ts:vurderingenAvFristen'],
  ],
  ['Vederlagsledd', 'frosset svar', 'beloep', ['spor/vederlag/frysing.ts:posteneMedLedd']],
  [
    'Vederlagsutregning',
    'frosset svar',
    'resultat',
    ['spor/vederlag/frysing.ts:standpunkteneGodkjennerVederlaget', UTREGNINGEN_FRA_STANDPUNKTENE],
  ],
  ['Vederlagsutregning', 'frosset svar', 'subsidiaert_resultat', [UTREGNINGEN_FRA_STANDPUNKTENE]],
  [
    'format/skjema.ts',
    'skjema',
    'Uforstaatt',
    ['spor/frist/frysing.ts:dageneFraStandpunktene', UTREGNINGEN_FRA_STANDPUNKTENE],
  ],
  ['frosset/byggeklosser.ts', 'frosset', 'svarplikt3412', ['frosset/frysing.ts:frys']],
  [
    'frosset/byggeklosser.ts',
    'regelsett',
    'gjelderVarslingsplikten',
    ['frosset/frysing.ts:svaretBlirEndringsordre'],
  ],
  ['frosset/frysing.ts:frys(data)', 'rad', 'spor utregning', ['frosset/frysing.ts:frys']],
  ['frosset/standpunkt.ts', 'frosset', 'FRYSING', ['frosset/frysing.ts:frys']],
  [
    'regler/svarkontroll.ts',
    'regelsett',
    'kontrollerAntallVedTap',
    ['spor/frist/frysing.ts:regnUtFrist'],
  ],
  [
    'regler/svarkontroll.ts',
    'regelsett',
    'kontrollerTapstallet',
    ['spor/frist/frysing.ts:kontrollerDagtall'],
  ],
  [
    'regler/vederlag.ts',
    'regelsett',
    'foerstVedFastSum formrekkefolgen',
    ['spor/vederlag/frysing.ts:?'],
  ],
  [
    'regler/vederlag.ts',
    'regelsett',
    'girIkkeOppgjoer',
    ['spor/vederlag/frysing.ts:prinsipaltIVederlaget'],
  ],
  [
    'regler/vederlag.ts',
    'regelsett',
    'kontrollerVarseletForKravposten',
    ['spor/vederlag/frysing.ts:regnUtVederlag'],
  ],
  ['regler/vederlag.ts', 'regelsett', 'lesVederlag', [UTREGNINGEN_FRA_STANDPUNKTENE]],
  ['regler/vederlag.ts', 'regelsett', 'postnoekkel', ['spor/vederlag/frysing.ts:posteneMedLedd']],
  [
    'spor/forhold/format.ts',
    'predikat',
    'godkjennerForholdet',
    ['frosset/frysing.ts:svaretBlirEndringsordre'],
  ],
  [
    'spor/frist/format.ts',
    'frosset svar',
    'utregningIFristen',
    [
      'spor/frist/frysing.ts:standpunkteneGodkjennerFristen',
      'spor/frist/frysing.ts:utfallIFristen',
    ],
  ],
  [
    'spor/frist/format.ts',
    'predikat',
    'erInnsigelseIFristen',
    [
      'spor/frist/frysing.ts:dageneFraStandpunktene',
      'spor/frist/frysing.ts:kontrollerUnntak',
      'spor/frist/frysing.ts:virksomInnsigelse',
    ],
  ],
  [
    'spor/frist/format.ts',
    'utsagn',
    'vilkaarForFriststandpunkt',
    [
      'spor/frist/frysing.ts:dageneFraStandpunktene',
      'spor/frist/frysing.ts:dageneFraStandpunktene.faltBort',
    ],
  ],
  [
    'spor/frist/frysing.ts',
    'frosset',
    'standpunkteneGodkjennerFristen',
    ['frosset/standpunkt.ts:sammenfallStemmer'],
  ],
  [
    'spor/frist/frysing.ts:fristvurderinger(x)',
    'regelsett',
    'gjelder_ikke hvis_tapt',
    ['spor/frist/frysing.ts:fristvurderinger'],
  ],
  [
    'spor/frist/frysing.ts:kontrollerDagtall',
    'regelsett',
    'begrenset hindret tap',
    ['spor/frist/frysing.ts:dageneFraStandpunktene'],
  ],
  [
    'spor/frist/frysing.ts:standpunkterIFristen',
    'regelsett',
    'alle',
    ['spor/frist/frysing.ts:standpunkterIFristen'],
  ],
  [
    'spor/frist/frysing.ts:standpunkterIFristen',
    'relasjon',
    'gjelder',
    ['spor/frist/frysing.ts:standpunkterIFristen'],
  ],
  [
    'spor/frist/frysing.ts:vilkaarForDagtall',
    'regelsett',
    'hindret tap',
    ['spor/frist/frysing.ts:kontrollerDagtall'],
  ],
  [
    'spor/vederlag/format.ts',
    'frosset svar',
    'oppgjoeretIKravpostene',
    ['spor/vederlag/frysing.ts:prinsipaltIVederlaget'],
  ],
  [
    'spor/vederlag/format.ts',
    'frosset svar',
    'utregningIVederlaget',
    ['spor/vederlag/frysing.ts:standpunkteneGodkjennerVederlaget', UTREGNINGEN_FRA_STANDPUNKTENE],
  ],
  [
    'spor/vederlag/format.ts',
    'predikat',
    'erInnsigelseIVederlaget',
    ['spor/vederlag/frysing.ts:standpunkteneGodkjennerVederlaget'],
  ],
  [
    'spor/vederlag/format.ts',
    'predikat',
    'harKrevdTilbud',
    ['spor/vederlag/frysing.ts:utfallIVederlaget'],
  ],
  [
    'spor/vederlag/format.ts',
    'predikat',
    'justerteEnhetspriser',
    ['spor/vederlag/frysing.ts:kravpostvurderinger'],
  ],
  ['spor/vederlag/format.ts', 'utsagn', 'varsleneMedHjemmel', [UTREGNINGEN_FRA_STANDPUNKTENE]],
  [
    'spor/vederlag/format.ts:oppgjoeretIKravpostene',
    'frosset svar',
    'beloep gjelder godtatt',
    ['spor/vederlag/frysing.ts:prinsipaltIVederlaget'],
  ],
  [
    'spor/vederlag/frysing.ts',
    'frosset',
    'standpunkteneGodkjennerVederlaget',
    ['frosset/standpunkt.ts:sammenfallStemmer'],
  ],
];
