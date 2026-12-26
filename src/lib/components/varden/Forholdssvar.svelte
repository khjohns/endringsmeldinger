<!--
  BH svarer på påberopelsen av forholdet (BF-08, #2009, prototypen `forholdssvar.html#svar`), i
  skallet for svarskjemaene: skjemaet vurderer, panelet viser hovedlinjene slik kjernen
  forhåndsviser svaret, og brevet viser alt. Ingenting er forhåndsvalgt. Punktet om varselet står
  bare der punkt 32.2 gjelder (U-2). Kommandoen bygges i `forholdssvar.ts`, og kjernen lager brevet
  og avviser det den ikke godtar.
-->
<script lang="ts">
  import { kategori, oppgittDato } from '#kjerne/spor/forhold/format.ts';
  import { standpunktet } from '#kjerne/frosset/byggeklosser.ts';
  import { preklusjonPaaberopt } from '#kjerne/spor/forhold/frysing.ts';
  import {
    svarpunkteneIForholdet,
    forholdet as forholdIKatalogen,
  } from '#kjerne/spor/forhold/tekst.ts';
  import type { Forholdsresultat } from '#kjerne/regler/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { varseletFoerBrevet, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import { harTekst } from '#lib/kjernesak/brevtekst.ts';
  import { foelgVarselspoersmaalet, somNyttSvar } from './kommandoer';
  import {
    gjentarInnsigelsen,
    innsigelseneISkjemaet,
    innsigelsespoersmaalet,
    varselsvalget,
  } from './innsigelser';
  import type { Svarutkast } from '#kjerne/kommandoer/kommando.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Datorader, { type Datorad } from './Datorader.svelte';
  import { datoradene, varselsdatoene } from './varselsdatoene';
  import Gjelderhvis from './Gjelderhvis.svelte';
  import Subsidiaersetning from './Subsidiaersetning.svelte';
  import Knapperad from './Knapperad.svelte';
  import Kortsvar from './Kortsvar.svelte';
  import Sitat from './Sitat.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Svarskjema from './Svarskjema.svelte';
  import { innsigelsenOmVarselet } from './tekster/svaret';
  import {
    begrunnelsenKreves,
    forholdet,
    FORHOLDSLINJEN,
    forholdssvaret,
    tomtForholdssvar,
    SVARKNAPPEN,
    SVARTEKSTEN,
    tilfellet,
    type Forholdssvarvalg,
  } from './forholdssvar';
  import { kanFrafalle } from '#kjerne/regler/forhold.ts';
  import { nyttSvarIUtkastet, standpunktene, underOverskriften } from './lesing';
  import {
    begrunnelserForTemaene,
    manglene,
    medHenvisningen,
    stilt,
    ugyldig,
    utenforBrevet,
  } from './svarskjema';
  import { FORHOLDSSVAR, OPPGITT, SKJEMA } from './tekster';

  let {
    kjernesak,
    u,
    valg = $bindable(tomtForholdssvar()),
    onbrevkontroll,
    onforkast,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Valgene står når BH går til brevkontrollen og tilbake. */
    valg?: Forholdssvarvalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    /** BH har bekreftet at utkastet skal forkastes. */
    onforkast: () => void;
  } = $props();
  const uid = $props.id();

  const krav = $derived(u.spor.forhold.gjeldendeKrav!);
  const f = $derived(forholdet(krav, kjernesak.regler));
  const motVarselet = $derived(innsigelseneISkjemaet(u, 'forhold'));
  $effect.pre(() =>
    foelgVarselspoersmaalet(
      valg,
      innsigelsespoersmaalet(varseletFoerBrevet(u, '32.2'), motVarselet),
      { forSent: null }
    )
  );
  const motsatt = (x: boolean | null) => (x === null ? null : !x);
  // Innsigelsen som står, gjentas uten et valg (VS-U137 punkt 14). Utgangspunktet står ikke i `valg`.
  const varselet = $derived(varselsvalget(motVarselet, '32.2', motsatt(valg.forSent)));
  const forSent = $derived(motsatt(varselet.iTide));
  const medStandpunktet = $derived({ ...valg, forSent });

  // U-3: datoen TE oppgir, sendingen av påberopelsen og dagene mellom. Partene avgjør om varselet
  // kom i tide.
  const R = SKJEMA.datorader;
  const datoene = $derived.by((): Datorad[] => {
    const { hovedkategori, underkategori } = kategori(krav);
    const felt = oppgittDato(hovedkategori, underkategori);
    return datoradene(varselsdatoene(u, '32.2', krav.id, felt), {
      klarOver: felt ? OPPGITT[felt] : '',
      kravet: FORHOLDSSVAR.paaberopelsenSendt,
      kravetSomVarsel: R.varslet,
      tidTilKravet: R.tidBrukt,
    });
  });
  const varseltittelen = medHenvisningen(FORHOLDSSVAR.varselTittel);
  const hjemmelen = $derived(
    f.risiko
      ? (forholdIKatalogen(kategori(krav).underkategori)?.hjemmel ?? undefined)
      : f.varslingsplikt
        ? '32.3'
        : '31.3'
  );

  const tilfelletMed = (resultat: Forholdsresultat, forSent: boolean | null) =>
    tilfellet({ resultat, forSent }, krav, kjernesak.regler, u);
  function velgForSent(x: boolean | null) {
    // D-3, D-4 og forventet resultat 2 i #3082: endrer svaret om varselet om «Enig» blir en
    // endringsordre, gjelder svaret noe annet, og byggherren velger på nytt.
    const r = valg.resultat;
    if (r && tilfelletMed(r, x) !== tilfelletMed(r, forSent)) valg.resultat = null;
    valg.forSent = x;
  }
  const valgene = $derived(
    f.resultater.map((r) => ({ verdi: r, ...SVARKNAPPEN[tilfelletMed(r, forSent)] }))
  );
  const frafallMangler = $derived(
    f.varslingsplikt && !kanFrafalle(f) ? FORHOLDSSVAR.ikkeFrafallIkkeEget : null
  );

  // Svaret uten begrunnelsene og forbeholdet, så det ikke regnes på nytt for hvert tegn i et
  // tekstfelt (#1925).
  const utkast = $derived(
    forholdssvaret(
      { forSent, resultat: valg.resultat, begrunnelser: {}, forbehold: '' },
      u,
      kjernesak.regler
    )!
  );
  const lagene = $derived(kjernesak.lagForUtkastet(utkast.svar[0]!, 'forhold'));
  // Byggherrens nye svar på det gjeldende svaret (HF-U29, T-2–T-4 i BF-08).
  const somSendt = (k: { type: 'brev'; svar: Svarutkast[] }) => somNyttSvar(k, valg.erstatter);
  const tilBrevet = $derived(somSendt(utkast));
  const foersteSporsmaal = $derived(lagene?.ubesvart[0]?.spoersmaal);
  // GR-U12: kjernen stiller spørsmålet om varselet etter punkt 32.2 (#2279).
  const varseletStilt = $derived(f.varslingsplikt && stilt(lagene, 'grunnlag_varslet_i_tide'));
  const begrunnelserISkjemaet = $derived(
    begrunnelserForTemaene(svarpunkteneIForholdet(), (punkt) =>
      punkt === '32.2'
        ? !utenforBrevet(lagene, punkt) &&
          !!lagene?.standpunkter.some(
            (s) => s.art === 'rettidighet' && s.hjemmel === punkt && s.besvart
          ) &&
          !ugyldig(lagene, 'grunnlag_varslet_i_tide')
        : !!lagene?.standpunkter.some((s) => s.art === 'forhold' && s.besvart) &&
          !ugyldig(lagene, 'resultat')
    )
  );
  const forutsetninger = $derived(
    lagene?.standpunkter.find((s) => s.art === 'forhold')?.forutsetninger ?? []
  );
  const etter = $derived(kjernesak.forhaandsvist(tilBrevet));
  const nyttSvar = $derived(nyttSvarIUtkastet(u, etter, 'forhold'));
  const endringsordre = $derived(!!nyttSvar && etter?.endringsordre === nyttSvar.id);
  // U-5: setningen om endringsordren står i skjemaet slik kjernen skriver den i brevet.
  const forholdspunktet = $derived.by(() => {
    if (!endringsordre) return null;
    const b = kjernesak.brev(tilBrevet);
    const a = harTekst(b) ? b.avsnitt.find((x) => x.punkt === 'forhold') : undefined;
    return a ? underOverskriften(a).join('\n\n') : null;
  });

  const linjer = $derived(
    nyttSvar
      ? standpunktene(nyttSvar, etter!).flatMap((l) => {
          if (!('standpunkt' in l)) return [];
          const s = l.standpunkt;
          if (s.art === 'rettidighet')
            return [
              {
                punkt: s.hjemmel,
                tekst: s.iTide
                  ? (varselet.oppgivelse ?? FORHOLDSSVAR.linjeVarselIkkeForSent)
                  : FORHOLDSSVAR.linjeVarselForSent,
                lag: l.lag,
                vilkaar: l.vilkaar,
                heller: l.heller,
              },
            ];
          if (s.art === 'forhold')
            return [
              {
                punkt: 'forhold',
                tekst: FORHOLDSLINJEN[tilfelletMed(s.resultat as Forholdsresultat, forSent)],
                lag: l.lag,
                vilkaar: l.vilkaar,
                heller: l.heller,
              },
            ];
          return [];
        })
      : []
  );
  const skjemapunkter = $derived(
    begrunnelserISkjemaet
      .filter((p) => p.punkt !== '32.2' || varseletStilt)
      .map((p) => {
        const varsel = p.punkt === '32.2';
        const tekst = varsel
          ? forSent === null
            ? null
            : forSent
              ? gjentarInnsigelsen(motVarselet)
                ? SKJEMA.komForSent
                : FORHOLDSSVAR.varselJa
              : (varselet.oppgivelse ?? FORHOLDSSVAR.varselNei)
          : valg.resultat === null
            ? null
            : SVARTEKSTEN[tilfelletMed(valg.resultat, forSent)];
        const fraBrevet = linjer.filter((l) => l.punkt === p.punkt);
        return {
          ...p,
          ...(varsel ? { navn: FORHOLDSSVAR.varselTittel } : {}),
          aktiv: foersteSporsmaal === (varsel ? 'grunnlag_varslet_i_tide' : 'resultat'),
          anker: `${uid}-sp-${varsel ? 'varsel' : 'forhold'}`,
          linjer: fraBrevet.length
            ? fraBrevet
            : [{ tekst: tekst ?? SKJEMA.ikkeBesvart, lag: null }],
        };
      })
  );
  // U-7 og D-5: hva svaret gjør, lest av kjernens utledning av utkastet.
  const virkning = $derived.by(() => {
    if (!nyttSvar) return null;
    if (endringsordre) return FORHOLDSSVAR.virkningEndringsordre;
    if (tilfelletMed(valg.resultat!, forSent) === 'endringsordren_staar')
      return FORHOLDSSVAR.virkningEndringsordrenStaar;
    if (etter?.frafalt) return FORHOLDSSVAR.virkningFrafall;
    if (etter?.forholdAvklart) return FORHOLDSSVAR.virkningEnighet;
    const brevet = etter?.svar[nyttSvar.id];
    if (
      brevet &&
      standpunktet(brevet.svar, 'forhold')?.resultat !== 'avslaatt' &&
      preklusjonPaaberopt(brevet.svar, brevet.svar.beslutningsgrunnlag)
    )
      return FORHOLDSSVAR.virkningSubsidiaertEnig;
    return FORHOLDSSVAR.virkningSubsidiaertAvslag;
  });

  const kreves = $derived(begrunnelsenKreves(f, medStandpunktet));
  const mangler = $derived(
    manglene(uid, [
      {
        felt: 'varsel',
        post: null,
        tekst: varseletStilt && forSent === null ? FORHOLDSSVAR.manglerVarsel : null,
      },
      {
        felt: 'forhold',
        post: null,
        tekst: valg.resultat === null ? FORHOLDSSVAR.manglerForhold : null,
      },
    ])
  );
</script>

{#snippet innsigelsen()}
  <a href={`#${uid}-varsel`}>{innsigelsenOmVarselet('32.2')}</a>
{/snippet}

<Svarskjema
  forbeholdFoldet
  lagfeil={lagene === null}
  {kjernesak}
  {u}
  spor="forhold"
  utkast={tilBrevet}
  medTekstene={(punktene) =>
    somSendt(forholdssvaret(medStandpunktet, u, kjernesak.regler, punktene)!)}
  bind:tekster={valg}
  virkninger={virkning ? [virkning] : []}
  {mangler}
  begrunnelseKreves={kreves}
  {begrunnelserISkjemaet}
  {skjemapunkter}
  {onbrevkontroll}
  {onforkast}
>
  {#snippet spoersmaal(feil, begrunnelse, overskrift)}
    {#if varseletStilt}
      <Spoersmaal
        id={`${uid}-sp-varsel`}
        aktiv={foersteSporsmaal === 'grunnlag_varslet_i_tide'}
        tittel={varseltittelen.tittel}
        hjemmel={varseltittelen.hjemmel}
      >
        {#if datoene.length}<Datorader rader={datoene} />{/if}
        <Kortsvar
          navn={`${uid}-varsel`}
          spoersmaal={FORHOLDSSVAR.varselSpoersmaal}
          valg={[
            { verdi: false, tekst: FORHOLDSSVAR.varselJa },
            { verdi: true, tekst: FORHOLDSSVAR.varselNei },
          ]}
          bind:verdi={() => motsatt(valg.forSent), (iTide) => velgForSent(motsatt(iTide))}
          innsigelsene={motVarselet}
          overskrift={`${uid}-sp-varsel`}
          feil={feil(`${uid}-varsel`)}
        />
        <!-- Den eneste forutsetningen i forholdet er innsigelsen etter punkt 32.2 (`ForutsetningIForholdet`). -->
        <Subsidiaersetning vis={forutsetninger.length > 0 && forSent === true} />
        {@render begrunnelse('32.2')}
      </Spoersmaal>
    {/if}

    <Spoersmaal
      id={`${uid}-sp-forhold`}
      aktiv={foersteSporsmaal === 'resultat'}
      tittel={overskrift('forhold') ?? FORHOLDSSVAR.forholdTittel}
      hjemmel={hjemmelen ? [hjemmelen] : undefined}
    >
      <Gjelderhvis
        id={`${uid}-forhold-forutsetninger`}
        liste={forutsetninger}
        punkt={innsigelsen}
      />
      <Knapperad
        navn={`${uid}-forhold`}
        spoersmaal={FORHOLDSSVAR.forholdSpoersmaal}
        valg={valgene}
        bind:verdi={valg.resultat}
        beskrevetAv={forutsetninger.length ? `${uid}-forhold-forutsetninger` : undefined}
        feil={feil(`${uid}-forhold`)}
      />
      {#if frafallMangler}<p class="dempet">{frafallMangler}</p>{/if}
      {#if forholdspunktet}
        <Sitat etikett={FORHOLDSSVAR.endringsordreMerke}>
          <p>{FORHOLDSSVAR.brevetSier}</p>
          <blockquote>{forholdspunktet}</blockquote>
          <p class="dempet">{FORHOLDSSVAR.setningenStaar}</p>
        </Sitat>
      {/if}
      {#if virkning}<p class="virkning">{virkning}</p>{/if}
      {@render begrunnelse('forhold')}
    </Spoersmaal>
  {/snippet}
</Svarskjema>

<style>
  /* Setningen i byggherrens brevskrift. */
  blockquote {
    white-space: pre-line;
    font-family: var(--font-brev-bh);
    font-size: 11pt;
    line-height: 1.6;
    color: var(--ink);
  }
  .virkning {
    color: var(--ink-2);
  }
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
    text-wrap: pretty;
  }
</style>
