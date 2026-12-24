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
  import Usendtutkast from '#lib/components/varden/Usendtutkast.svelte';
  import Vardensak from '#lib/components/varden/Vardensak.svelte';
  import { type SendNySak, type VedleggForNySak } from '#lib/components/varden/nysak.ts';
  import {
    etterFeiletForsoek,
    fjernVentende,
    lagreVentende,
    lesVentende,
  } from '#lib/components/varden/ventende.ts';
  import { bliMensDetSendes } from '#lib/components/varden/sendingigang.svelte.ts';
  import { NYSAK, USENDT } from '#lib/components/varden/tekster/index.ts';
  import { tekstene } from '#lib/components/varden/usendt.ts';
  import { handlingensIder, nySakUtkast } from '#lib/components/varden/utkastet.ts';
  import {
    hentSaksmerkingForNySak,
    lastOppVedleggForNySak,
    nyKommandoId,
    sendNySak,
    slettVedleggForNySak,
  } from '#lib/api/kjerne.ts';
  import { kanVaereLagret } from '#lib/kjernesak/forsoek.ts';
  import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';

  const prosjektId = $derived(page.params.prosjektId ?? '');
  // Det ventende utkastet følger den innloggede (#1678).
  const brukerId = $derived(page.data.user?.id);
  // Brevteksten har saksnummeret (LV-U4), så ID-en er bestemt før sendingen. Saks-ID-en og
  // kommando-ID-en gjelder handlingen, også etter ny innlasting når utfallet var usikkert
  // (#418, #1526 punkt 1), og når skjemaet åpnes fra utkastet i en ny fane (#1508).
  const ventende = $derived(lesVentende(brukerId, prosjektId));
  const utkastet = $derived(nySakUtkast(brukerId, prosjektId));
  const lagret = $derived(utkastet.les());
  const { sakId, kommandoId } = $derived(
    handlingensIder(ventende, lagret, () => ({
      sakId: crypto.randomUUID(),
      kommandoId: nyKommandoId(),
    }))
  );
  /** Utkastet er endret, sendt eller forkastet i en annen fane. */
  let foreldet = false;
  /** Påberopelsen som ble avvist etter at utkastet var endret i en annen fane. */
  let avvist = $state.raw<{ hvorfor: string; utfylling: unknown } | null>(null);
  let sender = $state(false);
  bliMensDetSendes(() => sender);
  const send: SendNySak = $derived(async (nySak) => {
    sender = true;
    const gjentak = !!lesVentende(brukerId, prosjektId)?.forsok;
    lagreVentende(brukerId, prosjektId, { sakId, kommandoId, forsok: nySak });
    try {
      const svar = await sendNySak(prosjektId, kommandoId)(nySak);
      fjernVentende(brukerId, prosjektId);
      utkastet.fjern();
      return svar;
    } catch (feil) {
      const utfall = kanVaereLagret(feil, gjentak) ? 'usikkert' : 'avvist';
      etterFeiletForsoek(brukerId, prosjektId, { sakId, kommandoId, forsok: nySak }, utfall);
      if (foreldet && utfall === 'avvist') {
        // Etter en ny lasting er det utkastet fra den andre fanen som gjelder.
        fjernVentende(brukerId, prosjektId);
        avvist = {
          hvorfor: feil instanceof Error ? feil.message : String(feil),
          utfylling: nySak.utkast,
        };
      }
      throw feil;
    } finally {
      sender = false;
    }
  });
  // Er påberopelsen endret, sendt eller forkastet i en annen fane, fortsetter parten fra sakslisten. Et
  // forsøk herfra med usikkert utfall står.
  $effect(() =>
    utkastet.foelg(() => {
      foreldet = true;
      if (!lesVentende(brukerId, prosjektId)?.forsok)
        goto(resolve('/[prosjektId]', { prosjektId }));
    })
  );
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
      {#if avvist}
        <Usendtutkast
          tittel={NYSAK.tittel}
          forklaring={`${avvist.hvorfor} ${USENDT.annenFane}`}
          tekstene={tekstene(avvist.utfylling)}
        />
      {:else}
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
          onendret={(utfylling) => utkastet.lagre({ sakId, kommandoId, utfylling })}
          onavbrutt={() => {
            fjernVentende(brukerId, prosjektId);
            utkastet.fjern();
            goto(resolve('/[prosjektId]', { prosjektId }));
          }}
        />
      {/if}
    {/snippet}
  </Vardensak>
{/key}
