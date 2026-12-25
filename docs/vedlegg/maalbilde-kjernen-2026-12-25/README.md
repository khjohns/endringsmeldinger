# Målbildet for kjernen, etter «hvert standpunkt for seg»

25.12.2026, for [#3498](https://github.com/khjohns/endringsmeldinger/issues/3498) del C og D og [#3462](https://github.com/khjohns/endringsmeldinger/issues/3462). En vurdering med prøvekode. **Ingenting er vedtatt, og ingen produksjonskode er endret.** Reglene er [utkast 14](https://github.com/khjohns/endringsmeldinger/tree/96697b4/docs/vedlegg/varselvedtaket-2026-12-24/utkast-14), med svar A på spørsmål 30–37. Kjernen er `main` på `db822af`. Dette erstatter [målbildet fra den gamle hovedregelen](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8050945997).

## Anbefalingen

**Skriv delen som avgjør utfallet på nytt, etter alternativ 4 («siste ord»), og la brevet selv lagre det det tar opp fra et registrert dokument.**

Utfallet for en ting er da det siste hver part har sagt om den i et brev, og hva det viser til. En ting er forholdet, ett varsel eller én kravpost. Funksjonen får bare brev. Den kan ikke lese et registrert dokument, for det står ikke i det den får.

**Det viktigste er lagringen i brevet, ikke hvordan funksjonen er skrevet inni.** Prøven av alternativ 3 gir de samme svarene. Valget mellom dem kan gjøres om uten å endre formatet.

## Roten

Dagens kjerne leser saken på to måter teksten ikke kjenner ([kartet](kartet.md)):

| | Steder i kjernen |
| --- | --- |
| Et registrert dokument virker som et brev, med datoen parten oppgir | 85 |
| Svaret, godtakelsen og den nye versjonen gjelder hele kravet på vederlag eller frist | 66 |
| En regel leser en oppsummering, som at forholdet er «avklart» eller saken «avsluttet» | 50, og 8 rene utsagn ved siden av |

De fleste unntakene kommer av de to første. Hva som gjaldt «på dagen», må regnes ut på nytt for hvert registrert dokument, og én uenig kravpost holder hele svaret tilbake.

## Filene

| Fila | Innholdet |
| --- | --- |
| [kartet.md](kartet.md) | Hvor kjernen leser et registrert dokument som et brev, binder til hele kravet eller leser en status. Laget av en subagent |
| [alternativene.md](alternativene.md) | De fem alternativene, med det som kan slettes, må skrives og kan gå galt |
| [resultatene.md](resultatene.md) | Hva prøvene viste, og kjernetestene som får et annet svar |
| [formatet.md](formatet.md) | Feltene som må finnes før den første ekte saken, og rekkefølgen |
| [rekkefoelgen.md](rekkefoelgen.md) | PR-ene, Dafny, og det svar B ville endret |
| [uavhengig-proeving.md](uavhengig-proeving.md) | Prøvingen på ti forløp av en subagent som ikke fikk anbefalingen |
| [proeven/](proeven/) og [resultater/](resultater/) | Koden og utdataene |

## Kjøre prøvene

```bash
cd docs/vedlegg/maalbilde-kjernen-2026-12-25/proeven
node forloep.ts            # forløpene i fasiten, i begge utfallsfunksjonene
node feilinnfoering.ts     # bryter én regel om gangen
node tilfeldig.ts 100000 1 # tilfeldige forløp, med frø
npx tsc -p tsconfig.json --noEmit
```

Sammenligningen med kjernen trenger sakene fra kjernetestene. Ta en kopi av repoet, legg `(globalThis as any).__korpus?.(journal);` rett før den siste `return ut;` i `utledKravOmEndringsordre`, og kjør testene i `kjerne/tester/` med `korpus-setup.ts` som `setupFiles` og `KORPUS=<mappe>`. `arkitektur.test.ts` og `genererte.test.ts` er utelatt. Kjør så `node sammenlign.ts <mappe> <del> <antall deler>`. Sakene er på 687 MB og er ikke lagt ved.
