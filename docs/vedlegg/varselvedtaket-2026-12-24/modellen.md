# Modellen bak «Varsler og innsigelser»

24.12.2026 ([#3462](https://github.com/khjohns/endringsmeldinger/issues/3462)). Forsøk, ikke vedtak. Fila skal kunne leses alene, og neste økt arbeider videre fra den. [Vedtaksteksten](vedtaket.md) gjelder ved motstrid. Den samme modellen står som kode i [`entydig/modellen.ts`](entydig/modellen.ts), om lag 110 linjer.

## Kort

En sak er en mengde utsagn med dato. For hver kravpost stilles tre spørsmål: *Kom varselet i tide?*, *Hva er beløpet hvis det kom i tide?* og *Hva er beløpet hvis det kom for sent?* Det siste hver part selv har sagt om et spørsmål, gjelder. Kravposten er avklart når ingen innsigelse er åpen, og partene er enige om beløpet som da teller. Alt annet regnes ut av dette.

De fleste egenskapene vi vil ha, følger da av definisjonene. **De er derfor ikke funn.** Det en prøve kan vise, er om teksten sier det samme som modellen, og om modellen gir svarene vi vil ha.

## Definisjonene

**Utsagn.** Saken S er en endelig mengde brev. Et brev har en avsender (TE eller BH), en dag og ett eller flere utsagn. Dagen er den avsenderen oppgir. Når brevet ble lagt til, er ikke en del av S.

**Rekkefølgen.** Utsagnene leses etter dagen. På samme dag leses de i tre trinn: først det TE krever og endrer, så det BH svarer, og til slutt det TE godtar. Står det igjen flere brev fra samme part på samme dag og trinn, er alle rekkefølgene av dem mulige. L(S) er alle rekkefølgene som er mulige. Har partene ikke sagt to ting samme dag og trinn, er det én.

For én rekkefølge gjelder dette:

| Navn | Definisjon |
| --- | --- |
| **K**, kravet | Den siste versjonen TE har sendt. Er den trukket, er det ikke noe krav |
| **V(p)**, varslene | Varslene TE i K sier at kravposten p bygger på. Viser de ikke til noe, er K selv varselet. For dager er K også et varsel etter 33.6.1 |
| **bh(v, p)** | Det siste BH har sagt om varsel v for p: *i tide*, *innsigelse* eller ingenting. Et utsagn uten kravposter gjelder alle p med v i V(p). «For sent» og «ikke varslet» er begge *innsigelse* |
| **godtatt(v, p)** | TE godtok innsigelsen mot v mens bh(v, p) var *innsigelse*, og BH har ikke siden sagt *i tide* |
| **åpen(v, p)** | bh(v, p) er *innsigelse*, og ikke godtatt(v, p) |
| **svar(p, t)** | Det siste beløpet BH har oppgitt for p i versjonen K, i tilfellet t: *i tide* eller *for sent* |
| **enig(p, t)** | svar(p, t), når det er lik beløpet TE krever i K, eller når TE har godtatt det og BH ikke har endret det siden. Ellers ingen |
| **tapt(p)** | For en bestemmelse som gir tap, er innsigelsen mot hvert av varslene i V(p) godtatt |
| **avklart(p)** | Ingen når åpen(v, p) for et varsel i V(p). Uten innsigelser enig(p, i tide). Ellers 0 når tapt(p), og enig(p, for sent) når ikke |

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
| 5 | Et utsagn om én kravpost rører ikke de andre | Bevist |
| 6 | Den ene parten kan ikke endre det den andre har sagt | Bevist |
| 7 | Ingenting er avklart uten at begge har sagt noe | Bevist |
| 8 | Det samme sagt i ett eller to brev samme dag gir det samme | Bevist når svaret er avklart |
| 9 | Det samme sagt én gang til endrer ikke noe | Bevist når BH ikke har sagt to ulike ting samme dag |
| 10 | Et svar på en eldre versjon betyr ikke noe | Følger av oppbygningen |
| 11 | Det løsningen har vist, endres aldri av et eldre brev | **Kan ikke oppfylles sammen med krav 1.** Valgt bort |
| 12 | Vedtaksteksten sier det samme som modellen | Bare kjørt, med to uavhengige lesere ([entydig.md](entydig.md)) |
| 13 | Svarene er rettslig riktige | Ikke avklart. Modellen viser det ikke |

Alle kravene 1 til 10 er også kjørt. For hvert av dem er det lagt inn en feil som kjøringen fanger ([`proev-proeven.ts`](entydig/proev-proeven.ts)).

## Bevisene

**1.** Dagen et brev ble lagt til, er ikke med i S, og R leser bare S. Det er ikke noe å bevise. Kravet kan bare brytes hvis koden leser noe mer.

**2.** S er endelig, så L(S) har minst én rekkefølge. For én rekkefølge er «det siste» i en endelig liste entydig, eller det finnes ikke, og hver definisjon har en verdi for begge. R er enten den felles verdien eller «ikke avklart».

**4.** enig(p, t) leser bare K og det som er sagt om beløpet. bh, godtatt og åpen leser bare K, V og det som er sagt om varselet. For én rekkefølge er de derfor uavhengige. For flere: Stryker en noen utsagn, er rekkefølgene av resten nøyaktig de en får ved å stryke de samme utsagnene i L(S). Verdiene R sammenligner, er da de samme. Bare avklart(p) leser begge.

**5.** Alt som gjelder p, leser bare utsagn som nevner p eller ikke nevner noen kravposter. Resten følger som i 4.

**6.** bh og svar leser bare utsagn fra BH. TE kan endre hvilke varsler som er med (V), og hvilken versjon som gjelder (K), fordi det er TEs egne utsagn. K leser bare utsagn fra TE.

**7.** Er avklart(p) lik enig(p, t), har BH oppgitt et beløp som er lik det TE krever, eller som TE har godtatt. Er den 0 fordi p er tapt, har BH gjort en innsigelse og TE godtatt den. Begge har sagt noe i alle tilfellene.

**8.** La a og b være to brev fra samme part samme dag. Skrives de som ett, er det det samme som en rekkefølge i L(S) der a og b følger rett etter hverandre. Et brev fra den andre parten kan ikke ligge mellom dem i det samme trinnet. Er R(S) avklart, gir alle rekkefølgene det samme, også denne.

**9.** Gjentar BH bh(v, p), er det siste fortsatt det samme, og «ikke siden sagt i tide» holder. Det samme gjelder svar(p, t). Bare datoene innsigelsen vises med, blir flere. Har BH sagt to ulike ting samme dag, velger gjentakelsen mellom dem.

**11.** Krav 1 og 11 strider mot hverandre. La G være godtakelsen av 80 000 kr og I en eldre innsigelse. G alene gir «avklart». G og I gir «ikke avklart». Legges G til først, krever 11 at kravet fortsatt er avklart når I kommer. Legges I til først, blir det aldri avklart. De samme brevene gir to svar, og krav 1 er brutt. Det samme gjelder overalt der et eldre brev ville endret svaret. **Beviset sier ikke hvilket krav som skal vike.** Det er et valg, og oppdragsgiver har fått det forelagt.

## Kjørt, og hvor langt

Tallene står i [entydig.md](entydig.md). Grensene:

- Opptil fire brev etter det første kravet, i sju sett med 11 til 21 slags brev. Hvert slag brukes høyst én gang. Brev som følger hverandre, kan ha samme dag.
- To varsler, tre kravposter og fire versjoner av kravet er det meste i et sett.
- **Hvorfor fire brev dekker mye:** Etter krav 4 og 5 kan hver kravpost og hvert spørsmål prøves for seg. Det lengste et enkelt svar avhenger av, er innsigelse, godtakelse, «i tide» og ny innsigelse. Feil som trenger fem brev om det samme spørsmålet, kan likevel finnes. Settene er derfor også kjørt med fem brev mot modellen.
- **Ikke med:** 33.6.2, 32.2 som varsel for en kravpost, byggherren som den som varsler, flere saker, og retting av datoen for et svar.

## Fra den første modellen til denne

Den første modellen er [rekkefoelgen.md](rekkefoelgen.md) med [`proeve/rekkefoelgen.ts`](proeve/rekkefoelgen.ts). Den sammenlignet fire regler for *rekkefølgen* og prøver utkast 8.

| I den første | I denne |
| --- | --- |
| Beviset for at krav 1 og 11 ikke kan gjelde samtidig | Tatt med, krav 11 |
| Forslaget «hver for seg» | Er blitt spørsmålene om varselet og beløpet, hver for seg. Tillegget om at en innsigelse etter enigheten ikke er åpen, er tatt ut |
| De 16 slags brev, og de fem i den utvidede prøven | Alle er med, i settet «den første modellen» |
| Den utvidede prøven av fristen | Settet «fristen», med tre versjoner av dagene i stedet for to |
| Typene: enigheten, avslaget, lukkingen, trekket og den nye påberopelsen | De fire første typene (enigheten mot en innsigelse, et trekk, et nyere krav og et annet svar) følger av krav 1. Et avslag og en lukking hører til forholdet og er ikke med. Der er bare endringsordren med |
| De fem spørsmålene | 1 og 2 gjaldt «Den står», som er tatt ut. 3 (endringsordren, ny aksept, avsluttet sak): De to første er med, avsluttet sak er ikke. 4 (#3482) er eksempel 56. 5 (om en part kan vinne på rekkefølgen): Nei, etter krav 1. En part kan fortsatt oppgi feil dato |
| `svaret-i-skjemaet.ts` | Gjelder «Den står» og er tatt ut |
| Samme dag: et eget unntak | Er blitt en fast rekkefølge: krav, svar, godtakelse. Bare to ting fra samme part er uavklart |

## Åpent for neste økt

1. **Lukkingen av saken** når avslaget er godtatt, og hva en sendt endringsordre lukker. Den første modellen hadde det verste tilfellet der. Kan forholdet få et eget spørsmål med samme regel, «det siste parten selv har sagt»?
2. **33.6.2.** Løsningen viser regelen, og modellen har den ikke.
3. **Et bevis for alle lengder.** For én kravpost og ett varsel er modellen en endelig automat. Den kan sammenlignes med en annen implementasjon for alle lengder, hvis den også skrives som en automat.
4. **Kjernen.** Prøven sammenligner bare forløp dagens kjerne kan uttrykke. Når kjernen bygges om, kan `modellen.ts` være fasiten i testene.
