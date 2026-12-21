# Endringsordren som blankett – reglene for formen

Byggherrens endringsordre i en EO-sak, i samme form som
[brevblanketten](brevblankett.md). Prototypen er
[`endringsordre-blankett.html`](endringsordre-blankett.html), versjon 1. Åpne den lokalt
fra grenen, slik at nettleseren finner skriftfilene i `src/lib/skrift`. «Vis sporbarhet»
viser reglene på elementene, og «Vis stillinger» legger til stillinger under navnene.

Versjon 1 er et forslag til gjennomgang. Den er ikke godkjent og er ikke fasit for
bygging. #3156 holdt endringsordren utenfor brevblanketten, og denne fila er vurderingen
for seg. Oppdater begge filene i samme commit når formen endres.

Blanketten gjelder endringsordren som sendes fra løsningen. En registrert endringsordre
får ingen brevtekst ([EO-U49](../../plans/vedtak.md#eo-u49), «Sum og kode»). En
endringsordre som er svaret på forholdet i KOE-saken, følger brevblanketten.

## Tilstandene

| Anker | Hva den viser |
| --- | --- |
| [`#uten-sak`](endringsordre-blankett.html#uten-sak) | Endringsordre som ikke omfatter noen KOE-sak. Én post om vederlaget og én om fristen, med 0 dager |
| [`#en-sak`](endringsordre-blankett.html#en-sak) | Én KOE-sak med ubesvart forhold. Post med fast sum, post med regningsarbeid og overslag, og avslag på en kravpost |
| [`#flere-saker`](endringsordre-blankett.html#flere-saker) | Tre KOE-saker. Sak om svikt, samlet post for kravposter i to saker, fradrag, avslag, fristpost for to saker og to frister, og en post som gjengir en enighet |
| [`#erstatter`](endringsordre-blankett.html#erstatter) | Poster som erstatter bestridte utsagn: en post med tillegg og et fradrag som står |

## Reglene

Reglene i brevblanketten gjelder der de passer, særlig BL-2, BL-6, BL-8, BL-9, BL-12,
BL-14 til BL-17, BL-20 og BL-22. EB-reglene sier bare det som er særskilt for
endringsordren. Punktene viser til [EO-U49](../../plans/vedtak.md#eo-u49).

| ID | Regel |
| --- | --- |
| EB-1 | **Tittelen er «Endringsordre» og sakens kode.** Hodet har «Omfatter» med kodene til KOE-sakene når endringsordren omfatter noen. Det har ikke «Svarer på». Endringsordren er et pålegg, og kravene står under postene som svarer på dem. |
| EB-2 | **Delene har fast rekkefølge:** «Endringen», «Sakene endringsordren omfatter», «Konsekvenser», «Vederlagsjustering» og «Fristforlengelse». En del uten innhold utgår. |
| EB-3 | **Pålegget står først, i halvfet.** Beskrivelsen er byggherrens egne ord i et eget felt. Den beskriver endringen fullt ut og viser ikke til kravene (punkt 20). |
| EB-4 | **Sakene står i en tabell** med kode, emne, forholdet og brevet med påberopelsen. Brevet har full dokumentkode, fordi nummeret ikke er entydig på tvers av saker. Under tabellen står én rad for hver sak der byggherren sier seg enig i forholdet, eller der saken gjelder noe annet enn en endring (punkt 19). |
| EB-5 | **Hver post har én rute.** Den grå linjen viser postens navn, hva posten gjelder, oppgjørsformen og verdien én gang til høyre. En post uten samlet beløp har ingen verdi, og overslaget står i en egen rad. Et fradrag har ledeteksten «Fradrag». En post på 0 beholdes. |
| EB-6 | **Kravene posten svarer på, står under posten**, én rad per kravpost, med saken og det krevde. Et krav uten beløp viser den krevde oppgjørsformen. En post som ikke svarer på et krav, har ingen slik rad (punkt 22 og 23). |
| EB-7 | **Delen sier først om postene er byggherrens tilbud.** En post som gjengir en enighet, har raden «Enighet» med brevet (punkt 21 og 25, [EO-U52](../../plans/vedtak.md#eo-u52)). |
| EB-8 | **Avslagene står samlet etter postene i delen.** Raden viser det krevde, og ingen verdi fra byggherren (BL-6, punkt 69 og 70). |
| EB-9 | **En fristpost med flere frister eller saker har en tabell.** Én rad per frist, én kolonne for kravet i hver sak og én for fristforlengelsen. Det er ingen sumrad (punkt 26). Én frist i én sak står i ruten alene. |
| EB-10 | **Det posten eller avslaget erstatter, står i raden «Erstatter»**, med tillegget til høyre når det regnes ([EO-U57](../../plans/vedtak.md#eo-u57), [EO-U61](../../plans/vedtak.md#eo-u61)). Står fradraget, sier raden det i halvfet ([EO-U63](../../plans/vedtak.md#eo-u63)). |
| EB-11 | **Endringsordren har alltid «Utarbeidet av» og «Godkjent av»** (punkt 3, BL-15). |

## Ordlyden

De faste setningene er ordene i `ENDRINGSORDRENS_ORD` i
[`kjerne/frosset/ordlyd.ts`](../../../kjerne/frosset/ordlyd.ts), slik
`endringsordretekst` i [`brevtekst.ts`](../../../kjerne/frosset/brevtekst.ts) setter dem
sammen. Prototypen endrer ingen av dem. Den flytter opplysninger fra setninger til ruter.

## Avvik fra dagens brevtekst

Alle avvikene er oppstilling. Ingen endrer hva endringsordren sier.

| Avvik | I dag | I blanketten |
| --- | --- | --- |
| Det krevde | Brevet nevner kravposten, ikke beløpet eller dagene | «Krevd» står til høyre i raden for kravet (EB-6) |
| Sakene | Én setning per sak | Tabell, og «Omfatter» i hodet (EB-1 og EB-4) |
| Omtalen av saken | «sak KOE-17 («emnet»)» hver gang | Emnet står i tabellen i del 2. Radene ellers bruker «sak KOE-17» |
| Tilbudssetningen | Etter postene | Først i delen (EB-7) |
| Posten | «V1: 80 000 kr som fast sum etter NS 8407 punkt 34.2.1.» | Navn, oppgjørsform og beløp i hver sin celle (EB-5) |

## Spørsmål til oppdragsgiver

1. **Skal blanketten vise det krevde ved siden av posten?** Anbefalt: ja. Mottakeren ser
   avviket uten å slå opp kravet. Tallet er totalentreprenørens, og byggherren godkjenner
   et brev som gjengir det.
2. **Skal en endringsordre med flere saker ha «Sammendrag» øverst, som BL-11?** Anbefalt:
   nei i første versjon. Et sammendrag trenger en sum, og dagene summeres ikke (punkt 26).
   Summer er dessuten beregninger (punkt 67).
3. **Holder «Omfatter» i hodet, eller skal påberopelsene stå der som i «Svarer på»?**
   Anbefalt: «Omfatter» med kodene. Påberopelsene står i del 2.

## Lagt merke til

- I `#erstatter` gjør endringsordren bare opp bestridte utsagn. Den har likevel
  påleggssetningen og en beskrivelse av endringen, fordi punkt 20 gjelder hver
  endringsordre. Om brevet bør si noe annet der, er et domenespørsmål og ikke avgjort her.
- «Forholdet» for en KOE som bestrider, er vist som «Endringsordre» etter punkt 36.

## Utprøving

Prøvd i Chromium på 1440 og 390 px uten vannrett rulling. A4-utskriften har 7 sider,
med og uten stillinger: eksempel 1 på én side og de andre på to. Sidetallene begynner på
nytt for hvert brev. Ikke prøvd: en beskrivelse som er lengre enn en side, og mange
saker i én fristtabell.
