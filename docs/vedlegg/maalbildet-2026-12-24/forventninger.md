# Forventningene i del 1: holder modell 2?

Skrevet 24.12.2026, før noe i trinn 5 ble kjørt (#3462). Forventningene rettes ikke etter kjøringen. Feil i dem føres i resultatet.

TE er totalentreprenøren og BH er byggherren. Datoene er i oktober 2026. Rekkefølgen er den samme som i eksemplene fra Codex, men datoene er flyttet. «Nå» gjelder uten forutsetning. «Hvis» gjelder når leddene over holder.

**Kildene:** [`leddene.png` og `paa-tvers.png`](../grunnstrukturen-2026-12-24/README.md), svarene i #3462 ([sammenfall](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8043351818), [det frafalte kravet, svar A](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8037954883), [etter trinn 2](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8044018186)) og vilkår 1–4 i [bestillingen](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8047106730). Codex er ikke en kilde. Der jeg er uenig med Codex eller fasiten ikke svarer, står det.

**Rekkefølgene:** Hvert forløp kjøres i alle rekkefølger der brevet et svar eller en godtakelse viser til, er lagt til først. Ventet svar er det samme i alle, fordi et eldre brev gjelder fra dagen det ble sendt. Påberopelsen 2.10 er alltid først. Forløpene kjøres med alle brevene lagt til i ettertid. C2, C3, V1 og V3 kjøres også der bare det siste er lagt til og resten er sendt fra løsningen.

## De fire moteksemplene

### C1: Ett eldre brev, to innsigelser

1. 3.10 TE krever 500 000 kr og 20 dager (svikt)
2. 10.10 BH godkjenner forholdet, 300 000 kr og 10 dager. Varselet om vederlag (34.1.2) kom i tide. Ikke noe om varselet etter 33.4
3. Legges til: BHs brev av 5.10. Begge varslene kom for sent. Subsidiært 100 000 kr og 4 dager

- **Vederlag:** nå 300 000 kr. Innsigelsen fra 5.10 ble gitt opp 10.10.
- **Frist:** nå 0 dager, 10 hvis varselet kom i tide.
- **Kilde:** «En innsigelse mot et varsel», «Nytt svar», «Et eldre brev legges til».

### C2: Datoen for et svar endres etter en godtakelse

1. 3.10 TE krever 500 000 kr
2. 5.10 BH godkjenner forholdet og 300 000 kr
3. 7.10 TE godtar svaret om 300 000 kr
4. Legges til: BHs svar på 100 000 kr, **a)** datert 4.10, **b)** datoen rettet til 6.10

- **a:** nå 300 000 kr, godtatt 7.10.
- **b:** nå 100 000 kr, ikke godtatt. Svaret om 300 000 kr vises med at TE godtok det 7.10. TE har aldri godtatt 100 000 kr. Løsningen avgjør ikke om BH er bundet.
- **Kilde:** Vilkår 1. «Nytt svar»; D09 i forløpene.
- BH kan ikke rette datoen i dag. b kjøres både med riktig dato fra starten og ved å endre datoen i det lagrede brevet.

### C3: To godtakelser samme dag

1. 3.10 TE krever 500 000 kr og 10 dager
2. 5.10 BH avslår forholdet, subsidiært 300 000 kr og 8 dager
3. 7.10 kl. 15 TE godtar 300 000 kr
4. 9.10 BH godkjenner forholdet
5. Legges til: TEs brev av 7.10 kl. 09. TE godtar avslaget på forholdet

- **Frist:** falt bort 7.10, i alle rekkefølger og for alle klokkeslett.
- **Vederlag:** fasiten svarer ikke. Klokkeslettet for et brev som er lagt til, er ikke lagret. Det som registreres, er om svaret avhenger av rekkefølgen brevene ble lagt til i.
- **C3b, som skiller dagene:** TE godtar avslaget 7.10 og 300 000 kr 8.10. Frist: falt bort. Vederlag: 300 000 kr godtatt, fordi TE kan ta opp kravet «ved å godta byggherrens beløp» (svar A). *Usikker:* Svaret gjaldt et beløp BH oppga etter godtakelsen, ikke før.

### C4: Svar på hver sin post og frist

1. 3.10 TE krever A 400 000 kr, B 200 000 kr, 10 dager for ferdigstillelsen og 5 for en delfrist
2. 9.10 BH godkjenner forholdet og A, og sier ikke noe om resten
3. Legges til: BHs brev av 7.10 med 150 000 kr for B og 3 dager for delfristen

- **Vederlag:** nå A 400 000 kr og B 150 000 kr.
- **Frist:** delfristen 3 dager. Ferdigstillelsen venter på svar.
- **Kilde:** `leddene.png`, «én kravpost» og «hver frist»; valg 4 i svaret om varslene.
- Krever skjemaet at BH svarer på alle postene i ett svar, kan ikke eksempelet kjøres. Da kjøres det nærmeste: Vederlaget besvares helt 9.10 og fristen helt 7.10. Begge svarene skal stå.

## Vilkår 1: En godtakelse gjelder svaret den viser til

| | Forløpet | Ventet |
| --- | --- | --- |
| V1a | C2, der godtakelsen er sendt fra løsningen | Som C2 |
| V1b | BH godkjenner 300 000 kr 5.10, TE godtar 7.10. Datoen for svaret endres til 8.10 | nå 300 000 kr. Godtakelsen gjelder fortsatt det svaret |
| V1c | BH godkjenner 300 000 kr 5.10 og 100 000 kr 9.10. TE godtar 100 000 kr 10.10. Datoen for det første svaret endres til 11.10 | nå 300 000 kr, ikke godtatt. Svaret om 100 000 kr vises som godtatt 10.10 |
| V1d | BH avslår forholdet 5.10. TE godtar avslaget 7.10. BHs ja er datert 6.10 (#3492, tilfelle 1) | Kravene står. Avslaget var ikke BHs siste svar 7.10. Godtakelsen vises |
| V1e | Som V1d, men ja-et er datert 9.10 | Kravene falt bort 7.10. Forholdet er godkjent |

## Vilkår 2: Etter et godtatt avslag kan totalentreprenøren godta beløpet

Felles start: 3.10 TE krever 500 000 kr og 10 dager. 5.10 BH avslår forholdet, subsidiært 300 000 kr og 8 dager. 8.10 TE godtar avslaget.

| | BH 12.10 | TE 20.10 | Ventet før TE godtar | Ventet etterpå |
| --- | --- | --- | --- | --- |
| V2a | Ja til forholdet, og 500 000 kr | godtar | Ikke noe krav. BHs svar vises | nå 500 000 kr, godtatt. Fristen er fortsatt falt bort |
| V2b | Ja til forholdet, og 250 000 kr | godtar | Det samme | nå 250 000 kr, godtatt. Fristen er fortsatt falt bort |
| V2c | Bare 250 000 kr | godtar | Avsluttet, svaret vises | nå 0 kr, 250 000 kr hvis forholdet gir rett. Avslaget på forholdet er fortsatt godtatt. Ikke med i summen |
| V2d | Ja til forholdet, og 9 dager | godtar | Ikke noe krav | nå 9 dager, godtatt. Vederlaget er fortsatt falt bort |

V2a–V2d kjøres der godtakelsen av avslaget er lagt til sist, og i den rekkefølgen alt ble sendt. **Kilde:** Vilkår 2 og svar A.

## Vilkår 3: En innsigelse forsvinner ikke når et eldre krav legges til

| | Forløpet | Ventet |
| --- | --- | --- |
| V3a | Krav på 20 dager 3.10. BH 6.10: Varselet kom for sent (33.4), subsidiært 20. Krav på 25 dager 4.10 legges til. BH godkjenner 25 dager 10.10, taus om varselet | nå 0, 25 hvis varselet kom i tide |
| V3b | Som V3a, men kravet på 25 er datert 2.10, og BH godkjenner ikke 25 | nå 0, 20 hvis varselet kom i tide |
| V3c | Som V3a, men kravet på 25 er datert 6.10, samme dag som svaret | nå 0, 25 hvis varselet kom i tide. Klokkeslettet betyr ikke noe |
| V3d | Som V3a for vederlaget (34.1.2): 200 000 kr, for sent, 250 000 kr | nå 0 kr, 250 000 kr hvis varselet kom i tide |
| V3e | Som V3a uten BHs siste svar | kravet på 25 venter på svar, og innsigelsen er åpen |
| V3f | Påberopelse av et pålegg 2.10. BH 6.10: Varselet kom for sent (32.2), ellers ja. En utfylt påberopelse fra 4.10 legges til | Innsigelsen er åpen i alle rekkefølger |

**Kilde:** Vilkår 3; «En innsigelse mot et varsel»: Den står til BH gir den opp eller TE godtar den. **Regelen jeg venter bak dette:** Et svar gjelder kravet det viser til, og en innsigelse gjelder varselet. Hvilken kravversjon som var den siste den dagen, avgjør bare hvilke tall som er de siste.

## De åtte ekte feilene

Alle åtte skal bli grønne uten at testene endres, og uten at en av de andre testene går fra grønn til rød. Kan en ikke det, skal årsaken i modellen vises.

## Stikkprøven

De 110 testene er de 67 («Testen fastsetter dagens regel om rekkefølge») og de 43 («Mangler i prøvekoden») i [`roede-modell-2.md`](../fire-modeller-2026-12-24/resultater/roede-modell-2.md). Jeg trekker 24 med et fast tall (`random.Random(3462)`): 14 av de 67 og 10 av de 43. Hver leses med feilmeldingen.

En test er **feil sortert** når den står i en gruppe årsaken ikke hører til. Den er **en ekte feil** når modellen gir en annen sak enn fasiten eller et vedtak som skal stå. Finner jeg mer enn tre ekte feil av 24, leses alle 110.

## Når modellen ikke holder

1. Et forløp gir en annen sak enn ventet, og rettingen krever en regel som bare gjelder det forløpet.
2. Den trenger flere særregler enn den fjerner. **Tellingen:** En særregel er en betingelse i kjernen eller et punkt i et vedtak som bare finnes fordi et brev er lagt til i en annen rekkefølge enn det ble sendt. Reglene om hva som skjer samme dag telles for seg.

Prøven fra trinn 4 har betingelsen «står brevene alt i rekkefølgen de ble sendt, leses saken som i dag». Den skjuler om den sorterte lesingen gir det samme som dagens i en vanlig sak. Den skal fjernes og prøves uten.
