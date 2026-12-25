# Prøving av utkastet til vedtak

Jeg har laget og kjørt programmet. Det undersøkte **554 579 forløp på 25,36 sekunder**. Det viktigste funnet er at et trukket krav kan komme tilbake uten at totalentreprenøren har sagt noe nytt etter trekket.

Hele besvarelsen, med fortolkningsvalg, korteste forløp og søkeomfang, står i [rapport.md](./rapport.md).

## Filer og kjøring

| Fil | Innhold |
|---|---|
| [vedtak.py](./vedtak.py) | Beregning av utfall, beløp, dager og merker |
| [sok.py](./sok.py) | Gjennomgang av forløp og kontroll av de sju egenskapene |
| [rapport.md](./rapport.md) | Fullstendig rapport på bokmål |

Kjør hele søket med

```bash
python3 -B sok.py
```

Programmet bruker bare standardbiblioteket. Jeg har utelukkende brukt `fire-vedtak.md` og datoendringen du oppga som grunnlag.

## Resultater

| Egenskap | Resultat |
|---|---|
| 1. Registrering endrer aldri utfallet | To utslag, herunder uttrykkelig unntak for papirordre |
| 2. Registreringsrekkefølgen er uten betydning | Ingen brudd funnet |
| 3. Innsigelsen rammer bare det som bygger på varselet | Ingen brudd funnet |
| 4. En part kan ikke endre det den andre har sagt | Motparten kan endre hvilket standpunkt som virker. Ingen endring uten kilde hos den andre ble funnet |
| 5. Trukket krav kommer ikke tilbake uten totalentreprenøren | Brudd funnet |
| 6. Summen har bare sammenfall uten forutsetninger | Ingen brudd funnet |
| 7. Partene kan alltid komme videre | Ett tilfelle der et varselbytte ikke kan fullføres uten innsigelse |

## De viktigste bruddene

### 1. Registrert svar endrer visningen

**Punkt 3, 5 og 7.**

3. oktober 2026 krever totalentreprenøren 100 kr. Byggherren registrerer et eksternt svar på 60 kr.

Posten går fra «ubesvart» til «bare registrert svar». Summen er fortsatt 0 kr.

Dette følger av teksten dersom den synlige svarstatusen regnes som en del av utfallet. En papirordre på 9 dager gir dessuten et brudd allerede ved første hendelse, uttrykkelig tillatt etter punkt 3 og 15.

### 4. Motparten kan erstatte et virksomt standpunkt

**Punkt 4, 8–11.**

Alle hendelsene skjer 3. oktober 2026.

1. Totalentreprenøren krever 100 kr.
2. Byggherren godkjenner 100 kr i brev.
3. Byggherren registrerer et eksternt svar på 60 kr fra samme dag.
4. Totalentreprenøren godtar det registrerte svaret.

Summen faller fra 100 til 60 kr.

Dette følger av mitt valg om at brevet som gjør dokumentet virksomt, bestemmer hvilket standpunkt som går foran. Datoendringen gir dokumentet merke, men avgjør ikke uttrykkelig hvilken versjon som skal gjelde.

### 5. Et trukket krav kommer tilbake

**Punkt 8, 9 og 13.**

Alle hendelsene skjer 3. oktober 2026.

1. Totalentreprenøren krever 100 kr i brev.
2. Totalentreprenøren registrerer et krav på 120 kr.
3. Totalentreprenøren trekker kravposten i brev.
4. Byggherren svarer 100 kr på det merkede dokumentet.

Kravet på 120 kr er tilbake i utfallet. Totalentreprenøren har ikke sagt noe etter trekket.

Dette skyldes mitt valg om å la punkt 8 virke på alle merkede krav. Alternativet er å beholde merket etter datoendringen, samtidig som punkt 13 sperrer for gjenopptak uten et nytt utsagn fra totalentreprenøren.

Forløpet kan gjenskapes med

```bash
python3 -B sok.py dokument a @k tA motk
```

### 7. Bytte av varsel uten innsigelse

**Punkt 1, 18 og 23.**

3. oktober 2026 krever totalentreprenøren 100 kr på grunnlag av et varsel fra 2. oktober, registrerer et eldre varsel fra 1. oktober og ber i brev om å bytte til det eldre varselet.

Byggherren har aldri gjort innsigelse. Etter punkt 23 nevner brevet da ikke varselet. Med mitt krav om uttrykkelig omtale blir byttet stående uavklart, også etter full godkjenning av beløpet.

Alternativet er å regne byggherrens svar i skjemaet som tilstrekkelig når brevet sendes.

## Fortolkningsvalg og avgrensning

[Rapporten](./rapport.md) inneholder den samlede gjennomgangen av valgene, med punktnummer og alternativer. Den inneholder også samtlige korteste forløp for de forskjellige utslagene.

Søket omfatter tolv avgrensede grupper med opptil fire, fem eller seks hendelser. Det dekker blant annet nye kravversjoner, delvise innsigelser, flere samtidige forutsetninger, registreringer, trekk, godtakelser, varselbytte og endringsordre. Registreringsrekkefølgen ble sammenliknet 17 867 ganger.

Søket er uttømmende innenfor hver av de angitte gruppene. Det dekker ikke alle kombinasjoner på tvers av gruppene, lengre forløp, vilkårlige datoer og beløp eller alle dokumenttyper. Resultatene er derfor en prøving av denne utførelsen av utkastet, uten noen selvstendig vurdering av hva NS 8407 bestemmer.