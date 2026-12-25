Du skal gjøre en egen utførelse av et utkast til vedtak om hvordan en løsning (et system for kontraktsadministrasjon) viser det partene har sagt etter NS 8407.

Teksten står i fire-vedtak.md i mappa du kjører i. Den er det eneste grunnlaget. Ikke søk etter repoet, issuer eller andre utgaver av teksten, og bruk ikke nettsøk. Henvisninger i teksten til filer du ikke har, lar du ligge.

NS 8407 (norsk standardkontrakt for totalentrepriser, med totalentreprenøren og byggherren som parter) er ikke tilgjengelig her. Sier du noe om hva kontrakten selv bestemmer, merk det som din egen hukommelse og usikkert.

Én endring er besluttet etter at teksten ble skrevet: Klokkeslettet utgår. Bare datoen oppgis, og et dokument fra samme dag som partens eget brev om det samme får merket.

Skriv teksten som et lite, kjørbart program i Python (python3 er tilgjengelig, bare standardbiblioteket, ikke nettverk), bare ut fra teksten. Skriv filene i mappa du kjører i, og ingen andre steder.

Programmet regner ut utfallet, summen og merkene for korte forløp med to kravposter, ett eller to varsler og en frist. Det søker så gjennom alle korte forløp etter brudd på disse egenskapene:
1. et registrert dokument endrer aldri utfallet av seg selv,
2. rekkefølgen dokumentene registreres i, betyr ikke noe,
3. en innsigelse rammer bare det som bygger på varselet,
4. en part kan ikke endre det den andre har sagt,
5. et trukket krav kommer ikke tilbake uten totalentreprenøren,
6. summen har bare sammenfall uten forutsetninger,
7. partene kan alltid komme videre.

Hver kjøring av programmet skal være ferdig på om lag ett minutt.

Svaret, på norsk bokmål i Markdown, skal ha:
- hvert sted der du måtte velge fordi teksten ikke sa det, med punktnummer, alternativene og hva du valgte,
- bruddene, hvert med det korteste forløpet (datoer og beløp), punktene det gjelder, og om du mener bruddet kommer av teksten eller av ett av valgene dine,
- hva søket dekket (lengde, hendelsestyper, antall forløp) og ikke dekket,
- filnavnene og kommandoen som kjører det.
