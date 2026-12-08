# Sparring

Del av [gemini-skillen](SKILL.md). Leses før en sparring med Argon.


En subagent fra Claude deler Claudes antakelser, og en fork arver i tillegg det økta tror.
Gemini 4 Argon er en annen modellfamilie og har andre blindsoner.

1. **Argon svarer før den ser Claudes konklusjon.** Bestillingen har spørsmålet, alternativene,
   de relevante filene og vedtakene som binder. Den har ikke Claudes anbefaling, så svaret ikke
   forankres i den. Kjør med `--json-schema`: anbefaling, antakelser, risiko og hva som må
   undersøkes. `--mode plan` avviser `git grep`, så sparringen kjøres som en kartlegging: i en
   egen klon, med `--mode accept-edits`, en liste over lesekommandoer som `command(git)`, og
   `git status` etterpå (se «Kartlegging og review uten skriving»). Bestillingen ber om ett JSON-objekt, høyst fem punkter i runde 1 og en grense for antall ord. Stiene står som i «Bestillingen». Er svaret over grensen, går det tilbake i samme samtale med «Kort ned til <n> ord.», og den kortede versjonen postes (#2337). Gjelder spørsmålet visningen, tas designnotatene og `.interface-design/system.md` med blant filene (#2256).
2. **Deretter skal Argon kritisere Claudes vurdering**, i samme samtale med `--conversation`. Runden er fast, ikke valgfri. Argon bes følge en anbefaling om å avvise noe helt til der kjernen leser feltet.
   Hurtigbufferen treffer innenfor én samtale, men ikke mellom samtaler: en ny samtale betaler
   hele prefikset ved første kall (målt 24.11, #2274). Fortsett derfor i samme samtale innenfor
   et oppdrag, og start en ny samtale per oppdrag.
3. **Claude kontrollerer det de er uenige om**, mot koden og katalogen etter
   resonneringsreglene i `CLAUDE.md`. Det som står igjen, legges fram for oppdragsgiver som
   alternativer, med hvem som mente hva.

Svaret postes av verktøyøkta som kommentar i issuet sparringen gjelder, etter
[verktøyøkt-skillen, «Svaret»](../verktoyokt/SKILL.md#svaret).

Argon avgjør ingenting. Juridiske spørsmål kan få samme sparring før de legges fram, men
legges fram slik [vedtaksskillen](../vedtak/SKILL.md) sier.
