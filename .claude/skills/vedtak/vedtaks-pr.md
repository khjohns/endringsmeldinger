# Vedtaks-PR-en

Del av [vedtaksskillen](SKILL.md). Leses når orkestratoren fører en vedtaks-PR.

- Svarene fra en spørsmålsrunde fører orkestratoren inn i én liten PR: én ny
  post i `docs/vedtaksregister/vedtak.toml` per svar, med spørsmålet,
  alternativene, det valgte, svaret ordrett, kilden, forholdet til andre poster,
  sitatene og klassen etter testen i [«Hva som er et vedtak»](SKILL.md#hva-som-er-et-vedtak). `python3 docs/verktoy/vedtaksregister.py` skriver raden i
  vedtaksfila og henvisningen i Følge hos vedtaket forholdet gjelder. Skriv ikke
  i vedtaksfila for hånd. PR-en merges før arbeids-PR-ene, som viser til ID-ene.
  Da får parallelle PR-er ikke konflikt i vedtaksfila. Lenker et vedtak til et dokument i en
  arbeids-PR, merges den PR-en først, så lenken virker.
- En vedtakstekst skrives ikke om, verken når den føres eller etter merge.
  [Vakttestene](../../../docs/vedtaksregister/README.md#vakttestene) i CI
  erstatter kontrollrundene av vedtaksteksten. CI har ikke NS 8407-teksten; kjør derfor
  `python docs/verktoy/vedtaksregister.py --sjekk` og `pytest test_vedtaksregister` fra
  `verktoy/tester/` med klonen av `khjohns/kontrakt` på plass
  ([kildene](../../../docs/vedtaksregister/README.md#vakttestene)), og før resultatet i
  PR-en. Meldingen «Sitatene fra NS 8407 er hoppet over» betyr at kontrollen ikke er kjørt.
  Det som krever skjønn, er kontrollert én gang, da spørsmålet ble stilt
  ([«Kontrollene før spørsmålene stilles»](kontroller.md)). Kommer et svar som ikke
  passer på et alternativ, stilles et oppfølgingsspørsmål.
- **Tabellen eller tegningen** fra [spørsmålet](kontroller.md) står i en egen fil i
  `docs/vedtaksregister/`, og `folge` lenker til den og sier at vedtaksteksten gjelder ved
  motstrid. Hver rad i en tabell har en ID, som testen viser til, og kilden sin.
- Viser en tegning i `docs/vedtaksregister/` noe vedtaket endrer, rettes tegningen i samme PR. Lista i README-fila ved tegningene sier hvilke vedtak hver tegning viser.
- **Et nytt tillegg på et samlevedtak.** Varsler `vedtaksregister.py` at et tillegg som ikke
  står på `main`, kommer på et samlevedtak med andre tillegg, leser subagenten i kontrollen
  under tilleggene mot hverandre: sier to av dem ulike ting om det samme, eller endrer det nye
  et punkt et annet tillegg alt har endret? Utfallet står i vedtaks-PR-en. Er det motstrid,
  trengs et nytt samlevedtak etter
  [punkt 3 i #2726](https://github.com/khjohns/endringsmeldinger/issues/2726#issuecomment-7462800128).
- **Samlevedtakene er unntaket** fra regelen over, i de samme tilfellene som under «Vedtak ved behov» i [«Hva som er et vedtak»](SKILL.md#hva-som-er-et-vedtak). Et samlevedtak skriver regelen for et tema med nye ord og føres med forholdet
  `samler` til vedtakene det samler. Formen, med kilden for hver setning og lista «Endret
  innhold», står i svar 7 A i #1534 ([6623423185](https://github.com/khjohns/endringsmeldinger/issues/1534#issuecomment-6623423185)).
  Løser samlevedtaket en motsigelse og endrer innholdet, opphever det i stedet (svar 4 A, [6623211248](https://github.com/khjohns/endringsmeldinger/issues/1534#issuecomment-6623211248)).
  Står teksten i en blokk under tabellen, sier `folge`
  `Teksten står under tabellen, i [tittel](#anker)`, så `--gjeldende` finner den. Vakttesten feiler ellers
  ([README-fila for registeret](../../../docs/vedtaksregister/README.md#regelen-som-gjelder-nå)).
  Kartleggingen av et samlevedtak holdes liten (#1065). Vurderingsfila
  har høyst om lag 150 linjer for en ny versjon av et samlevedtak og om lag 250 for en ny
  kjede, og den viser til punktene uten å gjengi dem. Alternativene prøves én gang mot
  vedtakene, og funnene rettes én gang. Kodefunn fra kartleggingen står i
  vurderingsfila og samles i én kommentar i issuet kartleggingen er en del av. De får
  ikke egne issues før samlevedtaket er ført. Kartleggingsøkta følger «Hold hurtigbufferen
  varm» i [arbeidsøkt-skillen](../arbeidsokt/SKILL.md#tid-og-kontekst). Regelen som
  gjelder nå, slås opp med `vedtaksregister.py --gjeldende`, og postene og kjedene
  etterprøves med `--vis` og `--kjede`. Subagentene følger
  skillen [`subagenter`](../subagenter/SKILL.md).
- Før vedtaks-PR-en merges, kontrollerer en subagent én gang `folge` i de nye
  postene, hver endret `folge` i en importert post og hver ny eller endret
  tekst i `etter` og `innledning` mot svarene ordrett. Den ser etter ord oppdragsgiver ikke har sagt, slutninger,
  beskrivelser av dagens atferd uten belegg, og arbeidsstatus.
- **Berørte forløp.** Føres et vedtak, kontrolleres [dekning.md](../../../docs/domenetabell/brukerforlop/dekning.md)
  og bestillingene (`BF-xx.md`) mot vedtak-ID-en: viser et forløp til vedtaket, eller
  burde det gjøre det? De berørte forløpene nevnes i vedtaks-PR-en.
- **Berørt kode.** Oppheves, endres eller snevres et vedtak inn, sier oppdraget til
  byggeøkta at koden for den gamle regelen fjernes, slik
  [leveranseskillen](../leveranse/SKILL.md#under-implementering) sier.
- Endrer vedtaket en regel som har en rad i
  [registeret over særreglene](../../../docs/saerregler/README.md), rettes `utfall`,
  `endring` og `belegg` på raden i samme PR.
- Byggestatus føres ikke i `folge`. Den lages av `docs/verktoy/byggestatus.py`
  av koden og issuene (#1021), og vakttesten melder ny
  byggestatus i Følge. `folge` kan nevne issuet som bygger vedtaket, «Bygges i
  #n», og visningen leser tilstanden derfra.
- Merknaden om at et punkt i en arbeidspakke er levert, skriver orkestratoren i
  en egen liten PR etter mergen.
