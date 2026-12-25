# Hva prøvene viste

**Kjørt betyr kjørt i prøvekoden, ikke i kjernen, serveren eller nettleseren.** Den samme økta har skrevet begge prøvene, så en feil lesning av teksten kan stå i begge.

## Forløpene i fasiten

- **130 svar i 64 av de 78 forløpene** er som fasiten, i begge prøvene. Forventningene er skrevet av `fasit.md`.
- **14 forløp er ikke prøvd,** fordi de gjelder noe annet enn utfallet: F13, F33, F36, F37, F55, F62, F63, F68, F69, F70, F73, F75, F77 og F78. Grunnen for hvert står i `UTENFOR` i [forloep.ts](proeven/forloep.ts).
- I de 64 er noen delspørsmål heller ikke kjørt, som hva brevet sier, og hvem som avgjør.
- **23 av 23 regler som ble brutt med vilje,** ble fanget ([lista](resultater/feilinnfoeringer.md)). Fire av dem slapp først gjennom, så M1–M4 er lagt til. Fasiten bør få dem.

## Sakene i kjernetestene

Hver sak kjernetestene regner ut, er lest av dagens kjerne og av begge prøvene. Sammenlignet er hvilket krav og svar som gjelder for hver kravpost og frist, om partene er enige, og beløpet de er enige om. **Ikke sammenlignet:** beløp de ikke er enige om, summen, merkene, forholdet for seg, datoene og brevteksten.

| | Saker |
| --- | --- |
| Likt | 50 524 |
| Endres av teksten | 5 803 |
| Ikke forklart av skriptet | 2 |
| Ikke forstått av dagens kjerne heller | 228 |
| **Til sammen** | **56 557** |

En forskjell er «endret av teksten» når den forsvinner med den gamle regelen slått på i prøven, eller når dagens svar bygger på et registrert krav eller svar. De to siste er lest: En registrert godtakelse av avslaget trekker kravet i dag (`SL-25` i `bortfallet.test.ts`). Det er også punkt 3, 13 og 14.

## Kjernetestene

**579 av 3 396 tester har minst én sak med et annet svar** ([lista](resultater/tester-med-annet-svar.md)). Det er ikke det samme som at de blir røde.

| Endres av teksten | Tester | Bare av denne |
| --- | --- | --- |
| **Punkt 3:** Et registrert dokument endrer ikke utfallet | 292 | 212 |
| **Punkt 12:** Enigheten gjelder hver kravpost, ikke hele svaret | 161 | 81 |
| **Raden V8:** Varselet etter 34.4 er en merknad, og hindrer ikke enighet om regningsarbeid | 141 | 75 |
| **Punkt 13 og 14:** Et godtatt avslag trekker ikke kravene av seg selv | 106 | 70 |
| **Punkt 12 og V1:** En innsigelse etter 32.2 hindrer sammenfall | 31 | 20 |
| **Punkt 23:** En ny innsigelse mot en besvart kravpost står i et nytt svar | 1 | 0 |
| Lest for hånd (`SL-25`) | 1 | 1 |

**Feil i prøven:** ingen gjenstår i sammenligningen. Seks ble funnet og rettet underveis: tre i kontrollen før sending (trekk av en påberopelse, trekk av et registrert krav, brev uten utsagn etter endringsordren) og tre i oversettelsen fra dagens format.

## Tilfeldige forløp

400 000 forløp med to kravposter, én frist, trekk, bytte av varsel og registrerte dokumenter:

| Egenskapen | Brudd |
| --- | --- |
| Et registrert dokument endrer ikke utfallet | 0 |
| Rekkefølgen i brevet betyr ingenting | 0 |
| Et standpunkt endrer bare det det gjelder | 0 |
| De to prøvene er like | **29 forløp er ulike og ikke rettet** |

De jeg har lest, gjelder svar på en eldre påberopelse, og at en innsigelse godtas for alle kravposter når den er frafalt for én.

## Det teksten ikke avgjør

Funnet av prøvene og den uavhengige prøvingen:

1. **To ting om det samme i ett brev.** Teksten sier at alt virker samtidig, men ikke hva som skjer med «vi trekker hele kravet» og «vi krever 100» i samme brev. Prøven sender det ikke.
2. **To beløp uten innsigelsen for seg.** «5 hvis varselet kom for sent, ellers 20.» Prøven leser det som en innsigelse som følger varselet. Skjemaet bør alltid skrive den ut.
3. **Et registrert svar rettes etter at beløpet er godtatt.** Med alternativ 4 står godtakelsen, fordi beløpet står i brevet.
4. **Bytte til et varsel byggherren alt har svart på.** Punkt 18 sier at utfallet er uendret til de svarer. Punkt 19 sier at svaret følger varselet. Prøven følger punkt 18.
5. **En innsigelse etter 32.2 når kravpostene er besvart.** Etter punkt 23 må byggherren svare på nytt på hver kravpost, også når beløpet er 0 uansett. 97 saker i kjernetestene er slik.
