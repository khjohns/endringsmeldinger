# Solfar

Åpne [innloggingen](innlogging.html) fra en lokal kopi av repoet. Knappen «Logg inn med Catenda» simulerer innlogging og åpner [prosjektvelgeren](index.html). Velg et prosjekt for å se sakslisten. Prototypen bruker fiktive data og henter Oslo Sans fra repoets `public/fonts`.

| Visning | Beslutning | Oppfølging |
| --- | --- | --- |
| Innlogging | Valgt variant 3 uten solbane på himmelen. Bruk [landskapet](landskap.svg) og behold solmerket på steinen. | #2965 |
| Prosjektvelger | Valgt 15.12. Valgene står i #2966. | #2966 |
| Saksliste | Valgt 15.12. Valgene står i #2967. Fanen «Endringsordrer» er tom til #1423 er bygget, og merkene «Inngår i EO-01» viser bare formen. | #2967 |

Prøv `innlogging.html#feil` for avbrutt innlogging. I `index.html` viser `#ny`, `#ett`, `#mange`, `#tom`, `#laster` og `#feil` ulike prosjektvalg. `#mange` har nok prosjekter til at søket vises, og har lange navn og rader uten beskrivelse og kontraktsforkortelse. `#saker-0` åpner sakslisten direkte. Sist åpnet prosjekt huskes lokalt. Utkast finnes bare til siden lastes på nytt. Saken og kravskjemaet er forenklede demonstrasjoner.

[Merket](merke.svg) har samme geometri i navigasjonen, på steinen og i det tidligere faviconet (`static/solfar.svg`, fjernet i #3048). Se #2688 for resten av navnebyttet.
