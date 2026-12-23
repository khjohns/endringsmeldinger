# Beslutningstabell og tegning: når Catenda ikke svarer (DL-U21)

Hører til [DL-U21](../plans/vedtak.md#dl-u21), som endrer [DL-U17](../plans/vedtak.md#samlevedtak-medlemskap).
Spørsmålet og svaret står i [#3282](https://github.com/khjohns/endringsmeldinger/issues/3282#issuecomment-8000609025).
Tabellen og tegningen er laget etter at svaret kom.

**Teksten i vedtaket gjelder ved motstrid.** Kilden står i raden. «Lesning» betyr at raden er lest ut
av svaret og vedtakene, og ikke er oppdragsgivers ord. En rad som ikke følger av dem, er merket
**Åpen** og står under [Åpne rader](#åpne-rader). Radene er grunnlaget for testene, og testen viser
til ID-en. «Punkt» uten vedtak er punktene i DL-U21. Klokkeslettene er oppdiktet.

## <a id="gangen"></a>Tegningen

```mermaid
flowchart TD
  C1["CG-01 En person åpner en sak eller sender et brev.<br/>Løsningen spør Catenda om siden"] --> C2{"CG-02 Hva svarer Catenda?"}
  C2 -->|"Personen er på én side"| C3["CG-03 Som før: alt personen har rett til"]
  C2 -->|"Personen har ikke tilgang,<br/>eller er på begge sider"| C4["CG-04 Ingenting vises, og ingenting kan sendes"]
  C2 -->|"Avviser oppslaget"| C4
  C2 -->|"Svarer ikke"| C5{"CG-05 Var det siste Catenda svarte, at personen<br/>er på én side, og er de 72 timene ikke gått?"}
  C5 -->|"Nei"| C4
  C5 -->|"Ja"| C6["CG-06 Den sist bekreftede siden gjelder.<br/>Lese, og sende varsler, krav og svar"]
  C6 -->|"De 72 timene er gått"| C4
  C6 -->|"Catenda svarer igjen"| C2
```

[Tegningen for partene](bilder/dl-u21-catenda-svarer-ikke.png) er laget for å leses uten ID-ene.

## <a id="handlingene"></a>Hva hver part kan gjøre

Tabellen gjelder i inntil 72 timer når Catenda ikke svarer. **Når Catenda avviser oppslaget, og når de
72 timene er gått, er svaret nei i alle radene** (punkt 1 og 3, DL-U17 punkt 1). Når Catenda svarer, er
alt som før.

| ID | Handling | Totalentreprenøren | Byggherren | Følger av |
| --- | --- | --- | --- | --- |
| CS-01 | Lese sakene og de sendte brevene | Ja | Ja | Punkt 2 |
| CS-19 | Åpne vedlegget til et sendt brev | Ja, unntatt når det er levert til Catenda. Da ligger filen bare der | Som totalentreprenøren | Punkt 2, LV-U12. Lesning |
| CS-02 | Sende et varsel, også et som starter en ny sak, og påberope forholdet på nytt i en ny versjon | Ja | – | Punkt 2, LV-U86 punkt 1 og 3. Den nye versjonen er en lesning |
| CS-03 | Sende et forseringsvarsel, og svaret på det | Ja | Ja. Svaret krever ikke intern godkjenning | Punkt 2, FO-U10 punkt 11. Lesning |
| CS-04 | Sende et krav eller en ny kravversjon, også som svar på forespørselen etter punkt 33.6.2 | Ja | – | Punkt 2 |
| CS-05 | Trekke en kravpost i en ny kravversjon | Nei. Kravet kan sendes med posten | – | Punkt 2, OV-U115 punkt 21. Lesning |
| CS-22 | Sende en ny kravversjon med lavere beløp, der ingen kravpost er trukket | Ja | – | Punkt 2. Lesning |
| CS-06 | Svare på forholdet, vederlaget eller fristen | – | Nei. Svaret krever intern godkjenning og må vente | Punkt 4, GFK-U34 punkt 1 og 2. Lesning |
| CS-07 | Svare og samtidig godta noe, frafalle pålegget eller gi opp en innsigelse | – | Nei, som CS-06 | Punkt 4, GFK-U34 punkt 1 og 2. Lesning |
| CS-08 | Godta byggherrens svar | Nei | – | Punkt 2 |
| CS-09 | Trekke påberopelsen eller et krav | Nei | – | Punkt 2 |
| CS-10 | Sende en endringsordre | – | Nei | Punkt 2 |
| CS-11 | Sende et innlegg | **Åpen** | **Åpen** | Å-1 |
| CS-12 | Legge til korrespondanse som dokumentasjon, varsel, krav eller forespørsel, også med registreringsbrevet | **Åpen** | **Åpen** | Å-2 |
| CS-20 | Legge til korrespondanse som aksept | Nei | – | Punkt 2. Lesning |
| CS-21 | Legge til korrespondanse som svar eller endringsordre | – | Nei | Punkt 2 og 4, OV-U123 punkt 6. Lesning |
| CS-13 | Sende forespørselen etter punkt 33.6.2 | – | **Åpen** | Å-3 |
| CS-14 | Rette en dato i et sendt brev, eller rette et krav til dokumentasjon | **Åpen** | – | Å-3 |
| CS-15 | Laste opp nye vedlegg | Nei. Brevet sendes uten | Nei. Brevet sendes uten | Punkt 4. Lesning |
| CS-16 | Lese eller lagre utkast og interne notater | Nei | Nei | Punkt 4 |
| CS-17 | Legge fram et brev for godkjenning, godkjenne det eller ta det tilbake | Nei | Nei | Punkt 4 |
| CS-18 | Et varsel ligger hos godkjenneren når Catenda slutter å svare | Kan ikke tas tilbake. Varselet kan skrives på nytt og sendes uten godkjenning. Hva som skjer med det første, er **åpent** | – | Punkt 2 og 4, GFK-U47. Lesning. Å-5 |

## <a id="personene"></a>Når tilgangen er endret

Når raden ikke sier noe annet, bekreftet Catenda lørdag klokka 8 at personen er på
totalentreprenørens side, og Catenda slutter å svare klokka 10. «Som i CS-tabellen» gjelder til de 72
timene er gått.

| ID | Hva som skjer | Resultat | Følger av |
| --- | --- | --- | --- |
| CP-01 | Personen fjernes fra teamet klokka 9. Løsningen har ikke spurt Catenda etterpå | Som i CS-tabellen for totalentreprenøren: kan lese, også nye brev, og sende varsler og krav, men ikke godta eller trekke noe | Punkt 1 og 2 |
| CP-02 | Som CP-01, men Catenda svarte klokka 9.30 at personen ikke har tilgang | Ingenting vises, og ingenting kan sendes | Punkt 3 |
| CP-03 | Som CP-01, men medlemslisten som ble hentet klokka 9.30, viser at personen er ute av prosjektet | Som CP-02 | Punkt 3, DL-U17 punkt 1 og 6 |
| CP-04 | Som CP-01. Personen sender et varsel søndag, og Catenda svarer igjen mandag klokka 7 | Tilgangen er borte når Catenda har svart. Varselet står som sendt, og totalentreprenøren kan bestride det | Punkt 3, spørsmålet («kan spores og bestrides») |
| CP-05 | Personen flyttes til et team hos byggherren klokka 9. Løsningen har ikke spurt Catenda etterpå | Som CP-01, for totalentreprenøren. Ingenting for byggherren | Punkt 1 og 2 |
| CP-06 | Som CP-05, men Catenda svarte klokka 9.30 at personen er hos byggherren | Bare byggherrens side gjelder, som i CS-tabellen | Punkt 1 og 3. Lesning |
| CP-07 | Catenda svarte klokka 9.30 at personen er i team på begge sider | Som CP-02 | Punkt 3, DL-U4 |
| CP-08 | Personen legges til i teamet klokka 9, og Catenda har aldri bekreftet siden | Som CP-02 | Punkt 1, DL-U17 punkt 1 |
| CP-09 | Personen er bekreftet i ett prosjekt, men ikke i det andre | Som CP-02 i det andre prosjektet | Punkt 1 |
| CP-10 | Catenda avviser oppslaget klokka 9.30 og slutter så å svare | Som CP-02, til Catenda svarer | Punkt 3. Lesning |
| CP-11 | Personen har leserolle | Leser som før, også når Catenda avviser oppslaget og når de 72 timene er gått. Kan ikke sende | DL-U17 punkt 1 og 8. Lesning |
| CP-12 | Byggherrens godkjenner godkjente svaret klokka 9 | Svaret er sendt og står | GFK-U7, DL-U17 punkt 6 |
| CP-13 | Personen må logge inn på nytt | Kommer ikke inn før Catenda svarer | Spørsmålet («Det B ikke løser») |
| CP-14 | Koblingen til Catenda-prosjektet endres mens Catenda ikke svarer | Ingen kan gjøre noe | DL-U17 punkt 9 |
| CP-15 | Kontrakten er inaktiv | Sakene kan leses. Varsler, krav og svar kan ikke sendes | Punkt 2, DL-U17 punkt 10 |
| CP-16 | Personen er ikke fjernet. Catenda bekreftet siden torsdag klokka 12 og slutter å svare fredag klokka 20 | **Åpen**: stengt søndag klokka 12 eller mandag klokka 20 | Å-4 |

## <a id="åpne-rader"></a>Åpne rader

Handlingene i Å-1 til Å-3 kan ikke gjøres når Catenda ikke svarer, så lenge de ikke er avgjort.
Spørsmålene hører til [#3282](https://github.com/khjohns/endringsmeldinger/issues/3282).

| ID | Rader | Spørsmål |
| --- | --- | --- |
| Å-1 | CS-11 | Kan partene sende innlegg? |
| Å-2 | CS-12 | Kan korrespondanse legges til? |
| Å-3 | CS-13 og CS-14 | Kan byggherren sende forespørselen etter punkt 33.6.2, og kan totalentreprenøren rette et sendt brev? |
| Å-4 | CP-16 | Regnes de 72 timene fra Catenda sist bekreftet siden, eller fra Catenda sluttet å svare? |
| Å-5 | CS-18 | Hva skjer med varselet som ligger hos godkjenneren, når det samme varselet er sendt på nytt? |
