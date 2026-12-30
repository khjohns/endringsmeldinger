/**
 * Nyttelastkontrollen: referansene i kommandoen og serverens utregning (B-13).
 * Kjøres etter forutsetningene. Serveren regner svaret på nytt og avviser en
 * kommando der klientens verdier er andre. En aksept bærer bare svaret og
 * regelversjonen; innholdet står i brevet (KA-U10 (opphevet av MM-U50)).
 */

import { kravetIBestridelsen, nulletISvaret } from './bestridelse.ts';
import { PARTEN } from '../frosset/ordlyd.ts';
import {
  kontrollerKunnskapsdatoen,
  NYTTELAST_I_VEDERLAGET,
  vurderingeneISvaretPaaVarselet,
  kontrollerHenvisningen,
} from '../spor/vederlag/kommando.ts';
import { svaretsVarsel, type Svaretsvarsel } from './standpunkter.ts';
import { UgyldigBeloep } from '../regler/beloep.ts';
import { UgyldigVurdering } from '../regler/feil.ts';
import { forbeholdetGjelder, type Subsidiaergrunn } from '../regler/forhold.ts';
import { ELDRE_SVAR } from './forutsetninger.ts';
import { klarOverUtgiftene, norskDato } from '../frosset/brevdeler.ts';
import { harElementet } from '../format/blanketten.ts';
import { dokumenterI, kalenderdag, registrertDato } from '../format/leser.ts';
import { erKalenderdato } from '../format/skjema.ts';
import { kunnskapsdatoIKommandoen, type Kommando, type Svarutkast } from './kommando.ts';
import {
  korrigertDato,
  kontrollerByttet,
  kontrollerKorrigering,
  kontrollerRettingen,
  NYTTELAST_I_FORHOLDET,
  svarPaaForholdet,
} from '../spor/forhold/kommando.ts';
import { grunnerFraForholdet } from '../spor/forhold/frysing.ts';
import { kravetUtkastetGjelder } from './svarutkast.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { iSporet } from '../frosset/byggeklosser.ts';
import { avvikIResultatet, regnUtSvar, utenforOmfanget } from '../frosset/utregning.ts';

import { svaretPaaForholdet, svaretSomKanGodtas } from '../utledning/gjeldende.ts';
import { svarkjeden } from '../utledning/kontroller.ts';
import { beggeDelene } from '../utledning/bortfallet.ts';
import { gjeldendeDokumenter, harSagtNoe, korrespondansefeil } from '../utledning/dokumentene.ts';
import type { DokumentISaken, Utledning } from '../utledning/typer.ts';
import { feilIValget } from '../utledning/foresporsler.ts';
import { foresporselForFristsvar } from '../spor/frist/utledning.ts';
import { harHattInnsigelse } from '../utledning/innsigelser.ts';
import {
  kontrollerFristhenvisningen,
  NYTTELAST_I_FRISTEN,
  vurderingeneISvaretPaaFristvarselet,
} from '../spor/frist/kommando.ts';
import { godkjennerDager } from '../spor/frist/format.ts';
import { godkjennerBeloepIEtLedd } from '../spor/vederlag/format.ts';
import { ugyldigAkseptfrist, utenAkseptfrist } from '../regler/akseptfrist.ts';
import {
  avvis,
  erFristvarselhjemmel,
  erStandpunktTilVarsel,
  type Avvisning,
  type HenvisningTilHendelse,
  type Krav,
  type Kravspor,
  type Part,
  type Spor,
  type Standpunkt,
  erKravspor,
} from '../typer.ts';
import { DATOEN_GJELDER } from '../spor/forhold/format.ts';

/**
 * Standpunktene i et svarutkast med serverens utregning, lest slik brevet lagrer dem.
 * Skrivingen bygger dem én gang per svar, og brevet lagrer de samme (#804).
 */
export type Svarstandpunkter = (
  s: Svarutkast,
  utregning: Record<string, unknown>,
  /** Kravversjonen svaret gjelder, eller varselet som står alene (VS-U79). */
  krav: Krav | Svaretsvarsel,
  /** Påberopelsen svaret er regnet mot (#342), `null` i forholdet. */
  paaberopelse: Krav | null
) => Standpunkt[];

/** Det som er sporets eget i nyttelastkontrollen (#1783). */
export interface Sporsnyttelast {
  /** Det som hindrer svaret fordi en begrunnelse mangler (KA-U46 punkt 1–3), eller `null`. */
  begrunnelse(s: Svarutkast, krav: Krav, regler: Regelsett): Avvisning | null;
  /**
   * Det i svaret som strider mot partens tidligere svar i sporet, eller `null`.
   */
  svarsperre(s: Svarutkast, krav: Krav, p: Utledning): Avvisning | null;
  /** Det i kravet som strider mot kravversjonene før i sporet, eller `null`. */
  kravsperre(k: Extract<Kommando, { type: 'krav' }>, u: Utledning): Avvisning | null;
  /** Det som hindrer varslene kravet viser til (VS-U146 punkt 9 og 10), eller `null`. */
  varselsperre?(
    k: Extract<Kommando, { type: 'krav' }>,
    u: Utledning,
    regler: Regelsett
  ): Avvisning | null;
  /** Utdypningen kravet i sporet må ha under den låste teksten (`kravetsUtdypning`), eller `null`. */
  utdypning(k: Extract<Kommando, { type: 'krav' }>, regler: Regelsett): Avvisning | null;
  /** Datoene TE oppgir i kravet i sporet og det de gjelder (`oppgitteDatoerI`). */
  oppgitteDatoerIKravet(k: Extract<Kommando, { type: 'krav' }>): readonly OppgittDato[];
}

/** Nyttelastkontrollen i hvert spor. */
const NYTTELAST: Record<Spor, Sporsnyttelast> = {
  forhold: NYTTELAST_I_FORHOLDET,
  vederlag: NYTTELAST_I_VEDERLAGET,
  frist: NYTTELAST_I_FRISTEN,
};

/** Nyttelastkontrollen i sporet (`iSporet`). */
const nyttelastI = (spor: Spor): Sporsnyttelast => iSporet(NYTTELAST, spor);

export type Forholdsvilkaar = { art: 'ubesvart' } | { art: 'avvist'; grunner: Subsidiaergrunn[] };

/** GR-U34 punkt 11 og 14, VS-U169, GFK-U41. Et nytt brev leses mot gjeldende påberopelse. */
export function forholdetISvarbrevet(
  svar: readonly Svarutkast[],
  u: Utledning
): { ubesvarteTeller: boolean; vilkaar?: Forholdsvilkaar } {
  if (kanViseTilSvarUtenfor(u, svar))
    return { ubesvarteTeller: false, vilkaar: { art: 'ubesvart' } };
  const nytt = svar.find((s) => s.spor === 'forhold');
  const grunnlag = nytt
    ? {
        spor: 'forhold' as const,
        ...svarPaaForholdet(nytt.vurderinger, kravetUtkastetGjelder(u, nytt), u),
      }
    : svaretPaaForholdet(u);
  const grunner = grunnlag ? grunnerFraForholdet(grunnlag) : [];
  return {
    ubesvarteTeller: nytt?.vurderinger.resultat === 'godkjent',
    vilkaar: grunner.length ? { art: 'avvist', grunner } : undefined,
  };
}

/** Kommandoen og fullmakten skal bygge på de samme valgene i svaret (C5).
 * Også byggherren kan vise til en forespørsel som ikke står i fristkravet. */
export function utregningForSvarutkast(s: Svarutkast, krav: Krav, u: Utledning, regler: Regelsett) {
  return regnUtSvar(
    s.spor,
    s.vurderinger,
    {
      krav,
      paaberopelse: erKravspor(s.spor) ? u.spor.forhold.gjeldendeKrav : null,
      foresporsel:
        s.spor === 'frist' ? foresporselForFristsvar(u, s.vurderinger.foresporsler, krav) : null,
    },
    regler
  );
}

/**
 * MM-U34 punkt 4, 6 og 7: også en revisjon som senker det byggherren har godkjent, en
 * påberopelse etter et «i tide» og et avslag etter et frafall godtas. Løsningen avgjør
 * ikke om endringen er rettslig virksom (MM-U12 (opphevet av MM-U50)).
 */
function kontrollerSvar(
  s: Svarutkast,
  u: Utledning,
  regler: Regelsett,
  svarstandpunkter: Svarstandpunkter,
  utdypningKreves: boolean
): Avvisning | null {
  if (s.spor === 'vederlag' && s.bare_varselet)
    return avvis('UGYLDIG_VURDERING', 'Svaret må gjelde kravet eller et varsel for seg.');
  const varselet = svaretsVarsel(u, s);
  const funnet = u.spor[s.spor].gjeldendeKrav;
  const krav = varselet ? null : funnet;
  // VS-U96 punkt 38: svaret bare på varselet gjelder også den gjeldende kravversjonen.
  if ((!varselet || s.bare_varselet) && (!funnet || s.gjelder !== funnet.id))
    return avvis('FEIL_KRAVREFERANSE', 'Svaret må gjelde den gjeldende versjonen av kravet.');
  if (s.bare_varselet && !varselet)
    return avvis(
      'INGEN_VARSEL',
      'Svaret kan gjelde bare varselet når kravet selv er varselet etter punkt 33.4, 34.3.3 eller 34.4.'
    );
  const paaberopelse = erKravspor(s.spor) ? u.spor.forhold.gjeldendeKrav : null;
  if (erKravspor(s.spor) && !paaberopelse)
    return avvis('PAABEROPELSE_IKKE_SENDT', 'Påberopelsen må være sendt før svaret.');
  if (s.regelversjon !== regler.versjon)
    return avvis(
      'ANNEN_REGELVERSJON',
      `Svaret er regnet ut med regelversjon ${s.regelversjon}, serveren bruker ${regler.versjon}.`
    );
  if (varselet) return kontrollerSvaretPaaVarselet(s, varselet, u, svarstandpunkter, paaberopelse!);
  if (!krav) throw new Error('Svaret gjelder verken et krav eller et varsel.');
  if (s.spor === 'frist') {
    const feil = feilIValget(u, s.vurderinger.foresporsler, true);
    if (feil) return avvis('UGYLDIG_VURDERING', feil);
  }
  const utenfor = utenforOmfanget(s.spor, s.vurderinger as Record<string, unknown>);
  if (utenfor)
    return avvis('VURDERING_UTENFOR_KJERNEN', `Kjernen kan ikke lagre vurderingen: ${utenfor}.`);
  let server: Record<string, unknown>;
  try {
    server = utregningForSvarutkast(s, krav, u, regler);
  } catch (feil) {
    // #550: et beløp som ikke er et tall, er en ugyldig vurdering, ikke en feil på serveren.
    if (feil instanceof UgyldigVurdering || feil instanceof UgyldigBeloep)
      return avvis('UGYLDIG_VURDERING', `Vurderingene kan ikke regnes ut: ${feil.message}.`);
    throw feil;
  }
  const sperre = nyttelastI(s.spor).svarsperre(s, krav, u) ?? nulletISvaret(s, krav, u);
  if (sperre) return sperre;
  // #520: et felt som ikke gjelder kategorien, avvises av utregningen før dette. Skrivingen
  // registrerer standpunktene og utregningen for brevet her (#814).
  if (erKravspor(s.spor)) svarstandpunkter(s, server, krav, paaberopelse);
  const avvik = avvikIResultatet(s.spor, s.resultat, server);
  if (avvik.length)
    return avvis(
      'ANNET_RESULTAT',
      `Serveren regner ut ${avvik.map((a) => `${a.sti}=${a.serveren}`).join(', ')}.`
    );
  return utdypningKreves ? nyttelastI(s.spor).begrunnelse(s, krav, regler) : null;
}

/**
 * VS-U79: svaret på et varsel som står alene, regnes mot påberopelsen
 * som et svar på kravet, men har ingen utregning. Vurderingene prøves etter VS-U77 punkt 30 og 31
 * og VS-U87 punkt 32 (`vurderingeneISvaretPaaVarselet`). Om svaret kan gis, også der saken gjelder
 * en endring (OV-U89 punkt 13), prøver forutsetningene (punkt 33, `hindrerSvaretPaaVarselet`).
 */
function kontrollerSvaretPaaVarselet(
  s: Svarutkast,
  varselet: Svaretsvarsel,
  u: Utledning,
  svarstandpunkter: Svarstandpunkter,
  paaberopelse: Krav
): Avvisning | null {
  const feil = erFristvarselhjemmel(varselet.hjemmel)
    ? vurderingeneISvaretPaaFristvarselet(s, { id: varselet.id, hjemmel: varselet.hjemmel }, u)
    : vurderingeneISvaretPaaVarselet(s, { id: varselet.id, hjemmel: varselet.hjemmel }, u);
  if (feil) return feil;
  if (s.spor === 'frist' && Object.keys(s.resultat).length)
    return avvis('ANNET_RESULTAT', 'Svaret på varselet kan ikke angi dager.');
  svarstandpunkter(s, {}, varselet, paaberopelse);
  const avvik = avvikIResultatet(s.spor, s.resultat, {});
  return avvik.length
    ? avvis(
        'ANNET_RESULTAT',
        `Serveren regner ut ${avvik.map((a) => `${a.sti}=${a.serveren}`).join(', ')}.`
      )
    : null;
}

/**
 * VS-U110: avvisningen når ingen av standpunktene i svarene på varselet sier noe om varselet.
 * Felles for sendingen (`medSvarPaaVarsler`) og utkastflaten (`spoersmaalIVarselsvaret`), så
 * predikatet, terskelen og teksten har ett hjem (#2821).
 */
export function utenInnsigelseAvvisning(
  svarene: readonly { spor: Spor; gjelder: string; standpunkter: Standpunkt[] }[],
  u: Utledning
): Avvisning | null {
  return svarene.some((x) => !x.standpunkter.some((st) => sierNoeOmVarselet(st, x, u)))
    ? avvis(
        'INGEN_INNSIGELSE',
        'Svaret på varselet sier bare at byggherren ikke har noen innsigelse. Da trenger byggherren ikke svare.'
      )
    : null;
}

/**
 * VS-U110: standpunktene i svarene på et varsel i kommandoen, slik `svarstandpunkter` lagrer dem.
 * `utenInnsigelse` avviser kommandoen når ingen av dem sier noe om varselet. Det avgjøres for
 * svarene i brevet samlet.
 */
function medSvarPaaVarsler(svarstandpunkter: Svarstandpunkter) {
  const svarene: { spor: Spor; gjelder: string; standpunkter: Standpunkt[] }[] = [];
  const kontroll: Svarstandpunkter = (s, utregning, krav, paaberopelse) => {
    const standpunkter = svarstandpunkter(s, utregning, krav, paaberopelse);
    if (!('spor' in krav)) svarene.push({ spor: s.spor, gjelder: s.gjelder, standpunkter });
    return standpunkter;
  };
  const utenInnsigelse = (u: Utledning): Avvisning | null => utenInnsigelseAvvisning(svarene, u);
  return { kontroll, utenInnsigelse };
}

/**
 * VS-U110: standpunktet i svaret på varselet som gjør at svaret kan sendes. Det er en påberopelse av
 * at varselet kom for sent, en oppgivelse av en påberopelse fra før, eller standpunktet til
 * justeringen etter § 34.3.3. «I tide» uten påberopelse før står ikke i brevet (VS-U108).
 * Eksportert for utkastflaten (`svarskjema.ts`): den leser VS-U110-avvisningen før brevet lages.
 */
export function sierNoeOmVarselet(
  st: Standpunkt,
  { spor }: { spor: Spor; gjelder: string },
  u: Utledning
): boolean {
  if (st.art === 'justering' || st.art === 'ikke_svar') return true;
  if (!erStandpunktTilVarsel(st)) return false;
  if (!st.iTide) return true;
  return harHattInnsigelse(u, spor, st);
}

/**
 * Det TEs krav må ha under den låste teksten: beskrivelsen av pålegget i et varsel
 * etter § 32.2 (GR-U15) og begrunnelsen for dagene i et fristkrav (§ 33.6.1,
 * KA-U33). Leser bare om utdypningen finnes; appen vurderer ikke om den er
 * tilstrekkelig (KA-U19).
 */
function kravetsUtdypning(
  k: Extract<Kommando, { type: 'krav' }>,
  regler: Regelsett
): Avvisning | null {
  if (k.utdypning?.trim()) return null;
  return nyttelastI(k.spor).utdypning(k, regler);
}

export type OppgittDato = {
  dato: unknown;
  gjelder: string;
  /** Parten som oppgir datoen, eller `null` når det er den som legger til dokumentet. */
  av: 'Totalentreprenøren' | null;
};

/**
 * Datoene parten oppgir i kommandoen og det de gjelder: datoen varslingsplikten løper fra i påberopelsen
 * (VS-U26) eller i en korrigering, datoen for et varsel i et dokument (VS-U146 punkt 10), eller dagen
 * dokumentet ble sendt (OV-U150 punkt 2).
 */
function oppgitteDatoerI(k: Kommando): readonly OppgittDato[] {
  if (k.type === 'registrert_brev')
    return [{ dato: k.sendt, gjelder: 'dokumentet ble sendt', av: null }];
  if (k.type === 'korrigering') {
    const { felt, dato } = korrigertDato(k);
    return [{ dato, gjelder: DATOEN_GJELDER[felt], av: 'Totalentreprenøren' }];
  }
  return k.type === 'krav' ? nyttelastI(k.spor).oppgitteDatoerIKravet(k) : [];
}

/**
 * En dato parten oppgir (`oppgitteDatoerI`), kan ikke være etter brevets dato, som er
 * serverens (VS-U8) i norsk tid. Det er en kontroll av en dato som ikke kan
 * stemme; om varselet kom i tide, vurderes ikke (arbeidsvalg 1 i #664, samme form
 * som KA-U36 (opphevet av KA-U46)). `brevetsDato` er en kalenderdag, ÅÅÅÅ-MM-DD, fra `registrertDato`;
 * dagene sammenliknes som tekst, så et tidspunkt kaster (#870).
 */
export function oppgittDatoEtterBrevet(k: Kommando, brevetsDato: string): Avvisning | null {
  if (!erKalenderdato(brevetsDato))
    throw new Error(`Brevets dato ${brevetsDato} er ikke en kalenderdag på formen ÅÅÅÅ-MM-DD.`);
  const kunnskapsdato = kunnskapsdatoEtterBrevet(k, brevetsDato);
  if (kunnskapsdato) return kunnskapsdato;
  const oppgitt = oppgitteDatoerI(k).find((o) => dagenEtter(o.dato, brevetsDato));
  const dag = oppgitt && dagenEtter(oppgitt.dato, brevetsDato);
  if (!dag) return null;
  return avvis(
    'DATO_ETTER_BREVET',
    oppgitt.av === null
      ? `Dokumentet er oppgitt sendt ${norskDato(dag)}, etter dagen det legges til, ${norskDato(brevetsDato)}.`
      : `${oppgitt.av} har oppgitt at ${oppgitt.gjelder} ${norskDato(dag)}, etter brevets dato ${norskDato(brevetsDato)}.`
  );
}

/**
 * Dagen `dato` gjelder, når den er etter `dag`, ellers `null`. Dagene sammenliknes som
 * kalenderdager, og en dato som ikke kan leses, sperrer ikke, som når den mangler (KA-U38, #766).
 */
function dagenEtter(dato: unknown, dag: string): string | null {
  const dagen = typeof dato === 'string' ? kalenderdag(dato) : null;
  return dagen !== null && dagen > dag ? dagen : null;
}

/**
 * VS-U83 (VS-U86 punkt 12a): kunnskapsdatoen etter § 34.1.3 er ikke senere enn datoen brevet med
 * opplysningen er sendt. Andre datoer i saken sperrer ikke.
 * Eksportert slik at varslingsskjemaet leser samme predikat med datoen det sender (#2821).
 */
export function kunnskapsdatoEtterBrevet(k: Kommando, brevetsDato: string): Avvisning | null {
  const dag = dagenEtter(kunnskapsdatoIKommandoen(k), brevetsDato);
  if (dag === null) return null;
  return avvis(
    'DATO_ETTER_BREVET',
    `Totalentreprenøren har oppgitt ${klarOverUtgiftene(dag)}, etter datoen brevet sendes, ${norskDato(brevetsDato)}.`
  );
}

/** Hvorfor et svar ikke kan ha en akseptfrist (HF-U23 punkt 1), som meldingen sier det. */
const UTEN_AKSEPTFRIST = {
  forholdet: 'Et svar på påberopelsen av forholdet har ingen akseptfrist.',
  avslag:
    'Svaret godkjenner verken beløp eller dager, prinsipalt eller subsidiært, og kan ikke ha en akseptfrist.',
  hele_kravet: 'Svaret godkjenner hele kravet og kan ikke ha en akseptfrist.',
} as const;

/** Svaret godkjenner beløp eller dager i minst ett alternativ, lest gjennom formatfila for sporet. */
const GODKJENNER_BELOEP_ELLER_DAGER: Record<
  Kravspor,
  (utregning: Record<string, unknown>) => boolean
> = {
  vederlag: godkjennerBeloepIEtLedd,
  frist: godkjennerDager,
};

/** Det som hindrer akseptfristen etter HF-U23 punkt 2, som meldingen sier det. */
function ugyldigFrist(
  grunn: NonNullable<ReturnType<typeof ugyldigAkseptfrist>>,
  frist: string,
  svardato: string
): string {
  if (grunn === 'finnes_ikke') return `Akseptfristen ${frist} finnes ikke i kalenderen.`;
  const dato = `Akseptfristen ${norskDato(frist)}`;
  if (grunn === 'foer_svaret') return `${dato} er før datoen for svaret, ${norskDato(svardato)}.`;
  return `${dato} er en ${grunn === 'loerdag' ? 'lørdag' : 'helligdag eller høytidsdag'}.`;
}

/**
 * HF-U23 punkt 1 og 2: akseptfristen i hvert svar i brevet, kontrollert mot svaret slik det er
 * frosset (`sammenfall`) og mot brevets dato, en kalenderdag i norsk tid. `svarene` er svarene i
 * formen brevet lagrer dem.
 */
export function akseptfristeneIBrevet(
  svarene: readonly Record<string, unknown>[],
  brevetsDato: string
): Avvisning | null {
  for (const s of svarene) {
    const frist = s.akseptfrist;
    if (typeof frist !== 'string') continue;
    const spor = s.spor as Spor;
    const uten = utenAkseptfrist({
      spor,
      godkjennerNoe:
        erKravspor(spor) &&
        GODKJENNER_BELOEP_ELLER_DAGER[spor]((s.utregning ?? {}) as Record<string, unknown>),
      sammenfall: s.godkjenner_hele_kravet === true,
    });
    if (uten) return avvis('AKSEPTFRIST_IKKE_TILLATT', UTEN_AKSEPTFRIST[uten]);
    const ugyldig = ugyldigAkseptfrist(frist, brevetsDato);
    if (ugyldig)
      return avvis('AKSEPTFRIST_UGYLDIG_DATO', ugyldigFrist(ugyldig, frist, brevetsDato));
  }
  return null;
}

/**
 * OV-U17, OV-U18: en retting viser til et dokument tidligere i saken, fra samme side. Er det rettet, rettes
 * det siste i kjeden.
 */
function retting(retter: string, part: Part, u: Utledning): Avvisning | null {
  const d = u.dokumentene.find((x) => x.id === retter);
  if (!d) return avvis('RETTER_IKKE_EN_REGISTRERING', 'Rettingen må gjelde et dokument i saken.');
  if (d.lagtTilAv !== part)
    return avvis(
      'FEIL_PART',
      `Dokumentet er lagt til av ${PARTEN[d.lagtTilAv]}, og bare ${PARTEN[d.lagtTilAv]} kan rette det.`
    );
  if (d.rettetAv !== null)
    return avvis(
      'REGISTRERINGEN_ER_RETTET',
      u.dokumentene.some((x) => x.id === d.rettetAv)
        ? 'Dokumentet er alt rettet. Rett det siste.'
        : 'Dokumentet er rettet bort fordi det ikke hører til saken. Hører det til saken likevel, legges det til på nytt.'
    );
  return null;
}

/**
 * OV-U130, OV-U131: dokumentet er samme korrespondanse som et dokument motparten har lagt til og ikke
 * rettet, og en av partene har sagt noe i begge. En henvisning til et eget dokument er en retting (`retter`).
 */
function sammeKorrespondansen(
  k: Extract<Kommando, { type: 'registrert_brev' }>,
  part: Part,
  u: Utledning
): Avvisning | null {
  if (k.samme_korrespondanse === undefined) return null;
  const d = u.dokumentene.find((x) => x.id === k.samme_korrespondanse);
  switch (korrespondansefeil(part, k, d)) {
    case null:
      return null;
    case 'INGEN_KORRESPONDANSE':
      return avvis(
        'INGEN_KORRESPONDANSE',
        'Henvisningen må gjelde et dokument motparten har lagt til i saken.'
      );
    case 'FEIL_PART':
      return avvis(
        'FEIL_PART',
        `Dokumentet er lagt til av ${PARTEN[part]}. Er det feil, legges det til på nytt med henvisning til det som skal rettes.`
      );
    case 'REGISTRERINGEN_ER_RETTET':
      return avvis('REGISTRERINGEN_ER_RETTET', 'Dokumentet er rettet. Vis til det siste.');
    case 'ULIK_AVSENDER':
      return avvis(
        'ULIK_AVSENDER',
        'Det motparten har lagt til, er sagt av en annen part, så det kan ikke være samme korrespondanse.'
      );
  }
}

/** ID-en til et punkt i en retting er til et punkt i dokumentet som rettes, så punktet beholder ID-en. */
function punkteneIRettingen(
  k: Extract<Kommando, { type: 'registrert_brev' }>,
  u: Utledning
): Avvisning | null {
  const rettet = u.dokumentene.find((d) => d.id === k.retter);
  return k.innhold.every((p) => p.id === undefined || rettet?.innhold.some((x) => x.id === p.id))
    ? null
    : avvis('UKJENT_PUNKT', 'Et punkt i rettingen finnes ikke i dokumentet som rettes.');
}

/**
 * OV-U150 punkt 3: det et punkt svarer på, står i saken med datoen. Det er et brev eller et dokument,
 * eventuelt et element eller et punkt i det.
 */
function detPunkteneSvarerPaa(
  k: Extract<Kommando, { type: 'registrert_brev' }>,
  u: Utledning
): Avvisning | null {
  const finnes = ({ hendelse, element, dato }: HenvisningTilHendelse): boolean => {
    const dokumentet = u.dokumentene.find((d) => d.id === hendelse);
    if (dokumentet)
      return (
        dokumentet.sendt === dato &&
        (element === undefined || dokumentet.innhold.some((p) => p.id === element))
      );
    const brevet = [...dokumenterI(u.journal)].find((d) => d.id === hendelse);
    return (
      brevet !== undefined &&
      registrertDato(brevet) === dato &&
      (element === undefined || harElementet(brevet, element))
    );
  };
  return k.innhold.every((p) => p.svarer_paa === undefined || finnes(p.svarer_paa))
    ? null
    : avvis('INGEN_BREV', 'Det dokumentet svarer på, finnes ikke i saken med den datoen.');
}

/**
 * GR-U34 punkt 6: dokumentene byggherren kan vise til: dem byggherren har sagt noe i, som ikke er rettet.
 * Skjemaet tilbyr de samme.
 */
export const korrespondansenFraByggherren = (u: Utledning): DokumentISaken[] =>
  gjeldendeDokumenter(u).filter((d) => harSagtNoe(d, 'BH'));

/** GR-U34 og VS-U168. Skjemaet og kommandoen bruker grunnlaget for det nye brevet. */
export function kanViseTilSvarUtenfor(u: Utledning, svar: readonly { spor: Spor }[]): boolean {
  return forbeholdetGjelder(svar, svaretPaaForholdet(u) !== null, u.frafalt);
}

/**
 * GR-U34 punkt 1 og 6, OV-U45, GR-U43: et brev fra løsningen som svarer på vederlag eller frist
 * mens forholdet er ubesvart, kan vise til byggherrens svar på påberopelsen utenfor løsningen, og
 * har ellers forbeholdet. Dokumentet i saken er ikke rettet, og datoen er ikke etter brevet. Om byggherren har svart, kontrolleres ikke (punkt 7).
 */
function svaretUtenforLoesningen(
  k: Extract<Kommando, { type: 'brev' | 'revisjon' }>,
  u: Utledning,
  brevetsDato: string
): Avvisning | null {
  const svaret = k.svart_utenfor_loesningen;
  if (svaret === undefined) return null;
  if (!kanViseTilSvarUtenfor(u, [k.svar].flat()))
    return avvis(
      'INGEN_SPOERSMAAL_OM_SVAR_UTENFOR_LOESNINGEN',
      'Forholdet er besvart eller avklart, eller brevet svarer på forholdet, så brevet viser ikke til et svar utenfor løsningen.'
    );
  if ('dato' in svaret && !svaret.identifikasjon.trim())
    return avvis('UGYLDIG_FORM', 'Identifikasjonen av dokumentet med svaret er tom.');
  if ('dato' in svaret)
    return erKalenderdato(svaret.dato) && dagenEtter(svaret.dato, brevetsDato) === null
      ? null
      : avvis(
          'UGYLDIG_DATO',
          `Datoen for svaret utenfor løsningen, ${svaret.dato}, er ikke en dag til og med datoen for brevet.`
        );
  if (!korrespondansenFraByggherren(u).some((d) => d.id === svaret.korrespondanse))
    return avvis(
      'INGEN_KORRESPONDANSE',
      'Henvisningen må gjelde et dokument byggherren har sagt noe i, som er lagt til i saken og ikke rettet.'
    );
  return null;
}

/**
 * MM-U47 punkt 2, OV-U150 punkt 6: innlegget viser til et brev i saken, eller til et dokument som ikke er
 * rettet (OV-U17, OV-U18).
 */
function henvisningenIInnlegget(gjelder: string, u: Utledning): Avvisning | null {
  if ([...dokumenterI(u.journal), ...gjeldendeDokumenter(u)].some((d) => d.id === gjelder))
    return null;
  return avvis(
    'INGEN_BREV',
    'Innlegget må vise til et brev i saken, eller til et dokument som ikke er rettet.'
  );
}

/**
 * `utdypningKreves` er usann i forhåndsvisningen: utdypningen endrer ikke den låste
 * teksten, så klienten kan vise teksten før begrunnelsen er skrevet (A1).
 */
export function nyttelastkontroll(
  k: Kommando,
  part: Part,
  u: Utledning,
  regler: Regelsett,
  svarstandpunkter: Svarstandpunkter,
  brevetsDato: string,
  utdypningKreves = true
): Avvisning | null {
  if (k.type === 'brev' || k.type === 'revisjon') {
    const hinder = svaretUtenforLoesningen(k, u, brevetsDato);
    if (hinder) return hinder;
  }
  switch (k.type) {
    case 'krav':
      return (
        kravsperren(k, u) ??
        nyttelastI(k.spor).varselsperre?.(k, u, regler) ??
        (utdypningKreves ? kravetsUtdypning(k, regler) : null)
      );
    case 'brev':
      return svarbrevet(k, u, regler, svarstandpunkter, utdypningKreves);
    case 'revisjon':
      return revisjonen(k, u, regler, svarstandpunkter, utdypningKreves);
    case 'aksept':
      return aksepten(k, u, regler);
    case 'registrert_brev':
      return (
        (k.retter === undefined ? null : retting(k.retter, part, u)) ??
        punkteneIRettingen(k, u) ??
        sammeKorrespondansen(k, part, u) ??
        detPunkteneSvarerPaa(k, u)
      );
    case 'ikke_i_saken':
      return retting(k.retter, part, u);
    case 'kunnskapsdato':
      return kontrollerKunnskapsdatoen(k, u);
    case 'send_varsel':
    case 'trekk':
    case 'foresporsel':
    case 'ingen_krav':
      return null;
    case 'foresporselssvar': {
      const feil = feilIValget(u, k.svarer_paa);
      return feil ? avvis('INGEN_FORESPORSEL', feil) : null;
    }
    case 'innlegg':
      return henvisningenIInnlegget(k.gjelder, u);
    case 'korrigering':
      return kontrollerKorrigering(k, u);
    case 'bytte_av_varsel':
      return kontrollerByttet(k, u);
    case 'retting_av_varseldato':
      return kontrollerRettingen(k, u);
    case 'viser_til_varsel':
      return k.spor === 'frist'
        ? kontrollerFristhenvisningen(k.til, u)
        : kontrollerHenvisningen(k, u);
  }
}

/** Det i kravet som strider mot bestridelsen eller kravversjonene før (`Sporsnyttelast.kravsperre`). */
export const kravsperren = (
  k: Extract<Kommando, { type: 'krav' }>,
  u: Utledning
): Avvisning | null => kravetIBestridelsen(k, u) ?? nyttelastI(k.spor).kravsperre(k, u);

function svarbrevet(
  k: Extract<Kommando, { type: 'brev' }>,
  u: Utledning,
  regler: Regelsett,
  svarstandpunkter: Svarstandpunkter,
  utdypningKreves: boolean
): Avvisning | null {
  // #2451, VS-U96 punkt 33.
  if (k.svar.some((s) => k.svar.some((x) => x !== s && x.spor === s.spor) && !svaretsVarsel(u, s)))
    return avvis(
      'FEIL_KRAVREFERANSE',
      'To svar i samme spor i ett brev må gjelde hvert sitt varsel som står alene.'
    );
  const paaVarsler = medSvarPaaVarsler(svarstandpunkter);
  for (const s of k.svar) {
    const a = kontrollerSvar(s, u, regler, paaVarsler.kontroll, utdypningKreves);
    if (a) return a;
  }
  return paaVarsler.utenInnsigelse(u);
}

function revisjonen(
  k: Extract<Kommando, { type: 'revisjon' }>,
  u: Utledning,
  regler: Regelsett,
  svarstandpunkter: Svarstandpunkter,
  utdypningKreves: boolean
): Avvisning | null {
  // VS-U77 punkt 33: det nye svaret på et varsel erstatter det forrige på samme varsel.
  // VS-U96 punkt 33 og 38: svarene bare på varselet er én kjede på tvers av kravversjonene.
  const varsel = svaretsVarsel(u, k.svar);
  const kjeden = svarkjeden(
    { ...k.svar, bareVarselet: k.svar.bare_varselet === true },
    varsel?.hjemmel
  );
  const forrige = varsel
    ? beggeDelene(u, k.svar.spor)
        .flatMap((s) => s.svarPaaVarsler)
        .filter((x) => svarkjeden(x) === kjeden)
        .at(-1)
    : u.spor[k.svar.spor].gjeldendeSvar;
  if (k.erstatter !== forrige?.id)
    return avvis('FEIL_SVARREFERANSE', 'Svaret er endret eller gjelder et tidligere krav.');
  if (!k.svar.bare_varselet && k.svar.gjelder !== forrige.gjelder)
    return avvis(
      'FEIL_SVARREFERANSE',
      'Revisjonen gjelder en annen versjon av kravet enn svaret den erstatter.'
    );
  const paaVarsler = medSvarPaaVarsler(svarstandpunkter);
  return (
    kontrollerSvar(k.svar, u, regler, paaVarsler.kontroll, utdypningKreves) ??
    paaVarsler.utenInnsigelse(u)
  );
}

function aksepten(
  k: Extract<Kommando, { type: 'aksept' }>,
  u: Utledning,
  regler: Regelsett
): Avvisning | null {
  // KA-U88 punkt 7, KA-U92: aksepten gjelder svaret `svaretSomKanGodtas` gir.
  if (k.svar !== svaretSomKanGodtas(u, k.spor)?.id)
    return avvis(
      'IKKE_GJELDENDE_SVAR',
      u.svar[k.svar]?.svar.spor === k.spor
        ? ELDRE_SVAR(k.spor)
        : `Aksepten gjelder ikke et svar byggherren har sendt på ${k.spor === 'forhold' ? 'påberopelsen' : 'kravet'}.`
    );
  if (k.regelversjon !== regler.versjon)
    return avvis(
      'ANNEN_REGELVERSJON',
      `Aksepten er forhåndsvist med regelversjon ${k.regelversjon}, serveren bruker ${regler.versjon}. Last inn saken på nytt.`
    );
  return null;
}
