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
  import type { SendNySak, Utfylling, VedleggForNySak } from '#lib/components/varden/nysak.ts';
  import { bliMensDetSendes } from '#lib/components/varden/sendingigang.svelte.ts';
  import { NYSAK, USENDT } from '#lib/components/varden/tekster/index.ts';
  import { tekstene } from '#lib/components/varden/usendt.ts';
  import { tomtPaaberopelsesskjema } from '#lib/components/varden/nysak.ts';
  import { nySakUtkast } from '#lib/components/varden/utkastet.ts';
  import {
    hentSaksmerkingForNySak,
    lastOppVedleggForNySak,
    nyKommandoId,
    sendNySak,
    slettVedleggForNySak,
  } from '#lib/api/kjerne.ts';
  import { kanVaereLagret, sendefrist } from '#lib/kjernesak/forsoek.ts';
  import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';

  const prosjektId = $derived(page.params.prosjektId ?? '');
  const brukerId = $derived(page.data.user?.id);
  // Brevteksten har saksnummeret (LV-U4), så ID-en er bestemt før sendingen. Saks-ID-en og
  // kommando-ID-en gjelder handlingen, også etter ny innlasting når utfallet var usikkert
  // (#418, #1526 punkt 1), og når skjemaet åpnes fra utkastet i en ny fane (#1508). Teksten, ID-ene og
  // forsøket leses derfor av det samme utkastet.
  const utkastet = $derived(nySakUtkast(brukerId, prosjektId));
  const lest = $derived(utkastet.les());
  const lagret = $derived(lest?.forstaatt ? lest.utkast : null);
  const { sakId, kommandoId } = $derived(
    lagret ?? { sakId: crypto.randomUUID(), kommandoId: nyKommandoId() }
  );
  /** Brevet er sendt uten at utfallet er kjent, så utkastet står med forsøket. */
  let sendt = $derived(!!lagret?.forsok);
  /** Utkastet er endret, sendt eller forkastet i en annen fane. */
  let foreldet = false;
  /** Skjemaet slik det står, også før forholdet er valgt og det lagres. */
  let skjema = $derived.by(() => {
    const s = $state(tomtPaaberopelsesskjema(lagret?.utfylling ?? {}));
    return s;
  });
  /** Teksten som ikke er lagret i utkastet fra den andre fanen, og hvorfor den ikke ble sendt. */
  let ulagret = $state.raw<{ hvorfor: string; utfylling: unknown } | null>(null);
  /** Skjemaet slik det sist ble endret. Det kan være endret etter at brevet ble laget. */
  let sist: Utfylling | null = null;
  let sender = $state(false);
  bliMensDetSendes(() => sender);
  const send: SendNySak = async (nySak) => {
    // Etter `await` kan ruta gjelde et annet prosjekt, så utkastet og ID-ene leses før.
    const her = utkastet;
    const uten = { sakId, kommandoId, utfylling: nySak.utkast };
    const gjentak = sendt;
    her.lagre({ ...uten, forsok: nySak });
    // Et brev som kan være lagret, kan alltid sendes uendret igjen.
    if (foreldet && !gjentak) throw new Error(USENDT.annenFane);
    sender = true;
    sendt = true;
    try {
      const svar = await sendefrist()(sendNySak(prosjektId, uten.kommandoId)(nySak));
      her.fjern();
      return svar;
    } catch (feil) {
      const usikkert = kanVaereLagret(feil, gjentak);
      sendt = usikkert;
      const utfylling = sist ?? uten.utfylling;
      if (!usikkert) her.lagre({ ...uten, utfylling });
      if (!usikkert && foreldet) {
        // Etter en ny lasting er det utkastet fra den andre fanen som gjelder.
        ulagret = {
          hvorfor: feil instanceof Error ? `${feil.message} ` : `${feil} `,
          utfylling,
        };
      }
      throw feil;
    } finally {
      sender = false;
    }
  };
  // Er påberopelsen endret, sendt eller forkastet i en annen fane, fortsetter parten fra sakslisten. En
  // sending herfra fullføres først, og tekst som ikke er lagret, står.
  $effect(() =>
    utkastet.foelg(() => {
      foreldet = true;
      if (sender) return;
      const utfylling = $state.snapshot(skjema);
      if (!utfylling.forhold && tekstene(utfylling).length) ulagret = { hvorfor: '', utfylling };
      else goto(resolve('/[prosjektId]', { prosjektId }));
    })
  );
  function forkast() {
    utkastet.fjern();
    goto(resolve('/[prosjektId]', { prosjektId }));
  }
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
      {#if ulagret}
        <Usendtutkast
          tittel={NYSAK.tittel}
          forklaring={ulagret.hvorfor + USENDT.annenFane}
          tekstene={tekstene(ulagret.utfylling)}
        />
      {:else if lest && !lest.forstaatt}
        <Usendtutkast
          tittel={NYSAK.tittel}
          forklaring={(lest.utkast.forsok ? `${NYSAK.usikkert.tittel}. ` : '') +
            USENDT.forklaring(USENDT.aarsak.skjemaet, USENDT.det.brev, false)}
          tekstene={tekstene(lest.utkast.utfylling)}
          onforkast={forkast}
        />
      {:else}
        <NySak
          {onpanel}
          {sakId}
          {send}
          hentMerking={() => hentSaksmerkingForNySak(prosjektId)}
          {vedleggForNySak}
          kandidater={page.data.kandidater ?? []}
          bind:skjema
          gjenoppta={lagret?.forsok ?? null}
          onsendt={(s) => {
            goto(resolve('/[prosjektId]/[sakId]', { prosjektId, sakId: s }), {
              state: { nySakSendt: true },
            });
          }}
          onendret={(utfylling) => {
            sist = utfylling;
            if (!sendt) utkastet.lagre({ sakId, kommandoId, utfylling });
          }}
          onavbrutt={forkast}
        />
      {/if}
    {/snippet}
  </Vardensak>
{/key}
