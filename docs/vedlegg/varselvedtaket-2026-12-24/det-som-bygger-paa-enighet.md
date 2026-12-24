# Hva bygger på at partene er enige, og hva endrer «Hver for seg»?

Svar på tre spørsmål fra orkestratoren til [utkast 8](vedtaket.md), 24.12.2026. Commit for kjernen: `35dafbc`. «Kjørt» er prøvd i kjernen, «lest» er lest i koden eller vedtakene.

## Svaret

**«Hver for seg» (D) er enklere for reglene, men krever én endring som er større enn jeg skrev før.** To av tre veier gir alt i dag bildet D vil ha. Reglene som bygger på enighet, tåler det derfor. Det som må bygges, er at et svar som er lagt til, leses på nytt når en eldre innsigelse kommer.

**Kjørt:** Et krav på 80 000 kr og et på 20 dager. Byggherren godtar alt, og sier at varselet etter 34.1.2 og 33.4 kom for sent.

| Hvordan det er sagt | Enighet | Godkjent prinsipalt | Kan svaret godtas? | Kan totalentreprenøren velge forsering? (fristen) |
| --- | --- | --- | --- | --- |
| Ett svar fra løsningen | Nei | 0 kr, 0 dager | Ja | Ja |
| To brev, innsigelsen legges til først | Nei | 0 kr, 0 dager | Ja | Ja |
| **To brev, godtakelsen legges til først** | **Ja** | **80 000 kr, 20 dager** | **Nei** | **Nei** |

Bare den siste raden er annerledes. D gjør den lik de to andre.

## 1. Det som bygger på enighet

Kolonnen «Nytt for brukeren» gjelder bare den siste raden over: et eldre brev med en innsigelse legges til etter godtakelsen.

| Hva | Leser i dag | Med D | Nytt for brukeren |
| --- | --- | --- | --- |
| **Betegnelsen på vederlaget og fristen** (MM-U30) | Enighet | Avklart, eller «enige hvis» | «Enige» blir «Byggherren har svart», eller «enige hvis» (kjørt) |
| **Kravene er avgjort** (MM-U62) | Enighet med virkning | Avklart | Saken er ikke lenger avgjort (lest) |
| **Forsering** (FO-U10) | At svaret ikke er godtatt, og at dager er avslått | Avklart | Totalentreprenøren får valget om å forsere. Det er riktig: Byggherren sier at dagene er tapt (kjørt) |
| **Ny frist i andre saker** (VS-U88 punkt 15, GR-U39) | Også en betinget enighet | Avklart når det er varselet som er åpent | Dagene går ut av fristen. En dato i et brev som er sendt, endres ikke (lest) |
| **Endringsordren** (EO-U52) | Om posten gjengir enigheten om dagene | Avklart | Posten blir et tilbud i stedet for å gjengi enigheten (lest). Er saken alt med i en sendt endringsordre, endres ingenting (OV-U144 punkt 1) |
| **Bestridte poster** (EO-U74) | Enighet med virkning | Avklart | Differansen går fra 0 kr til hele uenigheten (lest) |
| **Summen av kravene** | Det som er krevd | Uendret | Ingenting |
| **Rapporten og sakslista** | Enigheten og virkningen | Begge, med «hvis varselet kom i tide» | Beløpet står, men ikke som avklart (lest) |
| **«Krev det byggherren godkjente»** (KA-U92) | At svaret ikke har en innsigelse | Uendret regel | Tilbys ikke. Byggherren må svare på nytt først (lest) |
| **Innsigelsene byggherren må svare om** | Spør ikke når partene er enige | Avklart | Byggherren blir spurt (lest) |
| **Avsluttet sak** (OV-U144) | Aksepten av avslaget | Uendret | Ingenting |
| **Brevene** | Det frosne brevet | Uendret | Ingenting i brev som er sendt (MM-U50) |

**Ingen av reglene holder med «enige om beløpet».** Alle som regner med penger eller dager, må lese «avklart». «Enige hvis» er bare til visningen.

### Det som må bygges

Når et svar legges til, fryser kjernen hvilke innsigelser det leses med, og utregningen (`innsigelser_lest_med`, `utregning` og `sammenfall`). En eldre innsigelse som kommer senere, endrer ikke det frosne. Det er grunnen til at den siste raden er annerledes. Med D må disse tre regnes av datoene for et svar som er lagt til. Svar sendt fra løsningen berøres ikke.

**Rettelse:** I [rekkefoelgen.md](rekkefoelgen.md) sto det at «enige hvis» kunne være bare en etikett i visningen. Det holder ikke alene. Uten endringen over er forseringen fortsatt sperret og dagene fortsatt med i fristen.

### Det som taler mot D

- **Ett gammelt brev endrer inntil åtte ting på skjermen samtidig.** Totalentreprenøren kan ha planlagt etter den nye fristen eller regnet kravene som avgjort.
- **Byggherren kan flytte en frist i en annen sak** ved å legge til et brev i denne.
- **Byggingen rører det frosne svaret.** Det er en del av kjernen mange regler leser.

**Vurdering:** D holder (80 %). Alternativet er at de samme utsagnene gir ulik rett til å forsere og ulik frist, etter hvilket brev som ble lagt til først. Løsningen bør si fra når et brev som legges til, gjør at noe ikke lenger er avklart, og vise hva.

## 2. Prøvene

**Rekkefølgen:** Fristen, rettet dato for varselet, delvis trekk og en ny kravpost er kjørt med opptil fire brev ([resultatet](rekkefoelgen.md#verifikasjon-og-grenser)). Det kom ingen nye typer.

**De 121 radene:** Ingen får et annet svar enn med utkast 7. Radene prøver hvilke innsigelser som står, og når løsningen spør. Reglene for det er de samme i utkast 8. 81 er fortsatt like dagens løsning (82 ved den andre lesningen). Det nye i prinsipp 5, det samme brevet etter to bestemmelser, finnes ikke i noen av forløpene, og er derfor ikke prøvd.

**De 16 forløpene om enighet** i `aapne-punkter.ts`: Ni får et annet svar.

| Forløpet | Utkast 7 | Utkast 8 | Hvorfor |
| --- | --- | --- | --- |
| 1a, 1a2 (IM-21) og 1c | Ikke enighet | Enige hvis | Det subsidiære svaret vises |
| 1a4 (IM-27) | Ikke enighet | Enige hvis | Det samme. Aksepten nevner ikke innsigelsen |
| 1a3 (IM-26) | Enighet fra 24. november, med innsigelsen | Enige hvis | Bekreftelsen teller ikke lenger. Totalentreprenøren må si at de godtar innsigelsen |
| 1b (IM-27) | Ikke enighet | Avklart 21. november | Aksepten godtar innsigelsen uttrykkelig |
| 1b2 | Enighet fra 24. november | Avklart 21. november | Det samme. Den nye aksepten trengs ikke |
| 1f og 1g (IM-32) | Enighet fra 20. november | Enige hvis | Et eldre brev virker fra datoen sin |

Skriptene for utkast 8 ligger i Git i `35df576`. Den gjeldende prøven er [`entydig/`](entydig/README.md).

## 3. Kan byggherren gå ned på beløpet mens innsigelsen er åpen?

**Kort: Byggherren kan sende et nytt svar i løsningen. Om de fortsatt er bundet av det første, avgjør ikke løsningen.**

| Tilfellet | Kontrakten |
| --- | --- |
| Dager (33.7) og justert enhetspris (34.3.3) | Innsigelser mot kravet er tapt når de ikke kommer i tide. Et lavere tall senere er en ny innsigelse, og er normalt for sent |
| Vederlag etter 34.1.2 og regningsarbeid (34.4) | Ingen svarfrist og ingen regel om dette |
| Byggherren har godtatt hele beløpet uten forbehold i en e-post | Kontrakten sier ikke noe. Etter alminnelige avtaleregler er partene trolig bundet av beløpet (75 %) |
| Byggherren har godtatt beløpet bare subsidiært | Kontrakten sier ikke noe. Det er mer usikkert om byggherren er bundet (60 % for at de ikke er det), fordi kravet er avslått |

**I dag:** Byggherren kan svare på nytt, også når partene er enige, fram til endringsordren. Løsningen bygger på det nye svaret, bevarer enigheten om det gamle, og avgjør ikke om den står (KA-U88 punkt 13).

**Med D:** Behold det. «Enige om 80 000 kr hvis varselet kom i tide» faller bort når byggherren svarer 50 000 kr. Det første svaret vises fortsatt med datoen. **Sterkest mot:** Byggherren kan da få «enige hvis» bort med ett klikk, og totalentreprenøren må selv si at det første svaret binder. Regelen er den samme uansett om innsigelsen er åpen, så vedtaket trenger ingen ny setning. Det bør få en rad i eksemplene når Codex og Fable er ferdige.

## Ikke kontrollert

- Den nye fristen, endringsordren, differansen og rapporten er lest i koden, og ikke kjørt.
- Visningen i `src/` er ikke gjennomgått fil for fil.
- Endringen i det frosne svaret er ikke prøvd, og heller ikke hvor mange tester den berører.
- Avtaleretten er vurdert på generelt grunnlag. Rettspraksis og teori er ikke lest.
