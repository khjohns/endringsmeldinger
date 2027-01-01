<!--
  Byggherrens forespørsel om antall dager etter punkt 33.6.2 (BF-47): hva forespørselen gjelder og
  begrunnelsen, med «Vis til» for byggherrens tidligere svar (VS-U181), i skallet for et skjema som
  blir et brev.
-->
<script lang="ts">
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { FRISTEN_I_BLANKETTEN } from '#lib/kjernesak/fristsvar.ts';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Brevskjema from './Brevskjema.svelte';
  import { iDagIOslo } from './dagen.svelte';
  import { svarEtter, svarISkjemaet } from './innsigelser';
  import { foresporselen, type Foresporselsvalg } from './kommandoer';
  import type { Mangel } from './mangler';
  import { sendeflyt } from './sendeflyt.svelte';
  import Skjematidslinje from './Skjematidslinje.svelte';
  import Svarhistorikk from './Svarhistorikk.svelte';
  import Tekstomraade from './Tekstomraade.svelte';
  import { FORESPORSELEN, haerdet, HODET, KRAVSKJEMA, TIDSLINJE } from './tekster';

  let {
    kjernesak,
    u,
    tittel,
    valg = $bindable(),
    onbrevkontroll,
    onforkast,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    tittel: string;
    valg: Foresporselsvalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    onforkast: () => void;
  } = $props();
  const uid = $props.id();
  const id = (felt: string) => `${uid}-${felt}`;

  // Svarene om varselet om forholdet og om fristen, som byggherren kan vise til (VS-U181).
  const svarene = $derived.by(() => {
    const alle = svarISkjemaet(u);
    return (['32.2', '33.4', '33.6.2', '33.6.1'] as const)
      .map((hjemmel) => ({ hjemmel, svar: svarEtter(alle, hjemmel) }))
      .filter((x) => x.svar.length);
  });

  const mangler = $derived<Mangel[]>(
    valg.hvaGjelder.trim()
      ? []
      : [{ felt: id('gjelder'), post: null, tekst: FORESPORSELEN.mangler }]
  );
  const flyt = sendeflyt(() => kjernesak, id('hindring'));
  let oppsummering = $state<HTMLElement | null>(null);

  function seBrevet() {
    const kommando = foresporselen(valg);
    return flyt.send({
      mangler: mangler.length ? () => oppsummering : null,
      kommando,
      kanIkkeLages: FORESPORSELEN.kanIkkeLages,
      tilBrevkontrollen: (brevet) =>
        onbrevkontroll({
          kommando,
          ...brevet,
          virkninger: [FORESPORSELEN.svar, haerdet(FRISTEN_I_BLANKETTEN.foerKravet)],
        }),
    });
  }

  function gaaTil(m: Mangel, e: MouseEvent) {
    e.preventDefault();
    document.getElementById(m.felt)?.focus();
  }
</script>

<Brevskjema
  id={id('emne')}
  {tittel}
  {kjernesak}
  {u}
  avsender="BH"
  spor={['frist']}
  oppfolging={{ linje: HODET.sporet(['frist'], null), brev: null }}
  {flyt}
  {mangler}
  manglerTittel={KRAVSKJEMA.mangler}
  ongaa={gaaTil}
  bind:oppsummering
  forkastTekst={FORESPORSELEN.forkastTekst}
  {onforkast}
  knapp={{ tekst: FORESPORSELEN.visBrev, onclick: seBrevet }}
>
  {#snippet tidslinje()}
    <Skjematidslinje
      {u}
      spor="frist"
      regler={kjernesak.regler}
      utfylt={[{ naar: iDagIOslo(), hva: TIDSLINJE.brevetSendes, kilde: KRAVSKJEMA.naarDuSender }]}
      aapen={false}
    />
  {/snippet}

  <div class="felter">
    <Tekstomraade
      id={id('gjelder')}
      etikett={FORESPORSELEN.gjelder}
      hjelp={haerdet(FRISTEN_I_BLANKETTEN.foerKravet)}
      vokser
      rader={3}
      paakrevd
      bind:verdi={valg.hvaGjelder}
      feil={flyt.forsoekt && mangler.length ? FORESPORSELEN.mangler : null}
    />
    {#each svarene as { hjemmel, svar } (hjemmel)}
      <Svarhistorikk
        id={id(`foer-${hjemmel}`)}
        tidligere={svar}
        felt={{
          id: id('begrunnelse'),
          tekst: valg.begrunnelse,
          skriv: (tekst) => (valg.begrunnelse = tekst),
        }}
        utenSpoersmaal
      />
    {/each}
    <Tekstomraade
      id={id('begrunnelse')}
      etikett={FORESPORSELEN.begrunnelse}
      hjelp={FORESPORSELEN.begrunnelseHjelp}
      vokser
      valgfri
      bind:verdi={valg.begrunnelse}
    />
  </div>
</Brevskjema>

<style>
  .felter {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-5);
    padding: var(--spacing-6) 0;
    border-bottom: var(--rule);
  }
</style>
