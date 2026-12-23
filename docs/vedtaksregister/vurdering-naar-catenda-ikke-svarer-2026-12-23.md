# Beslutningstabell og tegning: hvem som har tilgang, også når Catenda ikke svarer (DL-U21)

Hører til [DL-U21](../plans/vedtak.md#dl-u21). Spørsmålet og svaret står i
[#3282](https://github.com/khjohns/endringsmeldinger/issues/3282#issuecomment-8006231942).

**Teksten i vedtaket gjelder ved motstrid.** Kilden står i raden. «Lesning» betyr at raden er lest ut
av svaret og vedtakene, og ikke er oppdragsgivers ord. En rad som ikke følger av dem, er merket
**Åpen**. Radene er grunnlaget for testene, og testen viser til ID-en. «Punkt» uten vedtak er punktene
i DL-U21, og BD er beslutningsdelen. Klokkeslettene er oppdiktet.

## <a id="gangen"></a>Tegningen

```mermaid
flowchart TD
  T1["TG-01 Løsningen henter lista over teamene<br/>fra Catenda hvert 5. minutt"] --> T2{"TG-02 Fikk løsningen hele lista?"}
  T2 -->|"Ja"| T3["TG-03 Den nye lista gjelder"]
  T2 -->|"Nei: Catenda svarer ikke<br/>eller avviser oppslaget"| T4["TG-04 Den siste lista gjelder.<br/>Driften varsles"]
  T4 -->|"Prøver igjen"| T1
  T4 -->|"Lista er eldre enn 72 timer"| T5["TG-05 Ingenting vises,<br/>og ingenting kan sendes"]
  T5 -->|"Prøver igjen"| T1
```

[Tegningen for partene](bilder/dl-u21-catenda-svarer-ikke.png) er laget for å leses uten ID-ene.

## <a id="tilgangen"></a>Hvem som har tilgang når

Når raden ikke sier noe annet, hentes lista klokka 10.00 og 10.05, og personen er på totalentreprenørens
side. **Som ellers** betyr at personen kan gjøre alt personen har rett til på sin side: lese, sende,
godta, trekke, bruke notatene og utkastene til teamet sitt og godkjenne internt.

| ID | Hva som skjer | Resultat | Følger av |
| --- | --- | --- | --- |
| TL-01 | Catenda slutter å svare klokka 10.06. Lista er 71 timer gammel | Som ellers | Punkt 1 |
| TL-02 | Som TL-01, men lista er 73 timer gammel | Ingenting vises, og ingenting kan sendes | Punkt 2 |
| TL-03 | Catenda avviser oppslaget fordi passordet til løsningen er utløpt | Som TL-01 og TL-02. Driften varsles | Punkt 1 til 3 |
| TL-04 | Catenda avviser oppslaget fordi løsningen med vilje er fjernet fra Catenda-prosjektet | **Åpen**. Etter ordlyden som TL-03 | Punkt 1 |
| TL-05 | Personen fjernes fra teamet klokka 10.01 | Som ellers til lista er hentet klokka 10.05. Så stengt | Punkt 1, BD, DL-U17 punkt 6 |
| TL-06 | Personen fjernes klokka 10.01, og Catenda svarer ikke løsningen fra klokka 10.02 | Som ellers til lista er hentet på nytt eller er eldre enn 72 timer | Punkt 1 og 2 |
| TL-07 | Personen flyttes til et team hos byggherren klokka 10.01 | Totalentreprenørens side til klokka 10.05, også brev, notater og utkast. Så bare byggherrens | Punkt 1, DL-U4. Lesning |
| TL-08 | Personen flyttes til et annet team hos totalentreprenøren klokka 10.01 | Det gamle teamet til klokka 10.05, også for notatene og utkastene. Så bare det nye | Punkt 1, DL-U4. Lesning |
| TL-09 | Personen står i team på begge sider i lista | Ingenting vises, og ingenting kan sendes | DL-U4, DL-U17 punkt 1. Lesning |
| TL-10 | Personen står i to team på samme side i lista | Kan lese og sende. Brevet står uten team, og notater og utkast er stengt | DL-U4, «Sikkerhetsinvarianter» i `CLAUDE.md` |
| TL-11 | Personen legges til i teamet klokka 10.01 og åpner saken klokka 10.02 | Løsningen spør Catenda med en gang. Som ellers | BD |
| TL-12 | Som TL-11, men Catenda har aldri svart for personen, og svarer ikke nå | Ingenting vises, og ingenting kan sendes | Punkt 1, DL-U17 punkt 1 |
| TL-23 | Som TL-11. Catenda slutter å svare klokka 10.03, og personen åpner saken igjen klokka 10.10 | Som ellers. Svaret klokka 10.02 er lagret i lista | Punkt 1, BD. Lesning |
| TL-13 | Personen må logge inn på nytt, og Catenda svarer ikke | Kommer ikke inn | Spørsmålet («Det løser ikke») |
| TL-14 | Klokka 10.05 svarer Catenda for alle teamene unntatt ett. Personen er i et team Catenda svarte for, eller i teamet uten svar | Svaret fra klokka 10.05 gjelder straks: En som er fjernet, mister tilgangen. For teamet uten svar gjelder svaret fra klokka 10.00. Lista regnes som hentet klokka 10.00 | Punkt 1 og 2, DL-U17 punkt 6. Lesning |
| TL-22 | Personen flyttes klokka 10.01 fra et team hos totalentreprenøren som ikke svarer, til et hos byggherren som svarer klokka 10.05 | Står på begge sider, så det er stengt som i TL-09 til begge teamene har svart | Punkt 1, DL-U4. Lesning |
| TL-15 | Ett av teamene er slettet i Catenda | **Åpen**. Etter ordlyden stenges alle etter 72 timer | Punkt 2 |
| TL-16 | Personen står i lista, men er ute av prosjektet i medlemslisten løsningen har lagret | Ingenting vises, og ingenting kan sendes | DL-U17 punkt 1 og 6. Lesning |
| TL-17 | Bare medlemslisten kan ikke hentes | Som ellers | DL-U17 punkt 8 |
| TL-18 | Personen har leserolle | Leser som før til lista er eldre enn 72 timer. Om det så stenges, er **åpent**. Etter ordlyden i punkt 2 stenges det | Punkt 2, DL-U17 punkt 1 |
| TL-19 | Koblingen til Catenda-prosjektet endres | Stengt til en ny liste er hentet fra det koblede prosjektet | DL-U17 punkt 9. At det gjelder lista over teamene, er en lesning |
| TL-20 | Kontrakten er inaktiv, og Catenda svarer ikke | Sakene kan leses, og et innlegg som bestrider en opplysning, kan sendes. Ikke noe annet | Punkt 1, DL-U17 punkt 10 |
| TL-21 | Godkjenneren godkjente svaret klokka 10.00 og fjernes klokka 10.01 | Svaret er sendt og står | GFK-U7, DL-U17 punkt 6 |
