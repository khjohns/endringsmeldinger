<!--
  Panelet ved siden av brevet der saksbehandleren legger fram svaret til godkjenning (U-15 i BF-56,
  GFK-U34): fullmakten brevet krever, valget av godkjenner, kommentaren og stillingen. Brukes av
  `Brevkontroll` i stedet for sendepanelet.
-->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { ApiError, teamhindring } from '#lib/api/client.ts';
  import {
    feilkoden,
    type Framlegging,
    type Framleggingsgrunnlag,
    type Sakspakke,
  } from '#lib/api/godkjenning.ts';
  import { erUsikkertUtfall, nyKommandoId } from '#lib/api/kjerne.ts';
  import Knapp from '#lib/components/varden/Knapp.svelte';
  import Lastefeil from '#lib/components/varden/Lastefeil.svelte';
  import Linjefelt from '#lib/components/varden/Linjefelt.svelte';
  import Melding from '#lib/components/varden/Melding.svelte';
  import Tekstomraade from '#lib/components/varden/Tekstomraade.svelte';
  import Valg from '#lib/components/varden/Valg.svelte';
  import { fokuser, iGruppen } from '#lib/components/varden/mangler.ts';
  import { svarvirkninger } from '#lib/components/varden/svarvirkninger.ts';
  import { GODKJENNINGEN as T, SAKEN } from '#lib/components/varden/tekster/index.ts';
  import {
    tekstenKanVaereUtdatert,
    type Kjernesakkontekst,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import Fullmaktsdel from './Fullmaktsdel.svelte';
  import { fullmaktsvisning } from './fullmakten.ts';
  import { venterISammeSpor } from './pakkene.ts';
  import type { Saksgodkjenning } from './saksgodkjenning.svelte.ts';

  let {
    kjernesak,
    godkjenning,
    kommando,
    versjon,
    forrige,
    godkjennernavn = $bindable(null),
    stilling = $bindable(''),
    onleggerfram,
    onlagtfram,
    onendret,
    ontilsaken,
  }: {
    kjernesak: Kjernesakkontekst;
    godkjenning: Saksgodkjenning;
    /** Med brevet saksbehandleren ser (LV-U2). */
    kommando: Record<string, unknown>;
    /** Versjonen av saken brevet ble laget mot. */
    versjon: number | null;
    /** Forrige gang et svar på det samme ble lagt fram. */
    forrige: Sakspakke | null;
    /** Navnet på den som er valgt, til brevet. */
    godkjennernavn?: string | null;
    stilling?: string;
    /** Før pakken med ID-en sendes. Den kan bli lagret uten at svaret kommer fram. */
    onleggerfram: (pakkeId: string) => void;
    onlagtfram: (godkjenner: string) => void;
    /** Saken er lastet på nytt fordi den eller brevet er endret. */
    onendret: () => void;
    ontilsaken: () => void;
  } = $props();
  const uid = $props.id();

  let grunnlag = $state.raw<Framleggingsgrunnlag | null>(null);
  let lastefeil = $state<unknown>(null);
  let valgt = $state<string | null>(null);
  let kommentar = $state('');
  let forsoekt = $state(false);
  /** Den som var valgt, er ikke lenger med i teamet. */
  let borte = $state(false);
  let sender = $state(false);
  let feil = $state.raw<{ tittel: string; tekst: string } | null>(null);
  let overskrift = $state<HTMLElement | null>(null);

  const retur = $derived(forrige?.handling?.handling === 'returnert' ? forrige.handling : null);
  const godkjennere = $derived(grunnlag?.godkjennere ?? []);
  const visning = $derived(
    grunnlag &&
      fullmaktsvisning(
        grunnlag.verdi,
        kommando,
        (id) => kjernesak.kontraktsfrister?.find((f) => f.fristId === id)?.navn ?? null,
        'saksbehandleren'
      )
  );
  const virkninger = $derived(svarvirkninger(kjernesak, kommando));
  const venter = $derived(venterISammeSpor(godkjenning.pakker ?? [], kommando));
  const godkjennerfeil = $derived(
    valgt ? null : borte ? T.ikkeITeam : forsoekt ? T.velgGodkjenner : null
  );
  $effect.pre(() => {
    const g = godkjennere.find(({ id }) => id === valgt);
    godkjennernavn = g?.navn ?? null;
  });

  let hentinger = 0;
  async function hentGrunnlaget() {
    if (versjon === null) return;
    if (kjernesak.versjon !== versjon) return onendret();
    const nr = ++hentinger;
    lastefeil = null;
    try {
      const svar = await godkjenning.grunnlaget({ expected_version: versjon, kommando });
      if (nr !== hentinger) return;
      const foerste = grunnlag === null;
      grunnlag = svar;
      if (foerste) {
        stilling ||= svar.stilling ?? '';
        const samme = svar.godkjennere.filter((g) => g.navn === forrige?.godkjenner);
        if (retur?.grunn !== 'fullmakt' && samme.length === 1) valgt = samme[0]!.id;
      } else if (!svar.godkjennere.some((g) => g.id === valgt)) valgt = null;
    } catch (e) {
      if (nr !== hentinger) return;
      if (erEndret(e)) await lastPaaNytt();
      if (nr === hentinger) lastefeil = e;
    }
  }
  const innholdet = $derived(JSON.stringify([kjernesak.versjon, kommando]));
  $effect(() => {
    void innholdet;
    untrack(() => void hentGrunnlaget());
  });
  onMount(() => overskrift?.focus());

  const erEndret = (e: unknown) =>
    feilkoden(e) === 'VERSJONSKONFLIKT' || tekstenKanVaereUtdatert(e);
  async function lastPaaNytt() {
    if (await kjernesak.last()) onendret();
  }

  /** Forsøket som kan være lagret. Det samme innholdet sendes med den samme ID-en. */
  let forsoek: { id: string; innhold: string } | null = null;

  async function leggFram() {
    if (sender || !grunnlag) return;
    if (kjernesak.versjon !== versjon) return onendret();
    forsoekt = true;
    const godkjenner = godkjennere.find((g) => g.id === valgt);
    if (!godkjenner) return fokuser(() => iGruppen(document.getElementById(`${uid}-godkjenner`)));
    const kropp: Omit<Framlegging, 'kommando_id'> = {
      expected_version: versjon!,
      kommando,
      godkjenner_id: godkjenner.id,
      kommentar: kommentar.trim() || null,
      stilling: stilling.trim() || null,
    };
    const innhold = JSON.stringify(kropp);
    if (forsoek?.innhold !== innhold) forsoek = { id: nyKommandoId(), innhold };
    const { id } = forsoek;
    sender = true;
    feil = null;
    borte = false;
    onleggerfram(id);
    try {
      await godkjenning.leggFram({ ...kropp, kommando_id: id });
      await godkjenning.hent();
      onlagtfram(godkjenner.navn);
    } catch (e) {
      await etterAvvisningen(e, id, godkjenner.navn);
    } finally {
      sender = false;
    }
  }

  async function etterAvvisningen(e: unknown, id: string, navn: string) {
    if (erUsikkertUtfall(e)) {
      if ((await godkjenning.hent()) && godkjenning.pakker?.some((p) => p.pakke_id === id))
        return onlagtfram(navn);
      feil = { tittel: T.framleggingUkjent, tekst: T.framleggingUkjentMaa };
      return;
    }
    forsoek = null;
    if (erEndret(e)) {
      feil = { tittel: T.ikkeLagtFram, tekst: T.ikkeLagtFramEndret };
      return lastPaaNytt();
    }
    switch (feilkoden(e)) {
      case 'GODKJENNER_IKKE_I_TEAM':
        valgt = null;
        borte = true;
        await hentGrunnlaget();
        return fokuser(() => iGruppen(document.getElementById(`${uid}-godkjenner`)));
      case 'SVAR_VENTER_ALT':
        // Kortet over knappen sier hvem brevet venter på.
        if ((await godkjenning.hent()) && venter) return;
        break;
    }
    feil = {
      tittel: T.ikkeLagtFram,
      tekst:
        teamhindring(e) ?? (e instanceof ApiError ? e.message : null) ?? SAKEN.lastefeilBeklager,
    };
  }
</script>

<section class="panel" aria-labelledby={`${uid}-tittel`}>
  <h2 id={`${uid}-tittel`} class="visually-hidden" tabindex="-1" bind:this={overskrift}>
    {T.leggFramBrevet}
  </h2>
  <div class="foerst">
    {#if retur?.kommentar && forrige}
      <div class="del">
        <h3>{T.returnertFra(retur.av)}</h3>
        <blockquote>{T.sitat(retur.kommentar)}</blockquote>
      </div>
    {/if}
    {#if lastefeil}
      <div class="del">
        <Lastefeil
          tittel={T.grunnlagetFeilet}
          forklaring={teamhindring(lastefeil) ??
            (lastefeil instanceof ApiError ? lastefeil.message : SAKEN.lastefeilBeklager)}
          onproevIgjen={hentGrunnlaget}
        />
      </div>
    {:else if !grunnlag || !visning}
      <p class="del dempet" role="status">{T.regnerUt}</p>
    {:else}
      <div class="del"><Fullmaktsdel {visning} nivaa={3} /></div>
    {/if}
  </div>
  {#if grunnlag && !lastefeil}
    <div class="resten">
      <div class="del felter">
        {#if godkjennere.length}
          <div id={`${uid}-godkjenner`}>
            <Valg
              navn={`${uid}-godkjenner-valg`}
              spoersmaal={T.godkjenner}
              hjelp={T.godkjennerHjelp}
              stablet
              bind:verdi={valgt}
              valg={godkjennere.map((g) => ({
                verdi: g.id,
                tekst: g.navn,
                ...(retur?.grunn === 'fullmakt' && g.navn === retur.av
                  ? { forklaring: T.svarteUtenFullmakt }
                  : {}),
              }))}
              feil={godkjennerfeil}
            />
          </div>
          <Tekstomraade
            id={`${uid}-kommentar`}
            etikett={T.kommentarTilGodkjenneren}
            rader={4}
            valgfri
            bind:verdi={kommentar}
          />
          <Linjefelt
            id={`${uid}-stilling`}
            etikett={T.stilling}
            hjelp={T.stillingHjelp}
            bredde="tekst"
            valgfri
            bind:verdi={stilling}
          />
        {:else}
          <Melding art="info" ikon>
            <strong>{T.ingenGodkjennere}</strong>
            <p>{T.ingenGodkjennereGrunn}</p>
            <p>{T.ingenGodkjennereMaa}</p>
          </Melding>
        {/if}
      </div>
      {#if godkjennere.length}
        <div class="del">
          <h3>{T.naarDuLeggerFram}</h3>
          <div class="virkninger">
            {#each T.virkningerAvFramleggingen as v, i (i)}<p>{v}</p>{/each}
          </div>
        </div>
        {#if virkninger.length}
          <div class="del">
            <h3>{T.naarBrevetErSendt}</h3>
            <div class="virkninger">
              {#each virkninger as v, i (i)}<p>{v}</p>{/each}
            </div>
          </div>
        {/if}
        <div class="del handling">
          {#if venter && !sender}
            <Melding art="info" ikon>
              <strong>{T.etBrevVenter(venter.godkjenner)}</strong>
              <p>{T.etBrevVenterMaa}</p>
            </Melding>
            <Knapp onclick={ontilsaken}>{T.seBrevetSomVenter}</Knapp>
          {:else}
            <Knapp variant="primaer" opptatt={sender} onclick={leggFram}
              >{sender ? T.leggerFram : T.leggFram}</Knapp
            >
            {#if feil && !sender}
              <Melding art="feil"
                ><strong>{feil.tittel}</strong>
                <p>{feil.tekst}</p></Melding
              >
            {/if}
          {/if}
        </div>
      {/if}
    </div>
  {/if}
</section>

<style>
  .panel {
    min-width: 0;
    background: var(--surface);
    border: var(--rule);
    border-radius: var(--r-kort);
  }
  .del {
    padding: var(--spacing-5);
  }
  .resten,
  .del + .del {
    border-top: var(--rule);
  }
  .felter {
    display: grid;
    gap: var(--spacing-5);
  }
  .handling {
    display: grid;
    gap: var(--spacing-3);
  }
  h3 {
    margin-bottom: var(--spacing-2);
    font-size: 16px;
    font-weight: 600;
  }
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
  }
  blockquote {
    color: var(--ink-2);
    font-size: 14px;
    overflow-wrap: anywhere;
    white-space: pre-line;
  }
  .virkninger {
    display: grid;
    gap: var(--spacing-2);
    padding: var(--spacing-3);
    background: var(--surface-inset);
    color: var(--ink-2);
    font-size: 14px;
  }
  /* Når kolonnene står under hverandre, står returen og fullmakten over arket (U-33). */
  @media (max-width: 1180px) {
    .panel {
      display: contents;
    }
    .foerst,
    .resten {
      min-width: 0;
      background: var(--surface);
      border: var(--rule);
      border-radius: var(--r-kort);
    }
    .foerst {
      order: -1;
    }
  }
</style>
