# `/simplify`

Hører til [orkestreringsskillen](SKILL.md).


Orkestratoren bestiller `/simplify` selv når et kriterium under gjelder, uten å spørre
oppdragsgiver, og sier i avslutningen av runden hvilke grener den er kjørt på
(oppdragsgiver 13.11). Oppdragsgiver kan også be om den. Den ser etter gjenbruk,
duplisering og kode som kan forenkles i én diff, og hvor stor diffen er, avgjør ikke.
Den bestilles for en gren som

- legger til ny produksjonskode: en ny komponent, modul eller utregning, særlig i
  visningen og på serveren, der en ny del lett blir en kopi av en som finnes;
- er bygget i flere omganger, for eksempel med domenesvar som endret retning;
- rører filer der reviewet tidligere har gitt funn om duplisering eller to kilder for
  samme verdi.

Den bestilles ikke for en ren flytting, for `docs/` og skillene, for en liten retting
eller for en PR som er merget. Den står i oppdraget for økter som ventes å gi en slik
gren. Ellers bestilles den når byggeøkta melder at et kriterium gjelder («I en
orkestrert økt» i [arbeidsøkt-skillen](../arbeidsokt/orkestrert.md#i-en-orkestrert-økt)).
Den skal treffe der den finner noe (oppdragsgiver 13.11).

Bestillingen til økta sier:

- **Når:** før `/code-review`, så reviewet ser den endelige koden. Er reviewet alt
  kjørt, kjøres én `/code-review` til på endringene `/simplify` gjorde.
- **Omfang:** bare kildefilene, ikke testene og `docs/`.
- **Grenser:** atferden er uendret, og ingen lagrede navn, kontrakter eller predikater
  endres. Et forslag ut over grensene gjennomføres ikke i PR-en; det er et funn etter
  stoppregelen for funn i leveranseskillen, med kilden `/simplify` i «Funn og utfall».
  Prioriteten settes etter tabellen der.
- **Etterpå:** testene kjøres på nytt. Feilinnføringene for kjernen kjøres i CI, og for
  serveren de ID-ene som hører til endringen.
- **PR-beskrivelsen** sier hva som ble endret, og «Funn og utfall» har forslagene som
  ikke ble gjennomført.
