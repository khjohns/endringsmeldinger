<!--
  Skjemaet for endringsordren (BF-06, skissen `endringsordre-v12.html`, #3000): byggherren legger
  til hele KOE-saker (EO-U49 punkt 5), beskriver endringen (punkt 20)
  og kontrollerer brevet før det sendes. EO-saken finnes først når endringsordren er
  sendt, så skjemaet sender gjennom grensen `send`. Byggherren gir postene om vederlag og frist og
  velger for hvert krav uten post om det inngår i en post eller avslås (EO-U49 punkt 21–23, 69 og
  70). Godkjenningen kommer med #818, så brevet sendes direkte.
-->
<script lang="ts">
  import type { Saksmerking } from '#lib/kjernesak/brevtekst.ts';
  import {
    bestridtEndringsordre,
    endretStandpunkt,
    endringsordreMotNySak,
    endringsordrensHode,
    kraveneIKoeSaken,
    kroner,
    spoerOmPaalegget,
    type SakIProsjektet,
  } from '#lib/kjernesak/endringsordre.ts';
  import { PROGRAMFEIL } from '#lib/kjernesak/kontekst.svelte.ts';
  import { Nysaksending } from './nysaksending.svelte';
  import { tick, untrack } from 'svelte';
  import { Plus } from 'lucide-svelte';
  import Arbeidsflate from './Arbeidsflate.svelte';
  import Endringsordreposter from './Endringsordreposter.svelte';
  import Brevkontroll, { detSomKontrolleres, kontrollbrev } from './Brevkontroll.svelte';
  import Forkastutkast from './Forkastutkast.svelte';
  import Kravpunkter from './Kravpunkter.svelte';
  import Knapp from './Knapp.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Manglene from './Manglene.svelte';
  import Melding from './Melding.svelte';
  import Panelramme from './Panelramme.svelte';
  import Skjemafot from './Skjemafot.svelte';
  import Skjemasteg from './Skjemasteg.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Tekstomraade from './Tekstomraade.svelte';
  import Utkastkort from './Utkastkort.svelte';
  import Valg from './Valg.svelte';
  import { fokuser, fraLista, type Mangel } from './mangler';
  import { SMAL, medietreff } from './medie.svelte';
  import type { Kontrollbrev } from './nysak';
  import {
    alleKravene,
    bestridteEndringsordrer,
    kommandoen,
    kravnavn,
    kravomtale,
    medSaken,
    omfattet,
    postfeil,
    postnummer,
    postverdi,
    sakensNavn,
    sumFasteBeloep,
    utenSaken,
    utenValg,
    idFor,
    versjonene,
    virkningene,
    type Brevgrunnlag,
    type Skjemaet,
    kraveneI,
    type EoUtfylling,
    type Kandidat,
    type KoeISkjemaet,
    type Postvalg,
    type SendEndringsordre,
    type Utstedelsesforsoek,
    foersteFeltUnder,
  } from './endringsordre';
  import { ENDRINGSORDREN, SAKSLISTE, USENDT } from './tekster';

  let {
    sakId,
    send,
    hentMerking,
    kandidater,
    hentSak,
    gjenoppta = null,
    onsendt,
    onavbrutt,
    onpanel,
    sakslenke,
  }: {
    /** ID-en EO-saken får, bestemt før sendingen, fordi brevet har saksnummeret (LV-U4). */
    sakId: string;
    send: SendEndringsordre;
    /** Nummeret EO-saken vil få og kontraktsforkortelsen (LV-U46). */
    hentMerking: () => Promise<Saksmerking>;
    /** KOE-sakene i prosjektet byggherren kan legge til, i rekkefølgen i sakslisten. */
    kandidater: readonly Kandidat[];
    /** Saken med journalen og versjonen, lest når byggherren legger den til. */
    hentSak: (sakId: string) => Promise<SakIProsjektet>;
    /** Et forsøk med usikkert utfall fra før siden ble lastet på nytt. */
    gjenoppta?: Utstedelsesforsoek | null;
    onsendt: (sakId: string) => void;
    onavbrutt: () => void;
    /** Tittelen, til panelet til venstre. */
    onpanel?: (p: { tittel: string }) => void;
    /** Lenken til en KOE-sak med sporet åpent (`sakslenke` i `Endringsordreposter`). */
    sakslenke?: (sakId: string, spor: 'vederlag' | 'frist') => string;
  } = $props();
  const uid = $props.id();
  const id = (felt: string) => `${uid}-${felt}`;

  const startforsoek = untrack(() => gjenoppta);
  const start = startforsoek?.skjemaet;
  let u = $state<EoUtfylling>(start?.u ?? { tittel: '', paaleggerEndring: null, beskrivelse: '' });
  let sakene = $state<KoeISkjemaet[]>(start?.sakene ?? []);
  let valg = $state<Postvalg>(start?.valg ?? { poster: [], avslag: [] });
  let aapenVederlag = $state<string | null>(null);
  let aapenFrist = $state<string | null>(null);
  let henter = $state<string[]>([]);
  let hentefeil = $state<string | null>(null);
  let velgerAapen = $state(false);
  let feil = $state<Record<string, string>>({});
  let oppsummering = $state<HTMLElement | null>(null);
  let merking = $state<Saksmerking | null>(null);
  /** Alt brevkontrollen viser og sender, laget samtidig, også om skjemaet endres mens nummeret hentes. */
  let kontroll = $state.raw<{ brevet: Kontrollbrev; grunnlag: Brevgrunnlag } | null>(
    startforsoek && { brevet: startforsoek.kontrollertBrev, grunnlag: startforsoek.grunnlag }
  );
  const smal = medietreff(SMAL);

  untrack(() => hentMerking()).then(
    (m) => (merking = m),
    (e) => console.error(e)
  );

  const ledige = $derived(
    kandidater.filter((k) => !sakene.some((s) => s.sakId === k.sakId) && !henter.includes(k.sakId))
  );
  const hode = $derived(
    merking ? endringsordrensHode(merking) : { tittel: ENDRINGSORDREN.tittel, nummer: 1 }
  );
  $effect(() => onpanel?.({ tittel: u.tittel }));

  /** Sakene der endringsordren er byggherrens nye svar på forholdet (EO-U80, EO-U86). */
  const nyeSvar = $derived(
    sakene.flatMap((s) => {
      const endret = endretStandpunkt(s.journal);
      return endret
        ? [{ sakId: s.sakId, tekst: ENDRINGSORDREN.nyttSvar(sakensNavn(s), endret) }]
        : [];
    })
  );

  const spoerres = $derived(spoerOmPaalegget(sakene));
  const utenPaalegg = $derived(spoerres && u.paaleggerEndring === false);
  const endringstittel = $derived(
    utenPaalegg ? ENDRINGSORDREN.utenPaalegg : ENDRINGSORDREN.endringen
  );
  const endringshjemmel = $derived(utenPaalegg ? undefined : ['31.3']);

  /** Sporet trenger et svar: et krav uten valg, eller en post som ikke er fylt ut (punkt 69). */
  const trengerSvar = (spor: 'vederlag' | 'frist') =>
    utenValg(sakene, valg).some((k) => k.spor === spor) ||
    valg.poster.some((p) => p.spor === spor && postfeil(p, sakene, postnummer(valg, p)) !== null);

  // Streken står ved det første punktet som trenger et svar, i skjemaet og i panelet (system.md).
  const venter = $derived(
    !u.tittel.trim()
      ? 'sakene'
      : !u.beskrivelse.trim() || (spoerres && u.paaleggerEndring === null)
        ? 'endringen'
        : trengerSvar('vederlag')
          ? 'vederlaget'
          : trengerSvar('frist')
            ? 'fristen'
            : null
  );

  /** Linjene for sporet i panelet: hver post og hvert krav uten post eller med avslag. */
  function panellinjer(spor: 'vederlag' | 'frist') {
    const poster = valg.poster
      .filter((p) => p.spor === spor)
      .map((p) => {
        const kravene = kraveneI(p, sakene);
        return {
          noekkel: `post:${p.id}`,
          anker: id(`${spor}-endre-${p.id}`),
          betegnelse: postnummer(valg, p),
          beskrivelse:
            kravene.length === 1
              ? kravnavn(kravene[0], sakene)
              : ENDRINGSORDREN.samlet(kravene.length),
          verdi: postverdi(p, sakene)
            .map(([v]) => v)
            .join(', '),
          trukket: false,
        };
      });
    const resten = alleKravene(sakene)
      .filter((k) => k.spor === spor && !valg.poster.some((p) => p.kravene.includes(k.noekkel)))
      .map((k) => ({
        noekkel: `krav:${k.noekkel}`,
        anker: id(`${spor}-svar-${idFor(k.noekkel)}`),
        betegnelse: '',
        beskrivelse: kravnavn(k, sakene),
        verdi: valg.avslag.includes(k.noekkel) ? ENDRINGSORDREN.avslaas : ENDRINGSORDREN.ingenPost,
        trukket: false,
      }));
    return [...poster, ...resten];
  }
  const sum = $derived(sumFasteBeloep(valg));

  // Panelet viser punktene i brevet i brevets rekkefølge (U-23 i BF-06).
  const punktene = $derived([
    {
      id: id('endringen'),
      tittel: endringstittel,
      hjemmel: endringshjemmel,
      status: u.beskrivelse.trim() ? ENDRINGSORDREN.beskrevet : ENDRINGSORDREN.ikkeBeskrevet,
    },
    ...(sakene.length
      ? [
          {
            id: id('vederlaget'),
            tittel: ENDRINGSORDREN.vederlaget,
            hjemmel: ['34'],
            status: sum === null ? [] : [`${ENDRINGSORDREN.sumFasteBeloep} ${kroner(sum)}`],
            poster: panellinjer('vederlag'),
          },
          {
            id: id('fristen'),
            tittel: ENDRINGSORDREN.fristen,
            hjemmel: ['33'],
            status: [],
            poster: panellinjer('frist'),
          },
        ]
      : []),
  ]);

  /** Panelet åpner posten eller kravet i skjemaet (`onpost` i `Kravpunkter`). */
  function aapneFraPanelet(noekkel: string, e: MouseEvent) {
    e.preventDefault();
    const [hva, ref] = [
      noekkel.slice(0, noekkel.indexOf(':')),
      noekkel.slice(noekkel.indexOf(':') + 1),
    ];
    const spor =
      hva === 'post'
        ? valg.poster.find((p) => p.id === ref)?.spor
        : alleKravene(sakene).find((k) => k.noekkel === ref)?.spor;
    if (spor === 'vederlag') aapenVederlag = noekkel;
    if (spor === 'frist') aapenFrist = noekkel;
    void tick().then(() =>
      foersteFeltUnder(
        id(`${spor}-${hva === 'post' ? `post-${ref}` : `krav-${idFor(ref)}`}-tittel`)
      )?.focus()
    );
  }

  // Fokus står på velgeren når den åpnes, og på «Legg til sak» når den lukkes (uu-sjekk).
  async function velger(aapen: boolean) {
    velgerAapen = aapen;
    await tick();
    document
      .getElementById(aapen ? id('velger') : id('leggtil'))
      ?.querySelector<HTMLElement>('button')
      ?.focus();
  }

  async function leggTil(k: Kandidat) {
    void velger(false);
    hentefeil = null;
    henter = [...henter, k.sakId];
    try {
      const lest = await hentSak(k.sakId);
      // Saken omtalt inne i en setning, som kjernen gjør det i avvisningene.
      const kravene = kraveneIKoeSaken(lest.sakId, lest.journal, `sak ${sakensNavn(lest)}`);
      if (!Array.isArray(kravene)) {
        hentefeil = kravene.melding;
        return;
      }
      const eo = bestridtEndringsordre(lest.journal);
      const sak = { ...lest, kravene, ...(eo ? { bestrider: await hentSak(eo) } : {}) };
      sakene = [...sakene, sak];
      glemSvaretOmPaalegget();
      valg = medSaken(valg, sak, () => crypto.randomUUID());
      delete feil.sakene;
    } catch (e) {
      console.error(e);
      hentefeil = ENDRINGSORDREN.sakenKunneIkkeHentes(sakensNavn(k));
    } finally {
      henter = henter.filter((s) => s !== k.sakId);
    }
  }

  /** Skjemaet spør på nytt uten et svar når sakene igjen gir spørsmålet (EO-U71). */
  function glemSvaretOmPaalegget() {
    if (spoerres) return;
    u.paaleggerEndring = null;
    delete feil.paalegget;
  }

  function fjern(sakIdSomFjernes: string) {
    const sak = sakene.find((s) => s.sakId === sakIdSomFjernes);
    if (sak) valg = utenSaken(valg, sak);
    sakene = sakene.filter((s) => s.sakId !== sakIdSomFjernes);
    glemSvaretOmPaalegget();
    delete feil.sakene;
    postene();
  }

  /** Brevet med nummeret EO-saken vil få nå (LV-U46), eller en feil ved feltet. */
  async function brevet(g: Brevgrunnlag) {
    try {
      merking = await hentMerking();
    } catch (e) {
      console.error(e);
      return null;
    }
    try {
      return endringsordreMotNySak(
        g.kommando,
        sakId,
        merking,
        omfattet(g.sakene),
        bestridteEndringsordrer(g.sakene)
      );
    } catch (e) {
      console.error(e);
      return { programfeil: PROGRAMFEIL };
    }
  }

  const beskrivelseMangler = () =>
    utenPaalegg ? ENDRINGSORDREN.beskrivUtenPaalegg : ENDRINGSORDREN.beskrivEndringen;

  /**
   * Øker når byggherren ber om et brev eller går tilbake fra det. Et svar på noe eldre forkastes, så
   * brevkontrollen viser det byggherren ba om sist.
   */
  let bedtOm = 0;
  const skjemaet = () => $state.snapshot({ u, sakene, valg }) as Skjemaet;

  async function seBrevet() {
    const nr = ++bedtOm;
    const ny: Record<string, string> = {};
    if (!u.tittel.trim()) ny.tittel = ENDRINGSORDREN.skrivTittelen;
    if (spoerres && u.paaleggerEndring === null) ny.paalegget = ENDRINGSORDREN.svarPaaPaalegget;
    if (!u.beskrivelse.trim()) ny.beskrivelse = beskrivelseMangler();
    if (henter.length) ny.sakene = ENDRINGSORDREN.ventPaaSakene;
    // EO-U49 punkt 69: hvert krav inngår i en post eller avslås, og postene er fylt ut.
    for (const spor of ['vederlag', 'frist'] as const) {
      for (const p of valg.poster.filter((x) => x.spor === spor)) {
        const f = postfeil(p, sakene, postnummer(valg, p));
        if (f) ny[`${spor}-endre-${p.id}`] = f.tekst;
      }
      // Lenken i oppsummeringen går til leselinja, så posten som står åpen, lukkes.
      if (spor === 'vederlag') aapenVederlag = null;
      else aapenFrist = null;
      for (const k of utenValg(sakene, valg).filter((x) => x.spor === spor))
        ny[`${spor}-svar-${idFor(k.noekkel)}`] = ENDRINGSORDREN.velgForKravet(
          kravomtale(k, sakene)
        );
    }
    if (!Object.keys(ny).length) {
      const naa = skjemaet();
      const grunnlag: Brevgrunnlag = {
        sakene: naa.sakene,
        kommando: kommandoen(naa.u, naa.sakene, naa.valg),
        virkninger: virkningene(naa.sakene, naa.valg),
      };
      const brev = await brevet(grunnlag);
      if (nr !== bedtOm) return;
      const lest = kontrollbrev(brev);
      if (!brev) ny.kjernen = ENDRINGSORDREN.ingenMerking;
      else if ('programfeil' in brev) ny.kjernen = brev.programfeil;
      // Avvisningen omtaler saken som hindrer, så den står ved sakene (EO-U49 punkt 7 og 8, MM-U2).
      else if ('avvisning' in brev) ny.sakene = brev.avvisning.melding;
      else if (lest) {
        feil = {};
        kontroll = { brevet: lest, grunnlag };
        return;
      }
    }
    feil = ny;
    await fokuser(() => oppsummering);
  }

  /** Spørsmålet får fokus fra oppsummeringen med ringen synlig. De andre lenkene går som vanlig. */
  function gaaTil(m: Mangel, e: MouseEvent) {
    const felt = document.getElementById(m.felt);
    if (!(felt instanceof HTMLFieldSetElement)) return;
    e.preventDefault();
    fraLista(felt);
    felt.focus();
  }

  /** Lenken i brevkontrollen forsvinner med den, så fokus går til tittelen i skjemaet (#3301). */
  function tilUtkastet() {
    bedtOm++;
    kontroll = null;
    void fokuser(() => document.getElementById(id('utkast')));
  }

  /** Brevet med nummeret EO-saken får nå. Byggherren kontrollerer det på nytt når det er endret (LV-U46). */
  async function nyttBrev(): Promise<boolean> {
    if (!kontroll) return false;
    const nr = bedtOm;
    const { brevet: foer, grunnlag } = kontroll;
    const lest = kontrollbrev(await brevet(grunnlag));
    if (nr !== bedtOm || !lest || detSomKontrolleres(lest) === detSomKontrolleres(foer))
      return false;
    kontroll = { brevet: lest, grunnlag };
    return lest.merking !== foer.merking;
  }

  const sendingen = new Nysaksending<Utstedelsesforsoek>((f) => send(f), nyttBrev, startforsoek);
  const sending = sendingen.brevsending(
    'BH',
    () => u.tittel.trim(),
    (brev) =>
      kontroll
        ? sendingen.forsoek({
            sakId,
            kommando: { ...kontroll.grunnlag.kommando, ...brev },
            versjoner: versjonene(kontroll.grunnlag.sakene),
            grunnlag: kontroll.grunnlag,
            skjemaet: skjemaet(),
            kontrollertBrev: kontroll.brevet,
          })
        : Promise.resolve(false)
  );

  const FELTENE = ['sakene', 'tittel', 'paalegget', 'beskrivelse'];
  const synligeFeil = $derived([
    ...FELTENE.filter((f) => feil[f]),
    ...Object.keys(feil).filter((f) => f.startsWith('vederlag-') || f.startsWith('frist-')),
    ...(feil.kjernen ? ['kjernen'] : []),
  ]);
  /** En feil i postene forsvinner når byggherren endrer dem; brevet prøver dem på nytt. */
  function postene() {
    for (const f of Object.keys(feil))
      if (f.startsWith('vederlag-') || f.startsWith('frist-')) delete feil[f];
  }
</script>

{#if kontroll}
  <Brevkontroll
    kjernesak={sending}
    gjenopptar={!!startforsoek}
    {...kontroll.brevet}
    kommando={{ ...kontroll.grunnlag.kommando }}
    virkninger={kontroll.grunnlag.virkninger}
    svarerPaa={null}
    kanIkkeGjoeresOm={kontroll.grunnlag.sakene.length > 0}
    bekreftelse={kontroll.grunnlag.sakene.length ? ENDRINGSORDREN.kontrollert : undefined}
    sendTekst={ENDRINGSORDREN.sendTekst}
    tilbakeTil={ENDRINGSORDREN.tilbakeTil}
    usikkert={ENDRINGSORDREN.usikkert}
    ontilbake={tilUtkastet}
    onsendt={() => onsendt(sakId)}
  >
    {#snippet laast()}
      <Forkastutkast tekst={USENDT.forkast} onforkast={onavbrutt} />
    {/snippet}
  </Brevkontroll>
{:else}
  <Arbeidsflate>
    {#snippet hoved()}
      {#if smal.treff}<Skjemasteg onkontroll={seBrevet} />{/if}
      <Utkastkort
        id={id('utkast')}
        {...hode}
        avsender="BH"
        nivaa={1}
        novalidate
        onsubmit={seBrevet}
      >
        {#if synligeFeil.length}
          <Manglene
            tittel={ENDRINGSORDREN.mangler}
            mangler={synligeFeil.map((f) => ({ felt: id(f), tekst: feil[f], post: null }))}
            ongaa={gaaTil}
            bind:element={oppsummering}
          />
        {/if}
        <div class="skjema">
          <Spoersmaal
            id={id('sakene-tittel')}
            tittel={ENDRINGSORDREN.sakene}
            anker={id('omfatter')}
            aktiv={venter === 'sakene'}
          >
            <!-- Mål for lenken i oppsummeringen over feilene. -->
            <div
              id={id('sakene')}
              tabindex="-1"
              class="maal"
              role="group"
              aria-labelledby={id('sakene-tittel')}
              aria-describedby={feil.sakene ? id('sakene-feil') : undefined}
            >
              {#if feil.sakene}<p class="feil" id={id('sakene-feil')}>{feil.sakene}</p>{/if}
              {#if sakene.length || henter.length}
                <ul class="sakene">
                  {#each sakene as s (s.sakId)}
                    <li class="linje">
                      <p class="navn">
                        <span class="betegnelse"
                          >{s.sakskode ? sakensNavn(s) : ENDRINGSORDREN.utenKode}</span
                        >
                        <span class="beskrivelse">{s.tittel ?? SAKSLISTE.utenTittel}</span>
                      </p>
                      <Knapp
                        variant="lenke"
                        kompakt
                        dempet
                        aria-label={ENDRINGSORDREN.fjernSak(sakensNavn(s))}
                        onclick={() => fjern(s.sakId)}>{ENDRINGSORDREN.fjern}</Knapp
                      >
                    </li>
                  {/each}
                  {#each henter as h (h)}
                    <li class="henter" role="status">{ENDRINGSORDREN.henterSaken}</li>
                  {/each}
                </ul>
              {:else}
                <p class="dempet">{ENDRINGSORDREN.ingenSaker}</p>
              {/if}
              <!-- Den levende regionen står før saken legges til (system.md, «Meldingene har tre former»). -->
              <div aria-live="polite" class:tom={!nyeSvar.length}>
                {#if nyeSvar.length}
                  <Melding art="info" levende={false}>
                    {#each nyeSvar as { sakId, tekst } (sakId)}<p>{tekst}</p>{/each}
                  </Melding>
                {/if}
              </div>
              {#if hentefeil}<p class="feil" role="alert">{hentefeil}</p>{/if}
              {#if velgerAapen}
                <div
                  class="velger"
                  id={id('velger')}
                  role="group"
                  aria-labelledby={id('velger-tittel')}
                >
                  <p class="velgertittel" id={id('velger-tittel')}>{ENDRINGSORDREN.velgSak}</p>
                  {#if ledige.length}
                    <ul class="kandidater">
                      {#each ledige as k (k.sakId)}
                        <li>
                          <button type="button" class="kandidat" onclick={() => leggTil(k)}>
                            <span class="kode"
                              >{k.sakskode ? sakensNavn(k) : ENDRINGSORDREN.utenKode}</span
                            >
                            <span class="sakstittel">{k.tittel ?? SAKSLISTE.utenTittel}</span>
                          </button>
                        </li>
                      {/each}
                    </ul>
                  {:else}
                    <p class="dempet">{ENDRINGSORDREN.ingenSakerAaLeggeTil}</p>
                  {/if}
                  <Knapp variant="lenke" iFlukt onclick={() => velger(false)}
                    >{ENDRINGSORDREN.lukkVelgeren}</Knapp
                  >
                </div>
              {:else}
                <div class="leggtil" id={id('leggtil')}>
                  <Knapp variant="lenke" kompakt onclick={() => velger(true)}
                    ><Plus size={16} aria-hidden="true" />{ENDRINGSORDREN.leggTilSak}</Knapp
                  >
                </div>
              {/if}
            </div>
            <Linjefelt
              id={id('tittel')}
              etikett={ENDRINGSORDREN.sakstittel}
              hjelp={ENDRINGSORDREN.sakstittelHjelp}
              bredde="tekst"
              bind:verdi={u.tittel}
              paakrevd
              feil={feil.tittel ?? null}
              oninput={() => delete feil.tittel}
            />
          </Spoersmaal>

          <Spoersmaal
            id={id('endringen-tittel')}
            tittel={endringstittel}
            hjemmel={endringshjemmel}
            anker={id('endringen')}
            aktiv={venter === 'endringen'}
          >
            {#if spoerres}
              <Valg
                navn={id('paalegget')}
                spoersmaal={ENDRINGSORDREN.paaleggerEndring}
                hjelp={ENDRINGSORDREN.paaleggerEndringHjelp}
                valg={[
                  { verdi: true, tekst: ENDRINGSORDREN.ja },
                  { verdi: false, tekst: ENDRINGSORDREN.nei },
                ]}
                bind:verdi={
                  () => u.paaleggerEndring,
                  (svar) => {
                    u.paaleggerEndring = svar;
                    delete feil.paalegget;
                    // Beskrivelsen mangler fortsatt, med ordene for svaret.
                    if (feil.beskrivelse) feil.beskrivelse = beskrivelseMangler();
                  }
                }
                feil={feil.paalegget ?? null}
              />
            {/if}
            <Tekstomraade
              id={id('beskrivelse')}
              etikett={utenPaalegg
                ? ENDRINGSORDREN.byggherrensBeskrivelse
                : ENDRINGSORDREN.beskrivelse}
              hjelp={utenPaalegg
                ? ENDRINGSORDREN.beskrivelseUtenPaaleggHjelp
                : ENDRINGSORDREN.beskrivelseHjelp}
              rader={6}
              bind:verdi={u.beskrivelse}
              paakrevd
              feil={feil.beskrivelse ?? null}
              oninput={() => delete feil.beskrivelse}
            />
          </Spoersmaal>

          {#if sakene.length}
            <Spoersmaal
              id={id('vederlaget-tittel')}
              tittel={ENDRINGSORDREN.vederlaget}
              hjemmel={['34']}
              anker={id('vederlaget')}
              aktiv={venter === 'vederlaget'}
            >
              <p class="dempet">{ENDRINGSORDREN.beloepeneEksMva}</p>
              <Endringsordreposter
                spor="vederlag"
                prefiks={id('vederlag')}
                {sakene}
                bind:valg
                bind:aapen={aapenVederlag}
                onendret={postene}
                {sakslenke}
              />
            </Spoersmaal>
            <Spoersmaal
              id={id('fristen-tittel')}
              tittel={ENDRINGSORDREN.fristen}
              hjemmel={['33']}
              anker={id('fristen')}
              aktiv={venter === 'fristen'}
            >
              <Endringsordreposter
                spor="frist"
                prefiks={id('frist')}
                {sakene}
                bind:valg
                bind:aapen={aapenFrist}
                onendret={postene}
                {sakslenke}
              />
            </Spoersmaal>
          {/if}

          {#if feil.kjernen}<p class="feil" id={id('kjernen')}>{feil.kjernen}</p>{/if}
        </div>
        <Skjemafot>
          {#snippet knapp()}
            <Knapp variant="primaer" onclick={seBrevet}>{ENDRINGSORDREN.seBrevet}</Knapp>
          {/snippet}
          <Forkastutkast
            tittel={ENDRINGSORDREN.forkastTittel}
            tekst={ENDRINGSORDREN.forkastTekst}
            onforkast={onavbrutt}
          />
        </Skjemafot>
      </Utkastkort>
    {/snippet}
    {#snippet hoeyre()}
      <Panelramme fast stegene onkontroll={seBrevet}>
        <Kravpunkter
          tittel={ENDRINGSORDREN.panel}
          punkter={punktene}
          venter={venter && venter !== 'sakene' ? id(venter) : null}
          onpost={aapneFraPanelet}
        />
      </Panelramme>
    {/snippet}
  </Arbeidsflate>
{/if}

<style>
  .skjema {
    display: grid;
  }
  /* Linja over foten skiller skjemaet fra knappen, som i `Brevskjema` (#3075). */
  .skjema > :global(.spoersmaal:last-of-type) {
    border-bottom: 0;
  }
  .maal {
    display: grid;
    gap: var(--spacing-3);
  }
  .maal:focus {
    outline: none;
  }
  .sakene,
  .kandidater {
    list-style: none;
    margin: 0;
    padding: 0;
    border-top: var(--rule);
  }
  /* Leselinja og «Legg til» som for kravpostene i `Vederlagskrav` (svar 17.12 i #3059). */
  .sakene li {
    border-bottom: var(--rule);
  }
  .linje {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--spacing-3);
    padding: var(--spacing-4) 0;
  }
  /* Den tomme regionen får ikke mellomrommet i `.maal`. */
  .tom {
    margin-top: calc(-1 * var(--spacing-3));
  }
  .navn {
    display: flex;
    gap: var(--spacing-3);
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: 14px;
    font-weight: 600;
    color: var(--ink);
  }
  .betegnelse {
    flex: none;
    color: var(--brand);
    font-variant-numeric: tabular-nums;
  }
  .sakene li.henter {
    padding: var(--spacing-4) 0;
    color: var(--ink-3);
    font-size: 14px;
  }
  .kode {
    font-variant-numeric: tabular-nums;
    color: var(--brand);
    font-weight: 600;
    white-space: nowrap;
  }
  .sakstittel {
    color: var(--ink-2);
    min-width: 0;
  }
  .velger {
    display: grid;
    gap: var(--spacing-2);
    justify-items: start;
    padding: var(--spacing-4);
    background: var(--surface-inset);
    border-radius: var(--r-innfelt);
  }
  .velgertittel {
    margin: 0;
    font-weight: 600;
    color: var(--ink);
  }
  .kandidater {
    width: 100%;
  }
  .kandidater li {
    border-bottom: var(--rule);
  }
  .kandidat {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--spacing-3);
    width: 100%;
    min-height: 44px;
    align-content: center;
    align-items: first baseline;
    padding: var(--spacing-1) var(--spacing-2);
    border: 0;
    border-radius: var(--r-felt);
    background: none;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .kandidat:hover {
    background: var(--surface);
  }
  .kandidat:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .dempet {
    margin: 0;
    color: var(--ink-3);
    font-size: 14px;
  }
  .feil {
    margin: 0;
    color: var(--danger);
    font-size: 14px;
    font-weight: 500;
  }
</style>
