/**
 * Radene i `LESBART` for området: journalraden i format 1 (`format/leser.ts`, `kommandoer/skriving.ts`).
 * Klassene og formen står i `klasse.ts`, og testen i `../arkitektur.test.ts`.
 */

import type { Lesbar } from './klasse.ts';

export const JOURNALRADEN: Lesbar[] = [
  // Journalraden i format 1 (leser.ts, skriving.ts). `data` er uten type, så feltene har
  // funksjonen og parameteren som eier.
  [
    'Journalrad',
    'rad',
    'event_id event_type versjon tidsstempel aktor_rolle refererer_til_event_id format data',
    ['format/leser.ts', 'kommandoer/skriving.ts'],
  ],
  ['Journalrad.data', 'rad', 'svar', ['kommandoer/skriving.ts']],
  // GFK-U34 punkt 1 og 2: om brevet går gjennom byggherrens godkjenning.
  ['Journalrad', 'rad', 'aktor_rolle data', ['kommandoer/godkjenning.ts:maaGodkjennes']],
  ['Journalrad.data', 'rad', 'brevtekst svar', ['kommandoer/godkjenning.ts:maaGodkjennes']],
  // #2997: sakstypen i `sak_opprettet`, som velger reglene i registeret.
  ['Journalrad.data', 'rad', 'sakstype', ['format/leser.ts:lesJournal']],
  // #2998: henvisningsraden, som ikke kan vise til saken den står i.
  ['Journalrad.data', 'rad', 'art fra_sak fra_hendelse', ['format/leser.ts:lesJournal']],
  ['Journalrad', 'rad', 'sak_id', ['format/leser.ts:lesJournal']],
  ['format/leser.ts:element(verdi)', 'rad', 'art hva spor', ['format/leser.ts']],
  ['format/leser.ts:element(skjemaer)', 'rad', '*', ['format/leser.ts']],
  [
    'Dokumentdata',
    'rad',
    'krav svar utsagn dokumentasjon',
    ['format/leser.ts:kontrollerInnholdet', 'format/leser.ts:lesInnholdet'],
  ],
  ['format/leser.ts:lesKravet(e)', 'rad', 'id spor erstatter gjelder innhold', ['format/leser.ts']],
  [
    'format/leser.ts:lesUtsagnet(e)',
    'rad',
    'id art hjemmel gjelder paalegg_mottatt klar_over_forholdet',
    ['format/leser.ts'],
  ],
  [
    'format/leser.ts:lesSvar(e)',
    'rad',
    'id spor gjelder erstatter paaberopelse utregning beslutningsgrunnlag',
    ['format/leser.ts'],
  ],
  [
    'format/leser.ts:standpunkterISvaret(e)',
    'rad',
    'id art gjelder hjemmel i_tide begrenset_beloep',
    ['format/leser.ts'],
  ],
  [
    'spor/frist/format.ts:standpunktIFristen(e)',
    'rad',
    'id art gjelder i_tide oppfylt maatte_forstaa',
    ['spor/frist/format.ts'],
  ],
  [
    'spor/forhold/format.ts:standpunktIForholdet(e)',
    'rad',
    'id art resultat',
    ['spor/forhold/format.ts'],
  ],
  [
    'spor/vederlag/format.ts:standpunktIVederlaget(e)',
    'rad',
    'id art gjelder hjemmel aksepterer oensket_oppgjoersform beloep saerskilt krever_tilbud godtar',
    ['spor/vederlag/format.ts'],
  ],
  // #1783: det som er sporets eget i lesingen av svaret.
  [
    'Svarlesing',
    'skjema',
    `gjentas rettidighet subsidiaertVerdi standpunkt kontrollerHjemlene kontrollerStandpunktene
     kontrollerUtregningen innsigelserMotPosten`,
    ['format/leser.ts'],
  ],
  ['spor/forhold/format.ts', 'rad', 'LESING_I_FORHOLDET', ['format/leser.ts']],
  ['spor/vederlag/format.ts', 'rad', 'LESING_I_VEDERLAGET', ['format/leser.ts']],
  ['spor/frist/format.ts', 'rad', 'LESING_I_FRISTEN', ['format/leser.ts']],
  // OV-U31, KA-U57 (e): radene i utregningen per post og lag, mot standpunktene og totalene.
  // Resultatet og dagene i standpunktet leses av utregningen (4.3 i designnotatet, #331 punkt 4).
  // Utregningen leses med typen for sporet (#1777).
  [
    'format/leser.ts:standpunkterISvaret(svar)',
    'rad',
    'standpunkter utregning',
    ['format/leser.ts'],
  ],
  ['spor/frist/format.ts', 'rad', 'utregningIFristen', ['spor/frist/frysing.ts:fristenGodkjent']],
  [
    'spor/vederlag/format.ts',
    'rad',
    'utregningIVederlaget',
    ['spor/vederlag/frysing.ts:godkjennerHeleKravet'],
  ],
  [
    'Vederlagsutregning',
    'rad',
    'resultat subsidiaert_resultat godkjent_beloep subsidiaert_godkjent_beloep poster',
    ['spor/vederlag/format.ts'],
  ],
  ['Fristutregning', 'rad', 'frister', ['spor/frist/format.ts']],
  [
    'Fristrad',
    'rad',
    'gjelder resultat godkjent_dager subsidiaert_resultat subsidiaert_godkjent_dager lag',
    ['spor/frist/format.ts'],
  ],
  // KA-U78, OV-U32: dagene for fristen i hvert lag.
  ['Fristlag', 'rad', 'dager', ['spor/frist/format.ts']],
  ['Utregningsrad', 'rad', 'gjelder lag', ['spor/vederlag/format.ts']],
  // HF-U29 punkt 8: den særskilte posten i beløpene per lag.
  ['Utregningsrad', 'rad', 'saerskilt', ['spor/vederlag/format.ts:beloepeneILagene']],
  // OV-U106: den særskilte posten uten fast sum i kontrollen av radene.
  ['Utregningsrad', 'rad', 'saerskilt', ['spor/vederlag/format.ts:kontrollerUtregningenPerPost']],
  ['Utregningslag', 'rad', 'beloep', ['spor/vederlag/format.ts']],
  // #1778: radene per post og lagene i dem, som vederlaget kontrollerer med beløpene.
  ['Postrad', 'rad', 'lag lag.lag', ['spor/poster/format.ts:kontrollerRadene']],
  ['Postnoekkel', 'rad', 'gjelder saerskilt', ['spor/poster/format.ts:kontrollerRadene']],
  // #2242: utregningen i fristen regner lagene og dagene i dem slik lesingen kontrollerer dem.
  ['spor/poster/format.ts', 'rad', 'lagIGrunnlaget', ['spor/frist/frysing.ts:regnUtFristen']],
  [
    'spor/frist/format.ts',
    'rad',
    'dagerILaget',
    ['spor/frist/frysing.ts:regnUtFristen', 'spor/frist/frysing.ts:utfallIFristen'],
  ],
  // #2764: beløpet posten har i laget, som utregningen regner lagene med og enigheten leser.
  [
    'spor/vederlag/format.ts',
    'rad',
    'beloepILaget',
    ['regler/vederlag.ts:postresultater', 'spor/vederlag/frysing.ts:prinsipaltIVederlaget'],
  ],
  [
    'spor/vederlag/format.ts:beloepILaget',
    'utsagn',
    'godkjent begrenset',
    ['spor/vederlag/format.ts:beloepILaget'],
  ],
  // #2242: kommandoen og utregningen lager standpunktene i fristen av vurderingene likt.
  ['spor/frist/frysing.ts', 'rad', 'standpunkterIFristen', ['spor/frist/kommando.ts']],
  [
    'spor/poster/format.ts',
    'rad',
    'kontrollerRadene',
    [
      'spor/vederlag/format.ts:kontrollerUtregningenPerPost',
      'spor/frist/format.ts:kontrollerUtregningenIFristen',
    ],
  ],
  [
    'format/leser.ts:lesBeslutningsgrunnlag(v)',
    'rad',
    'regelversjon virkninger upaavirket uten_virkning linje sammenfall varslingsplikt',
    ['format/leser.ts'],
  ],
  ['format/leser.ts:lesBeslutningsgrunnlag(p)', 'rad', 'standpunkt lag', ['format/leser.ts']],
  ['format/leser.ts:innsigelserLestMed(b)', 'rad', 'innsigelser_lest_med', ['format/leser.ts']],
  // VS-U119: hver innsigelse svaret ble lest med, gjelder et varsel i sporet.
  [
    'Beslutningsgrunnlag.innsigelser_lest_med',
    'frosset',
    'hjemmel',
    ['format/leser.ts:innsigelserLestMed'],
  ],
  // Det brevet fryser, som skrivingen og predikatet for et svarutkast deler (#351).
  ['frosset/frysing.ts', 'regelsett', 'frys', ['kommandoer/skriving.ts']],
  [
    'spor/forhold/frysing.ts',
    'regelsett',
    'forholdsstandpunkter',
    ['spor/forhold/kommando.ts', 'frosset/frysing.ts'],
  ],
  // Standpunktene i et svarutkast, som skrivingen lagrer og revisjonen sammenliknes med (HF-U5).
  ['kommandoer/standpunkter.ts', 'utsagn', 'standpunkter', ['kommandoer/skriving.ts']],
  // Standpunktene i vederlaget, som standpunktene i et svarutkast og lagene slår opp i (#1783).
  [
    'spor/vederlag/kommando.ts',
    'utsagn',
    'STANDPUNKTER_I_VEDERLAGET',
    ['kommandoer/standpunkter.ts'],
  ],
  // Standpunktene i forholdet (#1783).
  [
    'spor/forhold/kommando.ts',
    'utsagn',
    'STANDPUNKTER_I_FORHOLDET',
    ['kommandoer/standpunkter.ts'],
  ],
  // Standpunktene i fristen (#1783).
  ['spor/frist/kommando.ts', 'utsagn', 'STANDPUNKTER_I_FRISTEN', ['kommandoer/standpunkter.ts']],
  ['frosset/frysing.ts:frys(svar)', 'rad', 'spor utregning', ['frosset/frysing.ts']],
  [
    'kommandoer/skriving.ts:frysBrev(s)',
    'rad',
    'spor gjelder paaberopelse',
    ['kommandoer/skriving.ts'],
  ],
  ['kommandoer/skriving.ts:frysSvarene(s)', 'rad', 'spor', ['kommandoer/skriving.ts']],
  // #342, #2011: også påberopelsen svaret er regnet mot, som svaret lagrer.
  [
    'kommandoer/skriving.ts:frosneSvar(s)',
    'rad',
    'spor gjelder paaberopelse',
    ['kommandoer/skriving.ts'],
  ],
  ['kommandoer/skriving.ts:lagret(?)', 'frosset', 'resten', ['kommandoer/skriving.ts']],
  // Dokumentene i journalen (#787), som var i utled.ts (#1783).
  [
    'format/leser.ts',
    'rad',
    'dokumenterI',
    [
      'spor/frist/utledning.ts',
      'utledning/bortfallet.ts:sendtEtter',
      'utledning/aksepten.ts',
      'utledning/dagene.ts',
      'utledning/varslene.ts',
    ],
  ],
  [
    'format/leser.ts',
    'rad',
    'lesJournal',
    ['kommandoer/skriving.ts', 'kommandoer/henvisning.ts', 'sakstyper/register.ts:utledJournal'],
  ],
  [
    'format/leser.ts',
    'rad',
    'standpunkterISvaret',
    [
      'frosset/frysing.ts',
      'kommandoer/skriving.ts',
      'spor/vederlag/kommando.ts',
      'spor/frist/kommando.ts',
      'spor/frist/frysing.ts:regnUtFrist',
      'spor/forhold/kommando.ts:lagIForholdet',
      'kommandoer/lag.ts:lagForVarselsvaret',
    ],
  ],
  [
    'format/skjema.ts',
    'rad',
    'Uforstaatt',
    [
      'format/leser.ts',
      'kommandoer/skriving.ts',
      'frosset/frysing.ts',
      'spor/vederlag/format.ts',
      'spor/frist/tekst.ts',
      'spor/frist/format.ts',
      'spor/frist/frysing.ts:lest',
    ],
  ],
  // Et svar som ikke er gitt, for spørsmålene regelen krever svar på (#2025).
  ['regler/typer.ts', 'predikat', 'mangler'],
  // #474: datoene i KA-U36 (opphevet av KA-U46) og VS-U26 sammenliknes som kalenderdager.
  [
    'format/leser.ts',
    'relasjon',
    'kalenderdag',
    ['kommandoer/nyttelast.ts', 'frosset/brevdeler.ts'],
  ],
  // OV-U150: dokumentet i lagret form, og rettingen som sier at det ikke hører til saken.
  [
    'format/leser.ts:lesLagtTil',
    'rad',
    'sendemaate korrespondansetype innhold sendt beskrivelse dokumentasjon retter samme_korrespondanse',
    ['format/leser.ts'],
  ],
  ['Journalrad.data', 'rad', 'ikke_i_saken retter', ['format/leser.ts']],
];
