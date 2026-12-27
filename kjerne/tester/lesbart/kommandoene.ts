/**
 * Radene i `LESBART` for området: kommandoene og kontrollen av dem (`kommandoer/`).
 * Klassene og formen står i `klasse.ts`, og testen i `../arkitektur.test.ts`.
 */

import type { Lesbar } from './klasse.ts';

export const KOMMANDOENE: Lesbar[] = [
  // Kommandoene og kontrollen av dem.
  [
    'Kommando',
    'kommando',
    'type spor svar innhold varsel varsler erstatter regelversjon sendt hjemmel dokumentasjon gjelder',
  ],
  // GR-U22: hjemmelen i en ny påberopelsesversjon sammenliknes med gjeldende versjon.
  [
    'Kommando.innhold',
    'utsagn',
    'hovedkategori underkategori',
    ['spor/forhold/kommando.ts:kategorisperre'],
  ],
  // GR-U40 punkt 7: endringsordren i underkategorien endringsordre står.
  ['Kommando.innhold', 'utsagn', 'endringsordre', ['spor/forhold/kommando.ts:kategorisperre']],
  // KA-U79, GFK-U23: fristene i fristkravet kontrolleres mot fristtabellen.
  ['Kommando.innhold', 'kommando', 'frister', ['spor/frist/kommando.ts:fristIkkeRegistrert']],
  ['Svarutkast', 'kommando', 'spor gjelder regelversjon vurderinger'],
  ['Svarutkast', 'kommando', 'resultat', ['kommandoer/nyttelast.ts']],
  // B-13: feltene klienten regnet ut, sammenliknet med serverens (`SAMMENLIKNES`).
  ['frosset/utregning.ts:avvikIResultatet(klient)', 'kommando', '*'],
  ['frosset/utregning.ts:avvikIResultatet(server)', 'regelsett', '*'],
  ['frosset/utregning.ts:avvikIResultatet(fra)', 'kommando', '*'],
  ['frosset/utregning.ts:avvikIResultatet(rad)', 'regelsett', '*'],
  [
    'frosset/utregning.ts:avvikIResultatet',
    'regelsett',
    'sti serveren',
    [
      'kommandoer/nyttelast.ts:kontrollerSvar',
      'kommandoer/nyttelast.ts:kontrollerSvaretPaaVarselet',
    ],
  ],
  ['Handlingsnoekkel', 'kommando', 'type spor gjelder hjemmel'],
  ['frosset/brevdeler.ts', 'kontekst', 'norskDato', ['kommandoer/skriving.ts:frysBrevdelene']],
  // #1703: nøkkelen i den tilbudte handlingen. De andre feltene leses bare av visningen.
  ['TilbudtHandling', 'kommando', 'noekkel'],
  // LV-U14: ID-ene i kommandoen slås opp i vedleggene serveren leste (arbeidsvalg 3 i #790).
  ['kommandoer/kommando.ts', 'kommando', 'formfeil vedleggI'],
  ['kommandoer/kommando.ts:formfeil', 'kommando', 'type'],
  ['kommandoer/kommando.ts:formenIKravet', 'kommando', 'spor innhold'],
  ['kommandoer/kommando.ts:svareneIBrevet', 'kommando', 'svar'],
  // MM-U47 punkt 2 og designdelen: innlegget har en tittel og en tekst.
  ['kommandoer/kommando.ts:formenIInnlegget(kommando)', 'kommando', 'tittel utdypning'],
  // MM-U47, designdelen: tittelen parten skrev, fryses i brevet, og ingen regel leser den.
  ['Kommando', 'kommando', 'tittel', ['kommandoer/skriving.ts:skriv']],
  // MM-U47 punkt 2: innlegget viser til et brev i saken.
  ['format/leser.ts', 'rad', 'dokumenterI', ['kommandoer/nyttelast.ts:henvisningenIInnlegget']],
  ['Utledning', 'utsagn', 'journal', ['kommandoer/nyttelast.ts:henvisningenIInnlegget']],
  // GR-U34 punkt 1 og 6 (OV-U45): byggherrens svar på spørsmålet, som skrivingen lagrer som
  // henvisningen, og dokumentet byggherren viser til.
  [
    'SvaretUtenforLoesningen',
    'kommando',
    'svart_utenfor_loesningen',
    [
      'kommandoer/nyttelast.ts:svaretUtenforLoesningen',
      'kommandoer/skriving.ts:henvisningTilSvaret',
    ],
  ],
  [
    'Dokumentet',
    'utsagn',
    'korrespondanse dato identifikasjon',
    ['kommandoer/nyttelast.ts:svaretUtenforLoesningen'],
  ],
  ['Dokument', 'relasjon', 'id', ['kommandoer/nyttelast.ts:henvisningenIInnlegget']],
  // KA-U76, KA-U79: avvisningen av fristene, med fristen som står to ganger (#2763 4b).
  [
    'spor/frist/kommando.ts:fristeneIKravetStrider',
    'predikat',
    'avvisning',
    ['spor/frist/kommando.ts:fristsperre'],
  ],
  // Kravversjonen utkastet til svaret gjelder, i lagene.
  [
    'kommandoer/utkastlag.ts',
    'relasjon',
    'kravetUtkastetGjelder',
    ['spor/vederlag/kommando.ts:lagIVederlaget', 'spor/frist/kommando.ts:lagIFristen'],
  ],
  // OV-U150 punkt 2: dokumentet en retting viser til, kontrollert mot utledningen.
  ['Kommando', 'kommando', 'retter', ['kommandoer/nyttelast.ts:nyttelastkontroll']],
  // VS-U70: datoen varselet og kravet ble sendt, i kontrollen av påberopelsen.
  ['Dokument', 'relasjon', 'id', ['utledning/dagene.ts:datoenDetBleSendt']],
  // OV-U5: bestemmelsen i hvert av TEs varsler, også det registrerte etter § 32.2 (VS-U34), og
  // varslene etter § 34.3.3 og § 34.4 (VS-U48, VS-U52), med arbeidet (VS-U87 punkt 27) og
  // kunnskapsdatoen (VS-U86 punkt 12).
  ['Varselposten', 'kommando', 'hjemmel arbeid klar_over_utgiftene'],
  // OV-U5: varselet i sporet, som handlingsnøkkelen uten hjemmel gjelder.
  // #1703: også hjemmelen i den tilbudte handlingen, så visningen ikke utleder den.
  [
    'VARSEL_I_SPORET',
    'relasjon',
    'frist vederlag',
    ['kommandoer/forutsetninger.ts', 'kommandoer/handlinger.ts:handling'],
  ],
  ['kommandoer/forutsetninger.ts', 'relasjon', 'VARSEL_I_SPORET', ['kommandoer/handlinger.ts']],
  ['kommandoer/forutsetninger.ts', 'predikat', 'forutsetninger noekkel'],
  // KA-U1, HF-U8: meldingen når aksepten ikke gjelder det gjeldende svaret, lik i
  // forutsetningene og nyttelastkontrollen.
  ['kommandoer/forutsetninger.ts', 'brevtekst', 'ELDRE_SVAR', ['kommandoer/nyttelast.ts']],
  ['kommandoer/nyttelast.ts', 'predikat', 'nyttelastkontroll'],
  ['kommandoer/avvisning.ts', 'predikat', 'avvisning'],
  // VS-U79: et svar på et varsel gjelder varselet.
  ['kommandoer/standpunkter.ts:svaretsVarsel', 'relasjon', 'spor gjelder'],
  // VS-U96 punkt 38: svaret bare på varselet i kravversjonen, og kravpostene det gjelder.
  ['kommandoer/standpunkter.ts:svaretsVarsel', 'kommando', 'bare_varselet'],
  ['kommandoer/avvisning.ts:handlingsnoekler.paaVarselet', 'kommando', 'bare_varselet'],
  [
    'Svarutkast',
    'kommando',
    'bare_varselet',
    [
      'kommandoer/skriving.ts:svar',
      'kommandoer/nyttelast.ts:kontrollerSvar',
      'kommandoer/nyttelast.ts:revisjonen',
      // #2451.
      'kommandoer/kommando.ts:svareneIBrevet',
      // #2840.
      'kommandoer/lag.ts:lagForSvaretBarePaaVarslene',
    ],
  ],
  // VS-U96 punkt 33 og 38: kjeden svarene bare på varselet står i.
  ['utledning/kontroller.ts', 'relasjon', 'svarkjeden', ['kommandoer/nyttelast.ts:revisjonen']],
  [
    'VarsleneIKravet',
    'relasjon',
    'krav poster',
    [
      'kommandoer/standpunkter.ts:standpunkter',
      'kommandoer/nyttelast.ts:kontrollerSvaretPaaVarselet',
      'kommandoer/lag.ts:lagForSvaretBarePaaVarslene',
    ],
  ],
  [
    'spor/frist/kommando.ts',
    'relasjon',
    'fristvarseletIKravet',
    ['kommandoer/standpunkter.ts:svaretsVarsel', 'kommandoer/forutsetninger.ts:henvisning'],
  ],
  [
    'spor/vederlag/kommando.ts',
    'relasjon',
    'kravposteneSomVarsler ubesvartePoster',
    ['kommandoer/standpunkter.ts:svaretsVarsel'],
  ],
  ['VarseletIKravposten', 'relasjon', 'id hjemmel'],
  [
    'spor/vederlag/kommando.ts',
    'relasjon',
    'varseletSvaretGjelder',
    ['kommandoer/standpunkter.ts:svaretsVarsel'],
  ],
  // VS-U96 punkt 32: varselet etter § 33.4 som står alene, et svar gjelder.
  [
    'spor/frist/kommando.ts',
    'relasjon',
    'fristvarseletSvaretGjelder',
    ['kommandoer/standpunkter.ts:svaretsVarsel', 'kommandoer/forutsetninger.ts:henvisning'],
  ],
  // VS-U79, VS-U96 punkt 32: varselet som står alene, et svar gjelder, i vederlaget eller fristen.
  [
    'kommandoer/standpunkter.ts',
    'relasjon',
    'svaretsVarsel',
    [
      'kommandoer/lag.ts:lagForSvaretBarePaaVarslene',
      'kommandoer/avvisning.ts:handlingsnoekler.paaVarselet',
      'kommandoer/nyttelast.ts:kontrollerSvar',
      'kommandoer/nyttelast.ts:svarbrevet',
      'kommandoer/nyttelast.ts:revisjonen',
    ],
  ],
  ['Svaretsvarsel', 'relasjon', 'id hjemmel'],
  ['kommandoer/lag.ts:lagForVarselsvaret', 'relasjon', 'id hjemmel'],
  [
    'typer.ts',
    'relasjon',
    'SPOR KRAVSPOR VARSELSPOR erKravspor erVarselhjemmel erKravpostvarselhjemmel erStandpunktTilVarsel erVederlagsvarselhjemmel erSvarbarVarselhjemmel utenGren',
  ],
  // Avvisningen med regelkoden og meldingen, felles for forutsetningene, nyttelasten og skrivingen.
  ['typer.ts', 'predikat', 'avvis'],
  // OV-U32: laget en fryst virkning står i, og laget i et svarutkast (#1400).
  [
    'frosset/byggeklosser.ts',
    'frosset',
    'laget',
    [
      'frosset/linje.ts',
      'spor/frist/frysing.ts',
      'kommandoer/utkastlag.ts',
      'spor/vederlag/frysing.ts',
      'spor/vederlag/tekst.ts',
      'spor/forhold/kommando.ts:lagIForholdet',
    ],
  ],
  // OV-U32, OV-U33: lagene i et svarutkast regnes som brevet regner dem (S1-A i #1400).
  [
    'frosset/standpunkt.ts',
    'predikat',
    'virkninger',
    [
      'kommandoer/utkastlag.ts:lageneIUtkastet',
      'frosset/frysing.ts:beslutningsgrunnlag',
      'spor/forhold/kommando.ts:lagIForholdet',
    ],
  ],
  // GR-U7 og MM-U9: sammenfallet og begrensningen etter § 34.1.3 (VS-U5), lest når brevet fryses.
  // VS-U77 punkt 9 og 12, OV-U115 punkt 25: et svar som ikke sier noe om varselet der
  // innsigelsen står, gir ikke sammenfall (#2316).
  ['frosset/standpunkt.ts', 'frosset', 'sammenfallet', ['frosset/frysing.ts:beslutningsgrunnlag']],
  // VS-U137 punkt 8: heller ikke når byggherren må ta stilling for en kravpost og svaret tier.
  [
    'frosset/standpunkt.ts',
    'relasjon',
    'tierOmUavklart',
    ['frosset/frysing.ts:beslutningsgrunnlag'],
  ],
  // VS-U80, VS-U81: innsigelsene fra svarene før som svaret leses med, når brevet fryses og i
  // lagene i utkastet.
  [
    'frosset/standpunkt.ts',
    'relasjon',
    'innsigelserSvaretLesesMed',
    ['frosset/frysing.ts:beslutningsgrunnlag', 'kommandoer/utkastlag.ts:lageneIUtkastet'],
  ],
  [
    'frosset/byggeklosser.ts',
    'relasjon',
    'innsigelserSomTies',
    ['frosset/standpunkt.ts:innsigelserSvaretLesesMed'],
  ],
  ['TaustVarsel', 'relasjon', 'gjelder hjemmel', ['frosset/byggeklosser.ts:innsigelserSomTies']],
  ['spor/vederlag/frysing.ts', 'frosset', 'begrensningen', ['spor/vederlag/tekst.ts']],
  // #1783: det som er sporets eget i frysingen av svaret.
  [
    'Svarsfrysing',
    'frosset',
    'virkninger utfall godkjennerHeleKravet tausOmVarselet vilkaar',
    ['frosset/standpunkt.ts'],
  ],
  // VS-U77 punkt 9 og 12: varslene i kravet svaret ikke sier noe om (#2316), og VS-U81: lagene
  // og utregningen med innsigelsene fra svarene før.
  [
    'VarselIKravet',
    'relasjon',
    'gjelder hjemmel',
    [
      'frosset/standpunkt.ts',
      'frosset/byggeklosser.ts:innsigelserSomTies',
      'spor/vederlag/frysing.ts',
      'spor/vederlag/tekst.ts',
    ],
  ],
  ['spor/forhold/frysing.ts', 'frosset', 'FRYSING_I_FORHOLDET', ['frosset/standpunkt.ts']],
  ['spor/vederlag/frysing.ts', 'frosset', 'FRYSING_I_VEDERLAGET', ['frosset/standpunkt.ts']],
  ['spor/frist/frysing.ts', 'frosset', 'FRYSING_I_FRISTEN', ['frosset/standpunkt.ts']],
  // #1783: lesereglene i 4.2 som er sporets egne.
  [
    'Sporskontroller',
    'predikat',
    'kravene svaret svaretBarePaaVarselet leserDatoen svaretKanGodtas saken',
    [
      'utledning/utled.ts',
      'utledning/utfylling.ts',
      'utledning/kontroller.ts',
      'utledning/predikater.ts',
    ],
  ],
  // Skrivingen i sporet (#1783).
  [
    'Sporsskriving',
    'kommando',
    'kravinnhold varsler svaret postvarsler varseletISvaret kontekstsperre',
    ['kommandoer/skriving.ts'],
  ],

  // #2126: én form for vedleggs-ID-en, så samme vedlegg er samme nøkkel overalt.
  [
    'kommandoer/vedlegg.ts',
    'relasjon',
    'vedleggsnoekkel',
    ['kommandoer/kommando.ts', 'kommandoer/skriving.ts:skriv'],
  ],
  ['spor/vederlag/kommando.ts', 'kommando', 'SKRIVING_I_VEDERLAGET', ['kommandoer/skriving.ts']],
  // VS-U98, #3210: varselet i brevet som også er det første etter § 34.1.2.
  [
    'utledning/varslene.ts',
    'relasjon',
    'varselIBrevetOgsaaEtter3412',
    ['kommandoer/skriving.ts:brevtekstFor'],
  ],
  // VS-U77 punkt 9 og 12: innsigelsene fra svarene før, når svaret fryses (#2316, #2750).
  [
    'utledning/innsigelser.ts',
    'relasjon',
    'innsigelseneISporene',
    [
      'kommandoer/skriving.ts:skriv',
      'kommandoer/skriving.ts:frysBrev',
      // VS-U108, #2736: om standpunktet i utkastet står i brevet, med innsigelsene som skrivingen.
      'kommandoer/utkastlag.ts:iBrevet',
    ],
  ],
  // VS-U110 og VS-U137 punkt 12: innsigelsene et «i tide» svarer på.
  [
    'utledning/innsigelser.ts',
    'relasjon',
    'innsigelserAaSvarePaa',
    [
      'spor/vederlag/kommando.ts:kanSvareITide',
      'kommandoer/nyttelast.ts:sierNoeOmVarselet',
      // VS-U146 punkt 12: frafallet i utkastet til svaret på forholdet.
      'spor/forhold/kommando.ts:lagIForholdet',
    ],
  ],
  // VS-U137 punkt 10: innsigelsene byggherren må ta stilling til.
  [
    'utledning/innsigelser.ts',
    'relasjon',
    'uavklarteInnsigelser',
    [
      'spor/vederlag/kommando.ts:feilIVurderingeneBarePaaVarselet',
      'spor/vederlag/kommando.ts:oppgivelseUtenInnsigelse',
      'spor/vederlag/kommando.ts:lagIVederlaget',
    ],
  ],
  [
    'utledning/innsigelser.ts',
    'relasjon',
    'innsigelseneFoer',
    [
      // Leserne i kommandoen før flyttingen til utledningen (VS-U81).
      'spor/vederlag/kommando.ts:feilIVurderingenePaaVarselet',
      'spor/vederlag/kommando.ts:feilIVurderingeneBarePaaVarselet',
      'spor/vederlag/kommando.ts:oppgivelseUtenInnsigelse',
      'spor/vederlag/kommando.ts:lagIVederlaget',
      // VS-U81: utregningen og lagene i utkastet leser innsigelsene som frysingen.
      'kommandoer/nyttelast.ts:kontrollerSvar',
      'kommandoer/utkastlag.ts:lageneIUtkastet',
      'spor/frist/kommando.ts:utfylt',
    ],
  ],
  [
    'InnsigelseFoer',
    'relasjon',
    'gjelder hjemmel',
    [
      'kommandoer/nyttelast.ts:sierNoeOmVarselet',
      'spor/frist/kommando.ts:utfylt',
      'spor/vederlag/kommando.ts',
    ],
  ],
  [
    'kommandoer/nyttelast.ts',
    'predikat',
    'utenInnsigelseAvvisning',
    ['kommandoer/lag.ts:lagForVarselsvaret'],
  ],
  ['kommandoer/nyttelast.ts:utenInnsigelseAvvisning', 'relasjon', 'standpunkter'],
  ['kommandoer/nyttelast.ts:sierNoeOmVarselet', 'relasjon', 'spor gjelder'],
  [
    'kommandoer/nyttelast.ts:medSvarPaaVarsler',
    'relasjon',
    'kontroll utenInnsigelse',
    ['kommandoer/nyttelast.ts:svarbrevet', 'kommandoer/nyttelast.ts:revisjonen'],
  ],
  ['spor/forhold/kommando.ts', 'kommando', 'SKRIVING_I_FORHOLDET', ['kommandoer/skriving.ts']],
  // Lagene i et svarutkast i sporet (#1778).
  ['spor/vederlag/kommando.ts', 'predikat', 'lagIVederlaget', ['kommandoer/lag.ts']],
  ['spor/forhold/kommando.ts', 'predikat', 'lagIForholdet', ['kommandoer/lag.ts']],
  ['spor/forhold/kommando.ts:lagIForholdet(feil)', 'regelsett', 'resultat grunnlag_varslet_i_tide'],
  ['spor/frist/kommando.ts', 'predikat', 'lagIFristen', ['kommandoer/lag.ts']],
  // #2821: utkastflaten for svaret på et varsel leser feltene i `feil` som den selv fører.
  [
    'kommandoer/lag.ts:grunnFor(feilene)',
    'regelsett',
    'varselet.varslet_i_tide varselet.godtar_justering varselet.hovedkrav_varslet_i_tide',
  ],
  // #2840: utkastflaten for svaret bare på varslene i kravet leser feltene i `feil` som
  // `feilIVurderingeneBarePaaVarselet` fører, og kravpostene i utkastet.
  [
    'kommandoer/lag.ts:lagForSvaretBarePaaVarslene.grunn(feil)',
    'regelsett',
    'varselet.varslet_i_tide varselet.godtar_justering varselet.hovedkrav_varslet_i_tide varslet_i_tide godtar_justering hovedkrav_varslet_i_tide *',
  ],
  ['kommandoer/lag.ts:lagForSvaretBarePaaVarslene(feil)', 'regelsett', 'kravposter'],
  ['kommandoer/lag.ts:lagForSvaretBarePaaVarslene', 'kommando', 'kravposter gjelder'],
  // #1925: et ubesvart spørsmål i svarutkastet regnes som besvart uten innsigelse (S1-A).
  [
    'spor/frist/kommando.ts:utfylt',
    'kommando',
    'v ubesvart stilte',
    ['spor/frist/kommando.ts:lagIFristen'],
  ],
  [
    'spor/frist/kommando.ts',
    'relasjon',
    'SPOERSMAALET.*',
    ['spor/frist/kommando.ts:fristspoersmaalForPunkt'],
  ],
  ['spor/frist/kommando.ts:utfylt(r)', 'kommando', 'dager_maatte_forstaa'],
  // Spørsmålene regelsettet krever svar på i fristen, også i lagene i et svarutkast (#1925, #2025).
  ['regler/frist.ts', 'regelsett', 'paakrevdeSpoersmaal', ['spor/frist/kommando.ts:utfylt']],
  [
    'spor/frist/frysing.ts',
    'predikat',
    'fristkravet',
    ['spor/frist/kommando.ts:utfylt', 'spor/frist/kommando.ts:ugyldigIFristen'],
  ],
  // #2156 punkt 1: svarene i et svarutkast kontrollene avviser når svaret sendes, lest av de
  // samme kontrollene, med feltene i feilene.
  [
    'regler/frist.ts',
    'regelsett',
    'kontroller',
    ['spor/frist/kommando.ts:ugyldigIFristen', 'spor/frist/frysing.ts:regnUtFrist'],
  ],
  [
    'spor/frist/frysing.ts',
    'regelsett',
    'vurderingenAvFristen dagerMaatteForstaa',
    ['spor/frist/kommando.ts:ugyldigIFristen'],
  ],
  [
    'regler/vederlag.ts',
    'regelsett',
    'kontroller',
    ['spor/vederlag/kommando.ts:ugyldigIVederlaget'],
  ],
  [
    'spor/frist/kommando.ts:ugyldigIFristen(feil)',
    'regelsett',
    'godkjent_dager spesifisert_krav_ok',
  ],
  [
    'kommandoer/utkastlag.ts',
    'regelsett',
    'avvisteFelt',
    [
      'spor/frist/kommando.ts:ugyldigIFristen',
      'spor/vederlag/kommando.ts:ugyldigIVederlaget',
      'spor/vederlag/kommando.ts:feilIOppgjoersformen',
      'spor/vederlag/kommando.ts:oppgivelseUtenInnsigelse',
      'spor/vederlag/kommando.ts:feilIVurderingeneBarePaaVarselet',
      'spor/forhold/kommando.ts:lagIForholdet',
      'spor/vederlag/kommando.ts:feilIVurderingenePaaVarselet',
      'spor/frist/kommando.ts:feilIVurderingenePaaFristvarselet',
    ],
  ],
  [
    'kommandoer/utkastlag.ts',
    'regelsett',
    'avvisteVurderinger',
    [
      'spor/vederlag/kommando.ts:oppgivelseUtenInnsigelse',
      'spor/vederlag/kommando.ts:vurderingeneISvaretPaaVarselet',
      'spor/vederlag/kommando.ts:vurderingeneISvaretBarePaaVarselet',
      'spor/frist/kommando.ts:vurderingeneISvaretPaaFristvarselet',
    ],
  ],
  // #2171: svarene på kravposten kontrollen av oppgjørsformen avviser, tas ut før lagene regnes.
  ['spor/vederlag/kommando.ts:utenAvvisteSvar(iOppgjoersformen.get(post.id))', 'regelsett', '*'],
  // OV-U106: feilene i oppgjørsformen for den særskilte posten.
  ['spor/vederlag/kommando.ts:utenAvvisteSvar(iOppgjoersformen.get(SAERSKILT))', 'regelsett', '*'],
  [
    'kommandoer/utkastlag.ts',
    'kommando',
    'utenom',
    ['spor/frist/kommando.ts:lagIFristen', 'spor/vederlag/kommando.ts:lagIVederlaget'],
  ],
  [
    'SpoersmaalIUtkastet',
    'kommando',
    'spoersmaal gjelder',
    ['kommandoer/utkastlag.ts', 'kommandoer/lag.ts'],
  ],
  // OV-U32, OV-U33: lagene i utkastet regnet som brevet regner dem, felles for sporene.
  [
    'kommandoer/utkastlag.ts',
    'predikat',
    'forutsetningene',
    ['spor/vederlag/kommando.ts', 'spor/frist/kommando.ts', 'spor/forhold/kommando.ts'],
  ],
  [
    'kommandoer/utkastlag.ts',
    'predikat',
    'lageneIUtkastet',
    ['spor/vederlag/kommando.ts', 'spor/frist/kommando.ts'],
  ],
  // VS-U108, #2736: forholdet regner lagene uten `lageneIUtkastet`.
  ['kommandoer/utkastlag.ts', 'predikat', 'iBrevet', ['spor/forhold/kommando.ts:lagIForholdet']],
  [
    'kommandoer/utkastlag.ts:lageneIUtkastet',
    'predikat',
    'grunner virkning lag etikett iBrevet',
    ['spor/vederlag/kommando.ts', 'spor/frist/kommando.ts'],
  ],
  // Nyttelastkontrollen i sporet (#1783).
  [
    'Sporsnyttelast',
    'predikat',
    'begrunnelse svarsperre kravsperre utdypning',
    ['kommandoer/nyttelast.ts'],
  ],
  ['spor/vederlag/kommando.ts', 'predikat', 'NYTTELAST_I_VEDERLAGET', ['kommandoer/nyttelast.ts']],
  [
    'spor/forhold/kommando.ts',
    'predikat',
    'NYTTELAST_I_FORHOLDET kontrollerKorrigering',
    ['kommandoer/nyttelast.ts'],
  ],
  // Formen på kravet i sporet (#1783).
  ['Kravform', 'kommando', 'feil', ['kommandoer/kommando.ts']],
  ['spor/vederlag/kommando.ts', 'kommando', 'KRAVFORM_I_VEDERLAGET', ['kommandoer/kommando.ts']],
  ['spor/forhold/kommando.ts', 'kommando', 'KRAVFORM_I_FORHOLDET', ['kommandoer/kommando.ts']],
  [
    'Sporsforutsetninger',
    'predikat',
    'svaret kravet trekket aksepten foresporsel',
    ['kommandoer/forutsetninger.ts'],
  ],
  // VS-U19, VS-U27, VS-U30, VS-U31: forespørselen etter § 33.6.2 i sporet som har den (#1783).
  ['Foresporselsforutsetninger', 'predikat', 'sende svare', ['kommandoer/forutsetninger.ts']],
  [
    'spor/vederlag/kommando.ts',
    'predikat',
    'FORUTSETNINGER_I_VEDERLAGET',
    ['kommandoer/forutsetninger.ts'],
  ],
  [
    'spor/forhold/kommando.ts',
    'predikat',
    'FORUTSETNINGER_I_FORHOLDET korrigering',
    ['kommandoer/forutsetninger.ts'],
  ],
  [
    'spor/frist/kommando.ts',
    'predikat',
    'FORUTSETNINGER_I_FRISTEN',
    ['kommandoer/forutsetninger.ts'],
  ],
  ['spor/frist/kommando.ts', 'predikat', 'NYTTELAST_I_FRISTEN', ['kommandoer/nyttelast.ts']],
  ['spor/frist/kommando.ts', 'kommando', 'KRAVFORM_I_FRISTEN', ['kommandoer/kommando.ts']],
  ['spor/frist/kommando.ts', 'kommando', 'SKRIVING_I_FRISTEN', ['kommandoer/skriving.ts']],
  [
    'spor/vederlag/utledning.ts',
    'predikat',
    'KONTROLLER_I_VEDERLAGET',
    ['utledning/kontroller.ts'],
  ],
  ['spor/forhold/utledning.ts', 'predikat', 'KONTROLLER_I_FORHOLDET', ['utledning/kontroller.ts']],
  ['spor/frist/utledning.ts', 'predikat', 'KONTROLLER_I_FRISTEN', ['utledning/kontroller.ts']],
  // KA-U92: veien til enighet om byggherrens forrige svar i et kravspor. Av brevteksten leses bare
  // at brevet har punktet «Forbehold».
  ['Dokument', 'brevtekst', 'brevtekst', ['kommandoer/handlinger.ts:harForbehold']],
  ['Dokument', 'relasjon', 'id', ['kommandoer/handlinger.ts:harForbehold']],
  ['Utledning', 'rad', 'journal', ['kommandoer/handlinger.ts:harForbehold']],
  ['format/leser.ts', 'rad', 'dokumenterI', ['kommandoer/handlinger.ts:harForbehold']],
  ['format/brevet.ts', 'brevtekst', 'FORBEHOLDET', ['kommandoer/handlinger.ts:harForbehold']],
  ['Avsnitt', 'brevtekst', 'punkt', ['kommandoer/handlinger.ts:harForbehold']],
  ['spor/frist/kommando.ts', 'predikat', 'ENIGHETSVEI_I_FRISTEN', ['kommandoer/handlinger.ts']],
  [
    'spor/vederlag/kommando.ts',
    'predikat',
    'ENIGHETSVEI_I_VEDERLAGET',
    ['kommandoer/handlinger.ts'],
  ],
  ['Sporutledning', 'relasjon', 'sisteSvar', ['kommandoer/handlinger.ts:enighetsveien']],
  ['Enighetsvei', 'predikat', 'art innhold', ['kommandoer/handlinger.ts:enighetsveien']],
  [
    'kommandoer/nyttelast.ts',
    'predikat',
    'kravsperren',
    ['kommandoer/handlinger.ts:enighetsveien'],
  ],
  ['Svar', 'frosset svar', 'utregning', ['kommandoer/handlinger.ts:veienEtterSvaret']],
  [
    'Sporsenighetsvei',
    'predikat',
    'tallene innsigelse kravet',
    ['kommandoer/handlinger.ts:veienEtterSvaret'],
  ],
  ['spor/frist/format.ts', 'frosset svar', 'dageneILagene', ['spor/frist/kommando.ts']],
  ['spor/frist/format.ts', 'predikat', 'erInnsigelseIFristen', ['spor/frist/kommando.ts']],
  [
    'spor/poster/utledning.ts',
    'predikat',
    'motForrigeVersjon',
    ['spor/frist/kommando.ts:godkjentFristkrav', 'spor/vederlag/kommando.ts:godkjentVederlagskrav'],
  ],
  [
    'spor/poster/utledning.ts:motForrigeVersjon',
    'predikat',
    'trekker uendret',
    ['spor/frist/kommando.ts:godkjentFristkrav', 'spor/vederlag/kommando.ts:godkjentVederlagskrav'],
  ],
  ['spor/vederlag/format.ts', 'frosset svar', 'beloepeneILagene', ['spor/vederlag/kommando.ts']],
  ['spor/vederlag/format.ts', 'predikat', 'erInnsigelseIVederlaget', ['spor/vederlag/kommando.ts']],
  // § 33.6.2 (VS-U19, VS-U31, HF-U1): utsagnene i saken lesereglene for forespørselen leser,
  // gjennom `Sporskontroller.saken` (#1783).
  [
    'Saksutsagn',
    'relasjon',
    'dokumenter foresporsler henvisninger elementer besvart',
    ['spor/frist/utledning.ts'],
  ],
  // Det utledningen leser av forholdet (#1783), som var i utled.ts før flyttingen.
  [
    'spor/forhold/utledning.ts',
    'predikat',
    'kontrollerKorrigeringene opplysningerOmDatoen forholdssvaretsVirkning',
    ['utledning/utled.ts'],
  ],
  // GR-U9: en aksept av et frafall, også i et svar som ikke er gjeldende (#2022 punkt 3).
  ['spor/forhold/utledning.ts', 'predikat', 'frafaller', ['utledning/aksepten.ts:akseptenStrider']],
  [
    'spor/forhold/format.ts',
    'utsagn',
    'kategori',
    [
      'spor/frist/format.ts:hindringenEtter',
      'spor/forhold/frysing.ts',
      'frosset/byggeklosser.ts',
      'spor/vederlag/frysing.ts',
      'spor/vederlag/kommando.ts:lagIVederlaget',
      'spor/forhold/kommando.ts:korrigering',
      'spor/forhold/kommando.ts:kontrollerKorrigering',
      'spor/forhold/kommando.ts:lagIForholdet',
    ],
  ],
  [
    'spor/forhold/format.ts',
    'utsagn',
    'innholdIForholdet',
    [
      'frosset/brevtekst.ts',
      'spor/forhold/tekst.ts',
      'spor/forhold/utledning.ts:opplysningerOmDatoen',
      'spor/forhold/kommando.ts:kategorisperre',
    ],
  ],
  [
    'spor/vederlag/format.ts',
    'utsagn',
    'innholdIVederlaget',
    ['spor/vederlag/utledning.ts', 'spor/vederlag/tekst.ts'],
  ],
  [
    'spor/frist/format.ts',
    'utsagn',
    'innholdIFristen',
    [
      'spor/frist/tekst.ts',
      'spor/frist/frysing.ts',
      'spor/frist/utledning.ts',
      'spor/frist/kommando.ts:godkjentFristkrav',
      'spor/frist/kommando.ts:lagIFristen',
      'spor/frist/kommando.ts:ugyldigIFristen',
    ],
  ],
  // U-1, KA-U79: fristen slik kontrakten betegner den, i brevet og i meldingene.
  [
    'spor/frist/format.ts',
    'brevtekst',
    'betegnelsen',
    ['spor/frist/tekst.ts', 'spor/frist/utledning.ts'],
  ],
  // Hjemmelen for hindringen, i brevet og skjemaene (KA-U81, #1925).
  ['spor/frist/format.ts', 'brevtekst', 'hindringenEtter', ['spor/frist/tekst.ts']],
  // #2280: det et standpunkt rammer et senere lag med, i skjemaet og visningen (OV-U32, OV-U117).
  ['spor/frist/format.ts', 'predikat', 'innsigelsenIFristen', ['spor/frist/kommando.ts']],
  ['spor/vederlag/format.ts', 'predikat', 'innsigelsenIVederlaget', ['spor/vederlag/tekst.ts']],
  ['spor/forhold/format.ts', 'predikat', 'innsigelsenIForholdet', ['spor/forhold/kommando.ts']],
  [
    'spor/vederlag/format.ts',
    'predikat',
    'innsigelsenIVederlaget',
    ['spor/vederlag/kommando.ts:rammerIVederlaget'],
  ],
  [
    'spor/vederlag/format.ts',
    'predikat',
    'rammerKravposten',
    ['spor/vederlag/kommando.ts:rammerIVederlaget'],
  ],
  ['InnsigelseIVederlaget', 'predikat', 'innsigelse oppgjoersform gjelder'],
  ['VARSELSPOR', 'relasjon', '32.2 33.4 34.1.2 34.1.3 34.3.3 34.4'],
  ['format/skjema.ts', 'skjema', 'erObjekt feilI tekst erKalenderdato ukjenteFelt'],
  // #373: det basen ikke kan lagre, avvises før kommandoen vurderes.
  [
    'format/skjema.ts',
    'skjema',
    'tekstSomIkkeKanLagres',
    ['kommandoer/skriving.ts:formen', 'kommandoer/opprettelse.ts:opprettelse'],
  ],
  // #801: et tegn PDF-en av brevet ikke kan vise, avvises før brevet skrives.
  [
    'format/skjema.ts',
    'skjema',
    'kommandoenHarTegnSomIkkeKanVises',
    ['kommandoer/skriving.ts:skriv', 'kommandoer/opprettelse.ts:opprettelse'],
  ],
  ['format/skjema.ts', 'skjema', 'tegnSomIkkeKanVises', ['kommandoer/skriving.ts:skriv']],
  ['format/tegnsett.ts', 'skjema', 'SETTBARE_TEGN', ['format/skjema.ts:kanSettes']],
  ['Avsnitt', 'brevtekst', 'laast', ['kommandoer/skriving.ts:skriv']],
  // Opprettelsen av saken (#664): kommandoen og raden `sak_opprettet` den gir.
  ['Opprettelse', 'kommando', 'sakstittel', ['kommandoer/opprettelse.ts:opprettelse']],
  ['format/skjema.ts', 'skjema', 'objekt TEKST', ['kommandoer/opprettelse.ts']],
  ['format/format.ts', 'rad', 'FORMAT SAK_OPPRETTET', ['kommandoer/opprettelse.ts:opprettelse']],
  // #2998: henvisningsraden, med det serveren stempler.
  [
    'Henvisningskontekst',
    'kontekst',
    'sakId versjon eventId tidspunkt aktoerId part teamId',
    ['kommandoer/henvisning.ts'],
  ],
  ['format/skjema.ts.TYPER', 'skjema', '*'],
  [
    'format/skjema.ts:feilI(s)',
    'skjema',
    `$ref anyOf type const enum minLength pattern minItems minimum exclusiveMinimum items properties
     required additionalProperties`,
  ],
  ['format/skjema.ts:feilI(s).properties', 'skjema', '*'],
  ['format/skjema.ts:oppslag(d)', 'skjema', '*'],
  [
    'Kontekst',
    'kontekst',
    'sakId aktoerId part teamId tidspunkt nyId sakskode kontraktsforkortelse kontraktsfrister',
  ],
  // GFK-U23, KA-U79: fristtabellen for prosjektet, som serveren leser i skrivetransaksjonen.
  ['Registrertfrist', 'kontekst', 'fristId nummer navn', ['spor/frist/kommando.ts']],
  // LV-U27, LV-U44: sakens kode i tittelen.
  ['Sakskode', 'kontekst', 'kode loepenummer', ['format/brevet.ts']],
  // LV-U44, S3 i #1497: brevteksten omtaler saken og tidligere brev med koden.
  [
    'format/brevet.ts',
    'brevtekst',
    'sakensKode',
    ['frosset/brevtekst.ts', 'frosset/brevtittel.ts'],
  ],
  // LV-U53, LV-U24: merkingen fryses i brevet når det skrives, og leseren prøver den (#1570).
  [
    'format/brevet.ts',
    'brevtekst',
    'brevmerking avvikIMerkingen',
    ['kommandoer/skriving.ts:frysBrevdelene', 'format/leser.ts:kontrollerBrevfeltene'],
  ],
  // LV-U53: henvisningen til et tidligere brev bruker merkingen som er frosset på det.
  ['Dokument', 'brevtekst', 'merking', ['frosset/brevtekst.ts', 'frosset/brevdeler.ts']],
  // LV-U42, D1 A i #1497: typen registrert korrespondanse, i skjemaene.
  ['typer.ts', 'skjema', 'KORRESPONDANSETYPER', ['format/format.ts', 'kommandoer/kommando.ts']],
  // KT-U12, arbeidsvalget 15.12 i #2996: sakstypen kjernen oppretter.
  ['typer.ts', 'skjema', 'KRAV_OM_ENDRINGSORDRE', ['kommandoer/opprettelse.ts']],
  // #2997: sakstypene kjernen har regler for, i skjemaet for `sak_opprettet`.
  ['typer.ts', 'skjema', 'SAKSTYPENE', ['format/format.ts']],
  // GR-U34 punkt 6: dokumenttypene i henvisningen, i skjemaene.
  ['typer.ts', 'skjema', 'DOKUMENTTYPER', ['format/format.ts', 'kommandoer/kommando.ts']],
  // OV-U79: sendemåten for et brev, i skjemaene.
  ['typer.ts', 'skjema', 'SENDEMAATER', ['format/format.ts', 'kommandoer/kommando.ts']],
  ['Kjerne', 'kontekst', 'regler format leserformat'],
  // EO-U49 punkt 1, 5–8 og 20, #2999 del 1b: utstedelsen av endringsordren i en ny EO-sak.
  [
    'Utstedelse',
    'kommando',
    'sakstittel omfatter beskrivelse konsekvenser',
    ['kommandoer/endringsordre.ts:utstedelse'],
  ],
  ['LestAnnenSak', 'relasjon', 'journal sakskode'],
  [
    'kommandoer/endringsordre.ts:hindrer',
    'relasjon',
    'avvisning sak',
    ['kommandoer/endringsordre.ts:utstedelse'],
  ],
  [
    'kommandoer/endringsordre.ts:utstedelse',
    'kontekst',
    'sendes inngaarI',
    ['kommandoer/endringsordre.ts:utstedelse'],
  ],
  [
    'format/skjema.ts',
    'skjema',
    'objekt TEKST tekstSomIkkeKanLagres kommandoenHarTegnSomIkkeKanVises tegnSomIkkeKanVises',
    ['kommandoer/endringsordre.ts'],
  ],
  ['format/format.ts', 'rad', 'SAK_OPPRETTET', ['kommandoer/endringsordre.ts:utstedelse']],
  ['format/format.ts', 'skjema', 'KONSEKVENSER', ['kommandoer/endringsordre.ts']],
  ['format/leser.ts', 'rad', 'lesJournal', ['kommandoer/endringsordre.ts']],
  ['format/brevet.ts', 'brevtekst', 'sakensKode', ['kommandoer/endringsordre.ts']],
  ['kommandoer/kommando.ts', 'skjema', 'BREVFELT BREVFELTENE', ['kommandoer/endringsordre.ts']],
  [
    'kommandoer/skriving.ts',
    'brevtekst',
    'Skrivefeil forhaandsvistBrev frysBrevdelene tekstavvik',
    ['kommandoer/endringsordre.ts:utstedelse'],
  ],
  [
    'frosset/brevdeler.ts',
    'brevtekst',
    'KanIkkeUttrykkes',
    ['kommandoer/endringsordre.ts:utstedelse'],
  ],
  [
    'frosset/brevtekst.ts',
    'brevtekst',
    'endringsordretekst endringsordretittel',
    ['kommandoer/endringsordre.ts:utstedelse'],
  ],
  ['Avsnitt', 'brevtekst', 'laast overskrift', ['kommandoer/endringsordre.ts:utstedelse']],
  // EO-U49 punkt 7, 8 og 19, MM-U2: det i KOE-saken som hindrer, lest av utledningen.
  [
    'spor/forhold/utledning.ts',
    'predikat',
    'forholdetErEnEndring forholdetErIkkeBesvartEllerAvslaatt',
    ['kommandoer/endringsordre.ts:hindrer'],
  ],
  ['utledning/predikater.ts', 'predikat', 'kanInngaaIEo', ['kommandoer/endringsordre.ts:hindrer']],
  ['Utledning', 'relasjon', 'inngaarIEndringsordre', ['kommandoer/endringsordre.ts:hindrer']],
  ['InngaarIEndringsordre', 'relasjon', 'sak', ['kommandoer/endringsordre.ts:hindrer']],
  ['Utledning', 'predikat', 'begrensninger', ['kommandoer/endringsordre.ts:utstedelse']],
  ['Utledning.begrensninger', 'predikat', 'grunn', ['kommandoer/endringsordre.ts:utstedelse']],
  // LV-U47: en KOE-sak uten kode omtales med tittelen i avvisningen.
  ['Domenehendelse', 'utsagn', 'sakstype tittel', ['kommandoer/endringsordre.ts:hindrer']],
  ['Krav', 'relasjon', 'dokument', ['kommandoer/endringsordre.ts:hindrer']],
  ['Dokument', 'relasjon', 'id', ['kommandoer/endringsordre.ts:hindrer']],
  // LV-U53, #3060: endringsordren viser til påberopelsen med merkingen og datoen.
  ['frosset/brevdeler.ts', 'brevtekst', 'omtalen', ['kommandoer/endringsordre.ts:hindrer']],
  ['Journalrad', 'rad', 'data', ['kommandoer/endringsordre.ts:utstedelse']],
  ['typer.ts', 'skjema', 'ENDRINGSORDRE KRAV_OM_ENDRINGSORDRE', ['kommandoer/endringsordre.ts']],
  // EO-U49 punkt 1: handlingene i en KOE-sak avvises i en EO-sak.
  ['Utledning', 'relasjon', 'journal', ['kommandoer/forutsetninger.ts:forutsetninger']],
  ['Domenehendelse', 'utsagn', 'sakstype', ['kommandoer/forutsetninger.ts:forutsetninger']],
  ['typer.ts', 'skjema', 'ENDRINGSORDRE', ['kommandoer/forutsetninger.ts']],
  // EO-U49 punkt 21–24 og 69–70 (#2999 del 2): postene og avslagene prøves mot kravene i sakene.
  [
    'Endringsordrepost',
    'utsagn',
    'beloep fradrag gjelder justert omtale oppgjoersform overslag saerskilt spor',
    ['kommandoer/poster.ts'],
  ],
  ['Kravet', 'relasjon', 'betegnelse gjelder saerskilt spor', ['kommandoer/poster.ts']],
  ['PostIKommandoen', 'kommando', 'frister frister.navn', ['kommandoer/poster.ts']],
  ['Postfrist', 'kommando', 'dager frist_id nummer', ['kommandoer/poster.ts']],
  ['SakenForPostene', 'relasjon', 'kravene omtalt enighet', ['kommandoer/poster.ts']],
  [
    'spor/frist/kommando.ts',
    'kommando',
    'fristerIkkeRegistrert registrertFrist',
    ['kommandoer/poster.ts'],
  ],
  [
    'format/format.ts',
    'skjema',
    'VEDERLAG_I_POSTEN POSTFRIST_I_KOMMANDOEN',
    ['kommandoer/endringsordre.ts'],
  ],
  [
    'kommandoer/endringsordre.ts:hindrer',
    'relasjon',
    'forPostene',
    ['kommandoer/endringsordre.ts:utstedelse'],
  ],
  ['Utsagn', 'kommando', 'saerskilt', ['kommandoer/poster.ts']],
  ['Vederlagsinnhold', 'utsagn', 'saerskilt', ['kommandoer/poster.ts:kraveneISaken']],
  ['Vederlagsinnhold.saerskilt', 'utsagn', 'rigg_og_drift', ['kommandoer/poster.ts:kraveneISaken']],
  ['kommandoer/poster.ts:gjengirEnigheten', 'relasjon', 'sak', ['kommandoer/poster.ts']],
  ['kommandoer/poster.ts:postene', 'relasjon', 'kravet sak', ['kommandoer/poster.ts']],
  ['regler/beloep.ts', 'regelsett', 'UgyldigBeloep', ['kommandoer/poster.ts']],
  ['spor/vederlag/format.ts', 'utsagn', 'innholdIVederlaget', ['kommandoer/poster.ts']],
  // EO-U49 punkt 21 og 25, EO-U52: kjernen avgjør om posten gjengir enigheten.
  [
    'spor/frist/utledning.ts',
    'predikat',
    'enighetenOmDagene fristnoekkel',
    ['kommandoer/poster.ts', 'kommandoer/endringsordre.ts:hindrer'],
  ],
  [
    'spor/frist/utledning.ts:enighetenOmDagene',
    'predikat',
    'dager holder',
    ['kommandoer/poster.ts', 'kommandoer/endringsordre.ts:hindrer'],
  ],
  ['Postene', 'relasjon', 'avslag poster', ['kommandoer/endringsordre.ts:utstedelse']],
  ['Utstedelse', 'kommando', 'avslag poster', ['kommandoer/endringsordre.ts:utstedelse']],
  ['kommandoer/poster.ts', 'kommando', 'kraveneISaken postene', ['kommandoer/endringsordre.ts']],
  // #3175: bestridelsen av utsagn i en endringsordre, erstatningen og telleregelen.
  ['BREVTEKSTENS_ORDLYD', 'brevtekst', 'sak', ['kommandoer/bestridelse.ts']],
  ['Bestridelsen', 'utsagn', 'utsagn', ['kommandoer/bestridelse.ts']],
  ['Bestridelsen', 'utsagn', 'endringsordre', ['kommandoer/endringsordre.ts']],
  ['Bestrider', 'kommando', 'endringsordre utsagn', ['kommandoer/bestridelse.ts']],
  ['BestridtI', 'relasjon', 'sak utsagn', ['kommandoer/bestridelse.ts']],
  ['BestridtISaken', 'relasjon', 'b krevd omtale', ['kommandoer/poster.ts']],
  ['BestridtUtsagn', 'frosset', 'id spor staar', ['kommandoer/bestridelse.ts']],
  // EO-U58, EO-U65, EO-U68, EO-U69: kravposten mot et bestridt fradrag.
  ['Bestridelsen', 'utsagn', 'utsagn', ['spor/vederlag/kommando.ts:kravetMotFradraget']],
  ['Utledning', 'utsagn', 'bestridelsen', ['spor/vederlag/kommando.ts:kravetMotFradraget']],
  ['Kravpost', 'utsagn', 'oppgjoersform', ['spor/vederlag/kommando.ts:motFradragMedBeloep']],
  [
    'Kravpost',
    'utsagn',
    'beloep',
    [
      'spor/vederlag/kommando.ts:motFradragUtenBeloep',
      'spor/vederlag/kommando.ts:godkjentVederlagskrav',
    ],
  ],
  [
    'spor/vederlag/utledning.ts',
    'predikat',
    'byggherrenHarBedtOmTilbud',
    ['spor/vederlag/kommando.ts:motFradragUtenBeloep'],
  ],
  [
    'spor/vederlag/utledning.ts',
    'relasjon',
    'sisteUtgaveAvKravposten sisteUtgaveAvSaerskilt',
    ['spor/vederlag/kommando.ts:kravetMotFradraget'],
  ],
  ['frosset/tekst.ts', 'brevtekst', 'kroner', ['spor/vederlag/kommando.ts:motFradragUtenBeloep']],
  ['BestridtUtsagn', 'frosset', 'id', ['kommandoer/endringsordre.ts']],
  ['BestridtUtsagn', 'frosset', 'id spor', ['kommandoer/poster.ts']],
  ['Dokument', 'relasjon', 'merking', ['kommandoer/bestridelse.ts']],
  ['Domenehendelse', 'brevtekst', 'sakstype tittel', ['kommandoer/bestridelse.ts']],
  ['ENDRINGSORDRENS_ORD', 'brevtekst', 'bestridt sakene', ['kommandoer/bestridelse.ts']],
  ['ENDRINGSORDRENS_ORD', 'brevtekst', 'erstatter', ['kommandoer/endringsordre.ts']],
  [
    'ENDRINGSORDRENS_ORD.bestridt',
    'brevtekst',
    'avslag endringsordre post',
    ['kommandoer/bestridelse.ts'],
  ],
  [
    'ENDRINGSORDRENS_ORD.bestridt.avslag',
    'brevtekst',
    'frist kravpost produktivitet',
    ['kommandoer/bestridelse.ts'],
  ],
  ['ENDRINGSORDRENS_ORD.erstatter', 'brevtekst', 'avslag post', ['kommandoer/endringsordre.ts']],
  ['Endringsordrepost', 'utsagn', 'beloep saerskilt spor', ['kommandoer/bestridelse.ts']],
  ['Endringsordrepost', 'utsagn', 'erstatter', ['kommandoer/poster.ts']],
  [
    'GodtattBestridelse',
    'predikat',
    'deresRef endringsordre omtale utsagn',
    ['kommandoer/skriving.ts'],
  ],
  ['Henvisning', 'relasjon', 'utsagn', ['kommandoer/henvisning.ts']],
  ['Journalrad', 'rad', 'data event_id sak_id', ['kommandoer/bestridelse.ts']],
  ['Journalrad.data', 'rad', 'utsagn', ['kommandoer/bestridelse.ts']],
  ['Kommando', 'kommando', 'bestrider', ['kommandoer/bestridelse.ts']],
  ['Kommando', 'kommando', 'bestrider', ['kommandoer/skriving.ts']],
  ['Kontekst', 'kontekst', 'endringsordren', ['kommandoer/skriving.ts']],
  ['Kravet', 'relasjon', 'betegnelse gjelder saerskilt spor', ['kommandoer/bestridelse.ts']],
  ['LestEndringsordre', 'kontekst', 'journal sakId saker sakskode', ['kommandoer/bestridelse.ts']],
  ['Postene', 'brevtekst', 'omtaler', ['kommandoer/endringsordre.ts']],
  ['SakenForPostene', 'relasjon', 'bestridt', ['kommandoer/poster.ts']],
  ['Utledning', 'utsagn', 'bestridelsen', ['kommandoer/bestridelse.ts']],
  ['Utledning', 'utsagn', 'bestridelsen', ['kommandoer/endringsordre.ts']],
  ['Utsagn', 'utsagn', 'omfatter saerskilt', ['kommandoer/bestridelse.ts']],
  ['Vederlagsinnhold', 'utsagn', 'kravposter saerskilt', ['kommandoer/bestridelse.ts']],
  ['Vederlagsinnhold.saerskilt', 'utsagn', 'produktivitet', ['kommandoer/bestridelse.ts']],
  ['format/brevet.ts', 'brevtekst', 'sakensKode', ['kommandoer/bestridelse.ts']],
  ['format/leser.ts', 'rad', 'lesJournal', ['kommandoer/bestridelse.ts']],
  ['frosset/brevdeler.ts', 'brevtekst', 'omtalen', ['kommandoer/bestridelse.ts']],
  [
    'frosset/ordlyd.ts',
    'brevtekst',
    'BREVTEKSTENS_ORDLYD ENDRINGSORDRENS_ORD liste',
    ['kommandoer/bestridelse.ts'],
  ],
  ['frosset/ordlyd.ts', 'brevtekst', 'ENDRINGSORDRENS_ORD', ['kommandoer/endringsordre.ts']],
  [
    'utledning/endringsordre.ts',
    'predikat',
    'postensNavn',
    ['kommandoer/bestridelse.ts', 'kommandoer/endringsordre.ts'],
  ],
  ['kommandoer/bestridelse.ts', 'predikat', 'kravetIBestridelsen', ['kommandoer/nyttelast.ts']],
  ['kommandoer/bestridelse.ts', 'predikat', 'bestridelsen', ['kommandoer/skriving.ts']],
  ['kommandoer/bestridelse.ts:bestridelsen', 'predikat', 'k', ['kommandoer/bestridelse.ts']],
  [
    'kommandoer/bestridelse.ts:bestridelsen.andre',
    'predikat',
    'omtalt u',
    ['kommandoer/bestridelse.ts'],
  ],
  [
    'kommandoer/bestridelse.ts:bestridelsen.navn',
    'predikat',
    'k sak',
    ['kommandoer/bestridelse.ts'],
  ],
  [
    'kommandoer/bestridelse.ts:henvisningForBestridelsen',
    'predikat',
    'art endringsordre utsagn',
    ['kommandoer/bestridelse.ts'],
  ],
  [
    'kommandoer/bestridelse.ts:henvisningForBestridelsen.utsagn',
    'predikat',
    'id',
    ['kommandoer/bestridelse.ts'],
  ],
  [
    'kommandoer/endringsordre.ts:utstedelse',
    'kontekst',
    'endringsordrene',
    ['kommandoer/endringsordre.ts'],
  ],
  ['kommandoer/poster.ts', 'kommando', 'kraveneISaken', ['kommandoer/bestridelse.ts']],
  ['kommandoer/skriving.ts:brevtekstFor', 'brevtekst', 'bestridelsen', ['kommandoer/skriving.ts']],
  ['kommandoer/skriving.ts:skriv(data)', 'rad', 'utsagn', ['kommandoer/skriving.ts']],
  ['spor/forhold/format.ts', 'utsagn', 'innholdIForholdet', ['kommandoer/bestridelse.ts']],
  ['spor/vederlag/format.ts', 'utsagn', 'innholdIVederlaget', ['kommandoer/bestridelse.ts']],
  ['typer.ts', 'skjema', 'ENDRINGSORDRE', ['kommandoer/bestridelse.ts']],
  [
    'utledning/bestridelsen.ts',
    'predikat',
    'gjortOpp godtattAvslaatt ikkeOpphevet opphevedeGrupper',
    ['kommandoer/bestridelse.ts'],
  ],
  [
    'utledning/bestridelsen.ts',
    'predikat',
    'virksommeBestridelser',
    ['kommandoer/endringsordre.ts'],
  ],
  [
    'utledning/endringsordre.ts',
    'predikat',
    'bestridelseneIEndringsordren endringsordrebrevet erstatter utsagneneIEndringsordren',
    ['kommandoer/bestridelse.ts'],
  ],
  ['kommandoer/poster.ts', 'predikat', 'kravetsNoekkel', ['kommandoer/bestridelse.ts']],
  [
    'utledning/endringsordre.ts',
    'predikat',
    'endringsordrebrevet utsagneneIEndringsordren',
    ['kommandoer/endringsordre.ts'],
  ],
  ['TilleggetIGruppen', 'predikat', 'erstattede erstattet nye poster', ['kommandoer/poster.ts']],
  // #3280: oppgjøret av det som er bestridt (EO-U72–EO-U75).
  ['Endringsordrepost', 'relasjon', 'id', ['kommandoer/bestridelse.ts']],
  [
    'Endringsordrepost',
    'utsagn',
    'fradrag frister justert oppgjoersform',
    ['kommandoer/bestridelse.ts'],
  ],
  ['Kommando', 'kommando', 'bekrefter_lavere_krav', ['kommandoer/bestridelse.ts']],
  ['Kravet', 'relasjon', 'bestrider', ['kommandoer/bestridelse.ts']],
  ['Kravpost', 'relasjon', 'bestrider', ['kommandoer/bestridelse.ts']],
  [
    'Svarutkast.vurderinger',
    'kommando',
    'frister kravposter produktivitet_blir_null',
    ['kommandoer/bestridelse.ts'],
  ],
  ['kommandoer/bestridelse.ts:bestridelsen', 'frosset', 'staar', ['kommandoer/bestridelse.ts']],
  ['kommandoer/bestridelse.ts:nulletISvaret', 'kommando', 'gjelder', ['kommandoer/bestridelse.ts']],
  [
    'kommandoer/bestridelse.ts:nulletISvaret.blirNull',
    'kommando',
    'blir_null',
    ['kommandoer/bestridelse.ts'],
  ],
  ['spor/frist/format.ts', 'utsagn', 'innholdIFristen', ['kommandoer/bestridelse.ts']],
  [
    'spor/vederlag/format.ts',
    'utsagn',
    'kravposterI krevdIVederlaget',
    ['kommandoer/bestridelse.ts'],
  ],
  ['Kravet', 'relasjon', 'bestrider gjelder', ['kommandoer/endringsordre.ts']],
  ['utledning/endringsordre.ts', 'predikat', 'gjeldendeKravene', ['kommandoer/endringsordre.ts']],
  ['utledning/telling.ts', 'predikat', 'krevdFor', ['kommandoer/endringsordre.ts']],
  ['kommandoer/bestridelse.ts', 'predikat', 'nulletISvaret', ['kommandoer/nyttelast.ts']],
  ['Bestridt', 'relasjon', 'sak x', ['kommandoer/poster.ts']],
  ['Endringsordrepost', 'utsagn', 'frister', ['kommandoer/poster.ts']],
  ['Endringsordrepost', 'relasjon', 'id', ['kommandoer/poster.ts']],
  ['Kravene', 'relasjon', 'kravet', ['kommandoer/poster.ts']],
  ['Kravet', 'relasjon', 'bestrider', ['kommandoer/poster.ts']],
  ['frosset/oppgjoerstekst.ts', 'brevtekst', 'omtalenAvPosten', ['kommandoer/poster.ts']],
  [
    'utledning/oppgjoeret.ts',
    'predikat',
    'dageneMotDetSomStaar erFradrag erstattesMed kravetMotDetSomStaar somStaar staarEtterAvslaget',
    ['kommandoer/poster.ts'],
  ],
  ['Bestridelsen', 'utsagn', 'utsagn', ['spor/vederlag/kommando.ts']],
  ['Kravpostvurdering', 'utsagn', 'blir_null', ['spor/vederlag/kommando.ts']],
  ['Svarvurdering', 'utsagn', 'produktivitet_blir_null', ['spor/vederlag/kommando.ts']],
  ['Utledning', 'utsagn', 'bestridelsen', ['spor/vederlag/kommando.ts']],
  [
    'spor/vederlag/kommando.ts:medKravposter(p)',
    'kommando',
    'bestrider',
    ['spor/vederlag/kommando.ts'],
  ],
  [
    'utledning/oppgjoeret.ts',
    'predikat',
    'beloepetSomStaar erFradrag somStaar utsagnetKravpostenBestrider',
    ['spor/vederlag/kommando.ts'],
  ],
  ['Oppgjoersendring', 'predikat', 'forskjellen', ['kommandoer/bestridelse.ts']],
  [
    'frosset/oppgjoerstekst.ts',
    'brevtekst',
    'endringsteksten omtalenAvPosten',
    ['kommandoer/bestridelse.ts'],
  ],
  [
    'utledning/oppgjoeret.ts',
    'predikat',
    'bestridtAvKravet dageneBlir erFradrag erstattesMed gjelderFristen gruppen posteneBlir somStaar staarEtterAvslaget utsagnetKravpostenBestrider',
    ['kommandoer/bestridelse.ts'],
  ],
  ['utledning/oppgjoeret.ts:Oppgjoeret', 'predikat', 'blir foer', ['kommandoer/poster.ts']],
  ['utledning/telling.ts', 'predikat', 'tilleggeneIEndringsordren', ['kommandoer/poster.ts']],
  ['BeloepIPosten', 'utsagn', 'bestrider saerskilt', ['kommandoer/bestridelse.ts']],
  ['utledning/oppgjoeret.ts', 'predikat', 'erstattesMed', ['kommandoer/endringsordre.ts']],
  ['utledning/bestridelsen.ts', 'predikat', 'kraveneSomStaar', ['kommandoer/poster.ts']],
  // OV-U150: feltene i kommandoen som legger til eller retter et dokument.
  [
    'Kommando',
    'kommando',
    'beskrivelse korrespondansetype sendemaate',
    ['kommandoer/kommando.ts:dokumentet', 'kommandoer/skriving.ts:lagtTil'],
  ],
  [
    'Kommando',
    'kommando',
    'retter',
    [
      'kommandoer/kommando.ts:dokumentet',
      'kommandoer/nyttelast.ts:punkteneIRettingen',
      'kommandoer/skriving.ts:lagtTil',
    ],
  ],
  [
    'Kommando',
    'kommando',
    'samme_korrespondanse',
    ['kommandoer/nyttelast.ts:sammeKorrespondansen', 'kommandoer/skriving.ts:lagtTil'],
  ],
  // VS-U146 punkt 9 og 10: varselet totalentreprenøren velger i påberopelsen eller i byttet.
  ['Varselvalg', 'kommando', 'varsel dokument', ['spor/forhold/kommando.ts:valgtVarsel']],
  [
    'Varselvalg',
    'kommando',
    'dato',
    [
      'kommandoer/kommando.ts:datofeilIVarslene',
      'spor/forhold/kommando.ts:oppgitteDatoerIForholdet',
      'spor/forhold/kommando.ts:valgtVarsel',
    ],
  ],
  [
    'spor/forhold/kommando.ts:varsleneIPaaberopelsen',
    'kommando',
    'id dato',
    ['spor/forhold/kommando.ts:varsleneIPaaberopelsen'],
  ],
  ['Sporsnyttelast', 'kommando', 'varselsperre', ['kommandoer/nyttelast.ts:nyttelastkontroll']],
  [
    'Sporsnyttelast',
    'kommando',
    'oppgitteDatoerIKravet',
    ['kommandoer/nyttelast.ts:oppgitteDatoerI'],
  ],
  // VS-U146 punkt 11: kommandoene som bytter varselet eller retter datoen.
  [
    'Kommando',
    'kommando',
    'fra',
    [
      'kommandoer/avvisning.ts:handlingsnoekler',
      'spor/forhold/kommando.ts:varselendringen',
      'spor/forhold/kommando.ts:varsleneIByttet',
    ],
  ],
  [
    'Kommando',
    'kommando',
    'til',
    [
      'kommandoer/kommando.ts:datoeneIVarselendringen',
      'spor/forhold/kommando.ts:kontrollerRettingen',
      'spor/forhold/kommando.ts:varselendringen',
      'spor/forhold/kommando.ts:varsleneIByttet',
    ],
  ],
  [
    'spor/forhold/kommando.ts',
    'kommando',
    'byttet rettingen',
    ['kommandoer/forutsetninger.ts:henvisning'],
  ],
  [
    'spor/forhold/kommando.ts',
    'kommando',
    'kontrollerByttet kontrollerRettingen',
    ['kommandoer/nyttelast.ts:nyttelastkontroll'],
  ],
  ['spor/forhold/kommando.ts', 'kommando', 'varselendringen', ['kommandoer/skriving.ts:dokument']],
  [
    'Avvisning',
    'kommando',
    'melding',
    ['spor/forhold/kommando.ts:varselendringen', 'spor/forhold/kommando.ts:varsler'],
  ],
];
