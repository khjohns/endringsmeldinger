<!--
  Skjemaet for endringsordren i Varden (BF-06, #3000). Byggherren utsteder endringsordren i en ny
  EO-sak (EO-U49 punkt 1), og kommer etter sendingen til EO-saken med kvitteringen. «Avbryt» fører
  til sakslisten. Serveren avgjør siden med kontraktsteamet og avviser totalentreprenøren.
-->
<script lang="ts">
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import Endringsordre from '#lib/components/varden/Endringsordre.svelte';
  import Usendtutkast from '#lib/components/varden/Usendtutkast.svelte';
  import Vardensak from '#lib/components/varden/Vardensak.svelte';
  import { fanen, sakskodeI } from '#lib/components/varden/saksliste.ts';
  import { hentSaksmerkingForNySak, nyKommandoId, utstedEndringsordre } from '#lib/api/kjerne.ts';
  import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
  import { lesSakIProsjektet } from '#lib/kjernesak/endringsordre.ts';
  import { kanVaereLagret, sendefrist } from '#lib/kjernesak/forsoek.ts';
  import type { SendEndringsordre } from '#lib/components/varden/endringsordre.ts';
  import { bliMensDetSendes } from '#lib/components/varden/sendingigang.svelte.ts';
  import { ENDRINGSORDREN, USENDT } from '#lib/components/varden/tekster/index.ts';
  import { tekstene } from '#lib/components/varden/usendt.ts';
  import {
    endringsordreforsoek,
    type LagretEndringsordre,
  } from '#lib/components/varden/utkastet.ts';
  import { createCaseListQuery } from '#lib/queries/caseList.ts';

  const prosjektId = $derived(page.params.prosjektId ?? '');
  const brukerId = $derived(page.data.user?.id);
  const forsoekene = $derived(endringsordreforsoek(brukerId, prosjektId));
  const lest = $derived(forsoekene.les());
  const gjenoppta = $derived(lest?.forstaatt ? lest.utkast : null);
  // Brevet har saksnummeret (LV-U4), så ID-ene er bestemt før sendingen, og et nytt forsøk etter
  // et usikkert utfall sender samme kommando-ID, også etter en ny lasting (#418, #3745).
  const sakId = $derived(gjenoppta?.id ?? crypto.randomUUID());
  const kommandoId = $derived(gjenoppta?.kommandoId ?? nyKommandoId());
  let sendt = $derived(!!gjenoppta);
  let sender = $state(false);
  bliMensDetSendes(() => sender);
  const send: SendEndringsordre = async (forsoek) => {
    const gjentak = sendt;
    // Et brev som kan være lagret, kan alltid sendes uendret igjen.
    if (!forsoekene.lagre(forsoek, kommandoId) && !gjentak) throw new Error(USENDT.annenFane);
    sender = sendt = true;
    try {
      const svar = await sendefrist()(utstedEndringsordre(prosjektId, kommandoId)(forsoek));
      forsoekene.fjern(sakId);
      return svar;
    } catch (feil) {
      sendt = kanVaereLagret(feil, gjentak);
      if (!sendt) forsoekene.fjern(sakId);
      throw feil;
    } finally {
      sender = false;
    }
  };
  function forkast(id: string) {
    forsoekene.fjern(id);
    goto(resolve('/[prosjektId]', { prosjektId }));
  }
  const query = createCaseListQuery(() => prosjektId);
  // KOE-sakene byggherren kan legge til. Kjernen prøver hver sak når brevet lages (EO-U49 punkt 7
  // og 8), så lista tar bare bort det den vet: sakene TE har avsluttet, og sakene som alt inngår
  // i en endringsordre.
  const kandidater = $derived(
    (query.data?.saker ?? [])
      .filter(
        (s) => fanen(s) === 'koe' && s.forstaatt && !s.avsluttet_av_te && !s.inngaar_i_endringsordre
      )
      .map((s) => ({ sakId: s.sak_id, tittel: s.sakstittel, sakskode: sakskodeI(s) }))
  );
  const kjernesak = $derived(lagKjernesak({ sakId, prosjektId, part: 'BH' }));
</script>

<svelte:head><title>Ny endringsordre – Termino</title></svelte:head>

{#key prosjektId}
  <Vardensak
    {kjernesak}
    saksliste={resolve('/[prosjektId]', { prosjektId })}
    prosjekter={page.data.flereProsjekter ? resolve('/') : null}
    bruker={page.data.user}
    sakslenke={(annen) => resolve('/[prosjektId]/[sakId]', { prosjektId, sakId: annen })}
  >
    {#snippet nySak(onpanel)}
      {#if lest && !lest.forstaatt}
        {@const { id, utkast } = lest}
        {@const u = (utkast as Partial<LagretEndringsordre>).forsoek?.skjemaet?.u}
        <Usendtutkast
          tittel={ENDRINGSORDREN.tittel}
          forklaring={`${ENDRINGSORDREN.usikkert.tittel}. ${USENDT.forklaring(USENDT.aarsak.skjemaet, USENDT.det.brev, false)}`}
          tekstene={tekstene(u)}
          onforkast={() => forkast(id)}
        />
      {:else}
        <Endringsordre
          {sakId}
          {kandidater}
          {send}
          gjenoppta={gjenoppta?.forsoek ?? null}
          hentMerking={() => hentSaksmerkingForNySak(prosjektId)}
          hentSak={(id) => lesSakIProsjektet(id, prosjektId)}
          onpanel={({ tittel }) =>
            onpanel({ tittel, forhold: null, kontraktsforkortelse: null, endringsordre: true })}
          onsendt={(s) =>
            goto(resolve('/[prosjektId]/[sakId]', { prosjektId, sakId: s }), {
              state: { endringsordreSendt: true },
            })}
          onavbrutt={() => forkast(sakId)}
          sakslenke={(koe, spor) =>
            `${resolve('/[prosjektId]/[sakId]', { prosjektId, sakId: koe })}?spor=${spor}`}
        />
      {/if}
    {/snippet}
  </Vardensak>
{/key}
