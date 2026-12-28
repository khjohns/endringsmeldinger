<!--
  BH svarer på påberopelsen av forholdet (BF-08, #2009, prototypen `forholdssvar.html#svar`), i
  skallet for svarskjemaene: skjemaet vurderer, panelet viser hovedlinjene slik kjernen
  forhåndsviser svaret, og brevet viser alt. Ingenting er forhåndsvalgt. Spørsmålet om varselet står i alle
  kategoriene, og må besvares der punkt 32.2 krever varsel (VS-U146 punkt 12, VS-U167). Kommandoen bygges i `forholdssvar.ts`, og kjernen lager brevet
  og avviser det den ikke godtar.
-->
<script lang="ts">
  import { kategori } from '#kjerne/spor/forhold/format.ts';
  import { standpunktet } from '#kjerne/frosset/byggeklosser.ts';
  import { preklusjonPaaberopt } from '#kjerne/spor/forhold/frysing.ts';
  import {
    svarpunkteneIForholdet,
    forholdet as forholdIKatalogen,
  } from '#kjerne/spor/forhold/tekst.ts';
  import type { Forholdsresultat } from '#kjerne/regler/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import {
    sisteDatoopplysning,
    varseletFoerBrevet,
    type Kjernesakkontekst,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import { harTekst } from '#lib/kjernesak/brevtekst.ts';
  import { foelgVarselspoersmaalet, somNyttSvar } from './kommandoer';
  import { innsigelseneISkjemaet, innsigelsespoersmaalet } from './innsigelser';
  import { innsigelsenSomHindrer } from '#lib/kjernesak/innsigelser.ts';
  import type { Svarutkast } from '#kjerne/kommandoer/kommando.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Datorader, { type Datorad } from './Datorader.svelte';
  import { datoradene, varselsdatoene, varsleneIPaaberopelsen } from './varselsdatoene';
  import Gjelderhvis from './Gjelderhvis.svelte';
  import Subsidiaersetning from './Subsidiaersetning.svelte';
  import Knapperad from './Knapperad.svelte';
  import TidligereInnsigelse from './TidligereInnsigelse.svelte';
  import Valg from './Valg.svelte';
  import Sitat from './Sitat.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Svarskjema from './Svarskjema.svelte';
  import { innsigelsenOmVarselet } from './tekster/svaret';
  import {
    begrunnelsenKreves,
    forholdet,
    FORHOLDSLINJEN,
    forholdssvaret,
    innsigelsenI,
    tomtForholdssvar,
    SVARKNAPPEN,
    SVARTEKSTEN,
    tilfellet,
    VARSELSVARENE,
    type Forholdssvarvalg,
    type SvarOmVarselet,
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
  const varslene = $derived(varsleneIPaaberopelsen(u, krav));
  const flereVarsler = $derived(varslene.length > 1);
  const motVarselet = $derived(innsigelseneISkjemaet(u, 'forhold'));
  $effect.pre(() =>
    foelgVarselspoersmaalet(
      valg,
      innsigelsespoersmaalet(
        varslene.map((v) => v.id + ' ' + v.dato).join(' ') || varseletFoerBrevet(u, '32.2'),
        motVarselet
      ),
      { omVarselet: null }
    )
  );
  const omVarselet = $derived(valg.omVarselet);
  const innsigelsenNaa = $derived(innsigelsenI(omVarselet));

  // U-3: datoen TE oppgir, sendingen av påberopelsen og dagene mellom. Partene avgjør om varselet
  // kom i tide.
  const R = SKJEMA.datorader;
  const datoene = $derived.by((): Datorad[] => {
    // Datoen gjelder det totalentreprenøren sist oppga (VS-U146 punkt 17, MM-U59).
    const felt = sisteDatoopplysning(u)?.felt ?? null;
    return datoradene(
      varselsdatoene(u, '32.2', krav.id, felt),
      {
        klarOver: felt ? OPPGITT[felt] : '',
        kravet: FORHOLDSSVAR.paaberopelsenSendt,
        kravetSomVarsel: varslene.length ? R.varslet : FORHOLDSSVAR.paaberopelsenSendt,
        tidTilKravet: R.tidBrukt,
      },
      varslene
    );
  });
  const varselsvarene = $derived(FORHOLDSSVAR.varselSvar(flereVarsler));
  const varseltittelen = medHenvisningen(FORHOLDSSVAR.varselTittel);
  const hjemmelen = $derived(
    f.risiko
      ? (forholdIKatalogen(kategori(krav).underkategori)?.hjemmel ?? undefined)
      : f.varslingsplikt
        ? '32.3'
        : '31.3'
  );

  const tilfelletMed = (resultat: Forholdsresultat, omVarselet: SvarOmVarselet | null) =>
    tilfellet({ resultat, omVarselet }, krav, kjernesak.regler, u);
  function velgOmVarselet(x: SvarOmVarselet | null) {
    // D-3, D-4 og forventet resultat 2 i #3082: endrer svaret om varselet om «Enig» blir en
    // endringsordre, gjelder svaret noe annet, og byggherren velger på nytt.
    const r = valg.resultat;
    if (r && tilfelletMed(r, x) !== tilfelletMed(r, omVarselet)) valg.resultat = null;
    valg.omVarselet = x;
  }
  const valgene = $derived(
    f.resultater.map((r) => ({ verdi: r, ...SVARKNAPPEN[tilfelletMed(r, omVarselet)] }))
  );
  const frafallMangler = $derived(
    f.varslingsplikt && !kanFrafalle(f) ? FORHOLDSSVAR.ikkeFrafallIkkeEget : null
  );

  // Svaret uten begrunnelsene og forbeholdet, så det ikke regnes på nytt for hvert tegn i et
  // tekstfelt (#1925).
  const utkast = $derived(
    forholdssvaret(
      { omVarselet, resultat: valg.resultat, begrunnelser: {}, forbehold: '' },
      u,
      kjernesak.regler
    )!
  );
  const lagene = $derived(kjernesak.lagForUtkastet(utkast.svar[0]!, 'forhold'));
  // Byggherrens nye svar på det gjeldende svaret (HF-U29, T-2–T-4 i BF-08).
  const somSendt = (k: { type: 'brev'; svar: Svarutkast[] }) => somNyttSvar(k, valg.erstatter);
  const tilBrevet = $derived(somSendt(utkast));
  const foersteSporsmaal = $derived(lagene?.ubesvart[0]?.spoersmaal);
  // Kjernen stiller spørsmålet om varselet i alle kategoriene, og sier når svaret er valgfritt (#2279).
  const varseletStilt = $derived(stilt(lagene, 'grunnlag_varslet_i_tide'));
  // VS-U146 punkt 12: et svar uten innsigelsen frafaller den, også der svaret om varselet er valgfritt.
  const frafalles = $derived.by(() => {
    const x = innsigelsenSomHindrer(motVarselet);
    return x && (omVarselet === 'ingen' || (omVarselet === null && !f.varslingsplikt)) ? x : null;
  });
  const frafallslinjen = $derived(frafalles && FORHOLDSSVAR.linjeFrafalles(frafalles.brev));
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
                  ? (frafallslinjen ?? FORHOLDSSVAR.linjeIngenInnsigelse)
                  : FORHOLDSSVAR.linjeInnsigelse(s.mener ?? 'for_sent'),
                lag: l.lag,
                vilkaar: l.vilkaar,
                heller: l.heller,
              },
            ];
          if (s.art === 'forhold')
            return [
              {
                punkt: 'forhold',
                tekst: FORHOLDSLINJEN[tilfelletMed(s.resultat as Forholdsresultat, omVarselet)],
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
      .filter(
        (p) => p.punkt !== '32.2' || f.varslingsplikt || omVarselet !== null || frafalles !== null
      )
      .map((p) => {
        const varsel = p.punkt === '32.2';
        const tekst = varsel
          ? (frafallslinjen ?? (omVarselet && varselsvarene[omVarselet]))
          : valg.resultat === null
            ? null
            : SVARTEKSTEN[tilfelletMed(valg.resultat, omVarselet)];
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
    if (tilfelletMed(valg.resultat!, omVarselet) === 'endringsordren_staar')
      return FORHOLDSSVAR.virkningEndringsordrenStaar;
    if (etter?.frafalt) return FORHOLDSSVAR.virkningFrafall;
    if (etter?.forholdAvklart) return FORHOLDSSVAR.virkningEnighet;
    const brevet = etter?.svar[nyttSvar.id];
    if (
      innsigelsenNaa &&
      brevet &&
      standpunktet(brevet.svar, 'forhold')?.resultat !== 'avslaatt' &&
      preklusjonPaaberopt(brevet.svar, brevet.svar.beslutningsgrunnlag)
    )
      return [
        ...(valg.resultat === 'paalegg_frafalt' ? [FORHOLDSSVAR.virkningSubsidiaertFrafall] : []),
        FORHOLDSSVAR.virkningSubsidiaertEnig(innsigelsenNaa),
      ].join(' ');
    return FORHOLDSSVAR.virkningSubsidiaertAvslag;
  });

  const kreves = $derived(begrunnelsenKreves(f, valg));
  const mangler = $derived(
    manglene(uid, [
      {
        felt: 'varsel',
        post: null,
        tekst: f.varslingsplikt && omVarselet === null ? FORHOLDSSVAR.manglerVarsel : null,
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
  <a href={`#${uid}-varsel`}>{innsigelsenOmVarselet('32.2', innsigelsenNaa ?? undefined)}</a>
{/snippet}

<Svarskjema
  forbeholdFoldet
  lagfeil={lagene === null}
  {kjernesak}
  {u}
  spor="forhold"
  utkast={tilBrevet}
  medTekstene={(punktene) => somSendt(forholdssvaret(valg, u, kjernesak.regler, punktene)!)}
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
        <TidligereInnsigelse id={`${uid}-foer`} innsigelsene={motVarselet} />
        <Valg
          navn={`${uid}-varsel`}
          spoersmaal={FORHOLDSSVAR.varselSpoersmaal(flereVarsler)}
          hjelp={[
            f.varslingsplikt ? null : FORHOLDSSVAR.varselValgfritt,
            flereVarsler ? FORHOLDSSVAR.varselSamlet : null,
          ]
            .filter(Boolean)
            .join(' ') || undefined}
          valg={VARSELSVARENE.map((verdi) => ({ verdi, tekst: varselsvarene[verdi] }))}
          bind:verdi={() => valg.omVarselet, velgOmVarselet}
          stablet
          valgfri={!f.varslingsplikt}
          beskrevetAv={motVarselet.length ? `${uid}-foer` : undefined}
          feil={feil(`${uid}-varsel`)}
        />
        <!-- Den levende regionen står fra start, så teksten leses opp når den kommer. -->
        <div aria-live="polite">
          {#if frafalles}<p class="dempet">{FORHOLDSSVAR.innsigelsenFrafalles}</p>{/if}
        </div>
        <!-- Den eneste forutsetningen i forholdet er innsigelsen etter punkt 32.2 (`ForutsetningIForholdet`). -->
        <Subsidiaersetning vis={forutsetninger.length > 0 && innsigelsenNaa !== null} />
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
