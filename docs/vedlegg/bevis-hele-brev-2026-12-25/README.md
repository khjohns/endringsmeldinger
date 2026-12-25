# Modellen med hele brev, i Lean

25.12.2026, del A i [#3498](https://github.com/khjohns/endringsmeldinger/issues/3498). Metodeprøve, ikke vedtak. Fasiten er [bestillingen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8067791175) og kildene den viser til. Utkast 15 er ikke lest. TE er totalentreprenøren, BH er byggherren.

**Regelen:** Et krav, et svar og en godtakelse gjelder hele kravet om én ting: forholdet, vederlaget eller fristen. Det nyeste erstatter hele det forrige. Bare brev endrer utfallet.

**Status:** Definisjonene er skrevet og kompilerer. Bevisene er ikke skrevet ennå.

## Definisjonene i klarspråk

Tabellen kan sammenlignes med vedtaksteksten uten å lese bevisene. L1–L11 er [lista](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067156071), S33–S47 er svarene fra oppdragsgiver 25.12, og V1–V13 er valgene nederst. Definisjonene står i [`Modell.lean`](Modell.lean).

### Hva et brev virker på

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 1 | Bare et brev endrer utfallet. Et dokument er dokumentasjon. | `steg` | L1 |
| 2 | Unntaket er en endringsordre på papir, når den er registrert i skjemaet for ny endringsordre. | `ordrenKanGis` | L8 |
| 3 | Et brev kan si noe om forholdet, vederlaget og fristen, høyst én ting om hver. Hver del virker bare på sitt. | `Innhold`, `virkning` | S30 B, S31 B |
| 4 | Et brev som ikke er gyldig, avvises helt og endrer ingenting. | `stegBrev` | V10 |
| 5 | En sak begynner med påberopelsen sendt som brev. | `gyldig` | S44 A |
| 6 | Et brev kan si hvor og når et standpunkt først ble gitt. Det endrer ikke utfallet. | `Brev.foerstGitt` | S38 A, presisert |

### Kravet

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 7 | Kravet har en eller flere kravposter med hvert sitt navn. Hver har et beløp eller bare en oppgjørsform. For fristen er hver kravpost en frist med dager. | `Kravpost`, `Krav`, `ulikeNavn` | OV-U115 punkt 19 og 20, VS-U88 punkt 12 |
| 8 | Et nytt krav erstatter hele det forrige og er ubesvart, også når det er uendret. | `Spor.etterTe` | L4, KA-U90 |
| 9 | En ny versjon har med eller trekker hver kravpost i kravet som står. Et krav uten kravposter avvises, og en kravpost kan ikke både kreves og trekkes. | `kravetKanSendes` | S36 B, OV-U115 punkt 21, VS-U88 punkt 14 |
| 10 | Et krav kan bare sendes når forholdet er påberopt, ikke er trukket, og TE ikke har godtatt avslaget. | `Forhold.staar` | S44 A, OV-U144 punkt 3 |
| 11 | TE kan trekke hele kravet, og kan sende et nytt etterpå. | `Handling.trekker` | OV-U144 punkt 3 |

### Varselet

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 12 | TE sier for hver kravpost hvilket varsel den bygger på, med datoen. Varselet kan være et brev, et dokument, et brev i en annen sak eller kravet selv. | `Varsel`, `Sted` | L5, S33 A |
| 13 | Har saken et varsel etter en bestemmelse, må TE si hva hver kravpost bygger på etter den. | `harValgt` | L5, V4 |
| 14 | Et kort brev kan bytte varselet når kravet står. Utfallet er uendret til BH svarer på nytt. | `byttVarsel`, `Handling.viserTil` | L9, V1 |
| 15 | Et varsel fra før påberopelsen ble trukket, kan brukes igjen. | `Kjerne.varslet` tømmes ikke | L10 |
| 16 | BH kan svare bare på varselet så lenge ingen påberopelse og intet krav som står, bygger på det. Svaret endrer ikke utfallet. | `byggerPaa` | S47 B, V3 |
| 17 | Ingen dato er senere enn brevet. | `datoeneKanStemme` | VS-U86 punkt 12a |
| 18 | Uten et pålegg kan varselet ikke være sendt før dagen TE ble klar over forholdet. Et varsel fra før pålegget ble mottatt, avvises ikke. | `datoeneKanStemme`, `Grunn.harPaalegg` | L7, S46 A, VS-U58, V5 |

### Svaret

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 19 | Svaret gjelder hele kravet som står, med ett ledd for hver kravpost. Et nytt svar erstatter hele det forrige. | `Svar`, `Spor.etterBh` | L4, S30 B |
| 20 | Hvert ledd har ett tall for hvert tilfelle: hvilke innsigelser som fører fram. | `Tilfeller` | S45 A |
| 21 | En innsigelse mot et varsel er at det kom for sent, ikke er gitt eller gjelder noe annet. Løsningen skiller dem ikke. Formen er ikke en innsigelse. Sier svaret ikke noe om et varsel, har BH ingen innsigelse mot det. | `Innsigelse` | S43, VS-U134, VS-U108 |
| 22 | At fremdriften ikke ble hindret, er en innsigelse i svaret om fristen. | `Innsigelse.ikkeHindret` | VS-U88 punkt 16 og 17 |
| 23 | Det første tallet i svaret er det som gjelder når alle innsigelsene fører fram. | `Tilfeller.foerst` | OV-U32, VS-U88 punkt 16 |
| 24 | Fører en innsigelse etter 32.2, 33.4, 33.6.2 eller 34.1.2 fram, eller ble fremdriften ikke hindret, får TE ingenting. | `Innsigelse.tap` | NS 8407, samme punkter |
| 25 | Fører en innsigelse etter 33.6.1, 34.1.3, 34.3.3 eller 34.4 fram, oppgir BH tallet. | `Innsigelse.tap` | VS-U88 punkt 1, OV-U89 punkt 8, OV-U115 punkt 23 |
| 26 | Intet tall er høyere enn kravet. Fører flere innsigelser fram, er tallet ikke høyere. | `leddetKanSendes`, `ikkeMer` | KA-U88 punkt 3, H8, V8, V13 |
| 27 | Innsigelsen etter 34.1.2 kan ikke gjøres når saken gjelder en endring etter 32.1. | `kanGjoeres` | OV-U89 punkt 13 |
| 28 | Innsigelsen etter 33.6.1 kan ikke gjøres mot kravet som svarte på forespørselen. Innsigelsen etter 33.6.2 krever en forespørsel som er besvart. | `kanGjoeres` | VS-U88 punkt 6, 8 og 9 |
| 29 | BH kan spørre én gang, og ikke etter at TE har krevd dager. TE svarer med et krav eller en begrunnelse. | `Forespoersel` | VS-U88 punkt 3 og 7 og beslutningsdelen |

### Forholdet

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 30 | BH godkjenner, avslår eller frafaller, med ett svar for hele saken. Kom varselet etter 32.2 for sent, er det første svaret avslag. | `Standpunkt`, `svaretOmForholdetKanSendes` | S31 B, KA-U88 punkt 12 |
| 31 | Frafallet står alene i svaret, og bare når pålegget er BHs eget. | samme | GR-U41 punkt 1 og 2 |
| 32 | Forholdet er avklart når det er godkjent uten innsigelse, eller frafalt. | `Forhold.avklart` | KA-U88 punkt 12 |
| 33 | En ny påberopelse er ubesvart. Frafallet står likevel til BH avslår i et nytt svar. | `Forhold.etterTe`, `Forhold.etterBh` | GR-U41 punkt 3 og 4 |
| 34 | TE kan godta det siste avslaget, også etter en ny påberopelse. | `forholdetKanSendes` | KA-U92, S40 A |
| 35 | Godtar TE avslaget, eller trekker de påberopelsen, faller kravene bort. | `fallerBort` | OV-U144 punkt 2 |
| 36 | BH kan svare på nytt etter at TE har godtatt avslaget. Saken er da åpen, men kravene må sendes på nytt. | `Forhold.etterBh` | OV-U146 punkt 2, V12 |
| 37 | Har BH godkjent en endring etter 32.1, kan påberopelsen ikke trekkes, heller ikke etter et nytt svar. | `Forhold.godkjentEndring` | KA-U51 punkt 7, KA-U93, V6 |

### Utfallet

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 38 | TE godtar hele svaret på kravet som står, med innsigelsene. Da gjelder det første tallet. | `Handling.godtar`, `Spor.enighet` | S30 B, S39 A, KA-U88 punkt 7 og 8 |
| 39 | Godkjenner BH hver kravpost som krevd og uten innsigelse, er partene enige med en gang, og svaret kan ikke godtas i tillegg. | `stemmer` | KA-U88 punkt 11, OV-U115 punkt 25, GR-U38 |
| 40 | Et nytt svar må godtas på nytt. | `Spor.etterBh` | KA-U88 punkt 13, V7 |
| 41 | Enigheten er betinget til forholdet er avklart. Er forholdet avslått eller ubesvart, er svaret subsidiært. | `Kjerne.avklart` | KA-U88 punkt 12, GR-U34 punkt 12 |
| 42 | Summen er kronene partene er enige om, når forholdet er avklart. En kravpost uten beløp er ikke med. | `summen` | H6, OV-U115 punkt 25 |
| 43 | Bare en endringsordre endrer fristen. | `fristen` | L11 |
| 44 | Endringsordren stenger saken. Den kan ikke gis når saken er avsluttet. | `gyldig`, `ordrenKanGis` | OV-U144 punkt 1, OV-U146 punkt 3, V11 |
| 45 | Saken er avsluttet når ingenting står. Et varsel sendt etterpå åpner den. | `avsluttet` | OV-U147 |

## Valgene kildene ikke avgjør

| Nr. | Valget i modellen | Det andre alternativet |
| --- | --- | --- |
| V1 | TE kan godta svaret også etter et kort brev om et annet varsel. Da godtar de det BH sa om det forrige | BH må svare på nytt først |
| V2 | Etter et trekk begynner forholdet på nytt. Verken svaret eller frafallet fra før gjelder | Frafallet gjelder også den nye påberopelsen |
| V3 | «Sendt krav» i S47 B er et krav som står | Også et krav som er trukket |
| V4 | TE kan si at kravet selv er varselet, også når saken har et varsel | TE må velge et av varslene |
| V5 | Uten et pålegg står kontrollen av at varselet ikke er sendt før TE ble klar over forholdet | Kontrollen faller helt bort |
| V6 | Sperren i KA-U93 står ved siden av OV-U144 punkt 1 | Bare endringsordren som omfatter saken, sperrer |
| V7 | BH kan svare på nytt etter at TE har godtatt. Da er enigheten ikke lenger med i utfallet | Det godtatte svaret står til TE godtar det nye |
| V8 | En oppgjørsform uten beløp kan ikke sammenlignes med et beløp, og kontrollen av tallene hopper over den | BH må oppgi et beløp |
| V9 | BH kan svare ulikt for to kravposter som bygger på det samme varselet | Innsigelsen må være den samme (OV-U115 punkt 23) |
| V10 | Er én del av brevet ugyldig, avvises hele brevet | Bare den delen avvises |
| V11 | Etter endringsordren avvises alle brev | Varsler og svar på dem kan sendes |
| V12 | Også et nytt avslag åpner saken etter at TE har godtatt det forrige | Bare en godkjenning eller et frafall åpner den |
| V13 | Et svar der tallene ikke henger sammen, avvises | Løsningen sier fra, men avviser ikke |
