<!--
  Skjemaet for ny sak i Varden (BF-05, #1414). Saken og påberopelsen sendes i én handling
  (KT-U11). Etter sendingen kommer TE til saken med kvitteringen (S1), og «Forkast utkast» fører til
  sakslisten uten melding (S2). Serveren avgjør siden med kontraktsteamet; skjemaet er TEs.
-->
<script lang="ts">
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import NySak from '#lib/components/varden/NySak.svelte';
  import Vardensak from '#lib/components/varden/Vardensak.svelte';
  import { type SendNySak, type VedleggForNySak } from '#lib/components/varden/nysak.ts';
  import {
    etterFeiletForsoek,
    fjernVentende,
    lagreVentende,
    lesVentende,
  } from '#lib/components/varden/ventende.ts';
  import {
    fjernUtkast,
    handlingensIder,
    lagreUtkast,
    lesUtkast,
  } from '#lib/components/varden/utkastet.ts';
  import {
    erUsikkertUtfall,
    hentSaksmerkingForNySak,
    lastOppVedleggForNySak,
    nyKommandoId,
    sendNySak,
    slettVedleggForNySak,
  } from '#lib/api/kjerne.ts';
  import { erKvittertBrevMangler, lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';

  const prosjektId = $derived(page.params.prosjektId ?? '');
  // Det ventende utkastet følger den innloggede (#1678).
  const brukerId = $derived(page.data.user?.id);
  // Brevteksten har saksnummeret (LV-U4), så ID-en er bestemt før sendingen. Saks-ID-en og
  // kommando-ID-en gjelder handlingen, også etter ny innlasting når utfallet var usikkert
  // (#418, #1526 punkt 1), og når skjemaet åpnes fra utkastet i en ny fane (#1508).
  const ventende = $derived(lesVentende(brukerId, prosjektId));
  const lagret = $derived(lesUtkast(brukerId, prosjektId));
  const { sakId, kommandoId } = $derived(
    handlingensIder(ventende, lagret, () => ({
      sakId: crypto.randomUUID(),
      kommandoId: nyKommandoId(),
    }))
  );
  const send: SendNySak = $derived(async (nySak) => {
    lagreVentende(brukerId, prosjektId, { sakId, kommandoId, forsok: nySak });
    try {
      const svar = await sendNySak(prosjektId, kommandoId)(nySak);
      fjernVentende(brukerId, prosjektId);
      fjernUtkast(brukerId, prosjektId);
      return svar;
    } catch (feil) {
      const utfall = erKvittertBrevMangler(feil)
        ? 'lagret'
        : erUsikkertUtfall(feil)
          ? 'usikkert'
          : 'avvist';
      etterFeiletForsoek(brukerId, prosjektId, { sakId, kommandoId, forsok: nySak }, utfall);
      if (utfall === 'lagret') fjernUtkast(brukerId, prosjektId);
      throw feil;
    }
  });
  const vedleggForNySak: VedleggForNySak = $derived({
    lastOpp: (fil) => lastOppVedleggForNySak(fil, prosjektId),
    slett: (vedleggId) => slettVedleggForNySak(vedleggId, prosjektId),
  });
  // Saken finnes ikke før sendingen, så den lastes ikke. Den gir skallet og siden.
  const kjernesak = $derived(lagKjernesak({ sakId, prosjektId, part: 'TE' }));
</script>

<svelte:head><title>Ny sak — Termino</title></svelte:head>

{#key prosjektId}
  <Vardensak
    {kjernesak}
    saksliste={resolve('/[prosjektId]', { prosjektId })}
    prosjekter={page.data.flereProsjekter ? resolve('/') : null}
    bruker={page.data.user}
  >
    {#snippet nySak(onpanel)}
      <NySak
        {onpanel}
        {sakId}
        {send}
        hentMerking={() => hentSaksmerkingForNySak(prosjektId)}
        {vedleggForNySak}
        utkast={ventende?.utkast ?? lagret?.utfylling ?? null}
        gjenoppta={ventende?.forsok ?? null}
        onsendt={(s) =>
          goto(resolve('/[prosjektId]/[sakId]', { prosjektId, sakId: s }), {
            state: { nySakSendt: true },
          })}
        onendret={(utfylling) =>
          lagreUtkast(brukerId, prosjektId, { sakId, kommandoId, utfylling })}
        onavbrutt={() => {
          fjernVentende(brukerId, prosjektId);
          fjernUtkast(brukerId, prosjektId);
          goto(resolve('/[prosjektId]', { prosjektId }));
        }}
      />
    {/snippet}
  </Vardensak>
{/key}
