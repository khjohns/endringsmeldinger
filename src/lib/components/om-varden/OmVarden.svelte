<!--
  Forklaringene av hvordan løsningen virker, som ikke står ved feltene (OV-U81, #1443).
  Siden leses uten innlogging (#1452). Den spør bare etter sesjonen: uten sesjon lenker toppen til
  innloggingen, med returstien siden ble åpnet med (#2965, oppdragsgiver 15.12).
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import { getSession } from '#lib/api/auth.ts';
  import { ApiError } from '#lib/api/client.ts';
  import Solfarsymbol from '#lib/components/varden/Solfarsymbol.svelte';

  let utenSesjon = $state(false);
  const tilInnloggingen = $derived.by(() => {
    const retursti = page.url.searchParams.get('return_to');
    const innlogging = resolve('/login');
    return retursti && retursti !== '/'
      ? `${innlogging}?return_to=${encodeURIComponent(retursti)}`
      : innlogging;
  });

  onMount(() => {
    getSession().then(
      () => (utenSesjon = false),
      (feil) => (utenSesjon = feil instanceof ApiError && feil.status === 401)
    );
  });
</script>

<div class="tema-varden side">
  <header class="topp">
    <a class="merkenavn" href={resolve('/')}><Solfarsymbol storrelse={26} />Solfar</a>
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- stien er løst over -->
    {#if utenSesjon}<a class="innlogging" href={tilInnloggingen}>Til innloggingen</a>{/if}
  </header>

  <main class="ark" aria-labelledby="om-varden-tittel">
    <div class="hode">
      <h1 id="om-varden-tittel">Om Solfar</h1>
      <p class="ingress">
        I Solfar sender totalentreprenøren og byggherren varsler, krav og svar om endringer etter NS
        8407. Her står det løsningen gjør med det dere sender og legger til.
      </p>
    </div>

    <section aria-labelledby="om-innholdet">
      <h2 id="om-innholdet">Korrespondanse lagt til i saken</h2>
      <p>Løsningen vurderer ikke innholdet i dokumentene som legges til.</p>
      <p>
        Ved korrespondansen står det løsningen vet: typen, avsenderen, datoen, sendemåten, hvem som
        la den til og når, og kategorien.
      </p>
    </section>

    <section aria-labelledby="om-datoen">
      <h2 id="om-datoen">Datoen er den avsenderen oppgir</h2>
      <p>
        Et varsel, et krav eller et svar som er sendt på en annen måte, har datoen avsenderen
        oppgir. Har motparten lagt det til med en annen dato, står begge, med parten som oppga dem.
        Dagene mellom datoene regnes ut fra datoene partene har oppgitt i brevene.
      </p>
    </section>

    <section aria-labelledby="om-begrunnelsen">
      <h2 id="om-begrunnelsen">Begrunnelsen tolkes ikke</h2>
      <p>
        I et brev herfra regnes virkningen av svaret ut fra valgene parten gjør i skjemaet.
        Begrunnelsen står i brevet slik parten skrev den, og løsningen tolker den ikke. Det er hele
        brevet som er partens standpunkt.
      </p>
    </section>

    <section aria-labelledby="om-tallene">
      <h2 id="om-tallene">Tallene i sakslisten</h2>
      <p>
        Vederlaget er summen av de faste beløpene i kravene i sakene som ikke inngår i en sendt
        endringsordre. Kravposter etter regningsarbeid eller enhetspriser har ikke beløp. Krav med
        bare slike poster telles for seg. Trukne krav og saker som totalentreprenøren har avsluttet,
        er ikke med. Krav i flere saker kan gjelde samme kostnad.
      </p>
      <p>
        For fristforlengelse vises antall krav i sakene som ikke inngår i en sendt endringsordre.
        Dagene summeres ikke, fordi forlengelser i ulike saker kan gjelde samme periode.
      </p>
    </section>

    <p class="fot"><a href={resolve('/')}>Til Solfar</a></p>
  </main>
</div>

<style>
  .side {
    min-height: 100dvh;
    background: var(--canvas);
    color: var(--ink);
    font-family: var(--font-sans);
  }
  .topp {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    column-gap: var(--spacing-4);
    border-bottom: 1px solid var(--rule-color);
    background: var(--surface);
    padding: 0 var(--spacing-6);
  }
  .merkenavn {
    gap: var(--spacing-2);
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.025em;
    color: var(--brand);
    text-decoration: none;
  }
  .innlogging {
    font-size: 14px;
    color: var(--brand);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .innlogging:hover {
    text-decoration-thickness: 2px;
  }
  .merkenavn:hover {
    text-decoration: underline;
  }
  a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    border-radius: 2px;
  }
  .ark {
    max-width: var(--varden-ark);
    margin: var(--spacing-8) auto;
    padding: var(--spacing-8) var(--spacing-10);
    background: var(--surface);
    border: 1px solid var(--rule-color);
    border-top: 3px solid var(--ink);
    display: flex;
    flex-direction: column;
    gap: var(--spacing-8);
  }
  .hode {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
  }
  h1 {
    font-size: 24px;
    font-weight: 600;
    letter-spacing: var(--sperring-24);
  }
  .ingress {
    font-size: 16px;
    line-height: 1.6;
    color: var(--ink-2);
  }
  section {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
  }
  h2 {
    font-size: 20px;
    font-weight: 600;
    letter-spacing: var(--sperring-20);
  }
  p {
    font-size: 14px;
    line-height: 1.6;
    max-width: 65ch;
  }
  .fot {
    font-size: 14px;
    color: var(--ink-2);
  }
  .fot a {
    color: var(--ink);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  a:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  @media (max-width: 640px) {
    .ark {
      margin: 0;
      padding: var(--spacing-6) var(--spacing-4);
      border-left: 0;
      border-right: 0;
    }
  }
</style>
