# Prøvene i visningen og på serveren for #3661

> **31.12.2026 · [VS-U180](../../plans/vedtak.md#vs-u180)** erstatter avkryssingen med vanlig tekst i begrunnelsen. Oversikten nedenfor dokumenterer den tidligere kandidaten. Se [endringene etter vedtaket](proever.md#vs-u180).

[Oversikt, vedtak og telling](proever.md) · [Kjerneprøver](kjerneproever.md)

Hver fil har lenke til før- og etterversjonen. Linjene gjelder starten på prøveuttrykket i disse versjonene. Navnene er hentet fra koden. En gammel vedtakshenvisning i et prøvenavn beskriver hva prøven vernet da.

VS-U178 og VS-U179 styrer den nye ordlyden og kravet til valg. MM-U60 punkt 7 avgrenser hva brukeren skal se som meddelt. MM-U50 verner tidligere brev. Prøvene gjelder tilpasningene i eksisterende visning. De prøver ikke et ferdig valg av henvisninger i svarskjemaet.

## Visningen

### `src/lib/components/varden/__tests__/Forholdssvar.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/Forholdssvar.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/Forholdssvar.test.ts)

Skjemaet viste det forrige standpunktet og regnet ut frafall. Begge tidligere brev og nytt uttrykkelig standpunkt kontrolleres, også ved bytte av varsel.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 734 · viser hva byggherren mente sist, og fyller ikke ut innsigelsen | 734 · viser begge tidligere svar og fyller ikke ut innsigelsen |
| Endret | 754 · uten innsigelsen er den frafalt i skjemaet og brevet: %s | 759 · tidligere innsigelse krever et nytt standpunkt i skjemaet og brevet (VS-U178): %s |

### `src/lib/components/varden/__tests__/Fristoversikt.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/Fristoversikt.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/Fristoversikt.test.ts)

Vilkåret ved hindringen består. Oversikten tar bare med standpunkter om varslene som ble meddelt (MM-U60 punkt 7).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 261 · med forholdet %s står vilkåret ved hindringen (LV-U85 punkt 11, U-3, D-3) | 261 · Samme navn |

### `src/lib/components/varden/__tests__/Fristsvar.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/Fristsvar.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/Fristsvar.test.ts)

Rekkefølge, grunnlag med flere varsler, valg i utkast og punkt med begrunnelse beholdes. Nytt standpunkt etter en innsigelse meddeles uten påstand om frafall eller automatisk henvisning.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Omdøpt | 217 · seksjonene står i brevets rekkefølge, uten brevets nummer, når innsigelsen mot antall dager gis opp og står uten vilkår foran hindringen (LV-U89, svar A i #2719) | 217 · seksjonene står i brevets rekkefølge, uten brevets nummer, når svaret om antall dager er uten innsigelse og står uten vilkår foran hindringen (LV-U89, svar A i #2719) |
| Endret | 763 · 33.4, to varsler og «Mangler» mot det andre. Ett nytt valg for begge (VS-U163), %s | 763 · Samme navn |
| Endret | 884 · «Ja» sender varselet i tide, og panelet sier at innsigelsen i brevet er gitt opp | 887 · «Ja» sender et uttrykkelig svar uten innsigelse, og panelet viser det nye standpunktet |
| Omdøpt | 901 · kontrollsak: når innsigelsen er gitt opp, står punktet i brevet og får begrunnelse før resten er besvart (VS-U108, #2736) | 904 · kontrollsak: ved uttrykkelig svar uten innsigelse, står punktet i brevet og får begrunnelse før resten er besvart (VS-U108, #2736) |
| Omdøpt | 909 · valget er tomt når innsigelsen er gitt opp mens utkastet ligger (U-14) | 912 · valget er tomt når et svar uten innsigelse sendes mens utkastet ligger (U-14) |
| Endret | 918 · kontrollsak: etter at svaret på varselet ga opp innsigelsen, står valget om varselet tomt (S1-A, U-14) | 921 · kontrollsak: etter et svar uten innsigelse vises begge svar og valget står tomt (S1-A, U-14) |
| Endret | 958 · «Ja» gir opp innsigelsen, og panelet viser til brevet den sto i | 962 · «Ja» viser et nytt svar uten innsigelse, uten automatisk henvisning |

### `src/lib/components/varden/__tests__/Varselsvar.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/Varselsvar.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/Varselsvar.test.ts)

Egne svar, ordlyd, hvilke kravposter som omfattes og erstatning av svar beholdes. Tidligere dato og beregnet frafall erstattes av aktuelle standpunkter og historiske brev. Det gjentatte prøvenavnet gjelder to bestemmelser.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 162 · panelet sier at svaret uten innsigelsen gir den opp (#3454, VS-U146 punkt 12) | 162 · panelet viser det nye standpunktet uten innsigelse (#3454, VS-U178) |
| Omdøpt | 411 · et nytt svar erstatter det forrige, viser innsigelsen og gir den opp når byggherren svarer uten den (VS-U146 punkt 12 og 16) | 409 · et nytt svar uten innsigelse erstatter det forrige, som fremdeles vises (VS-U178) |
| Endret | 820 · TK-57: kortet viser at P2 har ingen innsigelse mot A og gir opp C etter et nytt fritt varsel (VS-U146 punkt 12–13 og 16) | 818 · TK-57: kortet viser P2 uten innsigelse etter et nytt fritt varsel (VS-U178) |
| Endret | 858 · et nytt svar som ga opp innsigelsen etter punkt 34.3.3, står som «Gir opp innsigelsen» | 857 · et nytt svar uten innsigelse etter punkt 34.3.3 står som «Ingen innsigelse» |
| Endret | 951 · et nytt svar på varselet etter punkt 34.1.2 må si om innsigelsen står, og gir den opp uten den (VS-U146 punkt 12) | 950 · et nytt svar på varselet etter punkt 34.1.2 må ha eget standpunkt (VS-U178) |
| Endret | 1047 · BF-50: det nye svaret gir opp hele innsigelsen «$valg» fra brev 3 (VS-U146 punkt 12, 14 og 16) | 1042 · BF-50: et nytt svar uten innsigelse etter «$valg» i brev 3 (VS-U178) |
| Endret | 1316 · BF-50: eget svar og frafall etter punkt %s når tre varsler står i samme trukne krav (VS-U146 punkt 12 og 16) | 1309 · BF-50: eget svar uten innsigelse etter punkt %s når tre varsler står i samme trukne krav (VS-U178) |
| Omdøpt | 1466 · et nytt svar erstatter det forrige, viser innsigelsen og gir den opp når byggherren svarer uten den (VS-U146 punkt 12 og 16) | 1460 · et nytt svar uten innsigelse erstatter det forrige, som fremdeles vises (VS-U178) |
| Endret | 1495 · en innsigelse som også står i et nytt svar, står med brevet den først ble gjort gjeldende i (VS-U146 punkt 13, rettidighetIVarselet) | 1489 · gjentas samme innsigelse, viser skjemaet begge meddelte svar (VS-U178) |

Ved etterkontrollen av punkt 34.4 var to forventninger i [Varselsvar.test.ts](../../../src/lib/components/varden/__tests__/Varselsvar.test.ts) fra før visningen oppga arbeidet som varselet gjaldt. Begge prøvene beholder ordlyden etter LV-U109 og krever nå også rett brev, dato og arbeid.

| Status | Prøve | Tillegg til kontrollen |
| --- | --- | --- |
| Endret | et nytt svar uten innsigelse erstatter det forrige, som fremdeles vises (VS-U178), under punkt 34.4 | Skjemaet viser hva byggherren sa om «Graving ved kum 4» i brev 3 av 16. oktober 2026. Det nye brevet identifiserer brev 3 én gang og sier uttrykkelig at byggherren ikke har noen innsigelse. Det gjentar ikke det gamle standpunktet og sier ingenting om rettidighet eller frafall (HF-U36 punkt 5, VS-U178 og VS-U179). |
| Endret | svaret på kravposten gjengir innsigelsen etter punkt 34.4 slik brevet dekker den, uten å skille mellom ikke gitt og for sent (LV-U109) | Svaret i brev 3 gjaldt «Graving ved kum 4» selv om den nye kravposten heter «Pumping» (MM-U50). |

### `src/lib/components/varden/__tests__/Vederlagsoversikt.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/Vederlagsoversikt.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/Vederlagsoversikt.test.ts)

Oversikten skiller mellom meddelt svar om et varsel og valget som bare var med i skjemaet (MM-U60 punkt 7).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 195 · BF-48 brev 4 har bare innsigelsen etter punkt 34.1.3 for P2 (VS-U146, #3631) | 221 · Samme navn |
| Ny | – | 195 · 34.4 viser bare meddelt fravær av innsigelse, også etter at standpunktet er endret (MM-U60 punkt 7 og VS-U178) |

### `src/lib/components/varden/__tests__/Vederlagssvar.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/Vederlagssvar.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/Vederlagssvar.test.ts)

Spørsmål og brevpanel viser det tidligere svaret når det ble meddelt, og det nye valget for seg. Også det ellers valgfrie spørsmålet etter 34.1.2 krever svar ved tidligere protest. Avgrensningen til den enkelte kravposten bevares (MM-U60 punkt 7).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Ny | – | 156 · en tidligere innsigelse etter 34.1.2 krever et valg også ved endring (VS-U178) |
| Endret | 400 · etter punkt 34.4 viser skjemaet innsigelsen, og byggherren velger den på nytt (VS-U146 punkt 12) | 424 · Samme navn |
| Endret | 416 · etter punkt 34.4 kan byggherren gi opp innsigelsen med «Ingen innsigelse» (VS-U146 punkt 12) | 440 · etter punkt 34.4 angir «Ingen innsigelse» det nye standpunktet (VS-U178) |
| Endret | 439 · en tidligere innsigelse om manglende varsel omtales riktig også når den gis opp (VS-U146 punkt 14) | 460 · tidligere svar om manglende varsel skilles fra nytt standpunkt (VS-U178) |
| Endret | 456 · etter punkt 34.3.3 står innsigelsen over spørsmålet, og «Ingen innsigelse» gir den opp (VS-U146 punkt 12) | 477 · etter punkt 34.3.3 står det tidligere svaret over spørsmålet, og «Ingen innsigelse» vises i panelet (VS-U178) |
| Endret | 478 · TK-57: P1 beholder innsigelsen mot A og gir opp den mot B i panelet (VS-U146 punkt 12–13) | 497 · TK-57: panelet nevner bare A når innsigelsen er avgrenset til A (VS-U178) |
| Endret | 501 · etter punkt 34.3.3 etter «i tide» er ingenting valgt, med det tidligere standpunktet som hjelpetekst (VS-U146 punkt 12) | 520 · etter punkt 34.3.3 er et internt valg uten innsigelse ikke meddelt i et svar på kravet (MM-U60 punkt 7) |
| Endret | 573 · TK-57: P2 har ingen innsigelse mot A og gir opp C i «Punktene i brevet» (VS-U146 punkt 12 og 16) | 590 · TK-57: P2 har ingen innsigelse i «Punktene i brevet» (VS-U178) |
| Endret | 606 · etter punkt %s spør skjemaet om en innsigelse for P2 uten forhåndsvalg, og viser innsigelsen for P1 | 625 · Samme navn |

### `src/lib/components/varden/__tests__/bortfallet.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/bortfallet.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/bortfallet.test.ts)

Ved bortfall brukes samme oppslag som i oversiktene. Prøven krever fortsatt at standpunkt og kildebrev er uendret før og etter bortfall (MM-U50).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 94 · svaret på et krav som er falt bort, viser de samme standpunktene, $navn | 95 · Samme navn |

### `src/lib/components/varden/__tests__/bortfaltogavsluttet.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/bortfaltogavsluttet.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/bortfaltogavsluttet.test.ts)

På siden for forholdet skilles det mellom en uttrykkelig melding etter tidligere innsigelse og et valg som ikke kom med i brevet (MM-U60 punkt 7). Ordlyden etter 33.6.1 samsvarer med brevet om når dagene ble krevd.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 123 · siden for forholdet sier at byggherren ikke har noen innsigelse | 129 · Samme navn |
| Ny | – | 123 · et internt valg om varselet gjengis ikke som meddelt på siden for forholdet (MM-U60 punkt 7) |
| Endret | 133 · standpunktet til vederlaget og fristen: %# | 139 · Samme navn |

### `src/lib/components/varden/__tests__/frafalletiforholdssvaret.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/frafalletiforholdssvaret.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/frafalletiforholdssvaret.test.ts)

Ved både byttet og uendret varsel må skjema og brev vise samme nye standpunkt. Frafall beregnes ikke.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 17 · skjemaet og brevet sier det samme om frafallet (byttet: %s) | 15 · skjemaet og brevet viser det nye standpunktet (VS-U178) (byttet: %s) |

### `src/lib/components/varden/__tests__/hovedvarseletisvaret.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/hovedvarseletisvaret.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/hovedvarseletisvaret.test.ts)

Første sted og frafall erstattes av to sendte svar og krav om nytt valg etter punkt 34.1.2. Avvisning av et manglende valg består.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 79 · svaret på varselet etter punkt 34.1.2 har innsigelsen mot det, og den regnes fra S1 når den er gjentatt (VS-U146 punkt 13) | 79 · svaret på varselet etter punkt 34.1.2 viser begge brevene når innsigelsen gjentas (VS-U178) |
| Endret | 182 · et nytt svar gjentar ikke innsigelsen etter punkt 34.1.2 av seg selv, og kjernen avviser det til byggherren har gjentatt den eller frafalt den (VS-U146 punkt 12) | 189 · et nytt svar gjentar ikke innsigelsen etter punkt 34.1.2 av seg selv, og kjernen avviser det til byggherren har tatt stilling (VS-U178) |

### `src/lib/components/varden/__tests__/importgrense.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/importgrense.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/importgrense.test.ts)

Tillatelsene for `kjernesak/innsigelser` og `kjernesak/forholdssvar` er fjernet. Selve prøven er uendret (#3661 punkt 11).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Oppsett | 114 · komponentene importerer bare kjernen, lagKjernesak og hvitelisten | 110 · Samme prøve |

### `src/lib/components/varden/__tests__/innsigelseneISkjemaene.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/innsigelseneISkjemaene.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/innsigelseneISkjemaene.test.ts)

Fire tidligere prøver om beregnet frafall, gjentakelse og nytt grunnlag er samlet i én tabell for alle åtte bestemmelsene. Den krever et eget valg uten forhåndsvalgt innsigelse. En annen prøve verner kravpostene og hvert opprinnelig varselbrev. Fem tidligere prøver er her erstattet av to.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 127 · § $hjemmel, $tilfelle: skjemaet viser brevet, datoen og hva innsigelsen gjaldt, én gang | 196 · Samme navn |
| Erstattet | 144 · § $hjemmel: innsigelsen som står, velges på nytt og frafalles med «Ingen innsigelse» (VS-U146 punkt 12) | 212 · § $hjemmel, $tilfelle: ingen innsigelse er valgt, og det nye standpunktet er uttrykkelig |
| Samlet | 160 · § $hjemmel: byggherren velger på nytt om innsigelsen skal frafalles eller gjentas (VS-U146 punkt 12) | Samlet i prøven på linje 212. |
| Samlet | 189 · § $hjemmel, $tilfelle: ingenting er valgt når innsigelsen gjaldt noe annet | Samlet i prøven på linje 212. |
| Samlet | 205 · § $hjemmel, $tilfelle: skjemaet sier hva innsigelsen gjaldt, og «i tide» gir den ikke opp | Samlet i prøven på linje 212. |
| Endret | 225 · § %s: to innsigelser fra samme brev vises begge når ingen av dem gjelder kravposten | 250 · Samme navn |
| Erstattet | 242 · § %s, kravet har bare %s: innsigelsen for P2 vises sammen med den for P1, med brevet varselet står i (VS-U146 punkt 13) | 267 · § %s, kravet har bare %s: begge standpunktene vises med opprinnelig kravpost og varselbrev |
| Endret | 289 · § 34.3.3: innsigelsen for den forrige kravposten og den nye nevner brevet hver sitt varsel står i (VS-U146 punkt 13) | 290 · Samme navn |
| Endret | 310 · § 33.6.2, etter en begrunnelse: spørsmålet står under innsigelsen, og svaret avgjør om den gjentas | 313 · Samme navn |

### `src/lib/components/varden/__tests__/innsigelsesordene.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/innsigelsesordene.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/innsigelsesordene.test.ts)

Det nye svaret sier hva byggherren mener nå. Prøven verner fortsatt tidligere ordlyd ved senere svar (MM-U50).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 103 · oppgivelsen viser til brevet med innsigelsen, og visningen gjengir den slik den var der (VS-U63, MM-U50) | 104 · svaret uten innsigelse endrer ikke brevet med innsigelsen eller visningen av det (VS-U178, MM-U50) |

### `src/lib/components/varden/__tests__/kravvarselbrevet.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/kravvarselbrevet.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/kravvarselbrevet.test.ts)

Et nytt fritt svar prøves med og uten tidligere innsigelse. Panelet viser det nye svaret uten å beregne frafall.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Omdøpt | 430 · «Ingen innsigelse» frafaller innsigelsen byggherren har hatt (punkt 12) | 429 · «Ingen innsigelse» sendes som eget standpunkt etter en tidligere innsigelse (VS-U178) |
| Endret | 620 · «Ingen innsigelse» sier ikke at en innsigelse er gitt opp når byggherren ikke har hatt en | 614 · «Ingen innsigelse» vises uten påstand om frafall (VS-U178) |

### `src/lib/components/varden/__tests__/leddeneIOversikten.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/leddeneIOversikten.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/leddeneIOversikten.test.ts)

Vilkåret for innsigelsen bevares. Et internt valg som brevet ikke nevner, skal heller ikke gjengis som et meddelt standpunkt (MM-U60 punkt 7).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 265 · avslaget i oppgjørsformen er vilkår for innsigelsen etter punkt 34.3.3, varsel i tide %s (VS-U158, RS-60) | 265 · Samme navn |

### `src/lib/components/varden/__tests__/lesing.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/lesing.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/lesing.test.ts)

Svar med og uten innsigelse i lest brev skilles ut fra hva som faktisk ble meddelt. Frafall utledes ikke.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Omdøpt | 955 · #2677 kontrollsak: en innsigelse det nye svaret gir opp, står ikke (VS-U96 punkt 10 og 12) | 955 · #2677 kontrollsak: et nytt svar uten innsigelse har ingen påberopt innsigelse (VS-U178) |

### `src/lib/components/varden/__tests__/nykravpost.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/nykravpost.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/nykravpost.test.ts)

Krav til nytt valg og riktig kravpost består. Etter en innsigelse etter samme bestemmelse sier brevet uttrykkelig at det ikke er noen innsigelse, også for en annen kravpost.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 190 · med svaret «Ingen innsigelse» sier ikke brevet noe om innsigelsen for P2 (VS-U146 punkt 15 og 16) | 190 · «Ingen innsigelse» meddeles uttrykkelig for P2 (VS-U178) |
| Endret | 209 · etter «Ingen innsigelse» for P2 viser siden for vederlaget innsigelsen for P1, og ikke at den er gitt opp for P2, for %s | 209 · Samme navn |
| Endret | 221 · i neste svar spør skjemaet på nytt om varselet for P2, og sier at brevet ikke hadde innsigelsen for P2 (VS-U146 punkt 12, MM-U50) | 224 · Samme navn |
| Endret | 234 · et nytt svar på det samme kravet må si på nytt om byggherren har en innsigelse mot varselet for P1 og P2 (VS-U146 punkt 12) | 236 · Samme navn |
| Endret | 258 · et nytt svar som igjen er uten innsigelse mot varselet for P2, sier ikke noe om det i brevet (VS-U146 punkt 16) | 259 · et nytt svar som igjen er uten innsigelse mot varselet for P2, sier det i brevet (VS-U178) |
| Endret | 339 · er svaret for det nye varselet til P1 ikke valgt, og innsigelsen mot det gamle står over spørsmålet, når den først ble gjort for %s (VS-U146 punkt 12) | 340 · Samme navn |

### `src/lib/components/varden/__tests__/sendespaanytt.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/sendespaanytt.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/sendespaanytt.test.ts)

Navnet på kravposten da svaret ble sendt bevares ved endring, trekk og ny post. Opplysningen kommer fra kjernens svaroppslag (MM-U50).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 171 · har navnet kravposten hadde i kravet brevet svarte på (IV-26) | 171 · Samme navn |
| Endret | 180 · vises for en ny kravpost etter et trekk, med navnet på den den gjaldt | 180 · Samme navn |
| Endret | 190 · vises for hver kravpost, også når oppgjørsformen er endret | 192 · Samme navn |

### `src/lib/components/varden/__tests__/skjemaetogkjernen.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/skjemaetogkjernen.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/skjemaetogkjernen.test.ts)

Et tidligere standpunkt gjenbrukes ikke automatisk. Ufullstendig svar blir fortsatt avvist. Ved gjentakelse finnes begge brevene i kjernens oppslag.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 94 · skjemaet gjentar ikke innsigelsen av seg selv, og når byggherren gjentar den, leser kjernen den fra brevet den først ble gitt i (VS-U146 punkt 13) | 94 · skjemaet gjentar ikke innsigelsen av seg selv, og når byggherren gjentar den, beholder kjernen begge svarene (VS-U178) |
| Endret | 185 · skjemaet gjentar ikke innsigelsen av seg selv, og kjernen avviser svaret til byggherren har gjentatt den eller frafalt den | 187 · skjemaet gjentar ikke innsigelsen av seg selv, og kjernen avviser svaret til byggherren har tatt stilling (VS-U178) |

### `src/lib/components/varden/__tests__/varseliutkastet.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/varseliutkastet.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/varseliutkastet.test.ts)

Utkastet beholdes ved et uavhengig varsel. Ved nytt meddelt standpunkt om grunnlaget kreves ny vurdering. Den gamle modellen for hvilke innsigelser som står er fjernet.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 153 · beholdes svaret når et senere varsel står for seg (VS-U163 punkt 2) | 153 · Samme navn |
| Endret | 194 · krever nytt valg når en egen innsigelse er endret før nytt krav | 196 · Samme navn |

### `src/lib/components/varden/__tests__/varselvalgISvaret.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/components/varden/__tests__/varselvalgISvaret.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/components/varden/__tests__/varselvalgISvaret.test.ts)

Nytt varsel endrer bare valget det gjelder. Begge svarene finnes med riktig brev ved gjentakelse.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Omdøpt | 78 · %s må velges på nytt når B kommer i tillegg til A, den andre innsigelsen står | 78 · %s må velges på nytt når B kommer i tillegg til A, det andre valget beholdes |
| Endret | 116 · 34.3.3 viser siste standpunkt i riktig brev, %s | 116 · 34.3.3 viser begge standpunktene i riktig brev, %s |

### `src/lib/kjernegrense.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/kjernegrense.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/kjernegrense.test.ts)

Vakten tillater inngangen gjennom visningen, men avviser både omdøpt direkte import av svaroppslaget og videreeksport av varseloppslaget (#3661 punkt 11).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 260 · vakten for kjernen slipper gjennom inngangene, import type og testene, og løser stien | 260 · Samme navn |

### `src/lib/kjernesak/__tests__/varseletforposten.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/src/lib/kjernesak/__tests__/varseletforposten.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/src/lib/kjernesak/__tests__/varseletforposten.test.ts)

En tidligere innsigelse om P1 er opplysning om P1, også når den utløser valg ved P2. Dette prøves både ved bytte og ved samme varsel.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 94 · skjemaet viser innsigelsen mot C for P1 og for den nye kravposten P2 (P1 beholder C: %s, VS-U146 punkt 11–13) | 94 · innsigelsen mot C gjaldt P1, og krever et valg også for P2 (P1 beholder C: %s, VS-U178) |

## Serveren

### `server/tester/fristc1.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/server/tester/fristc1.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/server/tester/fristc1.test.ts)

Byggherren svarer 11. oktober, totalentreprenøren godtar innsigelsen 12. oktober og byggherren endrer standpunkt 13. oktober. Brevet skal meddele ingen innsigelse uten å fastslå at en innsigelse er oppgitt. De 14 dagene forblir bortfalt, fullmaktsgulvet er 0 og journalen til og med 12. oktober er uendret (GR-U34, GR-U39, GFK-U54 og VS-U178).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 128 · C1 – 14 betingede dager faller bort og kommer ikke tilbake 13. oktober (GR-U34, GR-U39, GFK-U54) | 128 · Samme navn |

### `server/tester/fullmaktFristvarsel.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/server/tester/fullmaktFristvarsel.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/server/tester/fullmaktFristvarsel.test.ts)

Etter krav om 14 dager sender totalentreprenøren et nytt fritt varsel. Byggherren svarer bare på det varselet. En valgt henvisning i revisjonen skal gi samme fullmakt som ingen valgt henvisning. Tolv hverdager à 5 000 kr gir 60 000 kr i minsteverdi ved godkjent forhold, 0 ved avslag. Varselsvaret har ukjent verdi, og rapporten viser fortsatt et ubesvart krav på 14 dager (VS-U163 punkt 2, VS-U178 og #3661 punkt 7).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Ny | – | 115 · en valgt henvisning i et nytt svar bare om varselet endrer ikke fullmakten, godkjent forhold %s |
