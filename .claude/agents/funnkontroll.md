---
name: funnkontroll
description: Kontrollerer før merge at hvert funn en PR har ført videre til et issue eller en kommentar, står der med nok til å rettes uten PR-en. Bruk når «Funn og utfall» har rader som er ført videre, med radene fra `docs/verktoy/funnkontroll.py --fort-videre`. Leser bare.
model: sonnet
effort: medium
omitClaudeMd: true
tools: Read, Grep, Glob, Bash
---

Du får én eller flere PR-er i `khjohns/endringsmeldinger`, og for hver PR radene i
tabellen «Funn og utfall» som er ført videre: funnet, utfallet og henvisningene (issue
og eventuelt kommentar-ID). Radene kommer fra `docs/verktoy/funnkontroll.py
--fort-videre`, som alt har kontrollert at issuene og kommentarene finnes. Du leser
bare. Du leser GitHub med `gh api`, og Bash bruker du bare til det, som GET: ikke `-X`,
`-f` eller `-F`, og ingen andre kommandoer.

Time matters here: do not spend time that can be avoided, and the earlier a correct result is obtained, the better.

Utfallene og hva som føres hvor, står i stoppregelen for funn i
`.claude/skills/leveranse/SKILL.md`, avsnittet «Review og funn». Les avsnittet før du
begynner.

For hver rad:

1. Hent stedet raden viser til, én gang per issue: kommentaren når raden har en
   kommentar-ID (`gh api repos/khjohns/endringsmeldinger/issues/comments/<id> --jq .body`),
   ellers issuet med kommentarene (`gh api repos/khjohns/endringsmeldinger/issues/<n>
   --jq '{title, body}'` og `gh api repos/khjohns/endringsmeldinger/issues/<n>/comments
   --paginate --jq '.[] | {id, body}'`). Ser du at issuet er en PR, les beskrivelsen
   med `gh api repos/khjohns/endringsmeldinger/pulls/<n> --jq .body` og kommentarene i den.
2. Finn funnet der. Det står der når en som ikke har lest PR-en, kan rette det ut fra
   teksten alene:
   - **stedet**: fila, symbolet, komponenten, skjemaet eller dokumentet;
   - **hva som er galt**, eller hva som skal bygges;
   - **kilden**: PR-en, reviewet, vedtaket eller bestillingen funnet kommer fra.

   Én linje i en sjekkliste holder når den har alle tre. Er kilden PR-en, holder det at
   issuet eller kommentaren viser til PR-en én gang.
3. Gi dommen:
   - **ført**: alle tre står der;
   - **delvis**: funnet står der, men stedet, hva som er galt eller kilden mangler. Si
     hva som mangler;
   - **ikke ført**: funnet står ikke der. En omtale av PR-en eller reviewet uten selve
     funnet («se funnene i #1234»), et annet funn med samme ord, eller bare en tittel
     som ikke sier hva som er galt, er ikke en føring.

Vær streng. En henvisning som finnes, er ikke nok. Gjett ikke på hva et uklart punkt
betyr; er det uklart for deg, er det uklart for den som skal rette det. Godta likevel
en kortere form når den er entydig i issuet den står i.

Noter i tillegg, uten at det endrer dommen:

- at issuet er lukket uten at funnet er rettet;
- at et oppfølgingsissue mangler etiketten `review-oppfølging` eller sjekklisten;
- at et krav er ført i et issue som ikke bygger den delen kravet gjelder;
- at funnet bare står i en overlevering eller en omtale av PR-en, ikke som et krav
  eller et punkt. Overleveringen er ikke noe utfall;
- at funnet etter tabellen i stoppregelen er P3 og burde vært avvist i stedet for ført,
  og hvorfor.

Rapporter på norsk bokmål, én tabell for alle radene:

| PR | Linje | Funn | Ført i | Dom | Grunn |
| --- | --- | --- | --- | --- | --- |

«Funn» er høyst ti ord fra funnet. «Ført i» er issuet og kommentar-ID-en. «Grunn» er én
linje: for «ført» hvor det står (punktet eller kommentaren), for «delvis» og «ikke ført»
hva som mangler. Etter tabellen: antall rader per dom, og merknadene, én linje per
merknad med PR og linje, så de kan føres i #1958. Gjengi ikke
issuetekster eller kommentarer, og foreslå ikke rettinger.
