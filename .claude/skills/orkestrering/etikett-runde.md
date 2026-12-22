# Runden for en etikett

Del av [orkestreringsskillen](SKILL.md). Leses når oppdragsgiver ber om en etikett, for eksempel «ta review-oppfølging».

Runden velges slik:

1. Ta bort issues med en `venter`-etikett ([GitHub-skillen](../github/SKILL.md#etikettene))
   og issues som #1065 eller AF-06 holder igjen. Ett spørsmål om et avvik er greit; flere
   hører til en egen runde.
2. Feil som stopper appen eller gir gale data, går foran opprydding.
3. Grupper etter filoverlapp. Det som ikke får plass, venter til neste runde; si
   hvilke issues og hvorfor. Punktene i et samleissue `review-oppfølging` grupperes
   likt og føres etter stoppregelen for funn i leveranseskillen.
