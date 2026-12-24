# Fire modeller mot de samme forløpene

Prøven i trinn 4 i [#3462](https://github.com/khjohns/endringsmeldinger/issues/3462), 24.12.2026. Ikke vedtatt, og ingen produksjonskode er endret. Resultatet står i kommentaren i issuet. Kjernen er `main` på `a7ec08a`, og utkast 10 er `7585a25`.

| Fil | Hva |
| --- | --- |
| [`forloep.md`](forloep.md) | Forløpene, ventet svar og kildene. Pushet i `c73400d`, før modellene ble kjørt, og ikke endret etterpå |
| [`modellene.md`](modellene.md) | Nøytral beskrivelse av modellene |
| `proeven/` | Prøvekoden og endringene i kjernen |
| `resultater/` | Utskriftene. `0` er dagens kjerne |
| [`resultater/roede-modell-2.md`](resultater/roede-modell-2.md) | De røde testene i modell 2, etter årsak |

## Kjør prøven

- **Dagens kjerne og modell 4:** Bruk `a7ec08a`. Legg filene i `proeven/` i `kjerne/tester/` uten `.txt`, og ta med endringen i `brevsak.ts` fra `modell-2.diff`. `MODELL4=a` eller `b` velger modell 4.
- **Modell 1:** Flett inn #3482 (`31491ea`) og legg på `modell-1.diff`. Den er den lille rettingen fra målingen, med feilen fra KA-U92 rettet.
- **Modell 2:** Legg på `modell-2.diff`, og sett `KJERNEMODUS=d`.
- **Modell 3:** `modell-3.ts` leser utkast 10 gjennom `oversett.ts` på `claude/kryssproeve-modellen-3462`.

`UT`, `UT2` og `UT3` er filene de tre testene skriver til. Del 1 er kjørt med testen i [ledd for ledd](../ledd-for-ledd-2026-12-24/README.md), og det tredje brevsettet med koden på `claude/proeve-rekkefoelgen-3425`.

I `fireforloep.ts` er datoene flyttet til oktober, i samme rekkefølge. D06 er kjørt med et krav fra totalentreprenøren, fordi byggherren ikke kan rette en dato i kjernen. M01–M05 er moteksemplene, som ble laget etter at modellene var kjørt.

## Det modell 2 endrer fra utgave d i målingen

1. Et brev som ikke svarer på noe, leses tidligst etter den første påberopelsen.
2. Står brevene alt i rekkefølgen de ble sendt, leses saken som i dag.
3. Hva byggherren kjente til da et svar ble sendt, leses av rekkefølgen brevene ble lagt til.
4. En forespørsel etter punkt 33.6.2 har et krav før seg også når kravet leses først.
5. Et svar på en kravversjon som var erstattet da svaret ble sendt, står. I dag får det ingen virkning (OV-U98).

4 og 5 kom i den andre runden. De andre prøvene er kjørt på nytt etterpå, med likt resultat, og det tredje brevsettet på tre av åtte deler.

## Den andre runden

`flere.test.ts` har åtte forløp med flere kravposter og frister. Forventningene står i fila, men ble ikke pushet før kjøringen. Én av dem var feil: I T02 skal svaret ikke ha et tall prinsipalt (VS-U119). `etterpaa.test.ts` prøver om totalentreprenøren kan godta beløpet etter at kravet er falt bort, og `svaretmister.test.ts` om en innsigelse forsvinner når et eldre krav legges til. `varselet344.test.ts` gjelder teksten i det neste kravbrevet.
