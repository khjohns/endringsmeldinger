# Modellen bak «Varsler og innsigelser»

24.12.2026 ([#3462](https://github.com/khjohns/endringsmeldinger/issues/3462)). Forsøk, ikke vedtak. Fila skal kunne leses alene, og neste økt arbeider videre fra den. [Vedtaksteksten](vedtaket.md) gjelder ved motstrid. Den samme modellen står som kode i [`entydig/modellen.ts`](entydig/modellen.ts), om lag 100 linjer.

## Kort

En sak er en mengde utsagn med dato. For hver kravpost stilles to spørsmål: *Kom varselet i tide?* og *Hva er beløpet?* Det siste hver part selv har sagt om et spørsmål, gjelder. Kravposten er avklart når partene er enige om beløpet og ingen innsigelse er åpen. Alt annet regnes ut av dette.

De fleste egenskapene vi vil ha, følger da av definisjonene. **De er derfor ikke funn.** Det en prøve kan vise, er om teksten sier det samme som modellen, og om modellen gir svarene vi vil ha.

## Definisjonene

**Utsagn.** Saken S er en endelig mengde brev. Et brev har en avsender (TE eller BH), en dag og ett eller flere utsagn. Dagen er den avsenderen oppgir. Når brevet ble lagt til, er ikke en del av S.

**Rekkefølgen.** L(S) er alle rekkefølgene av brevene der (1) en tidligere dag kommer først, og (2) et brev som viser til et annet, kommer etter det. Har alle brevene ulik dag, er det én rekkefølge.

For én rekkefølge gjelder dette:

| Navn | Definisjon |
| --- | --- |
| **K**, kravet | Det siste TE har sagt om hva de krever. Er det et trekk, er det ikke noe krav |
| **V(p)**, varslene | Varslene TE i K sier at kravposten p bygger på. Viser de ikke til noe, er K selv varselet. For dager er K også et varsel etter 33.6.1 |
| **bh(v, p)** | Det siste BH har sagt om varsel v for p: *i tide*, *for sent*, *ikke varslet* eller ingenting. Et utsagn uten kravposter gjelder alle p med v i V(p) |
| **godtatt(v, p)** | TE godtok innsigelsen mot v da bh(v, p) var *for sent* eller *ikke varslet*, og BH har ikke siden sagt noe annet om v for p |
| **åpen(v, p)** | bh(v, p) er *for sent* eller *ikke varslet*, og ikke godtatt(v, p) |
| **svar(p)** | Det siste beløpet BH har oppgitt for p i versjonen K |
| **enig(p)** | svar(p), når det er lik beløpet TE krever i K, eller når TE har godtatt det og BH ikke har endret det. Ellers ingen |
| **følgen(p)** | Når innsigelser er godtatt: 0 når alle varslene etter en bestemmelse som gir tap, er godtatt som for sene. Ellers beløpet BH hadde oppgitt for det tilfellet da TE godtok |
| **avklart(p)** | Ingen når åpen(v, p) for et varsel i V(p). Ellers enig(p) når det ikke er en innsigelse, og følgen(p) når det er det |

**Svaret R(S)** er det alle rekkefølgene i L(S) er enige om. Er de uenige om et svar, vises det som «ikke avklart hva som gjelder», og kravposten er ikke avklart.

**Utenfor modellen:** om saken gjelder en endring, hva en sendt endringsordre lukker (OV-U144), og når avslaget på forholdet er godtatt. En endringsordre som er gitt, står.

## Kravene

«Følger av oppbygningen» betyr at kravet ikke kan brytes uten å endre definisjonene. «Kjørt» gjelder grensene under.

| Nr. | Kravet | Status |
| --- | --- | --- |
| 1 | Rekkefølgen brevene legges til i, betyr ikke noe | Følger av oppbygningen |
| 2 | Hvert forløp har ett svar, eller et uttrykkelig «ikke avklart» | Bevist |
| 3 | Summen er de avklarte kravpostene lagt sammen | Følger av oppbygningen |
| 4 | Det som sies om varselet, endrer ikke om partene er enige om beløpet, og omvendt | Bevist |
| 5 | Et utsagn om én kravpost rører ikke de andre | Bevist, med ett forbehold |
| 6 | Den ene parten kan ikke endre det den andre har sagt | Bevist |
| 7 | Ingenting er avklart uten at begge har sagt noe | Bevist |
| 8 | Det samme sagt i ett eller to brev samme dag gir det samme | Bevist når svaret er avklart, med ett forbehold |
| 9 | Det samme sagt én gang til endrer ikke noe | Bevist når BH bare har sagt én ting den dagen |
| 10 | Et svar på en eldre versjon betyr ikke noe | Følger av oppbygningen |
| 11 | Det løsningen har vist, endres aldri av et eldre brev | **Kan ikke oppfylles sammen med krav 1.** Valgt bort |
| 12 | Vedtaksteksten sier det samme som modellen | Bare kjørt, med to uavhengige lesere ([entydig.md](entydig.md)) |
| 13 | Svarene er rettslig riktige | Ikke avklart. Modellen viser det ikke |

Alle kravene 1 til 10 er også kjørt. For hvert av dem er det lagt inn en feil som kjøringen fanger ([`proev-proeven.ts`](entydig/proev-proeven.ts)).

## Bevisene

**1.** Dagen et brev ble lagt til, er ikke med i S, og R leser bare S. Det er ikke noe å bevise. Kravet kan bare brytes hvis koden leser noe mer.

**2.** Et brev viser bare til brev fra samme dag eller tidligere, og aldri i ring. Da finnes det minst én rekkefølge, så L(S) er ikke tom. For én rekkefølge er «det siste» i en endelig liste entydig, eller det finnes ikke, og hver definisjon har en verdi for begge. R er enten den felles verdien eller «ikke avklart».

**4.** enig(p) leser bare K og det som er sagt om beløpet. bh, godtatt og åpen leser bare K, V og det som er sagt om varselet. For én rekkefølge er de derfor uavhengige. For flere: Tar en bort noen brev, er rekkefølgene av resten nøyaktig de en får ved å stryke de samme brevene i L(S). Verdiene R sammenligner, er da de samme. Unntaket er følgen(p). Den leser begge, og den er bare med i avklart(p).

**5.** Alt som gjelder p, leser bare utsagn som nevner p eller ikke nevner noen. *Forbeholdet:* Godtar TE en innsigelse samme dag som BH sier flere ting om varselet, avhenger de mulige rekkefølgene av alle brevene den dagen. Et utsagn om P1 kan da avgjøre om P2 er entydig. Kravposten blir i så fall «ikke avklart», og aldri feil avklart.

**6.** bh og svar leser bare utsagn fra BH. TE kan endre hvilke varsler som er med (V), og hvilken versjon som gjelder (K), fordi det er TEs egne utsagn. K leser bare utsagn fra TE.

**7.** Er avklart(p) lik enig(p), har BH oppgitt et beløp som er lik det TE krever, eller TE har godtatt det. Er den lik følgen(p), har BH gjort en innsigelse og TE godtatt den. Begge har sagt noe i alle tilfellene.

**8.** La a og b være to brev fra samme part samme dag. Skrives de som ett, er det det samme som en rekkefølge i L(S) der a og b følger rett etter hverandre. Er R(S) avklart, gir alle rekkefølgene det samme, også denne. *Forbeholdet:* Må et brev fra den andre parten ligge mellom a og b, finnes ikke en slik rekkefølge, og forløpene er ikke det samme.

**9.** Gjentar BH bh(v, p), er det siste fortsatt det samme, og «ikke sagt noe annet» holder. Det samme gjelder svar(p). Bare datoene innsigelsen vises med, blir flere. Har BH sagt to ulike ting samme dag, velger gjentakelsen mellom dem.

**11.** Krav 1 og 11 strider mot hverandre. La G være godtakelsen av 80 000 kr og I en eldre innsigelse. G alene gir «avklart». G og I gir «ikke avklart». Legges G til først, krever 11 at kravet fortsatt er avklart når I kommer. Legges I til først, blir det aldri avklart. De samme brevene gir to svar, og krav 1 er brutt. Det samme gjelder overalt der et eldre brev ville endret svaret. **Beviset sier ikke hvilket krav som skal vike.** Det er et valg, og oppdragsgiver har fått det forelagt.

## Kjørt, og hvor langt

Tallene står i [entydig.md](entydig.md). Grensene:

- Opptil fire brev etter det første kravet, i sju sett med 11 til 21 slags brev. Hvert slag brukes høyst én gang. Brev som følger hverandre, kan ha samme dag.
- To varsler, tre kravposter og fire versjoner av kravet er det meste i et sett.
- **Hvorfor fire brev dekker mye:** Etter krav 4 og 5 kan hver kravpost og hvert spørsmål prøves for seg. Det lengste et enkelt svar avhenger av, er innsigelse, godtakelse, nytt svar og ny innsigelse. Feil som trenger fem brev om det samme spørsmålet, kan likevel finnes. Settene er derfor også kjørt med fem brev mot modellen.
- **Ikke med:** 33.6.2, 32.2 som varsel for en kravpost, byggherren som den som varsler, flere saker, og retting av datoen for et svar.

## Fra den første modellen til denne

Den første modellen er [rekkefoelgen.md](rekkefoelgen.md) med [`proeve/rekkefoelgen.ts`](proeve/rekkefoelgen.ts). Den sammenlignet fire regler for *rekkefølgen* og prøver utkast 8.

| I den første | I denne |
| --- | --- |
| Beviset for at krav 1 og 11 ikke kan gjelde samtidig | Tatt med, krav 11 |
| Forslaget «hver for seg» | Er blitt de to spørsmålene. Tillegget om at en innsigelse etter enigheten ikke er åpen, er tatt ut |
| De 16 slags brev, og de fem i den utvidede prøven | Alle er med, i settet «den første modellen» |
| Den utvidede prøven av fristen | Settet «fristen», med tre versjoner av dagene i stedet for to |
| Typene: enigheten, avslaget, lukkingen, trekket og den nye påberopelsen | De fire første typene (enigheten mot en innsigelse, et trekk, et nyere krav og et annet svar) følger av krav 1. Et avslag og en lukking hører til forholdet og er ikke med. Der er bare endringsordren med |
| De fem spørsmålene | 1 og 2 gjaldt «Den står», som er tatt ut. 3 (endringsordren, ny aksept, avsluttet sak): De to første er med, avsluttet sak er ikke. 4 (#3482) er eksempel 56. 5 (om en part kan vinne på rekkefølgen): Nei, etter krav 1. En part kan fortsatt oppgi feil dato |
| `svaret-i-skjemaet.ts` | Gjelder «Den står» og er tatt ut |
| Samme dag: et eget unntak | Er blitt definisjonen av L(S) |

## Åpent for neste økt

1. **Lukkingen av saken** når avslaget er godtatt, og hva en sendt endringsordre lukker. Den første modellen hadde det verste tilfellet der. Kan forholdet få et tredje spørsmål med samme regel, «det siste parten selv har sagt»?
2. **33.6.2.** Løsningen viser regelen, og modellen har den ikke.
3. **Et bevis for alle lengder.** For én kravpost og ett varsel er modellen en endelig automat. Den kan sammenlignes med en annen implementasjon for alle lengder, hvis den også skrives som en automat.
4. **Kjernen.** Prøven sammenligner bare forløp dagens kjerne kan uttrykke. Når kjernen bygges om, kan `modellen.ts` være fasiten i testene.
