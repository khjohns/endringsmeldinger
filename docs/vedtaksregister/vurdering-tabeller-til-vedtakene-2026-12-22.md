# Regnetabell, beslutningstabell og tegning til vedtakene 22.12

Laget 22.12 etter svar 9A i [#1065](https://github.com/khjohns/endringsmeldinger/issues/1065#issuecomment-7965483295),
for [EO-U71](../plans/vedtak.md#eo-u71), [EO-U72](../plans/vedtak.md#eo-u72),
[OV-U143](../plans/vedtak.md#ov-u143) og [KA-U92](../plans/vedtak.md#ka-u92).

**Teksten i vedtaket gjelder ved motstrid.** En rad viser bare det som følger av svaret eller et
gjeldende vedtak, og kilden står i raden. En rad som ikke følger av noen av dem, er merket
**Åpen** og står under [Åpne rader](#åpne-rader). Radene er grunnlaget for testene når vedtakene
bygges, og testen viser til ID-en. Beløp og datoer er oppdiktet.

## <a id="regnetabellen"></a>Regnetabellen: oppgjøret av det som er bestridt

**Teksten i EO-U71 og EO-U72 gjelder ved motstrid.**

«Skal bli» er det parten oppgir at posten, fradraget eller dagene skal bli (EO-U72 ledd 2).
«Oppgjøret» er det totalentreprenøren har etter byggherrens svar, med fradrag som minus.
«Forskjellen» er oppgjøret minus det som sto før. Et avslag gir samme oppgjør i en ny endringsordre
og i et svar på kravet (EO-U72 ledd 1).

### En post med beløp

Posten er på 180 000 kr når raden ikke sier noe annet.

| ID | Totalentreprenøren: skal bli | Byggherren | Oppgjøret | Forskjellen | Følger av |
| --- | --- | --- | --- | --- | --- |
| RT-01 | 300 000 kr | Avslår hele kravet | 180 000 kr | 0 kr | EO-U72 ledd 1. Eksempel 1 i utredningen |
| RT-02 | 300 000 kr | Kravet faller fordi varselet kom for sent | 180 000 kr | 0 kr | EO-U72 ledd 1 |
| RT-03 | 300 000 kr | Avslår i et svar på kravet, og totalentreprenøren godtar avslaget | 180 000 kr | 0 kr | EO-U72 ledd 1 |
| RT-04 | 300 000 kr | Godkjenner en del: ny post på 240 000 kr | 240 000 kr | +60 000 kr | EO-U72 ledd 1 og 2, EO-U49 punkt 40 |
| RT-05 | 300 000 kr | Godkjenner alt: ny post på 300 000 kr | 300 000 kr | +120 000 kr | EO-U72 ledd 2, EO-U49 punkt 40 |
| RT-06 | 300 000 kr | Ny post på 150 000 kr | 150 000 kr | −30 000 kr | EO-U72 ledd 2, EO-U49 punkt 40 (en reduksjon) |
| RT-07 | 300 000 kr | Ny post på 0 kr i en ny endringsordre | 0 kr | −180 000 kr | EO-U49 punkt 39: en post på 0 er en post, ikke et avslag |
| RT-08 | 300 000 kr | Svarer 0 kr på kravet i KOE-en | **Åpen** | **Åpen** | [Å-1](#å-1) |
| RT-09 | 50 000 kr, mot en post på 200 000 kr. Totalentreprenøren mente 50 000 kr i tillegg | Løsningen viser at det er 150 000 kr mindre, og ber om en bekreftelse. Totalentreprenøren retter til 250 000 kr, og byggherren godkjenner alt | 250 000 kr | +50 000 kr | EO-U72 ledd 2 og 3. Eksempel 2 i utredningen |
| RT-10 | Som RT-09, men totalentreprenøren bekrefter 50 000 kr | Godkjenner alt: ny post på 50 000 kr | 50 000 kr | −150 000 kr | EO-U72 ledd 2 og 3 |
| RT-11 | 0 kr | Kravet tas ikke imot | 180 000 kr | 0 kr | HF-U35 punkt 5 |

### Et fradrag med beløp

Fradraget er på 100 000 kr.

| ID | Totalentreprenøren: skal bli | Byggherren | Oppgjøret | Forskjellen | Følger av |
| --- | --- | --- | --- | --- | --- |
| RT-12 | Fradrag på 60 000 kr | Godkjenner alt: nytt fradrag på 60 000 kr | −60 000 kr | +40 000 kr | EO-U72 ledd 2, EO-U63. Eksempel 3 i utredningen |
| RT-13 | Fradrag på 60 000 kr | Godkjenner en del: nytt fradrag på 80 000 kr | −80 000 kr | +20 000 kr | EO-U72 ledd 1 og 2 |
| RT-14 | Fradrag på 60 000 kr | Avslår hele kravet, eller kravet faller fordi varselet kom for sent | −100 000 kr | 0 kr | EO-U72 ledd 1, som endrer EO-U63 |
| RT-15 | Ikke noe fradrag (0 kr) | Godkjenner alt: post på 0 kr | 0 kr | +100 000 kr | EO-U72 ledd 2, EO-U63 |
| RT-16 | 20 000 kr til totalentreprenøren | Godkjenner alt: post på 20 000 kr | 20 000 kr | +120 000 kr | EO-U72 ledd 2, EO-U63 |
| RT-17 | Fradrag på 120 000 kr, altså større enn før | Kravet tas ikke imot | −100 000 kr | 0 kr | EO-U58: kravet er over 0 kr |
| RT-18 | Fradrag på 60 000 kr | Nytt fradrag på 120 000 kr | −120 000 kr | −20 000 kr | EO-U72 ledd 2, EO-U49 punkt 40, EO-U63 |

### Et fradrag uten beløp

Byggherren har trukket fra 400 m² gulvbelegg til 250 kr per m² uten å oppgi beløpet. Regnet ut er det
100 000 kr. Kolonnen «Regnet ut» er bare til hjelp. Løsningen kjenner ikke summen.

| ID | Totalentreprenøren krever | Byggherren | Oppgjøret | Regnet ut | Følger av |
| --- | --- | --- | --- | --- | --- |
| RT-19 | 40 000 kr i tillegg til fradraget | Nytt fradrag uten beløp for 240 m² | Fradrag for 240 m² | −60 000 kr | EO-U71 form 1 |
| RT-20 | 40 000 kr i tillegg | Fradrag på 60 000 kr | −60 000 kr | −60 000 kr | EO-U71 form 2 |
| RT-21 | 100 000 kr i tillegg | Post på 0 kr | 0 kr | 0 kr | EO-U71 form 2 |
| RT-22 | 40 000 kr i tillegg | Nytt fradrag uten beløp for 400 m² og en egen post på 40 000 kr | Fradrag for 400 m² og 40 000 kr | −60 000 kr | EO-U71 form 3 |
| RT-23 | 40 000 kr i tillegg | Fører bare en post på 40 000 kr. Skjemaet sier før sendingen at den erstatter hele fradraget | 40 000 kr | 40 000 kr | EO-U71 første og annen setning |
| RT-24 | 40 000 kr i tillegg | Avslår hele kravet, eller kravet faller fordi varselet kom for sent | Fradrag for 400 m² | −100 000 kr | EO-U72 ledd 1 og 2 |
| RT-25 | Et krav etter enhetsprisene, uten samlet beløp | Som RT-19 til RT-24 | Som RT-19 til RT-24 | Som over | EO-U58, EO-U71, EO-U72 ledd 2 |

Er det gamle eller det nye fradraget uten beløp, kan forskjellen ikke regnes (EO-U61).

### En post uten beløp

| ID | Totalentreprenøren: skal bli | Byggherren | Oppgjøret | Forskjellen | Følger av |
| --- | --- | --- | --- | --- | --- |
| RT-26 | 90 000 kr, mot en post på regningsarbeid uten samlet beløp | Avslår hele kravet | Posten på regningsarbeid står | 0 kr | EO-U72 ledd 1 |
| RT-27 | Som RT-26 | Ny post på 80 000 kr | 80 000 kr | Kan ikke regnes | EO-U72 ledd 1, EO-U61 |

### Dager

Endringsordren ga 20 dager.

| ID | Totalentreprenøren: skal bli | Byggherren | Oppgjøret | Forskjellen | Følger av |
| --- | --- | --- | --- | --- | --- |
| RT-28 | 40 dager | Avslår hele kravet, eller kravet faller fordi varselet kom for sent | 20 dager | 0 dager | EO-U72 ledd 1. Eksempel 4 i utredningen |
| RT-29 | 40 dager | Godkjenner en del: ny post på 30 dager | 30 dager | +10 dager | EO-U72 ledd 1 og 2 |
| RT-30 | 40 dager | Godkjenner alt: ny post på 40 dager | 40 dager | +20 dager | EO-U72 ledd 2 |
| RT-31 | 10 dager. Løsningen viser at det er 10 dager mindre, og totalentreprenøren bekrefter | Godkjenner alt: ny post på 10 dager | 10 dager | −10 dager | EO-U72 ledd 2 og 3 |
| RT-32 | 40 dager | Ny post på 0 dager i en ny endringsordre | 0 dager | −20 dager | EO-U49 punkt 39 |
| RT-33 | 0 dager | Kravet tas ikke imot | 20 dager | 0 dager | HF-U35 punkt 5 |

### Flere poster i samme gruppe

Endringsordren har P1 på 180 000 kr og P2 på 50 000 kr i samme vederlagsgruppe. Totalentreprenøren
bestrider begge i én KOE: P1 skal bli 300 000 kr, og P2 skal bli 80 000 kr. Et utsagn i den nye
endringsordren sier hvilket bestridt utsagn det gjelder.

| ID | Byggherren | Oppgjøret | Forskjellen | Følger av |
| --- | --- | --- | --- | --- |
| RT-34 | Avslår begge | 230 000 kr | 0 kr | EO-U72 ledd 1 |
| RT-35 | Ny post på 300 000 kr for P1, avslag for P2 | 350 000 kr | +120 000 kr | EO-U72 ledd 1 og 2: P2 står |
| RT-36 | Én ny post på 330 000 kr for begge | 330 000 kr | +100 000 kr | EO-U49 punkt 40, EO-U61 |
| RT-37 | Ny post på 200 000 kr for P1. Et avslag gjelder også P1, og et annet P2 | 250 000 kr | +20 000 kr | EO-U72 ledd 1: P1 er avslått bare for en del, så den nye posten gjelder. P2 står |

### En ny bestridelse etter avslaget

Posten er på 180 000 kr. Totalentreprenøren krevde 300 000 kr, og byggherren avslo i endringsordre 2.
Totalentreprenøren bestrider avslaget i en ny KOE.

| ID | Totalentreprenøren: skal bli | Byggherren i endringsordre 3 | Oppgjøret | Forskjellen | Følger av |
| --- | --- | --- | --- | --- | --- |
| RT-38 | 300 000 kr | Ny post på 260 000 kr | 260 000 kr, ikke 440 000 kr | +80 000 kr | EO-U72 ledd 1 og 2: posten blir 260 000 kr. Den nye posten erstatter både avslaget og posten som sto |
| RT-39 | 300 000 kr | Avslår igjen | 180 000 kr | 0 kr | EO-U72 ledd 1 |
| RT-40 | 300 000 kr. Uenigheten i rapporten mens KOE-en er åpen | – | 180 000 kr | Uenigheten er 120 000 kr | EO-U72, som endrer EO-U59 regel 4 |
| RT-41 | Fradrag på 60 000 kr, etter et avslag mot et fradrag på 100 000 kr | Nytt fradrag på 60 000 kr | −60 000 kr | +40 000 kr | EO-U72 ledd 1 og 2 |
| RT-42 | 80 000 kr, mot et avslag på et krav som aldri ga noen post | Avslår igjen | 0 kr | 0 kr | EO-U72 ledd 1: det sto ingen post før |
| RT-43 | Som RT-03: totalentreprenøren har godtatt avslaget. Uenigheten i rapporten | – | 180 000 kr | **Åpen** | [Å-2](#å-2) |

## <a id="beslutningstabellen"></a>Beslutningstabellen: et dokument som legges til

**Teksten i OV-U143 gjelder ved motstrid.**

Den som legger til dokumentet, velger hva det er, for eksempel et krav. Løsningen tolker det ikke.
Radene leses ovenfra. Den første raden som passer, gjelder.

| ID | Når | Hva som skjer | Følger av |
| --- | --- | --- | --- |
| DT-01 | Løsningen forstår ikke saken | Dokumentet står som dokumentasjon | MM-U2, OV-U123 punkt 10 |
| DT-02 | Opplysningene er ikke fullstendige | Dokumentasjon. Løsningen sier hvorfor | OV-U143 |
| DT-03 | Opplysningene motsier hverandre | Dokumentasjon. Løsningen sier hvorfor | OV-U143 |
| DT-04 | Et svar fra byggherren mangler godkjenning etter fullmakten | Dokumentasjon til det er godkjent | OV-U143, OV-U123 punkt 6 |
| DT-05 | Saken er lukket, eller kravet er trukket, og dokumentet er et krav, et svar eller en aksept | **Åpen** | [Å-3](#å-3) |
| DT-06 | Et svar sendt før byggherrens gjeldende svar på samme kravversjon | Registreres med datoen det ble sendt. Det gjeldende svaret står | OV-U143, OV-U123 punkt 16 |
| DT-07 | Et krav sendt før totalentreprenørens siste krav | Registreres med datoen det ble sendt. Det siste kravet er fortsatt gjeldende | OV-U143, OV-U123 punkt 15 |
| DT-08 | Et krav sendt etter en registrert enighet | Registreres som en ny versjon. Enigheten står | OV-U143, KA-U52 punkt 5 |
| DT-09 | Et krav i en form løsningen ikke lar totalentreprenøren sende, for eksempel fast sum mot et fradrag uten beløp | Registreres med datoen det ble sendt | OV-U143, EO-U66 |
| DT-10 | E-posten krever 40 000 kr mot et bestridt fradrag og 25 000 kr for noe annet | Legges til i begge sakene. Hver sak får bare sin del, med samme dato | OV-U143, EO-U62 |
| DT-11 | E-posten er selve bestridelsen av en endringsordre | Bestridelsen sendes fra løsningen. Kravet i e-posten kan så legges til | OV-U143 |
| DT-12 | En aksept av svaret som var gjeldende da aksepten ble sendt | Registreres. Et svar eller et krav som er sendt senere, står | OV-U143, OV-U123 punkt 16, KA-U52 punkt 5 |
| DT-13 | En aksept av et svar på vederlag eller frist som ikke var gjeldende da aksepten ble sendt, for eksempel fordi totalentreprenøren hadde sendt en ny versjon | Dokumentasjon. Løsningen sier hvorfor | OV-U143, HF-U23 punkt 9 |
| DT-14 | En aksept av byggherrens siste avslag på forholdet, sendt etter en ny versjon av påberopelsen | Registreres, og saken lukkes | OV-U143, KA-U92 |
| DT-15 | En aksept av et avslag på forholdet, lagt til etter at byggherren har sendt et nytt svar | Registreres. Det nye svaret står, og saken lukkes ikke | OV-U143, HF-U35 punkt 11 |
| DT-16 | Ingen av radene over | Valget registreres med datoen avsenderen oppgir | OV-U143 |

## <a id="tegningen"></a>Tegningen: når partene er enige om byggherrens forrige svar

**Teksten i KA-U92 gjelder ved motstrid.** Tallene er fra eksempelet i spørsmålet.

### Vederlag og frist

```mermaid
flowchart TD
  G1["GT-01 Krav på 300 000 kr"] --> G2["GT-02 Byggherren godkjenner 200 000 kr"]
  G2 --> G3["GT-03 Nytt krav på 280 000 kr"]
  G3 --> G4{"GT-04 Enige om det forrige svaret.<br/>Hva sa det?"}
  G4 -->|"Et beløp eller dager, uten vilkår<br/>og uten at varselet kom for sent"| G5["GT-05 «Krev det byggherren godkjente»:<br/>nytt krav på 200 000 kr"]
  G4 -->|"Alt er avslått"| G6["GT-06 Totalentreprenøren trekker kravet"]
  G4 -->|"Vilkår, for sent varsel<br/>eller ikke noe beløp"| G7["GT-07 Byggherren sender et nytt svar først"]
  G5 --> G8{"GT-08 Byggherrens svar"}
  G8 -->|"Godkjenner 200 000 kr"| G9["GT-09 Enigheten registreres"]
  G8 -->|"Svarer noe annet"| G10["GT-10 Ingen enighet.<br/>Kravet står på 200 000 kr"]
  G5 -->|"Totalentreprenøren angrer<br/>før byggherren svarer"| G11["GT-11 Ny versjon av kravet"]
  G11 --> G8
```

| ID | Hva som skjer | Følger av |
| --- | --- | --- |
| GT-05 | Kravposter byggherren satte til 0 kr, trekkes. En kravpost som er ny i GT-03, trekkes også, fordi byggherren ikke har godkjent den | KA-U92, OV-U115 punkt 21 |
| GT-06 | Kravet kan ikke tas opp igjen i saken. Et nytt krav går i en ny sak | KA-U92, KA-U51 punkt 11 |
| GT-07 | Totalentreprenøren godtar det nye svaret på vanlig måte | KA-U92, KA-U88 punkt 6 og 7 |
| GT-09 | Er forholdet ikke avklart, er enigheten betinget | KA-U92, KA-U88 punkt 11 og 12 |
| GT-10 | Totalentreprenøren kan godta det nye svaret eller sende en ny versjon | KA-U92, KA-U88 punkt 6, KA-U52 punkt 1 |
| GT-11 | Den nye versjonen kan være på et høyere beløp. Løsningen avgjør ikke om totalentreprenøren er bundet av kravet på 200 000 kr | KA-U52 punkt 1, KA-U88 punkt 14 |
| GT-12 | Angrer totalentreprenøren etter GT-09, kan totalentreprenøren sende en ny versjon. Enigheten bevares | KA-U52 punkt 5 |

### Forholdet

```mermaid
flowchart TD
  F1["GT-20 Påberopelsen"] --> F2["GT-21 Byggherren avslår"]
  F2 --> F3["GT-22 Ny versjon av påberopelsen"]
  F3 --> F4{"GT-23 Byggherrens siste svar"}
  F4 -->|"Fortsatt avslaget i GT-21"| F5["GT-24 Totalentreprenøren godtar avslaget"]
  F5 --> F6["GT-25 Saken lukkes. Kravene om<br/>vederlag og frist faller bort"]
  F4 -->|"Byggherren svarer noe annet"| F7["GT-26 Det nye svaret gjelder"]
```

| ID | Hva som skjer | Følger av |
| --- | --- | --- |
| GT-24 | Byggherren trenger ikke gjøre noe | KA-U92 |
| GT-25 | Angrer totalentreprenøren, er saken fortsatt lukket. Innlegg og dokumentasjon godtas | KA-U92, HF-U35 punkt 9 |
| GT-26 | Har byggherren avslått på nytt, kan totalentreprenøren godta det avslaget. Er byggherren enig, er det ikke noe avslag å godta | KA-U92, KA-U88 punkt 11 |
| GT-27 | Byggherren ga endringsordre i saken før avslaget, og totalentreprenøren godtar avslaget: **Åpen** | [Å-4](#å-4) |

## Åpne rader

Alternativene er arbeidsforslag. De er ikke stilt til oppdragsgiver.

- <a id="å-1"></a>**Å-1 (RT-08). Hva betyr 0 kr i et svar på kravet?** Etter KA-U88 punkt 4 er 0 kr et avslag,
  og da står posten på 180 000 kr. Etter EO-U72 ledd 2 er 0 kr det posten skal bli.
- <a id="å-2"></a>**Å-2 (RT-43). Opphører bestridelsen når totalentreprenøren godtar at kravet om vederlag
  eller frist er avslått?** EO-U59 regel 6 nevner bare trekk og aksept av avslaget på forholdet.
- <a id="å-3"></a>**Å-3 (DT-05). Registreres et krav, et svar eller en aksept i en lukket sak, eller står
  det som dokumentasjon?** OV-U143 sier at valget registreres uten å endre lukkingen. EO-U49 punkt 12
  avviser det i en sak som er lukket med endringsordre.
- <a id="å-4"></a>**Å-4 (GT-27). Kan totalentreprenøren godta avslaget når byggherren alt har gitt
  endringsordre fra løsningen?** KA-U92 åpner for det, og KA-U93 sperrer trekket i samme situasjon.

## Verifikasjon og grenser

Radene er lest ut av vedtakene i registeret 22.12, med vedtakene fra denne runden. Koden er ikke endret,
så kjernen gir ennå ikke disse utfallene. Radene dekker ikke byggherrens fullmakt, summen av
kravene eller brevteksten.
