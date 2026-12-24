# Tre modeller, faktorene og forventningene

Skrevet 24.12.2026, før noe ble kjørt (#3462, trinn 5, [bestillingen](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8049072266)). Rettes ikke etter kjøringen. Feil føres i resultatet. Ingen av modellene er vedtatt.

TE er totalentreprenøren og BH er byggherren.

## Reglene

**Likt i alle:** Et brev gjelder brevet det viser til. Et svar fra løsningen sier noe om hvert varsel. En innsigelse står til BH gir den opp eller TE godtar den. Endringsordren stenger saken. Et brev motparten legger til, er dokumentasjon til avsenderen sier hva det er (OV-U123 punkt 2). Løsningen avgjør ikke hvem som har rett.

**Hovedlinjen (H)** er setning 1–10 i [`hovedlinjen.md`](hovedlinjen.md) med rettingene der, presiseringene og de fire tilleggene:

1. Merknaden står ved tallet og sier hva brevet sier, med datoen, og at det ikke er regnet med.
2. Motparten kan vise til brevet i sitt eget brev. Det er motpartens standpunkt og endrer ikke tallet.
3. En rettet dato gir det samme spørsmålet som et eldre brev.
4. Tallet får et tegn og en tekst når et eldre brev taler mot det.

**Modell 2 (M2)** er de åtte reglene i [`modellen.md`](modellen.md). Motparten får beskjed med før og etter.

**Datorekkefølge med synlig konflikt (K)**, [punkt 5 i sparringen](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8048803945). Codex skrev at modellen trenger regler for å finne konflikter. Den sterkeste utgaven jeg finner, klarer seg med én:

1. Saken leses etter dagen brevene ble sendt, med henvisningene.
2. **Konflikten:** Løsningen leser også saken slik partene så den før det eldre brevet kom til. Gir de to lesingene ulikt svar om en post, en frist eller et varsel, *spriker* det. Er de like, vises ett svar.
3. Der det spriker, vises begge svarene med brevene de bygger på. Ingen av dem er «saken».
4. Nye brev, summer og endringsordren fylles ikke ut med et tall som spriker. Parten må skrive det selv.
5. Avsenderen spørres med en gang, som i H: Står det, står det ikke, eller ikke nå?
6. Motparten kan også avklare: godta det ene svaret, eller sende noe nytt om det samme. Konflikten er over når de to lesingene igjen er like.
7. Det samme gjelder to brev samme dag og en rettet dato.

**Alternativet som ikke er valgt for K:** egne regler for hvert slag motstrid (en godtakelse av et svar som ikke var det siste, en innsigelse fulgt av taushet, et godtatt avslag fulgt av et ja, et svar på et krav som ikke er det siste, samme dag). Det er minst fem regler, og hver ny varseltype kan trenge en til.

## Faktorene

| | Faktor | Verdier |
| --- | --- | --- |
| A | Hva det eldre brevet sier | **BH:** varselet kom for sent etter 33.4, 34.1.2, 32.2, 34.1.3, 34.3.3 eller 34.4 · et tall · nei til oppgjørsformen · svar på forholdet. **TE:** fristkrav fra før forespørselen etter 33.6.2 · krav · krav med ny oppgjørsform · godtakelse av tallet · godtakelse av avslaget · trekk |
| B | Postene eller fristene | én · to, brevet gjelder begge · to, brevet gjelder bare den andre |
| C | Datoen | riktig · samme dag som et nyere brev · uriktig, for gammel · rettet til eldre · rettet til nyere |
| D | Det nyere i saken | avsenderen har sagt noe annet · avsenderen har skrevet, men er taus om det · motparten har bygget på det som sto · motparten har sendt noe nytt · ingenting nyere om det samme |
| E | Hvem som legger til | avsenderen · motparten · begge, samme dato · begge, ulik dato |
| F | Når | alene · mens motparten fyller ut et skjema · sammen med to andre brev |
| G | Avsenderens svar på spørsmålet | står · står ikke · ikke nå, hver gang |
| H | Det nyere brevet er | sendt fra løsningen · lagt til |
| I | Andre saker | ingen · endringsordren er sendt · endringsordren sendes etterpå · forsering |

**Parvis dekning:** Hvert par av verdier er med i minst ett forløp. Forløpene velges av et skript, og det skriver ut parene som ikke kan dekkes.

**Umulig:**

- **A og B:** Varsel etter 33.4, 34.1.2 og 32.2, svaret på forholdet og godtakelsen av avslaget gjelder alle postene, så «bare den andre» finnes ikke. Varsel etter 34.1.3, 34.3.3 og 34.4 gjelder én post, så «begge» finnes ikke.
- **C og D:** Samme dag og en rettet dato krever noe nyere om det samme.
- **A og D:** Fristkravet fra før forespørselen har alltid noe nyere, nemlig forespørselen.
- **A, D og H:** Et svar fra løsningen kan ikke være taust om et varsel (VS-U80). Paret finnes derfor bare når det nyere brevet er lagt til.
- **A og I:** Forsering er bare prøvd der brevet gjelder fristen eller forholdet.

**Misbruk** kjøres for seg: Hva tjener en part på å legge til brevet, la være, oppgi feil dato eller svare «ikke nå» hver gang?

**Utenfor prøven:** hvor ofte det skjer, og om en prosjektleder forstår det. Rettsvirkningen av hvert varsel er forenklet til «gjelder bare hvis varselet kom i tide». Etter 34.1.3 og 34.3.3 er virkningen en begrensning, ikke tap av alt.

## Det som måles

Fasiten er **det partene har sagt**, og ingen av modellene: Et standpunkt er *aktuelt* når parten ikke selv har sagt noe annet om det samme senere, etter den dagen brevene faktisk ble sendt.

| | Målet | Slik telles det |
| --- | --- | --- |
| 1 | Taler det saken viser, mot et aktuelt standpunkt uten å si fra? | **Stille:** ingenting vises. **Bare beskjed:** motparten fikk beskjed én gang, og saken viser det ikke. **Merket:** det står ved tallet. Gjelder standpunkt i det eldre brevet *og* i brev som alt sto |
| 2 | Kan én part alene endre eller skjule noe til skade for den andre? | Tallet blir dårligere for motparten uten at noen har sendt et nytt brev, eller avsenderen beholder et bedre tall enn brevene gir. Med og uten merke |
| 3 | Handlinger før saken er avklart | Fra det eldre brevet er lagt til, til saken viser det avsenderen mener, uten merker |
| 4 | Er det nye brevet riktig? | Det gjengir ikke et tall som taler mot et aktuelt standpunkt uten å nevne det, sier hvilket brev det bygger på, og sier fra når det motsier et annet brev fra samme part |

## Forventningene

| | H | M2 | K |
| --- | --- | --- | --- |
| 1. Stille | Nær null. Hull ventes der brevet bare gjelder den andre posten, og der motparten la det til | Få i det eldre brevet. Flest der motpartens godtakelse mister virkningen | Som H |
| 1. Merket | Ofte | Aldri | Ofte |
| 2. Dårligere for motparten uten nytt brev | Aldri tallet | Ofte | Ofte, men merket: et tydelig tall blir uklart |
| 2. Avsenderen beholder et bedre tall | Ja, med merke, ved «ikke nå» | Nei | Nei |
| 3. Handlinger, «står» / «står ikke» | 1 / 1 | 0 / 1 eller 2 | 1 / 1 |
| 4. Feil i det nye brevet | Ingen, når det nevner merknaden | Noen, når skjemaet alt var åpent | Ingen, men parten må fylle ut mer |
| Regler som må finnes på | 3–5 | 3–5 | 2–4 |
| Rekkefølgen brevene legges til i, betyr noe etter at alle har svart | Noen ganger | Aldri | Noen ganger |

## Det som ville felt hovedlinjen

Skrevet før kjøringen. Et av disse er nok, når det ikke rettes med én regel som gjelder generelt:

- **F1:** Saken viser et utfall som taler mot et aktuelt standpunkt avsenderen har lagt til, uten at det er merket.
- **F2:** Et brev motparten ikke har svart på, vises ikke som noe som venter på svar, og motparten kan bli sittende uten å vite at det må svares.
- **F3:** Det finnes ingen vei ut: Merknaden kan ikke fjernes, eller et standpunkt kan ikke tas inn.
- **F4:** Det nye brevet etter «står» sier noe parten ikke mente, eller skjuler at parten har sagt det motsatte.
- **F5:** Summen, endringsordren eller forseringen bruker tallet uten at merket følger med, og modellen har ingen regel som sier at det skal.
- **F6:** Hovedlinjen trenger flere regler funnet på underveis enn begge de andre.
- **F7:** Avsenderen kan tjene på «ikke nå» i flere tilfeller enn motparten kan skades i K.

**Det som ville felt M2:** Et aktuelt standpunkt fra motparten forsvinner stille, eller en uriktig dato gir gevinst uten at motparten har noe som viser det i saken.

**Det som ville felt K:** Avsenderen kan gjøre et tydelig utfall uklart så lenge avsenderen vil, eller for mye spriker til at saken sier noe, eller modellen trenger alt det H og M2 trenger til sammen.
