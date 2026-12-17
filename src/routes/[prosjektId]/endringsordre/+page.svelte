<!--
  Skjemaet for endringsordren i Varden (BF-06, #3000). Byggherren utsteder endringsordren i en ny
  EO-sak (EO-U39 punkt 1), og kommer etter sendingen til EO-saken med kvitteringen. «Avbryt» fører
  til sakslisten. Serveren avgjør siden med kontraktsteamet og avviser totalentreprenøren.
-->
<script lang="ts">
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { sakensKode } from '#kjerne/format/brevet.ts';
  import Endringsordre from '#lib/components/varden/Endringsordre.svelte';
  import Vardensak from '#lib/components/varden/Vardensak.svelte';
  import { sakensNavn } from '#lib/components/varden/endringsordre.ts';
  import { fanen } from '#lib/components/varden/saksliste.ts';
  import { hentSaksmerkingForNySak, nyKommandoId, utstedEndringsordre } from '#lib/api/kjerne.ts';
  import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
  import { lesSakIProsjektet } from '#lib/kjernesak/andresaker.ts';
  import { createCaseListQuery } from '#lib/queries/caseList.ts';

  const prosjektId = $derived(page.params.prosjektId ?? '');
  // Brevet har saksnummeret (LV-U4), så ID-ene er bestemt før sendingen, og et nytt forsøk etter
  // et usikkert utfall sender samme kommando-ID (#418).
  const sakId = crypto.randomUUID();
  const kommandoId = nyKommandoId();
  const query = createCaseListQuery(() => prosjektId);
  // KOE-sakene byggherren kan legge til. Kjernen prøver hver sak når brevet lages (EO-U39 punkt 7
  // og 8), så lista tar bare bort det den vet: sakene TE har avsluttet.
  const kandidater = $derived(
    (query.data?.saker ?? [])
      .filter((s) => fanen(s) === 'koe' && s.forstaatt && !s.avsluttet_av_te)
      .map((s) => ({
        sakId: s.sak_id,
        tittel: s.sakstittel,
        sakskode:
          s.kode !== null && s.loepenummer !== null
            ? { kode: s.kode, loepenummer: s.loepenummer }
            : null,
      }))
  );
  const kjernesak = $derived(lagKjernesak({ sakId, prosjektId, part: 'BH' }));
</script>

<svelte:head><title>Ny endringsordre — Solfar</title></svelte:head>

{#key prosjektId}
  <Vardensak
    {kjernesak}
    saksliste={resolve('/[prosjektId]', { prosjektId })}
    prosjekter={page.data.flereProsjekter ? resolve('/') : null}
    bruker={page.data.user}
    sakslenke={(annen) => resolve('/[prosjektId]/[sakId]', { prosjektId, sakId: annen })}
  >
    {#snippet nySak(onpanel)}
      <Endringsordre
        {sakId}
        {kandidater}
        send={utstedEndringsordre(prosjektId, kommandoId)}
        hentMerking={() => hentSaksmerkingForNySak(prosjektId)}
        hentSak={(id) => lesSakIProsjektet(id, prosjektId)}
        onpanel={({ tittel, sakene }) =>
          onpanel({
            tittel,
            forhold: null,
            kontraktsforkortelse: null,
            omfatter: sakene.map((s) => ({
              sakId: s.sakId,
              kode: s.sakskode ? sakensKode(s.sakskode) : null,
              tittel: s.tittel ?? sakensNavn(s),
            })),
          })}
        onsendt={(s) =>
          goto(resolve('/[prosjektId]/[sakId]', { prosjektId, sakId: s }), {
            state: { endringsordreSendt: true },
          })}
        onavbrutt={() => goto(resolve('/[prosjektId]', { prosjektId }))}
      />
    {/snippet}
  </Vardensak>
{/key}
