# Vederlagsjusteringen som sådan (punkt 34.1.2)

Del av #3414. Kontrakten er NS 8407 med endringene i kontraktsgrunnlaget Del II, kapittel B.
Ordlyden står i `khjohns/kontrakt` og er ikke gjengitt her. Koden er lest på `main` (`5e55263`) og på
grenen til #3331 (`55604ea`), og radene merket «kjørt» er prøvd i kjernen.

![Tråden for varselet etter punkt 34.1.2, fra forholdet til innsigelsen](vederlagsjusteringen-34-1-2.png)

## Kort

- **Varselet gjelder hele vederlagskravet.** Kommer det for sent, tapes hele kravet, også den særskilte
  justeringen.
- **Det kreves bare ved svikt og andre forhold byggherren har risikoen for.** Er forholdet en endring,
  krever ikke punkt 34.1.2 noe varsel. Da er det varselet etter punkt 32.2 som teller.
- **Fristen regnes fra forholdet, ikke fra kostnadene.** Den løper fra totalentreprenøren ble klar over,
  eller burde ha blitt klar over, forholdet.
- **Byggherren har ingen svarplikt, men har en frist.** Mener byggherren at varselet kom for sent, må
  byggherren si det skriftlig uten ugrunnet opphold. Ellers regnes varselet som gitt i tide (punkt 5).
- **Fire andre brev kan være dette varselet:** varslene etter punkt 34.1.3, 34.3.3 og 34.4, og
  vederlagskravet selv.

## Tråden, felt for felt

| Felt | Regelen | Kommer fra | Koden |
| --- | --- | --- | --- |
| Utløses av | Forsinkelse eller svikt ved byggherrens ytelser, eller andre forhold byggherren har risikoen for | Kontrakten, 34.1.2 første ledd | Samme |
| Gjelder ikke | En endring. Der er kravet på justering uten eget varsel i punkt 34.1 | Kontrakten, 34.1.1 | Samme (kjørt) |
| Fristen regnes fra | Da totalentreprenøren ble klar over, eller burde ha blitt klar over, forholdet | Kontrakten, 34.1.2 annet ledd | Løsningen lagrer bare datoen totalentreprenøren oppgir å ha blitt klar over forholdet. «Burde» er noe byggherren gjør gjeldende i svaret (VS-U86 punkt 1, 3 og 16) |
| Fristen | Uten ugrunnet opphold | Kontrakten | Løsningen viser datoene og avgjør ikke om varselet kom i tide (VS-U86 punkt 16) |
| Hva varselet sier | At totalentreprenøren vil kreve vederlagsjustering. Beløp kreves ikke | Kontrakten | Samme. Påberopelsen av forholdet er ikke i seg selv varselet (VS-U86 punkt 4), men de kan stå i det samme brevet (VS-U123) |
| Hva det gjelder | Hele vederlagskravet i saken, også den særskilte justeringen og rigg og drift | Kontrakten for kravet. Vedtak for den særskilte justeringen og rigg og drift (OV-U89 punkt 11) | Samme |
| For sent | Kravet tapes | Kontrakten | Byggherrens svar er 0 kr prinsipalt og beløpet subsidiært (OV-U89 punkt 11 og 12) |
| Byggherrens svar på varselet | Ingen svarplikt | Kontrakten: punkt 34.1.2 har ingen, i motsetning til punkt 32.3, 33.7 og 34.3.3 | Et svar som bare sier «i tide», avvises (VS-U109, VS-U110, kjørt) |
| Byggherrens frist for innsigelsen | Skriftlig uten ugrunnet opphold etter at varselet er mottatt. Ellers regnes varselet som gitt i tide | Kontrakten, punkt 5 tredje ledd | Løsningen registrerer innsigelsen og datoen, men viser ikke fristen ved varselet. **Se funn 2** |
| Når byggherren kan svare bare på varselet | Fram til byggherren har svart på et vederlagskrav | Vedtak, VS-U96 punkt 33 | Samme når varselet er et eget brev. **Ikke når kravet selv er varselet, se funn 1** |
| Hvor lenge innsigelsen står | Mot hver senere versjon av kravet, til byggherren uttrykkelig gir den opp eller sier «i tide». Taushet gir den ikke opp | Vedtak, VS-U130 og VS-U96 punkt 9 og 34. Kontrakten sier ikke noe om det | **`main`: borte i neste versjon når den ble gitt i svaret på kravet, og står når den ble gitt i svaret på et eget varsel (kjørt). #3331: står i begge (kjørt)** |
| Et tidligere varsel kommer til | Innsigelsen følger med til det nye første varselet, fra det neste svaret | Vedtak, VS-U128 | Ikke bygget, verken på `main` eller i #3331 (kjørt). Hører til #3294 |

## Når et annet brev er varselet

Regelen: Det som ble sendt først, er varselet. Den er vedtatt (VS-U86 punkt 8 og 10 og VS-U98). Kontrakten krever bare
at det varsles i tide, og sier ikke at ett brev ikke kan være flere varsler.

| Brevet | Er det også varselet etter 34.1.2? | Kommer fra |
| --- | --- | --- |
| Særskilt varsel, 34.1.3 | Ja, ved svikt og andre forhold | VS-U98. Vår tolkning: Den som varsler økte utgifter, varsler også at det kreves vederlagsjustering |
| Varsel om justerte enhetspriser, 34.3.3 | Ja, når totalentreprenøren har sendt det | VS-U98, samme tolkning |
| Varsel før regningsarbeid, 34.4 | Ja, samme vilkår | VS-U98, samme tolkning |
| Vederlagskravet | Ja, når det ikke er varslet før | VS-U86 punkt 8 |
| Påberopelsen av forholdet | Nei | VS-U86 punkt 4 |
| Varsel om fristforlengelse, 33.4 | Nei | Ikke med i VS-U98. Det gjelder et annet krav |
| Begrunnet varsel etter 34.2.2 annet ledd, varsel etter 30.2 annet ledd | Nei | VS-U98 og VS-U103: Løsningen leser dem ikke |

**Den andre veien gjelder ikke.** Et varsel etter punkt 34.1.2 er ikke varselet etter punkt 34.1.3, 34.3.3 eller 34.4.
Det har grunn i kontrakten: Punkt 34.1.3 krever at det varsles særskilt, og de to andre varslene gjelder
prisene eller oppgjørsformen.

### Ett brev kan være i tide for én bestemmelse og for sent for en annen

| Bestemmelsen | Fristen regnes fra | Bare det totalentreprenøren faktisk visste? |
| --- | --- | --- |
| 34.1.2 | Klar over **forholdet** | Nei, også «burde» |
| 34.1.3 | Klar over at **utgifter ville påløpe** | Nei, også «burde» |
| 34.3.3 | Det foreligger forhold som gir grunnlag for **justeringen** | Knyttet til forholdet, ikke til kunnskapen |
| 34.4 | **Før** regningsarbeidet settes i gang | Knyttet til arbeidet |

Totalentreprenøren blir ofte klar over forholdet først og ser utgiftene senere. Da kan det samme brevet være i tide etter
punkt 34.1.3 og for sent etter punkt 34.1.2. Følgen er at hele kravet tapes, også den særskilte
justeringen. Byggherren tar derfor stilling til hver bestemmelse for seg i det samme svaret (VS-U100). Kjernen gjør
det (kjørt): «for sent» etter 34.1.2 og «i tide» etter 34.1.3 står side om side.

## Funn

1. **Byggherren kan ikke svare bare på varselet når kravet selv er varselet etter punkt 34.1.2 (kjørt).** Kjernen avviser det
   med `INGEN_VARSEL`, med mindre en av kravpostene også er varselet etter punkt 34.3.3 eller 34.4. For punkt 33.4, 34.3.3 og
   34.4 kan byggherren det (VS-U96 punkt 38). Kontrakten gir ingen grunn til forskjellen, for punkt 5 gjelder alle varslene.
   Spørsmålet ble bare stilt for de tre andre 26.11 (#2456). Følgen: Må byggherren bruke tid på beløpene, kan
   ikke innsigelsen sendes før hele svaret er klart, og da kan den komme for sent. Byggherren kan skrive
   innsigelsen i et innlegg (VS-U89), men løsningen leser den ikke der.
2. **Byggherren får ikke se at innsigelsen haster.** Løsningen viser hvor lenge det er siden varselet kom og
   hvilken bestemmelse som gjelder, for punkt 33.7 og 34.3.3. For fristen etter punkt 5 gjør den det ikke, selv om designdelen
   i VS-U97 sier det. Det gjelder alle varslene, ikke bare 34.1.2.

## Spørsmål som må til oppdragsgiver

**Kan byggherren svare bare på varselet når vederlagskravet selv er varselet etter punkt 34.1.2, eller det særskilte varselet etter
punkt 34.1.3?** Eksempel: Totalentreprenøren har ikke varslet før, og krever 300 000 kr i fast sum. Byggherren mener at det er for
sent, men trenger tid til å vurdere beløpet.

- **Ja (anbefalt).** Byggherren kan si at det ble varslet for sent med en gang, og svare på beløpet senere. Da er
  regelen den samme for alle varslene. Koster: Totalentreprenøren kan få to svar på det samme kravet.
- **Nei, som i dag.** Innsigelsen må vente på hele svaret. Koster: Byggherren kan miste den etter punkt 5.

## Verifikasjon og grenser

- **Kjørt** med midlertidige prøver i kjernen, som ikke er lagt i grenen. De samme prøvene ble kjørt på `main` og på grenen til #3331.
- **Lest ut av koden:** at fristen etter punkt 5 ikke vises, og at rigg og drift ikke er i kjernen ennå.
- **Ikke kontrollert:** skjemaene i nettleseren, og innsigelsen når kravet er trukket og sendt på nytt med henvisning til det samme
  varselet (#3347).
- **Vår tolkning:** at et varsel etter punkt 34.1.3, 34.3.3 eller 34.4 er nok etter punkt 34.1.2. Rettspraksis er ikke undersøkt.
