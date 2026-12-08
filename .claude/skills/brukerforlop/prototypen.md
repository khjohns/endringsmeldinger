# Prototypen

Del av [brukerforløp-skillen](SKILL.md). Leses når en prototype for et nytt mønster lages.

Et forløp prøves i demoruta (`/demo/<ID>`) med de ekte Varden-komponentene, ikke i HTML.
En HTML-skisse lages bare for ett nytt mønster som ingen komponent har ennå, aldri for et
helt forløp (#1331). Demoruta er en journal i minnet som ikke sender
noe. Brukerprøven gjøres der. Oppskriften for demoruta og for skissen står i
[mockup-nettleser](../mockup-nettleser/SKILL.md).

For en HTML-skisse av et mønster gjelder dette:

- Én klikkbar fil for mønsteret, med tilstandene som ankre (`#mottatt`, `#protest`).
  Bestillingen viser til tilstandene. Brukeren skal kunne åpne brevet, velge en vei, gå
  tilbake og kontrollere det som sendes. Stillbilder prøver ikke en arbeidsmåte.
- «Vis sporbarhet» viser punktene i bestillingen på elementene (`data-spor`).
- Versjonen står i skissen og i bestillingen. En godkjent versjon er en commit.
- Teksten er prototypetekst. Ordlyd som står i en post i vedtaksregisteret, står ordrett til
  den er klassifisert på nytt ([vedtaksskillen](../vedtak/SKILL.md), «Ordlyden i visningen og brevene»).
- En HTML-skisse følger designet i [systemfila](../../../.interface-design/system.md) og
  tokenene i `theme.css`, slik `docs/design/prototyper/grunnlagsoversikt.html` viser
  det, og ikke det gamle konseptstilarket (#1461). Noen eldre prototyper i mappa bruker
  fortsatt det gamle stilarket og er ikke forbilde. Ingenting sendes, og ingen data lagres.
