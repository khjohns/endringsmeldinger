/**
 * Radene i `LESBART` for området: vederlaget i blankettform (`spor/vederlag/tekst.ts`, #3162).
 * Klassene og formen står i `klasse.ts`, og testen i `../arkitektur.test.ts`.
 */

import type { Lesbar } from './klasse.ts';

const TEKSTEN = ['spor/vederlag/tekst.ts'];
const ORDLYDEN = ['spor/vederlag/ordlyd.ts'];

export const VEDERLAGET_I_BLANKETT: Lesbar[] = [
  // Sammensetningen: delene, rutene og tabellen for kravet, svaret og varslene.
  ['BREVTEKSTENS_ORDLYD', 'brevtekst', 'derfor', TEKSTEN],
  ['Blankettbygger', 'brevtekst', 'erstatter hvis', TEKSTEN],
  ['Blankettledd', 'brevtekst', 'art tekst', TEKSTEN],
  ['FasteBeloep', 'utsagn', 'sum', TEKSTEN],
  ['Postinnsigelse', 'brevtekst', 'lag', TEKSTEN],
  ['Postsvaret', 'brevtekst', 'beloep hvisITide p ruter standpunkter svaret', TEKSTEN],
  ['Saken', 'relasjon', 'varseletISvaret varselOgsaaEtter3412', TEKSTEN],
  ['Saken', 'utsagn', 'rettetDato sisteKunnskapsdato', TEKSTEN],
  ['Saken.rettetDato', 'relasjon', 'dokument', TEKSTEN],
  ['Saken.rettetDato', 'utsagn', '* dato', TEKSTEN],
  ['Saken.sisteKunnskapsdato', 'utsagn', 'dato', TEKSTEN],
  ['Saken.varseletISvaret', 'relasjon', '* krav', TEKSTEN],
  ['Svarsammenhengen', 'brevtekst', 'b felles krav s', TEKSTEN],
  [
    'VEDERLAGET_I_BLANKETTEN',
    'brevtekst',
    'aksepterIkkeTilbudet anslag bestriderJusteringen datoenErRettet detSaerskilteVarselet enhetspriseneISammendraget foelgen formen girOppIkkeVarslet innsigelsenGjelderIkke godkjennerEtterDette godkjennerFastSum godkjent godkjentBeloep godtarIkkeRegelen godtarJusteringen godtarRegelen hovedforutsetningen hvisInnsigelsene hvisSaerskiltITide iDel iTillegg ikkeFrem ikkeTilbud ikkeVarslet innsigelser justering kolonner komITide kostnadsoverslag kravOmTilbud kravpostene krever kreverITillegg ledd leggesTilGrunn nedenfor ogsaaEtter3412 ogsaaVarsel oppgjoer oppgjoeretFor overskrift pns resten rettet rigg saerskiltITillegg saerskiltNavn saerskiltTillegg saerskiltVarsel subsidiaert sum sumKrevd svarerBarePaaVarselet svarerPaaVarselet svarerPaaVarslenePerPost trekker trekkerSaerskilt utenBeloep utsagnet varselFoerOppstart varselISammendraget varselOmEnhetspriser varselet varselet3412Og3413 varseletFor varseletForPostene varseletGjelder varseletI varselnavn varslene varsler varslerForPosten varslerVederlag varslet varsletForPosten vedlagt',
    TEKSTEN,
  ],
  ['VEDERLAGET_I_BLANKETTEN.foelgen', 'brevtekst', '34.1.2 34.1.3 34.3.3', TEKSTEN],
  [
    'VEDERLAGET_I_BLANKETTEN.formen',
    'brevtekst',
    'enhetspriser justert regningsarbeid rigg tilbud',
    TEKSTEN,
  ],
  ['VEDERLAGET_I_BLANKETTEN.godtarRegelen', 'brevtekst', 'enhetspriser regningsarbeid', TEKSTEN],
  ['VEDERLAGET_I_BLANKETTEN.iTillegg', 'brevtekst', 'enhetspriser justert regningsarbeid', TEKSTEN],
  ['VEDERLAGET_I_BLANKETTEN.kolonner', 'brevtekst', 'krevd nummer oppgjoer post', TEKSTEN],
  ['VEDERLAGET_I_BLANKETTEN.ledd', 'brevtekst', '34.1.2 34.1.3 34.3.3', TEKSTEN],
  ['VEDERLAGET_I_BLANKETTEN.leggesTilGrunn', 'brevtekst', 'enhetspriser regningsarbeid', TEKSTEN],
  ['VEDERLAGET_I_BLANKETTEN.utenBeloep', 'brevtekst', 'enhetspriser regningsarbeid', TEKSTEN],
  [
    'VEDERLAGET_I_BLANKETTEN.varselISammendraget',
    'brevtekst',
    'gjelderIkke ingen justeringen rettidigheten',
    TEKSTEN,
  ],
  ['VEDERLAGET_I_BLANKETTEN.varselet3412Og3413', 'brevtekst', '34.1.2 34.1.3', TEKSTEN],
  ['VEDERLAGET_I_BLANKETTEN.varselnavn', 'brevtekst', '34.1.2 34.1.3 34.3.3 34.4', TEKSTEN],
  ['format/blanketten.ts', 'brevtekst', 'innsigelsesnoekkel', TEKSTEN],
  ['format/brevet.ts', 'brevtekst', 'VARSELPUNKTET', TEKSTEN],
  [
    'frosset/brevdeler.ts',
    'brevtekst',
    'erSvarPaaVarselet gjelderAnnenKravpost gjelderAnnetVarsel utelates',
    TEKSTEN,
  ],
  // BL-14, #3209.
  ['frosset/brevdeler.ts', 'relasjon', 'varseletIEtAnnetBrev', TEKSTEN],
  ['frosset/brevdeler.ts:Element', 'brevtekst', 'art krav utsagn', TEKSTEN],
  ['frosset/byggeklosser.ts', 'regelsett', 'hjemmelenGjelder', TEKSTEN],
  ['frosset/ordlyd.ts', 'brevtekst', 'BREVTEKSTENS_ORDLYD liste liten stor', TEKSTEN],
  ['spor/vederlag/format.ts', 'predikat', 'varselhjemmel', TEKSTEN],
  ['spor/vederlag/format.ts', 'utsagn', 'fasteBeloepIKravet kunnskapsdatoIKravet', TEKSTEN],
  ['spor/vederlag/ordlyd.ts', 'brevtekst', 'VEDERLAGET_I_BLANKETTEN', TEKSTEN],
  ['spor/vederlag/tekst.ts:beloepeneI', 'brevtekst', 'krevd', TEKSTEN],
  ['spor/vederlag/tekst.ts:hvilkeVarsler', 'brevtekst', 'hjemmel krav varselet', TEKSTEN],
  ['spor/vederlag/tekst.ts:oppgjoeretISammendraget', 'brevtekst', 'forutsetter svaret', TEKSTEN],
  ['spor/vederlag/tekst.ts:svaretISammendraget', 'brevtekst', 'x', TEKSTEN],
  ['spor/vederlag/tekst.ts:standpunktsrutene', 'brevtekst', 'ruter x', TEKSTEN],
  ['spor/vederlag/tekst.ts:varsleneIKravet', 'brevtekst', 'naa punkt tekst', TEKSTEN],
  // Ordlyden setter sammen egne ord.
  ['OMFATTER_IKKE', 'brevtekst', 'justeringen regelen', ORDLYDEN],
  ['OPPGJOERET_MENES', 'brevtekst', 'enhetspriser regningsarbeid', ORDLYDEN],
  ['VARSELET_GJELDER', 'brevtekst', '34.1.2 34.1.3', ORDLYDEN],
  ['VARSELET_OG_HJEMMELEN', 'brevtekst', '34.1.2 34.1.3 34.3.3 34.4', ORDLYDEN],
  ['VARSELET_OG_HJEMMELEN.34.1.2', 'brevtekst', 'varselet', ORDLYDEN],
  ['VARSELET_OG_HJEMMELEN.34.1.3', 'brevtekst', 'varselet', ORDLYDEN],
  ['frosset/ordlyd.ts', 'brevtekst', 'medBeskrivelsen', ORDLYDEN],
  ['frosset/tekst.ts', 'brevtekst', 'AKSEPTFRISTEN', ['frosset/blankettdeler.ts']],
  ['Avsnitt', 'brevtekst', 'oppbygning', ['frosset/brevtekst.ts']],
  ['Blankett', 'brevtekst', 'art', ['frosset/brevtekst.ts']],
  ['frosset/brevdeler.ts', 'brevtekst', 'varseletFoer', TEKSTEN],
  ['frosset/brevdeler.ts:varseletFoer', 'brevtekst', 'iOmtalen rettet vedlagt', TEKSTEN],
  // Det vederlaget og fristen deler (#3163).
  ['frosset/blankettdeler.ts:Blankettdel', 'brevtekst', 'ubetinget', ['frosset/blankett.ts']],
  ['Saken', 'relasjon', 'rettetDato', ['frosset/brevdeler.ts']],
  ['Saken.rettetDato', 'relasjon', '* dato', ['frosset/brevdeler.ts']],
  ['ForhaandsvistBrev', 'kommando', 'inndeling', ['kommandoer/skriving.ts']],
  ['Kilde', 'relasjon', 'dokument element', ['kommandoer/skriving.ts']],
];
