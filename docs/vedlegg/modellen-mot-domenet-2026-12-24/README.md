# Modellen mot domenet

Prøven av om modellen i [#3462](https://github.com/khjohns/endringsmeldinger/issues/3462) sier det vi alt vet om domenet. Bestilt i [kommentaren 24.12](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8038000873).

```sh
./proev-domenet.sh <mappa med saken.ts> [-v]
```

Den feiler ved et avvik som ikke står i `kjente-avvik.json`, og når en regel i `docs/domenetabell/regler.json` ikke er sortert. Et avvik som er rettet, meldes og fjernes derfra for hånd.

| Fil | Hva |
| --- | --- |
| `setninger.ts` | 25 setninger en byggherre og en totalentreprenør tar for gitt, med forløp og ventet svar. Skrevet og committet før modellen ble lest (`0f59c02`). Bare hooken har endret formateringen siden. To til er lagt til etterpå og står for seg |
| `del1.ts` | Setningene kjørt mot modellen |
| `del2.ts` | De 314 forløpene i bevis-sakene, oversatt og kjørt |
| `regler.json`, `regler.ts` | De 134 reglene, sortert ved lesing |
| `kjente-avvik.json` | Avvikene som er lest og vurdert |
| `modellen.ts` | Den eneste fila som kjenner formatet i modellen |

**Grenser.** Oversettelsen er skrevet av den samme økta som vurderte avvikene. Et steg bevis-saken sier er avvist, tas ikke med, så prøven sier ikke noe om hva som kan sendes. Hvert steg får sin egen dag. Forsering finnes ikke i modellen, så S23 regnes etter ordlyden i punkt 11.
