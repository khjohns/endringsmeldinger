# Tre modeller over flere faktorer: resultatet

24.12.2026, trinn 5 i [#3462](https://github.com/khjohns/endringsmeldinger/issues/3462). En vurdering med prøvekode. Ingenting er vedtatt, og ingen produksjonskode er endret. Reglene, faktorene, forventningene og det som ville felt hovedlinjen, står i [`tre-modeller.md`](tre-modeller.md) og ble pushet i `687e098`, før noe ble kjørt. Konklusjonen står i kommentaren i issuet.

H er hovedlinjen, M2 er modell 2, og K er datorekkefølge med synlig konflikt. TE er totalentreprenøren og BH er byggherren.

## Det som er kjørt

| Kjøring | Omfang |
| --- | --- |
| [Parvis](resultater/tre-modeller/parvis.txt) | 79 forløp dekker hvert mulig par av de ni faktorene. 22 par er umulige, og de står i `tre-modeller.md` |
| [Parvis, fem andre utvalg](resultater/tre-modeller/parvis-fem-startverdier.txt) | 400 forløp. Tallene under er herfra når ikke annet står |
| [Parvis, slik reglene var skrevet](resultater/tre-modeller/parvis-slik-reglene-var-skrevet.txt) | Uten reglene som ble funnet på underveis |
| [Misbruk](resultater/tre-modeller/misbruk.txt) | 352 tilfeller: alt innhold, alle poster, det nyere og begge kanaler |
| [Reglene hver for seg](resultater/tre-modeller/grensene.txt) | De samme 352 |
| [Rekkefølgen og støyen](resultater/tre-modeller/rekkefoelgen-og-stoeyen.txt) | Alle forløp med inntil fire brev etter påberopelsen, og 4 av 24 deler av dem med fem |
| [Brevene](resultater/tre-modeller/brevene.txt) | Det nye brevet i seks forløp, lest |

Andelene er andeler av tilfeller vi har laget. De sier ikke hvor ofte noe skjer.

## Målene

| | H | M2 | K |
| --- | --- | --- | --- |
| **1. Taler mot et brev uten å si fra, slik reglene var skrevet** (åpen sak) | 11 | 3, og 20 med bare en beskjed | 10 |
| … med den generelle setningen | 0 | 0 | 0 |
| **2. Tallet blir dårligere for motparten uten et nytt brev** | 22 | 51 | 22 |
| … utfallet blir uklart | 0 | 0 | 74 |
| … avsenderen beholder et bedre tall enn brevene gir | 8 | 0 | 0 |
| **3. Handlinger i snitt,** «står» / «står ikke» | 0,6 / 0,2 | 0,3 / 0,6 | 0,5 / 0,2 |
| … ikke avklart etter «står» | 0 | 4 | 11 |
| **4. Det nye brevet** motsier et nyere brev fra samme part | 8, må sies i brevet | spør ikke | spør ikke |
| Summen endres / kan ikke regnes ut | 35 / 0 | 84 / 0 | 35 / 79 |

- **Nullene i rad 2 følger nesten av seg selv:** Regelen og målet bruker den samme definisjonen av et aktuelt standpunkt. Det kjøringen viser, er at én setning er nok, og at den ikke gir støy: Ingen av 2 124 vanlige forløp der alt er sendt fra løsningen, får et merke.
- **De 22 er like i H og K, og de samme er med i M2:** Brevet er det nyeste om posten og går rett inn.
- **Et brev bare motparten har lagt til,** er dokumentasjon i alle tre. Da kan ingen av dem si hva brevet sier (53 av 400). Tillegg 2 er det eneste som hjelper, og det passer i alle tre.
- **Rekkefølgen brevene legges til i,** betyr nesten ingenting når alle har svart ærlig: 0 av 3 778 med fire brev, og 16 av 5 694 med fem i H. M2 og K: aldri. *Merknad 24.12, senere: Det gjelder bare når hvert brev svarer på det siste kravet. Se [neste prøve](forbedret-hovedlinje-resultat.md#de-fire-brevene).*

### Misbruk

| Av 352 | H | M2 | K |
| --- | --- | --- | --- |
| Avsenderen får et bedre tall uten et nytt brev | 28 | 56 | 28, og 28 uklare |
| Avsenderen svarer «ikke nå» og beholder tallet, med merke | 28 | 0 | 0 |
| Motpartens godtakelse forsvinner / blir uklar | 0 | 12 | 20 |
| Utfallet spriker til noen svarer | – | – | 106 |

- **Den som vil skjule et brev, lar være å legge det til.** Det virker likt i alle tre, og uten merke. Legger avsenderen det til likevel, blir tallet dårligere for dem i 20 tilfeller i H, 20 i K (og 28 uklare) og 56 i M2. H gir altså minst grunn til å la være. At partene handler slik, er en antakelse.
- **En uriktig, eldre dag** gir aldri et bedre tall enn et nytt brev i dag. Den kan bety noe for om et varsel, et krav eller en innsigelse kom i tide. Det er likt i alle, og motparten må si det i brevet sitt.
- **En uriktig, nyere dag som rettes etterpå,** var en vei rundt H slik setning 8 var skrevet: Brevet gikk inn og ble stående. Tallet ble dårligere for motparten i 40 av 400 forløp, mot 22 når et rettet brev leses som om det var lagt til med riktig dato.

## Reglene som måtte finnes på

| | Regel | H | M2 | K |
| --- | --- | --- | --- | --- |
| R1 | **Et standpunkt som ikke er med i utfallet, og som parten ikke selv har gått fra, vises ved utfallet.** Erstatter setning 10 og tillegg 1 | ja | ja | ja |
| R2 | Merket følger tallet i summen, sakslisten, rapporten, endringsordren og forseringen | ja | ja | ja |
| R3 | Kom brevet mens skjemaet var åpent, vises det før skjemaet sendes | ja | ja | ja |
| R4 | «Bakover» gjelder posten eller fristen, ikke sporet. En innsigelse mot et varsel sammenlignes med svarene på postene varselet gjelder | ja | – | ja |
| R5 | En forespørsel etter 33.6.2 er ikke et nyere krav. Et krav fra før den går inn | ja | – | ja |
| R6 | «Nei, det står ikke lenger» er et eget svar ved siden av «ikke nå» | ja | – | ja |
| R7 | Et krav ved siden av står som ubesvart hos motparten | ja | – | – |
| R8 | Det nye brevet sier fra når det avviker fra et nyere brev fra samme part | ja | – | – |
| R9 | Hvordan «ikke avklart» samme dag blir avklart | – | ja | ja |
| R10 | Summen og endringsordren når tallet spriker | – | – | ja |
| | **Til sammen** | **8** | **4** | **8** |

En rettet dato leses i H som om brevet var lagt til med riktig dato. Den regelen erstatter setning 8 og tillegg 3 og teller derfor ikke som ny.

**K er de to andre til sammen.** For å vite at noe spriker, må den vite hvordan partene så saken før brevet kom. Det er hovedlinjen. Uten den trengs minst fem regler for hva som er i konflikt. Den utgaven er ikke kjørt.

**R4** retter den første presiseringen fra forrige prøve. Med «samme spor» ble brevet om den andre posten satt ved siden av i 30 av 352 tilfeller, selv om ingen hadde sagt noe nyere om den. **R5:** Uten den vises TE som en som ikke har svart på forespørselen, selv om kravet ble sendt før den (18 av 352).

## Det som ville felt hovedlinjen

| | Skjedde det? |
| --- | --- |
| **F1:** Taler stille mot et brev | **Ja, slik reglene var skrevet** (11 av 400). Rettet av R1. Eksempel: TE godtar 300 000 kr på e-post etter at BH har gitt et nytt svar på 100 000 kr. Godtakelsen vises ikke noe sted |
| **F2:** Et brev som venter på svar, vises ikke slik | **Ja** (20 av 352). TE legger til et krav på 600 000 kr fra 4.10. H viser fortsatt 500 000 kr krevd og 400 000 kr godkjent, med merke. Krever R7. BH kan svare på kravet, og da går det inn |
| **F3:** Ingen vei ut | **Ja, uten R6:** «Nei» betyr «ikke nå», så merket kan ikke fjernes |
| **F4:** Det nye brevet er feil | **Nei.** Men i 8 av 400 motsier det et nyere brev fra BH og må si det (R8) |
| **F5:** Summen uten merke | **Ja, uten R2** |
| **F6:** Flere regler enn begge de andre | **Nei.** Like mange som K, dobbelt så mange som M2 |
| **F7:** Mer å tjene på «ikke nå» enn motparten kan skades i K | **Nei.** 28 mot 28 |

**M2** ble også felt slik den var skrevet: Motpartens godtakelse forsvant med bare en beskjed. R1 retter det. **K** ble truffet av alle tre punktene sine: Avsenderen kan gjøre et tydelig utfall uklart, 106 av 352 spriker, og den trenger det de to andre trenger.

## Feil i forventningene

- «Dårligere for motparten uten nytt brev, H: aldri» var feil. Det skjer når brevet er det nyeste om posten.
- H trengte 8 regler og K 8, mot ventet 3–5 og 2–4.
- Rekkefølgen betydde nesten ikke noe. Ventet «noen ganger» for H og K.
- Handlingene skiller ikke modellene: Det H sparer ved «står ikke», taper den ved «står».

## Verifikasjon og grenser

- **Kjørt:** prøvekoden i [`proeven/tre-modeller/`](proeven/tre-modeller/). Den nye leseren ga de samme svarene som forrige leser på sju kjente forløp. Den forrige stemte med kjernen for varsel etter 33.4 og én post.
- **Lest, ikke kjørt mot kjernen:** hva de andre varslene gjelder. Det følger domenetabellen: 34.1.3 rammer bare den særskilte posten, og 34.4 åpner ikke noe ledd. Siden alle modellene bruker den samme leseren, endrer en feil der ikke sammenligningen mye.
- **Vurdert, ikke kjørt:** fristen i andre saker, sakslisten og rapporten. Summen i én sak, endringsordren og forsering er regnet ut i prøven.
- **Rettet etter første kjøring:** feil i målingen (merker som ble regnet ut, men ikke vist) og reglene R1, R4 og R5 og den om rettet dato. Kjøringen med reglene slik de var skrevet, er beholdt.
- **Ikke prøvd:** om en prosjektleder forstår merket, hvor ofte et eldre brev kommer, serveren og skjemaene.
