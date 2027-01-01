# Tabellene, formelen og gangen mellom partene

Til de to vedtakene om det partene har sagt utenfor løsningen (OV-U150), og om varslene og innsigelsen (VS-U146). De er laget 25.12.2026 fra [vedtaksteksten](../../plans/vedtak.md#samlevedtak-dokumentene-og-varslene) alene, for å finne ruter teksten ikke fyller, eller der den gir to svar. Rutene med to svar er rettet etter svarene 52 A, 53 a A, 53 b A og 54 A ([#3462](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8070990630)), og 55 B, 57 A ([#3462](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8072338609)) og 56 a B ([#3462](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8072423523)). 56 a B erstatter 54 A. Radene om en avsluttet sak følger 59 B, og radene om flere kravposter for nedsatt produktivitet følger 61 A ([59 og 61](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8074296313)). Radene om dagene i svaret på forespørselen følger [67 B](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075591437), som har erstattet 57 A, 60 A og 65 A, og [68 A](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075676151). Forespørselen i et dokument følger [70 A](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076098499). RS-44, RS-45 og RS-46 følger [71 B og 72 B](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076666159). RS-46 til RS-60, SU-50d til SU-50f og formelen følger svarene 26.12: [78 C](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089001897), [81 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089715637), [V30, V31 og V33](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086427082), [75 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086917752) og [76 D og 77 D](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088068658). Radene om dagene, om punkt 34.1.2 og om forespørselen er rettet etter 76 D og 77 D. Radene om forsering, om forespørselen i en annen sak og om endringsordren på papir i en avsluttet sak følger [62 A, 63 A og 64 A](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075202591), og radene om V6 og V7 samtidig følger [66 A](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075225619).

**Vedtaksteksten gjelder ved motstrid.** Testene og modellen viser til ID-en. Tallene i «Kilden» er punktene i teksten, og V1–V8 er radene i tabellen over varslene. Står det et vedtak i **fet skrift**, sier teksten ikke noe selv, og ruten er fylt fra vedtaket, som blir stående. Beløpene er oppdiktet.

## <a id="sammenfall"></a>Når det er sammenfall

### Vederlaget og fristen

Kravet er 100. «En annen innsigelse» er alle utenom V8. «Godtatt før» er at totalentreprenøren har godtatt et annet eller et tidligere svar på det samme kravet.

| ID | Byggherrens siste svar | Innsigelse | Godtatt før | Det som skjer så | Utfallet | Kilden |
| --- | --- | --- | --- | --- | --- | --- |
| SU-01 | Ikke svart | – | – | – | Ubesvart | 12, siste kulepunkt |
| SU-02 | Bare svart på varselet, før kravet kom | Ja eller nei | – | – | Ubesvart | 12 og 16 |
| SU-03 | Godkjenner 100 | Ingen | Nei | – | Sammenfall om 100 med en gang | Felles og 12 |
| SU-04 | Godkjenner alt | Bare V8 | Nei | – | Sammenfall med en gang | 12 og V8 |
| SU-05 | 0 hvis innsigelsen fører fram, ellers 100 | En annen | Nei | – | Ikke sammenfall | 12 |
| SU-06 | Som SU-05 | En annen | Nei | Totalentreprenøren godtar | Sammenfall om 0 | 12 |
| SU-07 | Godkjenner 60, eller 0 | Ingen, eller bare V8 | Nei | – | Ikke sammenfall | Felles og 12 |
| SU-08 | Som SU-07 | Ingen, eller bare V8 | Nei | Totalentreprenøren godtar | Sammenfall om 60, eller om 0 | 12 |
| SU-08a | 0 fordi fremdriften ikke ble hindret, ellers 100 (fristen) | Ingen | Nei | – | Ikke sammenfall før totalentreprenøren godtar. Da er det om 0 | 15, **VS-U88 punkt 16 og 17** |
| SU-09 | 40 hvis innsigelsen fører fram, ellers 60 | En annen | Nei | Totalentreprenøren godtar | Sammenfall om 40 | 12 |
| SU-10 | Godkjenner 100 | Ingen | Ja | – | Ikke sammenfall før totalentreprenøren godtar det nye svaret | 12 |
| SU-11 | Et annet svar | Hvilken som helst | Ja | – | Ikke sammenfall før totalentreprenøren godtar det nye svaret | 12 |
| SU-12 | Det samme svaret sendt på nytt, 60 | Ingen | Ja | – | Ikke sammenfall før totalentreprenøren godtar det nye svaret | 12 |
| SU-13 | Det samme svaret sendt på nytt, 100 | Ingen | Nei | – | Sammenfall om 100 med en gang | 12 |
| SU-14 | To svar, og det siste gjelder | Hvilken som helst | – | Totalentreprenøren vil godta det første | Kan ikke godtas | 12 |
| SU-15 | Svarte på et eldre krav | Hvilken som helst | – | Totalentreprenøren vil godta det | Kan ikke godtas. Kravet er ubesvart | 12 |
| SU-16 | Det var sammenfall | – | – | Totalentreprenøren sender kravet på nytt, også uendret | Ubesvart | 12 |
| SU-17 | Det var sammenfall | – | – | Kravet får en ny kravpost på det samme varselet | Ubesvart, hele kravet | 12 |
| SU-17a | Godkjenner 100 etter at totalentreprenøren har sendt kravet på nytt, også uendret | Ingen | Bare på det forrige kravet | – | Sammenfall om 100 med en gang. Totalentreprenøren har tatt kravet opp igjen, og det er et nytt krav | 12, svar 24-11 |
| SU-18 | Svart | Ja | – | Totalentreprenøren bytter varsel i et kort brev | Uendret. Svaret gjelder det gamle varselet og kan fortsatt godtas | 11 |
| SU-19 | Svart | Ja | – | Byggherren sender et nytt svar uten innsigelsen | Utfallet følger det nye svaret: SU-03, SU-07, SU-10 eller SU-11. Brevet sier at byggherren ikke har noen innsigelse, og ikke at den er frafalt | 12, **VS-U178** |
| SU-20 | Hvilket som helst | Hvilken som helst | – | En e-post med et svar, en godtakelse eller et trekk legges til | Uendret | 1 |
| SU-21 | Hvilket som helst | Hvilken som helst | – | Byggherren sender en endringsordre som omfatter saken | Saken er stengt. Kravet er gjort opp slik endringsordren sier. Sammenfallet endres ikke. Sier en endringsordre fra løsningen at byggherren er enig i forholdet, er sammenfallet ikke lenger betinget (SU-52). En endringsordre på papir er ikke et svar i saken | 7, 12 og **EO-U49 punkt 15 og 19** |
| SU-21a | 0 hvis innsigelsen fører fram, ellers 100 | En annen | Nei | Byggherren sender en endringsordre på 60 som omfatter saken | Saken er stengt. Innsigelsen er frafalt for de 60. Resten står som avslått, og innsigelsen vises med svaret den ble gitt i | 12, arbeidsvalg ([nr. 3](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074924320)) |
| SU-22 | Godkjenner 100 | Ingen | Nei | Totalentreprenøren vil godta det i tillegg | Avvises, for det er alt sammenfall | **KA-U88 punkt 11** |
| SU-23 | Det var sammenfall | – | – | Totalentreprenøren trekker hele kravet | Ikke noe krav | **KA-U51 punkt 3**, **OV-U144 punkt 3** |
| SU-24 | Avslo fristkravet, og en forseringssak viser til avslaget | – | – | Totalentreprenøren trekker bare fristkravet | Ikke noe fristkrav. Forseringssaken viser at det er trukket, med datoen. Trekket av påberopelsen står i SU-42 | Svar 55 B, **KA-U96** |
| SU-25 | Avslo fristkravet, og en forseringssak viser til avslaget | – | Nei | Totalentreprenøren godtar avslaget på fristkravet | Sammenfall om 0. Forseringssaken viser at avslaget er godtatt, med datoen | 12, svar 55 B, **KA-U96** |

### Forholdet

| ID | Byggherrens siste svar | Innsigelse etter V1 | Det som skjer så | Utfallet | Kilden |
| --- | --- | --- | --- | --- | --- |
| SU-31 | Ikke svart | – | – | Ubesvart | 12 |
| SU-32 | Godkjenner | Nei | – | Avklart med en gang | 12 |
| SU-33 | Godkjenner hvis innsigelsen ikke fører fram | Ja | – | Ikke avklart | 12 |
| SU-34 | Som SU-33 | Ja | Totalentreprenøren godtar svaret | Retten til å påberope endringen er tapt, og kravene i saken faller bort. Saken er fortsatt åpen og kan tas med i en endringsordre | 12, 20 og V1, **HF-U35 punkt 10** |
| SU-35 | Avslår | Nei | – | Ikke avklart | 12 |
| SU-36 | Avslår | Ja eller nei | Totalentreprenøren godtar avslaget | Kravene i saken faller bort, og saken er avsluttet | 12 og 20, **HF-U37** |
| SU-36a | Avslår, og en forseringssak viser til avslaget på fristkravet | Ja eller nei | Totalentreprenøren godtar avslaget på forholdet | Som SU-36. Forseringssaken viser at avslaget er godtatt, med datoen | 12, svar 55 B, **KA-U96** |
| SU-37 | Det siste svaret avslo en tidligere versjon av påberopelsen | Ja eller nei | Totalentreprenøren godtar det siste avslaget | Som SU-36 | 12 |
| SU-38 | Frafaller pålegget | Nei | – | Avklart med en gang. Beløpene står til byggherren svarer på nytt | 12 og 19 |
| SU-38a | Frafaller pålegget hvis innsigelsen ikke fører fram | Ja | – | Ikke avklart | 12, svar 82 B, **VS-U167** |
| SU-38b | Som SU-38a | Ja | Totalentreprenøren godtar svaret | Som SU-34 | 12, 20 og V1, svar 82 B, **VS-U167** |
| SU-39 | Vil godkjenne, frafalle pålegget eller avslå på nytt, etter at totalentreprenøren godtok avslaget eller trakk påberopelsen | Ja eller nei | – | Svaret tas ikke imot. Saken er avsluttet. Byggherren kan sende en endringsordre uten å ta med saken, også om svikt | 20, svar 59 B, **OV-U146 punkt 3** |
| SU-39a | – | – | – | Utgått. Et nytt avslag står i SU-39 | Svar 59 B |
| SU-40 | Godkjenner | Nei | Totalentreprenøren trekker påberopelsen | Kravene faller bort, og saken er avsluttet | 19 og 20 |
| SU-41 | Godkjenner | Nei | Som SU-40, men en endringsordre omfatter saken | Trekket avvises | 7 og 19 |
| SU-42 | Godkjenner | Nei | Som SU-40, og en forseringssak viser til avslaget på fristkravet | Trekket tas imot, og saken er avsluttet. Forseringssaken viser at påberopelsen er trukket | 19 og 20, svar 53 b A, **KA-U95** |
| SU-43 | Et hvilket som helst, før et trekk eller et godtatt avslag | – | Totalentreprenøren vil påberope forholdet på nytt | Tas ikke imot i saken. Totalentreprenøren starter en ny sak, og der er påberopelsen ubesvart. Et frafall i den gamle saken gjelder ikke den nye påberopelsen | 20, svar 59 B |
| SU-44 | Frafalt | – | Totalentreprenøren sender en ny versjon uten å ha trukket | Frafallet står til byggherren svarer på nytt | **GR-U41 punkt 3 og 4** |
| SU-45 | Godkjente eller frafalt før, og avslår nå | Ja eller nei | – | Ikke avklart. Det nye svaret erstatter det forrige | 12 |
| SU-46 | Svart på påberopelsen | Ja eller nei | Totalentreprenøren bytter varselet etter punkt 32.2 i et kort brev | Uendret. Svaret gjelder det gamle varselet og kan fortsatt godtas | 11 |
| SU-46a | Godkjenner. Totalentreprenøren har varslet to ganger etter punkt 32.2, og byggherren mener at det siste varselet kom for sent, men ikke det første | Nei | – | Avklart med en gang, som SU-32. Byggherren svarer samlet | 12, svar 80 A, **VS-U166** |
| SU-47 | Avslo, og totalentreprenøren har godtatt avslaget | Ja eller nei | Totalentreprenøren vil trekke påberopelsen | Tas ikke imot. Saken er alt avsluttet | 19 og 20 |
| SU-48 | Saken er avsluttet | – | En part sender et krav, et varsel, et bytte av varsel, en forespørsel, et svar eller en godtakelse | Tas ikke imot. Dokumenter, innlegg og rettinger av dokumenter og datoer tas imot, og endrer ikke utfallet | 20 |
| SU-49 | Saken er avsluttet | – | Totalentreprenøren starter en ny sak om det samme forholdet | Sakene viser til hverandre. Den nye viser hva som er trukket eller godtatt, med datoen. Varslene kan brukes med datoene de har. Totalentreprenøren legger dem til som dokumenter i den nye saken og oppgir datoene. Krav og byggherrens svar følger ikke med | 10 og 20, **VS-U183** |
| SU-50 | Saken er avsluttet, og byggherren har bedt om dagene etter punkt 33.6.2 der | – | Totalentreprenøren krever dager i den nye saken | Byggherren kan vise til forespørselen og gjøre innsigelsen etter V4, når den er lagt til som dokument i den nye saken. Den nye saken viser datoen parten har oppgitt, men ikke når forespørselen ble levert, og kan vise feil dag for svaret | Svar 76 D, **VS-U163** punkt 5 og **VS-U183** |
| SU-50a | Saken er åpen, eller en endringsordre omfatter den, og byggherren har bedt om dagene etter punkt 33.6.2 der | – | Totalentreprenøren krever dager i en annen sak | Som SU-50. Byggherrens svar på varselet følger ikke med, så de tar stilling til det på nytt | 10, svar 76 D, **VS-U163** punkt 5 og **VS-U183** |
| SU-50b | Totalentreprenøren har krevd dager, i saken eller i en annen | – | Byggherren vil be om dagene | Forespørselen tas imot så lenge saken ikke er avsluttet eller stengt. Er dagene krevd i saken, sier brevet det, og løsningen viser hva punkt 33.6.2 sier om det | Svar 76 D, **VS-U163** punkt 4 |
| SU-50c | Saken er avsluttet | – | Byggherren legger inn en endringsordre på papir med dager for forholdet, også når den ble sendt før saken ble avsluttet | Posten legges inn uten å ta med saken, og fristen får dagene. Saken endres ikke | 20, svar 64 A, **EO-U78** |
| SU-50d | Byggherren har sendt forespørselen fra løsningen | – | – | Løsningen viser når den ble sendt, og når den ble levert til prosjekthotellet. Mener totalentreprenøren at de mottok den senere, skriver de det i begrunnelsen. Løsningen avgjør ikke når den ble mottatt | V4, svar 75 A, **VS-U161** |
| SU-50e | Byggherren har bedt om dagene | – | Totalentreprenøren krever dager uten å si at brevet svarer på forespørselen | Løsningen viser kravet og sier ikke at svaret mangler | Svar 76 D, **VS-U163** punkt 4 |
| SU-50f | Hvilket som helst | – | Totalentreprenøren sender et nytt varsel etter punkt 33.4 etter kravet | Kravet, svaret og retten til å godta svaret er uendret. Byggherren kan svare på varselet for seg til et krav viser til det | Svar 76 D, **VS-U163** punkt 2 |

### Hva forholdet betyr for vederlaget og fristen

Teksten sier ikke selv at sammenfallet er betinget. Radene er fylt fra vedtakene som blir stående.

| ID | Forholdet | Sammenfall om vederlaget eller fristen | Utfallet | Kilden |
| --- | --- | --- | --- | --- |
| SU-51 | Ubesvart uten et frafall som står, avslått, eller godkjent med en innsigelse | Ja | Sammenfallet er betinget til forholdet er avklart | **KA-U88 punkt 12** |
| SU-52 | Godkjent uten en innsigelse, også i en endringsordre fra løsningen (SU-21), eller frafalt | Ja | Sammenfallet er ikke lenger betinget | **KA-U88 punkt 12**, **EO-U49 punkt 15 og 19**, 19 |
| SU-53 | Avslaget eller innsigelsen etter V1 er godtatt, eller påberopelsen er trukket | – | Kravet er falt bort | 12, 20 og V1 |
| SU-54 | Avklart | Ja, om dager | Dagene vises. Fristen løsningen regner med, endres først når endringsordren er sendt | 7 |

### Når totalentreprenøren kan velge forsering

Fristkravet er 14 dager. «Hvis de tar feil» er byggherrens svar for det tilfellet at avslaget på forholdet ikke står. Løsningen avgjør ikke om fristkravet var berettiget, eller om 30 %-grensen er overskredet (**FO-U10 punkt 2**). Grensen regnes av de avslåtte dagene (**FO-U10 punkt 12**). Har totalentreprenøren godtatt svaret om dagene, regnes den av dagene de kan velge forsering for (svar 69 A, **FO-U12**).

| ID | Svaret på forholdet | Svaret på fristkravet | Totalentreprenøren har godtatt | Dagene de kan velge forsering for | Kilden |
| --- | --- | --- | --- | --- | --- |
| VF-01 | Avslår | 13 hvis de tar feil | Ingenting | 14 | **FO-U10 punkt 1** |
| VF-02 | Avslår | 13 hvis de tar feil | Svaret om dagene | 13 | Svar 62 A, **FO-U11** |
| VF-03 | Avslår | 14 hvis de tar feil | Ingenting. Det er sammenfall med en gang (SU-03) | 14 | **FO-U10 punkt 1**, svar 62 A |
| VF-04 | Avslår | 0 hvis varselet kom for sent, og ellers 13 | Svaret om dagene | Ingen. Sammenfallet er 0 dager | 12, lest ut av svar 62 A |
| VF-05 | Avslår | 13 hvis de tar feil | Svaret om dagene og avslaget på forholdet | Ingen. Saken er avsluttet | 20, **FO-U10 punkt 1** |
| VF-06 | Godkjenner hvis innsigelsen etter V1 ikke fører fram | 13 hvis de tar feil | Svaret om dagene | 13 | **FO-U10 punkt 1**, lest ut av svar 62 A |
| VF-07 | Godkjenner | 10 | Ingenting | 4 | **FO-U10 punkt 1** |
| VF-08 | Godkjenner | 10 | Svaret om dagene | Ingen | **FO-U10 punkt 1** |

## <a id="regnetabellen"></a>Hva svaret på en kravpost sier

### Formelen

For én kravpost, eller én frist, der byggherren har innsigelsene *i₁, i₂, … iₙ* i rekkefølgen i punkt 15:

- *K* er det totalentreprenøren krever.
- *aⱼ* er det byggherren godkjenner hvis *iⱼ* og alle de neste fører fram, og de foran ikke gjør det (svar 76 D og 78 C). Byggherren skriver tallet selv. V2 og V4 har ett felles tall per frist ([VS-U169](../../plans/vedtak.md#vs-u169)).
- *b* er det byggherren godkjenner hvis ingen av dem fører fram.

**Kontrollen:** *a₁ ≤ a₂ ≤ … ≤ aₙ ≤ b ≤ K*, og etter V2, V4 og V5 er *aⱼ = 0* når byggherren ikke skriver noe annet (svar 76 D og 77 D). Sier byggherren at en av dem ikke gjelder kravposten eller fristen, er den ikke med blant *i₁ … iₙ* der (svar 78 C). Bestrider kravet det en endringsordre sier, betyr 0 at det er avslått, og at det endringsordren sier, står (**EO-U73**). Se RS-32. «≤» er «ikke bedre for totalentreprenøren enn».

**Hva som gjelder:** *aⱼ* når *iⱼ* og alle de neste fører fram, og de foran ikke gjør det, og *b* når ingen fører fram. Fører for eksempel bare den første fram, står det byggherren da godkjenner, i begrunnelsen (svar 51). Løsningen avgjør ikke hvilke som fører fram.

**Hva sammenfallet er når totalentreprenøren godtar:** det første leddet i svaret. Det er *a₁*, og *b* når det verken er en innsigelse, en påstand om at fremdriften ikke ble hindret, eller en annen oppgjørsform.

**Fremdriften ble ikke hindret (33.1):** Det er ikke en innsigelse mot et varsel, men det står som et ledd med *a = 0* mellom V4 og V3, også når byggherren ikke har noen innsigelse. Svaret stemmer da ikke med kravet, så det blir først sammenfall når totalentreprenøren godtar.

**En annen oppgjørsform (OV-U115 punkt 23):** Mener byggherren at en kravpost med justerte enhetspriser skal gjøres opp som regningsarbeid, står det som et ledd foran V7. Leddet er oppgjørsformen, uten et beløp, og er ikke med i kontrollen. Avslår de også justeringen, står regningsarbeidet foran avslaget, og dermed også foran V6 (V31 og V30, **VS-U160**). Innsigelsen etter V6 gjelder også for regningsarbeidet (V33). Se RS-31, RS-53 og RS-54.

**Avslag på at enhetsprisene justeres:** Gjør byggherren samtidig innsigelsen etter V7, står avslaget foran den (svar 72 B). Det står også foran V6, men etter V5, og svaret har ikke noe ledd *b* for det tilfellet at verken avslaget eller innsigelsene fører fram. Begge deler er arbeidsvalg fra orkestratoren (**VS-U158**), og V30 bekrefter plassen foran V6 (**VS-U160**). Se RS-45, RS-46 og RS-55.

**Justerte enhetspriser:** Ingen av leddene har et beløp (svar 56 a B), og *K* er i høyden et anslag, som er en opplysning. Leddet for V5 er det byggherren med ord sier står igjen, og at kravposten er tapt når de ikke sier noe, for V6 at oppgjørsformen ikke gjelder utgiftene som alt er påløpt, og for V7 at enhetsprisene bare justeres slik byggherren måtte forstå. *b* er at enhetsprisene justeres. Kontrollen har ingen tall å prøve. Har svaret både V6 og V7, har leddet for V6 begge begrensningene, for V6 gjelder hvilke utgifter som er med, og V7 hvor mye prisene justeres (punkt 15, svar 66 A).

**Flere varsler etter punkt 34.1.3 eller 34.3.3:** Bygger kravposten på flere varsler etter den samme bestemmelsen, skriver byggherren ett tall for hele kravposten, også når innsigelsen bare gjelder noen av dem (svar 78 C). For justerte enhetspriser sier byggherren hvilke av grunnene begrensningen gjelder. Se RS-17 og RS-57.

**Innsigelsen etter V5** er ikke knyttet til hvert varsel. Byggherren skriver *aⱼ* for hver kravpost. Har kravposten ikke noe beløp, beskriver de med ord hva som eventuelt står igjen (svar 77 D, **VS-U164**). Se RS-48, RS-49 og RS-56.

**Flere ting i én kravpost:** Et beløp deles ikke innenfor en kravpost. Er byggherren uenig i at kravposten samler flere ting, kan de avslå den og skrive det i begrunnelsen. Totalentreprenøren kan da sende et nytt krav med flere kravposter (svar 78 C, **VS-U165**). Se RS-51 og RS-59.

**Dagene:** Byggherren skriver selv *aⱼ* og *b* for hver frist, og dagene deles ikke (svar 76 D, **VS-U163** punkt 3, 5 og 6). Begrunnelsen sier hvilke dager innsigelsen gjelder. Innsigelsen etter V3 kan byggherren gjøre mot alle dagene i kravet, også dem som sto i svaret på forespørselen. Løsningen regner ikke ut hvilke dager punkt 33.6.2 fjerde ledd gjelder, så kontrollen er den samme for alle (svar 67 B).

### Tabellen

| ID | Innsigelsene | Krevd | Tallene i svaret | Sammenfall hvis det godtas | Kilden |
| --- | --- | --- | --- | --- | --- |
| RS-01 | Ingen | 14 dager | 14 | 14, med en gang | 12 |
| RS-02 | Ingen | 100 | 60 | 60 | 12 og 15 |
| RS-03 | V5 (tapt) | 100 | 0 / 100 | 0 | 15 |
| RS-04 | V6 (begrenset) | 100 | 40 / 100 | 40 | 15 |
| RS-05 | V2 og V3 | 14 dager | 0 / 6 / 14 | 0 | 15, svar 45 A |
| RS-06 | V6 og V7, som begge bare begrenser. Kravposten har justerte enhetspriser | Anslag 100 | Justert slik byggherren måtte forstå, uten de påløpte utgiftene / justert slik byggherren måtte forstå / at enhetsprisene justeres. Tilfellet der bare V6 fører fram, står i begrunnelsen | Justert slik byggherren måtte forstå, uten de påløpte utgiftene | 15, svar 51 A, 56 a B og 66 A |
| RS-07 | V2 og V4, som begge gir tap | 14 dager | 0 / 14 | 0 | 15, **VS-U169** |
| RS-08 | V5, V6 og V7. Kravposten har justerte enhetspriser | Anslag 100 | Tapt / justert slik byggherren måtte forstå, uten de påløpte utgiftene / justert slik byggherren måtte forstå / at enhetsprisene justeres | Tapt | 15, svar 56 a B og 66 A |
| RS-09 | V2, V4 og V3. Hver innsigelse gjelder alle dagene | 14 dager | 0 / 6 / 14 | 0 | 15, svar 67 B, **VS-U169** |
| RS-10 | V2, og byggherren vil uansett ikke godkjenne noe | 14 dager | 0 / 0 | 0 | 15 |
| RS-11 | V3, og begrensningen er like god som resten | 14 dager | 10 / 10 | 10 | 15 |
| RS-12 | V6 | 100 | 60 / 40 | Kan ikke sendes. 60 er bedre enn 40 | 15 |
| RS-13 | Ingen | 100 | 120 | Kan ikke sendes. 120 er bedre enn kravet | 15 |
| RS-14 | V3, og 10 av dagene sto i svaret på forespørselen | 14 dager | 10 / 14, eller 4 / 14. Løsningen viser at 10 av dagene sto i svaret | 10, eller 4 | «V4 og V3», svar 67 B |
| RS-15 | V3 mot de dagene som sto i svaret på forespørselen | 10 dager | 4 / 10. Begge ser når byggherren ba om dagene, når totalentreprenøren svarte og med hvor mange dager, og hva punkt 33.6.2 fjerde ledd sier | 4 | «V4 og V3», svar 67 B |
| RS-15a | V3, og byggherren har bare bedt om dagene i et dokument, som totalentreprenøren viser til i kravet | 10 dager | 6 / 10. Løsningen viser datoen parten har oppgitt, og at forespørselen står i et dokument | 6 | «V4 og V3», svar 67 B og 70 A |
| RS-15b | V3, og svaret på forespørselen var hvorfor dagene ikke kunne beregnes ennå | 10 dager | 6 / 10 | 6 | «V4 og V3», **VS-U88 punkt 7** |
| RS-16 | – | – | Utgått. Løsningen hindrer ikke innsigelsen etter V3. Se RS-15 | – | Svar 67 B |
| RS-16a | – | – | Utgått. Løsningen hindrer ikke innsigelsen etter V3. Se RS-15 | – | Svar 67 B |
| RS-16b | – | – | Utgått. Løsningen hindrer ikke innsigelsen etter V3. Se RS-15 | – | Svar 67 B |
| RS-17 | V7 for stein, men ikke for vinter. Anslaget er 60 for stein og 40 for vinter | Anslag 100 | For stein justert slik byggherren måtte forstå, og for vinter at enhetsprisene justeres / at enhetsprisene justeres for begge. Ikke noe beløp | For stein justert slik byggherren måtte forstå, og for vinter at enhetsprisene justeres | 15, svar 8 A og 56 a B |
| RS-18 | V5 for to kravposter, P1 på 100 og P2 på 50 | 150 | P1: 0 / 100. P2: 0 / 50 | 0 | 15 |
| RS-19 | Som RS-18, men byggherren sier at innsigelsen ikke gjelder P2 | 150 | P1: 0 / 100. P2: 50. Sier de det ikke, er P2 0 / 50 | 50 | 15, svar 78 C, **VS-U165** |
| RS-19a | V5 mot kravet som varsel, for 50 av kravposten. De andre 100 ble varslet før | 150 | 100 / 150 | 100 | 9 og 15, svar 77 D, **VS-U164** |
| RS-20 | V8 | Regningsarbeid, overslag 90 | Godkjenner oppgjørsformen. Ikke noe beløp | Oppgjørsformen, med en gang | 15 og V8 |
| RS-21 | V5 mot regningsarbeid | Regningsarbeid | Tapt / oppgjørsformen | Tapt | 15 og V5 |
| RS-22 | V6 mot regningsarbeid | Regningsarbeid | Oppgjørsformen uten utgiftene som er påløpt / oppgjørsformen | Oppgjørsformen uten de påløpte | 15, **OV-U115 punkt 23** |
| RS-23 | V7 | Justerte enhetspriser, anslag 100 | Justert slik byggherren måtte forstå / at enhetsprisene justeres. Ikke noe beløp | Justert slik byggherren måtte forstå | 15, svar 56 a B, **OV-U115 punkt 5** |
| RS-24 | V1 | Påberopelsen | Avslått / godkjent. Ikke noe beløp | Retten er tapt | 15 og V1 |
| RS-25 | – | – | Utgått. Et vederlagskrav er ikke et fradrag | – | Svar 53 a A, **KA-U94** |
| RS-26 | V2 og V3. Kravet gjelder overtakelsen og en delfrist, og byggherren sier at innsigelsene ikke gjelder delfristen | 14 og 5 dager | Overtakelsen: 0 / 6 / 14. Delfristen: 5 | 0 og 5 | Felles og 15, svar 76 D og 78 C, **VS-U163** punkt 3 og **VS-U165** |
| RS-27 | Fremdriften ble ikke hindret (33.1), og V3 | 14 dager | 0 fordi fremdriften ikke ble hindret / 6 / 14 | 0 | 15, svar 52 A, **VS-U88 punkt 16 og 17** |
| RS-28 | V6 mot kontraktens enhetspriser, som ikke er justert | Enhetspriser | Oppgjørsformen uten utgiftene som er påløpt / oppgjørsformen | Oppgjørsformen uten de påløpte | 15, **OV-U115 punkt 5 og 23** |
| RS-29 | V2, V4, V3, og fremdriften ble ikke hindret. Ellers som RS-09 | 14 dager | 0 / 0 fordi fremdriften ikke ble hindret / 6 / 14 | 0 | 15, svar 52 A, **VS-U169** |
| RS-30 | Fremdriften ble ikke hindret (33.1), og ingen innsigelse | 14 dager | 0 fordi fremdriften ikke ble hindret / 14 | 0, når totalentreprenøren godtar | 15, **VS-U88 punkt 16 og 17** |
| RS-31 | Byggherren mener at posten skal gjøres opp som regningsarbeid, og V7 hvis justerte enhetspriser likevel gjelder | Justerte enhetspriser, anslag 100 | Regningsarbeid / justert slik byggherren måtte forstå / at enhetsprisene justeres. Ikke noe beløp | Regningsarbeid | Svar 56 a B, **OV-U115 punkt 23** |
| RS-32 | V2. Kravet bestrider 10 dager i en endringsordre | At det skal bli 15 dager | Avslått / 12 dager | De 10 dagene i endringsordren står | 15, **EO-U73** |
| RS-33 | V4. Byggherren mener at svaret om 6 av dagene kom for sent | 14 dager | 8 / 14 | 8 | Svar 76 D, **VS-U163** punkt 5 |
| RS-34 | V3, og 6 av dagene sto i svaret på forespørselen. Byggherren godkjenner de 6 og måtte forstå 3 til | 14 dager | 9 / 14 | 9 | 15, svar 67 B og 76 D |
| RS-35 | – | – | Utgått. Løsningen hindrer ikke innsigelsen etter V3. Se RS-15 | – | Svar 67 B |
| RS-36 | Ingen. To kravposter for nedsatt produktivitet, P1 på 120 for betong og P2 på 80 for armering | 200 | P1: 0. P2: 80 | 80 | 9 og 15, svar 61 A |
| RS-37 | V6 mot varselet P1 bygger på. P2 bygger på et annet varsel etter punkt 34.1.3. Ellers som RS-36 | 200 | P1: 40 / 120. P2: 80 | 120 | 9 og 15, svar 61 A |
| RS-38 | – | – | Utgått. Løsningen hindrer ikke innsigelsen etter V3. Se RS-15 | – | Svar 67 B |
| RS-39 | – | – | Utgått. Løsningen hindrer ikke innsigelsen etter V3. Se RS-15 | – | Svar 67 B |
| RS-40 | V4 for 6 av dagene, og fremdriften ble ikke hindret | 14 dager | 0 / 0 fordi fremdriften ikke ble hindret / 14. At det blir 8 hvis svaret kom for sent og fremdriften ble hindret, står i begrunnelsen | 0 | 15, **VS-U163** punkt 6, arbeidsvalg ([V27 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074749320)) |
| RS-41 | Ingen. Kravet bestrider to poster i endringsordrer, på 5 og 7 dager, for den samme fristen | At det skal bli 14 dager for begge samlet | 14 | 14, med en gang | **EO-U73 punkt 2**, arbeidsvalg ([nr. 4](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074924320)) |
| RS-42 | V6 og V7 mot justerte enhetspriser for nedsatt produktivitet. Prisen er 900 kr, og byggherren måtte bare forstå 1 000 kr | Justert til 1 100 kr | Justert slik byggherren måtte forstå, uten de påløpte utgiftene / justert slik byggherren måtte forstå / at enhetsprisene justeres. De 1 000 kr står i begrunnelsen | Justert slik byggherren måtte forstå, uten de påløpte utgiftene. Etter begrunnelsen betyr det ikke noe for utgiftene som var påløpt, og 1 000 kr for resten, men løsningen regner ikke med det | 15, svar 66 A og 56 a B, **VS-U153** |
| RS-43 | – | – | Utgått. Byggherren svarer ikke for hvert varsel. Se RS-33 | – | Svar 76 D |
| RS-44 | V4. Kravet sier ikke at det svarer på forespørselen, og byggherren mener at svaret på den mangler | 14 dager | 0 / 14. Begge ser når forespørselen ble sendt og levert, og når totalentreprenøren krevde dagene | 0 | Svar 71 B, 75 A og 76 D, **VS-U157**, **VS-U161** og **VS-U163** punkt 4 og 5 |
| RS-45 | Byggherren avslår at enhetsprisene justeres, og V7 | Justerte enhetspriser, anslag 100 | At enhetsprisene ikke justeres / justert slik byggherren måtte forstå hvis avslaget ikke fører fram. Ikke noe beløp | Enhetsprisene justeres ikke | V7, svar 72 B, **VS-U158**. Sammenfallet er lest ut |
| RS-46 | Byggherren avslår at enhetsprisene justeres, og V5, V6 og V7 | Justerte enhetspriser, anslag 100 | Tapt / at enhetsprisene ikke justeres, uten de påløpte utgiftene / justert slik byggherren måtte forstå, uten de påløpte utgiftene / justert slik byggherren måtte forstå. Ikke noe beløp | Tapt | V7, 15, svar 66 A og 72 B, V30, **VS-U158** og **VS-U160**. Begrensningen i leddet for avslaget følger av **VS-U165** |
| RS-47 | – | – | Utgått. V2 og V4 har ikke lenger hvert sitt tall. Se RS-07 | – | **VS-U169** |
| RS-48 | V5 for 100 av en kravpost med fast sum | 150 | 50 / 150 | 50 | Svar 77 D, **VS-U164** |
| RS-49 | V5 for en del av kravposten, og byggherren avslår at enhetsprisene justeres | Justerte enhetspriser, anslag 100 | Det byggherren med ord sier står igjen, uten at enhetsprisene justeres / at enhetsprisene ikke justeres. Ikke noe beløp | Det som står igjen, uten at enhetsprisene justeres | Svar 77 D, **VS-U164**, og V7 |
| RS-50 | V2 for 4 av dagene, som skyldes et annet forhold som ikke er varslet. Eksempelet i [tegning 8](tegninger/8-ett-forhold-eller-to.png) | 15 dager | 11 / 15 | 11 | Svar 76 D, **VS-U163** punkt 3 |
| RS-51 | V5 og V6 mot nedsatt produktivitet med fast sum, som to kravposter: P1 på 120 for betong og P2 på 80 for armering. Byggherren mener at varselet etter V6 om betongen kom for sent, og godkjenner 40 hvis den innsigelsen fører fram. De mener at varselet etter V5 om armeringen kom for sent, og sier at den innsigelsen ikke gjelder P1 | 200 | P1: 40 / 120. P2: 0 / 80 | 40 | 9 og 15, svar 61 A og 78 C, **VS-U165** |
| RS-52 | V3. Kravet bestrider 10 dager i en endringsordre. Byggherren måtte bare forstå 3 av de 5 dagene i tillegg | At det skal bli 15 dager | 13 / 15 | 13 | 15, svar 76 D, **EO-U73** |
| RS-53 | Byggherren mener at posten skal gjøres opp som regningsarbeid, og avslår at enhetsprisene justeres hvis enhetspriser likevel gjelder | Justerte enhetspriser, anslag 100 | Regningsarbeid / at enhetsprisene ikke justeres. Ikke noe beløp | Regningsarbeid | V31, **VS-U160** |
| RS-54 | Som RS-53, og V6 | Justerte enhetspriser, anslag 100 | Regningsarbeid, uten de påløpte utgiftene / at enhetsprisene ikke justeres, uten de påløpte utgiftene / at enhetsprisene justeres, uten de påløpte utgiftene. Ikke noe beløp | Regningsarbeid, uten de påløpte utgiftene | V30, V31 og V33, **VS-U160**. Leddene etter det første er lest ut |
| RS-55 | Byggherren avslår at enhetsprisene justeres, og V6 | Justerte enhetspriser, anslag 100 | At enhetsprisene ikke justeres, uten de påløpte utgiftene / at enhetsprisene justeres, uten de påløpte utgiftene. Ikke noe beløp | Enhetsprisene uten justering og uten de påløpte utgiftene | V30, **VS-U160**. Begrensningen i det første leddet følger av **VS-U165** |
| RS-56 | V5 for en del av kravposten. Byggherren godkjenner ellers regningsarbeid | Regningsarbeid | Regningsarbeid for det byggherren med ord sier står igjen / regningsarbeid. Ikke noe beløp | Regningsarbeid for det som står igjen | Svar 77 D, **VS-U164** |
| RS-57 | V6 bare mot ett av de to varslene en kravpost med fast sum bygger på. Byggherren mener at 80 av de 120 det varselet gjelder, er tapt | 200 | 120 / 200. Begrunnelsen sier hvilket varsel innsigelsen gjelder | 120 | 15, svar 78 C, **VS-U165** |
| RS-58 | V4. Byggherren mener at svaret om 6 av dagene mangler, og godkjenner ellers 12 av de 14 dagene. De to de avslår, er blant de 6 | 14 dager | 8 / 12 | 8 | Svar 76 D, **VS-U163** punkt 5 |
| RS-59 | Ingen. Kravposten samler betong og armering, og byggherren er uenig i det | 200 | 0. Begrunnelsen sier at betong og armering må være hver sin kravpost | 0, når totalentreprenøren godtar. De kan i stedet sende et nytt krav med to kravposter | 15, svar 78 C, **VS-U165** |
| RS-60 | V7. Byggherren avslår at enhetsprisene justeres, og krever et tilbud for kravposten | Justerte enhetspriser, anslag 440 | At enhetsprisene ikke justeres / justert slik byggherren måtte forstå. Ikke noe beløp. Svaret har også kravet om tilbud | Ikke noe sammenfall om kravposten | V7, svar 81 A, **VS-U167**, **OV-U115 punkt 5a og 25** |

## <a id="gangen"></a>Gangen mellom partene

Pilene er brev, unntatt der det står noe annet. ID-en viser til raden i tabellen under. En e-post som legges til, flytter ingenting (punkt 1).

### Vederlaget eller fristen

```mermaid
stateDiagram-v2
    [*] --> Varslet: GP-01 TE varsler
    [*] --> Ubesvart: GP-02 TE krever
    Varslet --> Varslet: GP-03 BH svarer bare på varselet
    Trukket --> Trukket: GP-03 BH svarer bare på varselet
    FaltBort --> FaltBort: GP-03 BH svarer bare på varselet
    Varslet --> Ubesvart: GP-02 TE krever
    Ubesvart --> Besvart: GP-04 BH svarer
    Ubesvart --> Sammenfall: GP-05 BH godkjenner alt uten en annen innsigelse enn V8
    Besvart --> Sammenfall: GP-06 TE godtar hele svaret
    Besvart --> Besvart: GP-07 BH svarer på nytt
    Besvart --> Sammenfall: GP-05 BH godkjenner alt uten en annen innsigelse enn V8, og TE har ikke godtatt før
    Ubesvart --> Ubesvart: GP-08 TE sender et nytt krav
    Besvart --> Ubesvart: GP-08 TE sender et nytt krav
    Sammenfall --> Ubesvart: GP-08 TE sender et nytt krav
    Sammenfall --> Besvart: GP-09 BH svarer på nytt
    Sammenfall --> Sammenfall: GP-05 BH godkjenner alt på nytt, og TE har ikke godtatt før
    Ubesvart --> Trukket: GP-10 TE trekker kravet
    Besvart --> Trukket: GP-10 TE trekker kravet
    Sammenfall --> Trukket: GP-10 TE trekker kravet
    Trukket --> Ubesvart: GP-02 TE krever
    Ubesvart --> FaltBort: GP-27a TE godtar innsigelsen etter V1
    Besvart --> FaltBort: GP-27a TE godtar innsigelsen etter V1
    Sammenfall --> FaltBort: GP-27a TE godtar innsigelsen etter V1
    FaltBort --> Ubesvart: GP-02 TE krever på nytt
    Varslet --> Avsluttet: GP-27 eller GP-28
    Ubesvart --> Avsluttet: GP-27 eller GP-28
    Besvart --> Avsluttet: GP-27 eller GP-28
    Sammenfall --> Avsluttet: GP-27 eller GP-28
    Trukket --> Avsluttet: GP-27 eller GP-28
    FaltBort --> Avsluttet: GP-27 eller GP-28
    Trukket --> Stengt: GP-11 endringsordre
    Varslet --> Stengt: GP-11 endringsordre
    Ubesvart --> Stengt: GP-11 endringsordre
    Besvart --> Stengt: GP-11 endringsordre
    Sammenfall --> Stengt: GP-11 endringsordre
    FaltBort --> Stengt: GP-11 endringsordre
```

«FaltBort» er at kravene er falt bort mens saken er åpen (GP-27a). Fra «Avsluttet» og «Stengt» går det ingen piler videre i saken.

### Forholdet

```mermaid
stateDiagram-v2
    [*] --> Paaberopt: GP-21 TE påberoper
    Paaberopt --> Godkjent: GP-22 BH godkjenner
    Paaberopt --> Avslaatt: GP-23 BH avslår, med eller uten innsigelsen etter V1
    Paaberopt --> GodkjentSubsidiaert: GP-23a BH sier at varselet kom for sent, og godkjenner ellers
    Paaberopt --> Frafalt: GP-24 BH frafaller pålegget
    Paaberopt --> FrafaltSubsidiaert: GP-24a BH sier at varselet kom for sent, og frafaller ellers
    Avslaatt --> Avslaatt: GP-25 BH svarer på nytt
    Avslaatt --> Godkjent: GP-25 BH svarer på nytt
    Avslaatt --> Frafalt: GP-25 BH svarer på nytt
    Godkjent --> Avslaatt: GP-25 BH svarer på nytt
    Godkjent --> Frafalt: GP-25 BH svarer på nytt
    Frafalt --> Avslaatt: GP-25 BH svarer på nytt
    Frafalt --> Godkjent: GP-25 BH svarer på nytt
    Godkjent --> Godkjent: GP-25 BH svarer på nytt
    Frafalt --> Frafalt: GP-25 BH svarer på nytt
    Paaberopt --> Paaberopt: GP-26 TE sender en ny versjon
    Frafalt --> Frafalt: GP-26 TE sender en ny versjon
    Avslaatt --> Paaberopt: GP-26 TE sender en ny versjon
    Godkjent --> Paaberopt: GP-26 TE sender en ny versjon
    Avslaatt --> GodkjentSubsidiaert: GP-25 BH svarer på nytt
    Godkjent --> GodkjentSubsidiaert: GP-25 BH svarer på nytt
    Frafalt --> GodkjentSubsidiaert: GP-25 BH svarer på nytt
    GodkjentSubsidiaert --> GodkjentSubsidiaert: GP-25 BH svarer på nytt
    GodkjentSubsidiaert --> Avslaatt: GP-25 BH svarer på nytt
    GodkjentSubsidiaert --> Godkjent: GP-25 BH svarer på nytt
    GodkjentSubsidiaert --> Frafalt: GP-25 BH svarer på nytt
    GodkjentSubsidiaert --> Paaberopt: GP-26 TE sender en ny versjon
    GodkjentSubsidiaert --> Avsluttet: GP-28 TE trekker påberopelsen
    GodkjentSubsidiaert --> InnsigelsenGodtatt: GP-27a TE godtar svaret
    InnsigelsenGodtatt --> Avsluttet: GP-28 TE trekker påberopelsen
    InnsigelsenGodtatt --> Avslaatt: GP-25 BH svarer på nytt
    InnsigelsenGodtatt --> Godkjent: GP-25 BH svarer på nytt
    InnsigelsenGodtatt --> GodkjentSubsidiaert: GP-25 BH svarer på nytt
    InnsigelsenGodtatt --> Frafalt: GP-25 BH svarer på nytt
    InnsigelsenGodtatt --> Paaberopt: GP-26 TE sender en ny versjon
    Avslaatt --> Avsluttet: GP-27 TE godtar avslaget
    Paaberopt --> Avsluttet: GP-27 TE godtar det siste avslaget
    Paaberopt --> Avsluttet: GP-28 TE trekker påberopelsen
    Avslaatt --> Avsluttet: GP-28 TE trekker påberopelsen
    Godkjent --> Avsluttet: GP-28 TE trekker påberopelsen
    Frafalt --> Avsluttet: GP-28 TE trekker påberopelsen
    Avsluttet --> NySak: GP-29 TE starter en ny sak
    NySak --> [*]: GP-21 i den nye saken
    Paaberopt --> Stengt: GP-11 endringsordre
    Avslaatt --> Stengt: GP-11 endringsordre
    Godkjent --> Stengt: GP-11 endringsordre
    Frafalt --> Stengt: GP-11 endringsordre
    GodkjentSubsidiaert --> Stengt: GP-11 endringsordre
    InnsigelsenGodtatt --> Stengt: GP-11 endringsordre
    Avslaatt --> FrafaltSubsidiaert: GP-25 BH svarer på nytt
    Godkjent --> FrafaltSubsidiaert: GP-25 BH svarer på nytt
    Frafalt --> FrafaltSubsidiaert: GP-25 BH svarer på nytt
    GodkjentSubsidiaert --> FrafaltSubsidiaert: GP-25 BH svarer på nytt
    InnsigelsenGodtatt --> FrafaltSubsidiaert: GP-25 BH svarer på nytt
    FrafaltSubsidiaert --> FrafaltSubsidiaert: GP-25 BH svarer på nytt
    FrafaltSubsidiaert --> Avslaatt: GP-25 BH svarer på nytt
    FrafaltSubsidiaert --> Godkjent: GP-25 BH svarer på nytt
    FrafaltSubsidiaert --> GodkjentSubsidiaert: GP-25 BH svarer på nytt
    FrafaltSubsidiaert --> Frafalt: GP-25 BH svarer på nytt
    FrafaltSubsidiaert --> Paaberopt: GP-26 TE sender en ny versjon
    FrafaltSubsidiaert --> InnsigelsenGodtatt: GP-27a TE godtar svaret
    FrafaltSubsidiaert --> Avsluttet: GP-28 TE trekker påberopelsen
    FrafaltSubsidiaert --> Stengt: GP-11 endringsordre
```

TE er totalentreprenøren, BH er byggherren, «Paaberopt» er påberopt, og «Avslaatt» er avslått. «GodkjentSubsidiaert» er at forholdet er godkjent hvis innsigelsen etter V1 ikke fører fram, «FrafaltSubsidiaert» er at pålegget er frafalt hvis den ikke gjør det, og «InnsigelsenGodtatt» er at totalentreprenøren har godtatt et av de svarene. Saken er da åpen. «NySak» er en ny sak om det samme forholdet.

| ID | Steget | Hvem | Det som skjer | Når en part angrer | Kilden |
| --- | --- | --- | --- | --- | --- |
| GP-01 | Varselet | Totalentreprenøren | Varselet kan stå i et brev for seg, i samme brev som påberopelsen, eller i et dokument | Varselet kan ikke trekkes i løsningen. Et feil varsel byttes i et kort brev | 8–11 |
| GP-02 | Kravet | Totalentreprenøren | Viser til alle varslene etter punkt 33.4 og 34.1.2 i saken, og sier hvilke av de andre varslene hver kravpost bygger på. Viser kravet ikke til et varsel etter punkt 33.4 eller 34.1.2, er det selv varselet. Etter de andre bestemmelsene er det varselet når saken ikke har et | GP-08 eller GP-10 | 9, svar 79 A, **VS-U163** punkt 2 og **VS-U164** |
| GP-03 | Svaret bare på varselet | Byggherren | Endrer ikke utfallet. Kan bare gis når ikke noe krav eller noen påberopelse som står i den samme saken, bygger på varselet, og byggherren har eller har hatt en innsigelse mot det. Unntaket er V7 | Et nytt svar på varselet erstatter det forrige | 16 |
| GP-04 | Svaret | Byggherren | Tar stilling til varslene og til hele kravet. For varslene etter punkt 33.4 og for varslene etter punkt 34.1.2 svarer de samlet | GP-07 | 12, 15 og 16, **VS-U163** punkt 3 og **VS-U164** |
| GP-05 | Full godkjenning | Byggherren | Sammenfall med en gang, når byggherren ikke har en annen innsigelse enn V8, og totalentreprenøren ikke har godtatt et svar på det samme kravet før | GP-09 | 12 |
| GP-06 | Godtakelsen | Totalentreprenøren | Gjelder hele det siste svaret, med innsigelsen. En forseringssak som viser til et avslag på fristkravet, hindrer det ikke (SU-25) | Godtakelsen kan ikke tas tilbake. Totalentreprenøren sender et nytt krav (GP-08) | 12 |
| GP-07 | Et nytt svar | Byggherren | Erstatter hele det forrige. Utelates innsigelsen, er den frafalt | Et nytt svar igjen. Innsigelsen har da datoen etter frafallet | 12 og 13 |
| GP-08 | Et nytt krav | Totalentreprenøren | Kravet er ubesvart, også når det er uendret | Det gamle svaret kan ikke godtas. Totalentreprenøren sender et nytt krav på det byggherren godkjente | 12, **KA-U92** |
| GP-09 | Et nytt svar etter sammenfallet | Byggherren | Det er ikke lenger sammenfall, unntatt etter GP-05. Totalentreprenøren må godta det nye svaret når de har godtatt før | GP-07 | 12, svar 24-10c |
| GP-10 | Trekket av kravet | Totalentreprenøren | Varselet står og kan brukes igjen. En forseringssak som viser til avslaget på fristkravet, hindrer ikke trekket (SU-24) | Et nytt krav | 10, **OV-U144 punkt 3** |
| GP-11 | Endringsordren | Byggherren | Stenger sakene den omfatter. En endringsordre på papir virker når den er lagt inn i skjemaet. Gjelder den en avsluttet sak, legges den inn uten å ta med saken (SU-50c) | Endringsordren rettes ikke. Er totalentreprenøren uenig, starter de en ny sak | 7 og 20, **EO-U49**, **EO-U78** |
| GP-21 | Påberopelsen | Totalentreprenøren | Saken begynner | GP-28 | 2 og 9 |
| GP-22 | Godkjenningen | Byggherren | Forholdet er avklart | GP-25 | 12 |
| GP-23 | Avslaget, med eller uten innsigelsen etter V1 | Byggherren | Svarene på vederlaget og fristen er subsidiære | GP-25 | 12, **KA-U88 punkt 12** |
| GP-23a | Innsigelsen etter V1, når forholdet ellers godkjennes | Byggherren | Som GP-23 | GP-25 | 12, **KA-U88 punkt 12** |
| GP-24 | Frafallet av pålegget | Byggherren | Beløpene står til byggherren svarer på nytt | GP-25 | 12 og 19 |
| GP-24a | Innsigelsen etter V1, når pålegget ellers frafalles | Byggherren | Som GP-23 | GP-25 | 12, svar 82 B, **VS-U167** |
| GP-25 | Et nytt svar på forholdet | Byggherren | Erstatter det forrige | GP-25 | 12 |
| GP-26 | En ny versjon av påberopelsen | Totalentreprenøren | Ubesvart. Er pålegget frafalt, står frafallet | Totalentreprenøren kan fortsatt godta det siste avslaget | 12, **GR-U41 punkt 4** |
| GP-27 | Avslaget godtas, også når svaret har innsigelsen etter V1 | Totalentreprenøren | Kravene i saken faller bort, og saken er avsluttet | Totalentreprenøren: GP-29. Byggherren: GP-30 | 12 og 20, **HF-U37** |
| GP-27a | Svaret med innsigelsen etter V1 godtas, når forholdet ellers er godkjent eller pålegget ellers er frafalt | Totalentreprenøren | Kravene i saken faller bort. Saken er åpen og kan tas med i en endringsordre (SU-34). Kravene må sendes på nytt hvis de skal gjelde | GP-25, GP-26 eller GP-28 | 12, 20 og V1, **HF-U35 punkt 10**, **OV-U144 punkt 3** |
| GP-28 | Trekket av påberopelsen | Totalentreprenøren | Kravene faller bort, og saken er avsluttet. En endringsordre som omfatter saken, eller at saken alt er avsluttet, sperrer. Se SU-42 og SU-47 | GP-29 | 19 og 20 |
| GP-29 | En ny sak om det samme forholdet, etter GP-27 eller GP-28 | Totalentreprenøren | Den begynner med GP-21. Kravene må sendes på nytt. Varslene kan brukes igjen (SU-49), og byggherren kan vise til forespørselen etter punkt 33.6.2 fra den gamle saken (SU-50). Det kan de også når den gamle saken er åpen eller stengt (SU-50a) | GP-28 i den nye saken | 10 og 20, **VS-U163** punkt 5 |
| GP-30 | Byggherren ombestemmer seg etter at saken er avsluttet | Byggherren | De kan ikke svare i saken (SU-39). De sender en endringsordre uten å ta med saken, eller sier fra i et innlegg, og totalentreprenøren starter en ny sak (GP-29) | – | 20, **OV-U146 punkt 3** |
| GP-31 | – | – | Utgått. Et nytt avslag står i GP-30 | – | Svar 59 B |

### <a id="forespoerselen-i-en-annen-sak"></a>Forespørselen når dagene kreves i en annen sak

Byggherren ba om dagene i KOE-1, og totalentreprenøren krever dager i KOE-2. Det er det samme om KOE-1 er åpen, stengt eller avsluttet (SU-50 og SU-50a, svar 76 D, **VS-U163** punkt 4 og 5). Forespørselen er lagt til som dokument i KOE-2, med datoen parten oppgir (**VS-U183**).

```mermaid
flowchart TD
    A["BH ber om dagene i KOE-1"] --> B["TE krever dager i KOE-2"]
    B --> C{"Sier TE at brevet svarer på forespørselen?"}
    C -->|"Ja"| D["Løsningen viser kravet i KOE-2 som svaret, med datoen for kravet. Det kan være feil dag når totalentreprenøren svarte i KOE-1"]
    C -->|"Nei"| E["Løsningen viser kravet og sier ikke at svaret mangler"]
    D --> F["BH kan vise til forespørselen i KOE-2 og gjøre innsigelsen etter V4. Partene avgjør om den fører fram"]
    E --> F
```

Byggherrens svar på varselet følger ikke med til KOE-2.
