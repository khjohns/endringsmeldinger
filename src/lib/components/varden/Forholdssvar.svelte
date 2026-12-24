<!--
  BH svarer på påberopelsen av forholdet (BF-08, #2009, prototypen `forholdssvar.html#svar`), i
  skallet for svarskjemaene: skjemaet vurderer, panelet viser hovedlinjene slik kjernen
  forhåndsviser svaret, og brevet viser alt. Ingenting er forhåndsvalgt. Punktet om varselet står
  bare der punkt 32.2 gjelder (U-2). Kommandoen bygges i `forholdssvar.ts`, og kjernen lager brevet
  og avviser det den ikke godtar.
-->
<script lang="ts">
  import { innholdIForholdet, kategori, oppgittDato } from '#kjerne/spor/forhold/format.ts';
  import { standpunktet } from '#kjerne/frosset/byggeklosser.ts';
  import { blirEndringsordre, preklusjonPaaberopt } from '#kjerne/spor/forhold/frysing.ts';
  import { innsigelseneFoerSvaret } from '#lib/kjernesak/forholdssvar.ts';
  import {
    svarpunkteneIForholdet,
    forholdet as forholdIKatalogen,
  } from '#kjerne/spor/forhold/tekst.ts';
  import type { Forholdsresultat } from '#kjerne/regler/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import {
    kravversjonenPaaDagen,
    sakenPaaDagen,
    varseletFoerBrevet,
    type Kjernesakkontekst,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import { harTekst } from '#lib/kjernesak/brevtekst.ts';
  import {
    forhaandsvistSvar,
    svaretLagtTilErstatter,
    type Korrespondansevalg,
  } from './korrespondansen';
  import { foelgVarselspoersmaalet, somNyttSvar } from './kommandoer';
  import {
    gjentarInnsigelsen,
    innsigelseneISkjemaet,
    innsigelsenSomGisOpp,
    medInnsigelsen,
    varselspoersmaalet,
  } from './innsigelser';
  import type { Svarutkast } from '#kjerne/kommandoer/kommando.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Datorader, { type Datorad } from './Datorader.svelte';
  import Gjelderhvis from './Gjelderhvis.svelte';
  import Subsidiaersetning from './Subsidiaersetning.svelte';
  import Knapp from './Knapp.svelte';
  import Knapperad from './Knapperad.svelte';
  import Kortsvar from './Kortsvar.svelte';
  import Sitat from './Sitat.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Svarskjema from './Svarskjema.svelte';
  import { innsigelsenOmVarselet } from './tekster/svaret';
  import { oppgivelsestekst } from './tekster/standpunkt';
  import Valg from './Valg.svelte';
  import {
    begrunnelsenKreves,
    blirEndringsordren,
    forholdet,
    forholdslinjen,
    forholdssvaret,
    tomtForholdssvar,
    svarknappen,
    svarteksten,
    tilfellet,
    type Forholdssvarvalg,
  } from './forholdssvar';
  import { kanFrafalle } from '#kjerne/regler/forhold.ts';
  import {
    brevMedElement,
    brevene,
    nyttSvarIUtkastet,
    standpunktene,
    underOverskriften,
  } from './lesing';
  import {
    begrunnelserForTemaene,
    kravbrevetI,
    kravetSendt,
    manglene,
    medHenvisningen,
    rettedeDatoer,
    stilt,
    ugyldig,
    utenforBrevet,
  } from './svarskjema';
  import { brevref, dato, FORHOLDSSVAR, kalenderdager, LEGG_TIL, OPPGITT, SKJEMA } from './tekster';

  let {
    kjernesak,
    u,
    valg = $bindable(tomtForholdssvar()),
    onbrevkontroll,
    onforkast,
    lagtTil = null,
    onavbrudd,
    onendre,
    onlagttil,
    onleggtil,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Valgene står når BH går til brevkontrollen og tilbake. */
    valg?: Forholdssvarvalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    /** BH har bekreftet at utkastet skal forkastes. */
    onforkast: () => void;
    /** Korrespondansen svaret legges til fra (OV-U80, OV-U98), eller `null`. */
    lagtTil?: Korrespondansevalg | null;
    /** U-9 i BF-49: korrespondansen lagt til som dokumentasjon uten skjemaet, og det som hindret. */
    onavbrudd?: () => Promise<string | null>;
    onendre?: () => void;
    onlagttil?: () => void;
    /** U-14: veien til skjemaet for korrespondanse lagt til, med kategorien svar. */
    onleggtil?: () => void;
  } = $props();
  const uid = $props.id();

  // OV-U98: et svar lagt til gjelder versjonen av påberopelsen som var gjeldende da det ble sendt.
  const krav = $derived(
    (lagtTil?.dato ? kravversjonenPaaDagen(sakenPaaDagen(u, lagtTil.dato), 'forhold') : null) ??
      u.spor.forhold.gjeldendeKrav!
  );
  const f = $derived(forholdet(krav, kjernesak.regler));
  // VS-U119, VS-U96 punkt 9: et svar lagt til som ikke sier noe om varselet, leses med innsigelsen
  // etter § 32.2 fra et svar før, som kjernen gjør (`innsigelseneFoerSvaret`).
  const innsigelsene = $derived(innsigelseneFoerSvaret(u, lagtTil?.dato || null));
  const innsigelsenFoer = $derived(lagtTil ? innsigelsene.forhold : []);
  const motVarselet = $derived(innsigelseneISkjemaet(u, 'forhold', lagtTil?.dato || null));
  $effect.pre(() =>
    foelgVarselspoersmaalet(
      valg,
      varselspoersmaalet(
        varseletFoerBrevet(sakenPaaDagen(u, lagtTil?.dato || null), '32.2'),
        motVarselet
      ),
      { forSent: null, tausOmVarselet: false }
    )
  );
  const motsatt = (x: boolean | null) => (x === null ? null : !x);
  // Innsigelsen som står, gjentas uten et valg (VS-U137 punkt 14). Utgangspunktet står ikke i `valg`.
  const forSent = $derived(motsatt(medInnsigelsen(motsatt(valg.forSent), motVarselet, !!lagtTil)));
  const medStandpunktet = $derived({ ...valg, forSent });
  // GR-U41 punkt 2: frafallet står ikke når svaret leses med innsigelsen etter § 32.2.
  const kanFrafalleMedValget = () =>
    kanFrafalle(f, forSent === true || (!!valg.tausOmVarselet && innsigelsenFoer.length > 0));
  const frafallMulig = $derived(kanFrafalleMedValget());

  // U-3: datoen TE oppgir, sendingen av påberopelsen og dagene mellom. Partene avgjør om varselet
  // kom i tide.
  const kravbrevet = $derived(
    brevene(u).find((b) => b.id === krav.dokument) ?? kravbrevetI(u, 'forhold')
  );
  const R = SKJEMA.datorader;
  const datoene = $derived.by((): Datorad[] => {
    const { hovedkategori, underkategori } = kategori(krav);
    const felt = oppgittDato(hovedkategori, underkategori);
    const oppgitt = felt ? innholdIForholdet(krav).datoer[felt] : null;
    const paaDagen = sakenPaaDagen(u, lagtTil?.dato || null);
    const {
      krav: rettetKrav,
      varsel: rettetVarsel,
      egetVarsel,
    } = rettedeDatoer(paaDagen, krav.id, '32.2');
    const varselbrevet = egetVarsel ? brevMedElement(u, egetVarsel) : null;
    const varslet = rettetVarsel?.dato ?? (varselbrevet && kravetSendt(varselbrevet));
    const sendt = rettetKrav?.dato ?? kravetSendt(kravbrevet);
    return [
      ...(felt && oppgitt
        ? [{ navn: OPPGITT[felt], verdi: dato(oppgitt), kilde: R.oppgittI(kravbrevet) }]
        : []),
      ...(varselbrevet && varslet
        ? [
            {
              navn: R.varslet,
              verdi: dato(varslet),
              kilde: rettetVarsel ? R.rettetI(rettetVarsel.brev) : brevref(varselbrevet),
            },
          ]
        : []),
      ...(sendt
        ? [
            {
              navn: varslet ? FORHOLDSSVAR.paaberopelsenSendt : R.varslet,
              verdi: dato(sendt),
              kilde: rettetKrav ? R.rettetI(rettetKrav.brev) : brevref(kravbrevet),
            },
          ]
        : []),
      ...(oppgitt && (varslet ?? sendt)
        ? [
            {
              navn: varslet ? R.tidTilVarselet : R.tidBrukt,
              verdi: R.kalenderdager(kalenderdager(oppgitt, (varslet ?? sendt)!)),
              sum: true,
            },
          ]
        : []),
    ];
  });
  const varseltittelen = medHenvisningen(FORHOLDSSVAR.varselTittel);
  const hjemmelen = $derived(
    f.risiko
      ? (forholdIKatalogen(kategori(krav).underkategori)?.hjemmel ?? undefined)
      : f.varslingsplikt
        ? '32.3'
        : '31.3'
  );

  const oppgivelsen = $derived.by(() => {
    const x = innsigelsenSomGisOpp(motsatt(forSent), motVarselet);
    return x && oppgivelsestekst('32.2', x.brev, true);
  });

  // D-6: frafallet tas bort når BH gjør gjeldende at varselet kom for sent, og teksten ved valgene
  // sier hvorfor.
  const eo = (resultat: Forholdsresultat, forSent: boolean | null) =>
    blirEndringsordren({ resultat, forSent }, krav, kjernesak.regler, innsigelsene, !!lagtTil);
  function velgForSent(x: boolean | null) {
    // D-3, D-4 og forventet resultat 2 i #3082: endrer svaret om varselet om «Enig» blir en
    // endringsordre, gjelder svaret noe annet, og byggherren velger på nytt.
    const r = valg.resultat;
    if (r && tilfellet(r, f, eo(r, x)) !== tilfellet(r, f, eo(r, forSent))) valg.resultat = null;
    valg.forSent = x;
    if (valg.resultat === 'paalegg_frafalt' && !kanFrafalleMedValget()) valg.resultat = null;
  }
  const valgene = $derived(
    f.resultater
      .filter((r) => r !== 'paalegg_frafalt' || frafallMulig)
      .map((r) => svarknappen(r, f, eo(r, forSent)))
  );
  const frafallMangler = $derived.by(() => {
    if (!f.varslingsplikt) return null;
    if (!f.byggherrensPaalegg) return FORHOLDSSVAR.ikkeFrafallIkkeEget;
    return frafallMulig ? null : FORHOLDSSVAR.ikkeFrafallForSent;
  });

  // Svaret uten begrunnelsene og forbeholdet, så det ikke regnes på nytt for hvert tegn i et
  // tekstfelt (#1925).
  const utkast = $derived(
    forholdssvaret(
      { forSent, resultat: valg.resultat, begrunnelser: {}, forbehold: '' },
      u,
      kjernesak.regler,
      [],
      krav
    )!
  );
  const lagene = $derived(
    kjernesak.lagForUtkastet(utkast.svar[0]!, 'forhold', lagtTil?.dato || null)
  );
  // U-13 i BF-49, OV-U6: valget står bare i et svar lagt til som kjernen leser som en endringsordre
  // etter § 31.3 (`svaretBlirEndringsordre`), og følger med bare da.
  const kanVaereEndringsordre = $derived(
    !!lagtTil && blirEndringsordren(medStandpunktet, krav, kjernesak.regler, innsigelsene, true)
  );
  // Et svar lagt til etter byggherrens gjeldende svar er et nytt svar på det (HF-U29).
  const erstatter = $derived(
    lagtTil?.dato ? svaretLagtTilErstatter(kjernesak, u, 'forhold', lagtTil.dato) : undefined
  );
  const somLagtTil = (k: { type: 'brev'; svar: Svarutkast[] }) => {
    const n = somNyttSvar(k, erstatter);
    return kanVaereEndringsordre && valg.egenEndringsordre
      ? { ...n, endringsordre: true as const }
      : n;
  };
  // Byggherrens nye svar på det gjeldende svaret (HF-U29, T-2–T-4 i BF-08).
  const somSendt = (k: { type: 'brev'; svar: Svarutkast[] }) =>
    lagtTil ? somLagtTil(k) : somNyttSvar(k, valg.erstatter);
  const tilBrevet = $derived(lagtTil ? utkast : somSendt(utkast));
  const foersteSporsmaal = $derived(lagene?.ubesvart[0]?.spoersmaal);
  // GR-U12: kjernen stiller spørsmålet om varselet etter punkt 32.2 (#2279).
  const varseletStilt = $derived(stilt(lagene, 'grunnlag_varslet_i_tide'));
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
  // Et svar lagt til forhåndsvises med datoen, så kjernen regner det mot saken slik den var da.
  const etter = $derived(forhaandsvistSvar(kjernesak, somSendt(utkast), lagtTil));
  const nyttSvar = $derived(nyttSvarIUtkastet(u, etter, 'forhold'));
  const endringsordre = $derived(
    nyttSvar ? blirEndringsordre(nyttSvar.beslutningsgrunnlag) : false
  );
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
                  ? (oppgivelsen ?? FORHOLDSSVAR.linjeVarselIkkeForSent)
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
                tekst: forholdslinjen(s.resultat as Forholdsresultat, f, endringsordre),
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
          ? valg.tausOmVarselet
            ? LEGG_TIL.tausOmVarselet
            : forSent === null
              ? null
              : forSent
                ? FORHOLDSSVAR.varselJa
                : (oppgivelsen ?? FORHOLDSSVAR.varselNei)
          : valg.resultat === null
            ? null
            : svarteksten(valg.resultat, f, eo(valg.resultat, forSent));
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
        tekst:
          varseletStilt && forSent === null && !valg.tausOmVarselet
            ? FORHOLDSSVAR.manglerVarsel
            : null,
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
  <a href={`#${uid}-varsel${gjentarInnsigelsen(motVarselet, !!lagtTil) ? '-standpunkt' : ''}`}
    >{innsigelsenOmVarselet('32.2')}</a
  >
{/snippet}

{#snippet tidligereSvar()}
  <Knapp variant="lenke" kompakt dempet onclick={onleggtil}>{FORHOLDSSVAR.leggTilSvar}</Knapp>
{/snippet}

<Svarskjema
  forbeholdFoldet
  handling={!lagtTil && onleggtil ? tidligereSvar : undefined}
  lagfeil={lagene === null}
  {kjernesak}
  {u}
  spor="forhold"
  utkast={tilBrevet}
  medTekstene={(punktene) =>
    somSendt(forholdssvaret(medStandpunktet, u, kjernesak.regler, punktene, krav)!)}
  {lagtTil}
  {onavbrudd}
  svarerPaa={lagtTil ? kravbrevet : null}
  {onendre}
  {onlagttil}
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
        <!-- VS-U119: et svar lagt til kan la være å si noe om varselet (`Kortsvar`). -->
        <Kortsvar
          navn={`${uid}-varsel`}
          spoersmaal={FORHOLDSSVAR.varselSpoersmaal}
          valg={[
            { verdi: false, tekst: FORHOLDSSVAR.varselJa },
            { verdi: true, tekst: FORHOLDSSVAR.varselNei },
          ]}
          bind:verdi={() => motsatt(valg.forSent), (iTide) => velgForSent(motsatt(iTide))}
          bind:taus={() => !!valg.tausOmVarselet, (x) => (valg.tausOmVarselet = x)}
          lagtTil={!!lagtTil}
          innsigelsene={motVarselet}
          overskrift={`${uid}-sp-varsel`}
          feil={feil(`${uid}-varsel`)}
        />
        <!-- Den eneste forutsetningen i forholdet er innsigelsen etter punkt 32.2 (`ForutsetningIForholdet`). -->
        <Subsidiaersetning
          vis={forutsetninger.length > 0 && (forSent === true || !!valg.tausOmVarselet)}
        />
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
      {#if kanVaereEndringsordre}
        <Valg
          navn={`${uid}-endringsordre`}
          spoersmaal={FORHOLDSSVAR.egenEndringsordreSpoersmaal}
          valg={[{ verdi: true, tekst: FORHOLDSSVAR.egenEndringsordre }]}
          hjelp={FORHOLDSSVAR.egenEndringsordreHjelp}
          bind:verdi={
            () => valg.egenEndringsordre || null, (x) => (valg.egenEndringsordre = x === true)
          }
          avkrysning
          lett
        />
      {/if}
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
