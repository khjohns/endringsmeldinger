/**
 * Lesereglene som går på tvers av radene: kravkjedene, svarene, standpunktene, henvisningene,
 * trekkene, rettingene og varslene. Det som er sporets eget, slås opp gjennom `KONTROLLER`
 * (#1783). Bryter en rad dem, er saken ikke forstått (MM-U2).
 */

import { erRegistrert } from '../format/leser.ts';
import { KONTROLLER_I_VEDERLAGET } from '../spor/vederlag/utledning.ts';
import { KONTROLLER_I_FRISTEN } from '../spor/frist/utledning.ts';
import { varslerOgsaaEtter3412 } from '../regler/vederlag.ts';
import { sammenfallStemmer } from '../frosset/standpunkt.ts';
import { iSporet } from '../frosset/byggeklosser.ts';
import type { ForesporselOgSvar } from '../spor/frist/frysing.ts';
import {
  type Dokument,
  erKravpostvarselhjemmel,
  erSvarbarVarselhjemmel,
  erVarselhjemmel,
  type Krav,
  type Spor,
  SPOR,
  type Standpunkt,
  type Svar,
  type Varselhjemmel,
  VARSELSPOR,
  erKravspor,
} from '../typer.ts';
import { KONTROLLER_I_FORHOLDET } from '../spor/forhold/utledning.ts';
import type {
  Bakover,
  Element,
  FaltFoer,
  GjaldtVedSvaret,
  Henvisning,
  LestVarsel,
  Sporskontroller,
  Sporutledning,
  Ugyldig,
  Utsagn,
} from './typer.ts';
import { kravSomVarsler, varseletFoerSvaret } from './varslene.ts';

const REGELVERSJON_VS_U98 = 152;

/**
 * Kjeden et svar står i: kravversjonen eller varselet det gjelder, og for svarene bare på varselet i
 * et spor én kjede på tvers av kravversjonene, fordi varselet er det samme (VS-U96 punkt 33 og 38).
 */
export const svarkjeden = (s: Pick<Svar, 'spor' | 'gjelder' | 'bareVarselet'>): string =>
  s.bareVarselet ? `bare_varselet ${s.spor}` : s.gjelder;

/** Kontrollene i hvert spor. */
const KONTROLLER: Record<Spor, Sporskontroller> = {
  forhold: KONTROLLER_I_FORHOLDET,
  vederlag: KONTROLLER_I_VEDERLAGET,
  frist: KONTROLLER_I_FRISTEN,
};

/** Kontrollene i sporet (`iSporet`). */
export const kontrollerI = (spor: Spor): Sporskontroller => iSporet(KONTROLLER, spor);

/**
 * Kravversjonene i hvert spor er én kjede: den første erstatter ingenting, og hver
 * neste erstatter den forrige (KA-U2). Etter at kravene i sporet er falt bort, begynner en ny kjede
 * (OV-U144 punkt 3).
 */
export function kontrollerKravkjedene(
  spor: Record<Spor, Sporutledning>,
  faltFoer: FaltFoer,
  ugyldig: Ugyldig
): void {
  for (const n of SPOR) {
    spor[n].krav.forEach((k, i, krav) => {
      const forrige =
        krav
          .slice(0, i)
          .filter((x) => !faltFoer(k.id, x.id))
          .at(-1)?.id ?? null;
      if (k.erstatter !== forrige)
        ugyldig(k.id, 'kravversjonene i sporet er ikke én kjede der hver erstatter den forrige');
    });
  }
}

/** Hvert svar viser bakover til kravet, svaret det reviderer og påberopelsesversjonen. */
export function kontrollerSvarene(
  alleSvar: Map<string, Svar>,
  alleKrav: Map<string, Krav>,
  spor: Record<Spor, Sporutledning>,
  varsler: readonly LestVarsel[],
  besvart: readonly ForesporselOgSvar[],
  bakover: Bakover,
  medBortfalt: Bakover,
  paaberopelsenSto: Bakover,
  sendt: GjaldtVedSvaret,
  ugyldig: Ugyldig
): void {
  for (const s of alleSvar.values()) {
    const varselet = s.bareVarselet ? undefined : varsler.find((v) => v.id === s.gjelder);
    if (varselet) kontrollerSvarPaaVarselet(s, varselet, bakover, ugyldig);
    else if (alleKrav.get(s.gjelder)?.spor !== s.spor || !bakover(s.id, s.gjelder))
      ugyldig(s.id, 'svaret viser til et krav som ikke står før det i sporet');
    if (s.erstatter !== null) {
      const forrige = alleSvar.get(s.erstatter);
      if (!forrige || svarkjeden(forrige) !== svarkjeden(s) || !bakover(s.id, s.erstatter))
        ugyldig(s.id, 'revisjonen erstatter et svar som ikke står før den på samme krav');
    }
    // #342, HF-U1: et svar på vederlag eller frist viser til påberopelsesversjonen det ble regnet mot.
    if (
      erKravspor(s.spor) !== (s.paaberopelse !== null) ||
      (s.paaberopelse !== null &&
        (alleKrav.get(s.paaberopelse)?.spor !== 'forhold' ||
          !paaberopelsenSto(s.id, s.paaberopelse)))
    )
      ugyldig(s.id, 'svaret viser ikke til en grunnlagsversjon før det');
    // MM-U43 punkt 8: sammenfallet er appens vurdering av samme brev og må stemme med standpunktene.
    if (!sammenfallStemmer(s, alleKrav.get(s.gjelder)))
      ugyldig(
        s.id,
        'sammenfallet stemmer ikke med standpunktene i brevet (GR-U10, MM-U18 (opphevet av MM-U43))'
      );
    for (const p of s.standpunkter) {
      const ekstraStandpunkt =
        p.art === 'rettidighet' && p.hjemmel === '34.1.2' && varselet?.hjemmel !== p.hjemmel;
      if (!varselet || ekstraStandpunkt)
        kontrollerStandpunktet(s, p, spor, varsler, besvart, bakover, medBortfalt, sendt, ugyldig);
    }
    if (varselet) continue;
    const krav = alleKrav.get(s.gjelder);
    if (krav?.spor !== s.spor) continue;
    // VS-U96 punkt 38 og 39: svaret bare på varselet har bare standpunktene til varselet.
    if (s.bareVarselet) kontrollerI(s.spor).svaretBarePaaVarselet(s, krav, ugyldig);
    else kontrollerI(s.spor).svaret(s, krav, ugyldig);
  }
}

/**
 * VS-U79: svaret på et varsel i vederlaget som står alene, er et svar på vederlaget. Standpunktene
 * gjelder varselet: rettidigheten etter varselets bestemmelse og, for § 34.3.3, justeringen
 * (VS-U87 punkt 30–32). Svaret på varselet etter § 34.1.2 eller § 34.1.3, og svaret i fristen på
 * varselet etter § 33.4, har rettidigheten (VS-U96 punkt 32). Svaret godkjenner ikke noe krav, så det faller ikke sammen med noe (GR-U7).
 */
function kontrollerSvarPaaVarselet(
  s: Svar,
  varselet: LestVarsel,
  bakover: Bakover,
  ugyldig: Ugyldig
): void {
  if (!erSvarbarVarselhjemmel(varselet.hjemmel) || VARSELSPOR[varselet.hjemmel] !== s.spor)
    ugyldig(
      s.id,
      'svaret gjelder et varsel som ikke er etter punkt 33.4, 34.1.2, 34.1.3, 34.3.3 eller 34.4 i samme spor'
    );
  else if (!bakover(s.id, s.gjelder))
    ugyldig(s.id, 'svaret viser til et varsel som ikke står før det');
  else if (
    s.standpunkter.some((p) =>
      p.art === 'rettidighet'
        ? p.gjelder !== s.gjelder ||
          (p.hjemmel !== varselet.hjemmel &&
            !(p.hjemmel === '34.1.2' && varslerOgsaaEtter3412(varselet.hjemmel)))
        : p.art !== 'justering' || p.gjelder !== s.gjelder || varselet.hjemmel !== '34.3.3'
    )
  )
    ugyldig(s.id, 'standpunktene i svaret på varselet gjelder ikke varselet');
  // VS-U77 punkt 30: svaret på varselet etter § 34.3.3 har standpunktet til justeringen.
  else if (varselet.hjemmel === '34.3.3' && !s.standpunkter.some((p) => p.art === 'justering'))
    ugyldig(s.id, 'svaret på varselet etter punkt 34.3.3 har ikke standpunktet til justeringen');
  else if (
    (varselet.hjemmel === '33.4' ||
      varselet.hjemmel === '34.1.2' ||
      varselet.hjemmel === '34.1.3' ||
      varselet.hjemmel === '34.4') &&
    !s.standpunkter.some((p) => p.art === 'rettidighet' && p.hjemmel === varselet.hjemmel)
  )
    ugyldig(
      s.id,
      `svaret på varselet etter punkt ${varselet.hjemmel} har ikke standpunktet til varselet`
    );
  else if (s.beslutningsgrunnlag.sammenfall)
    ugyldig(s.id, 'svaret på et varsel faller ikke sammen med et krav');
}

/**
 * Varslingsplikten etter punkt 34.1.2 gjaldt kravet da svaret ble gitt, lest av virkningen som er frosset i
 * svaret, ikke av dagens regler (MM-U60 punkt 2). En innsigelse fryses uten virkning når plikten ikke
 * gjaldt. Sier svaret at varselet kom i tide, spurte skjemaet om det, så plikten gjaldt.
 */
const varslingspliktenGjaldt = (s: Svar, p: Extract<Standpunkt, { art: 'rettidighet' }>): boolean =>
  p.iTide ||
  s.beslutningsgrunnlag.virkninger.find((v) => v.standpunkt === p.id)?.virkning !== 'uten_virkning';

/**
 * Påberopelsen svaret gjelder, sier at den bygger på varselet: et utsagn, eller påberopelsen i brevet
 * det viser til (VS-U146 punkt 9, #3524).
 */
function viserPaaberopelsenTil(varsel: string, s: Svar, forhold: Sporutledning): boolean {
  const krav = [...forhold.krav, ...forhold.kravUtenforRekken];
  const brevet = krav.find((k) => k.id === varsel)?.dokument;
  const varsler = s.spor === 'forhold' ? krav.find((k) => k.id === s.gjelder)?.varsler : undefined;
  return !!varsler?.some((v) => v.id === varsel || v.henvisning.hendelse === brevet);
}

/** Spesifiseringen og rettidigheten i svaret `s` viser til det de kan gjelde. */
function kontrollerStandpunktet(
  s: Svar,
  p: Standpunkt,
  spor: Record<Spor, Sporutledning>,
  varsler: readonly LestVarsel[],
  besvart: readonly ForesporselOgSvar[],
  bakover: Bakover,
  medBortfalt: Bakover,
  sendt: GjaldtVedSvaret,
  ugyldig: Ugyldig
): void {
  // HF-U1, VS-U4: spesifiseringen gjelder kravversjonen svaret gjelder.
  if (p.art === 'spesifisering' && p.gjelder !== s.gjelder)
    ugyldig(s.id, 'spesifiseringen viser ikke til kravet svaret gjelder');
  // VS-U95: begrunnelsen før svaret, og svaret på den første kravversjonen.
  if (
    p.art === 'ikke_svar' &&
    (!besvart.some((f) => f.svar === p.gjelder && !f.medKrav && f.kravFoer === null) ||
      !bakover(s.id, p.gjelder) ||
      [...spor.frist.krav, ...spor.frist.kravUtenforRekken].find((k) => k.id === s.gjelder)
        ?.erstatter !== null)
  )
    ugyldig(
      s.id,
      'standpunktet om at begrunnelsen ikke er et svar, viser ikke til en begrunnelse etter § 33.6.2 annet ledd b før svaret på det første fristkravet'
    );
  if (p.art !== 'rettidighet') return;
  const ekstraVarselsvar =
    p.hjemmel === '34.1.2' && (s.bareVarselet || varsler.some((v) => v.id === s.gjelder));
  if (ekstraVarselsvar && p.gjelder !== s.gjelder) {
    ugyldig(s.id, 'standpunktet etter punkt 34.1.2 gjelder ikke varselet svaret gjelder');
    return;
  }
  // VS-U17, VS-U29: rettidigheten av svaret på en forespørsel gjelder kravet eller begrunnelsen som svarte.
  if (p.hjemmel === '33.6.2') {
    // Kravet som svarte, kan være trukket: innsigelsen gjelder svaret på forespørselen (VS-U88 punkt 9).
    const svarte = besvart.some((f) => f.svar === p.gjelder && bakover(s.id, f.foresporsel));
    if (!svarte || !medBortfalt(s.id, p.gjelder))
      ugyldig(
        s.id,
        'påberopelsen etter § 33.6.2 viser ikke til et svar på en forespørsel før svaret'
      );
    return;
  }
  // VS-U86 punkt 6 og 10: påberopelsen gjelder varselet `varseletFoerSvaret` gir, og en senere
  // versjon er ikke et nytt varsel. Et svar sendt før VS-U70 viser til det egne varselet,
  // og står med det (MM-U50). Etter § 34.3.3 og § 34.4 gjelder den kravposten (`kontrollerPostene`).
  if (erVarselhjemmel(p.hjemmel) && !erKravpostvarselhjemmel(p.hjemmel)) {
    const n = VARSELSPOR[p.hjemmel];
    const varslene = varsler.filter((v) => v.hjemmel === p.hjemmel);
    const foer = (v: string) => bakover(s.id, v);
    const krav = kravSomVarsler(p.hjemmel, spor[n], foer);
    const andreVarsler =
      p.hjemmel === '34.1.2' && varslingspliktenGjaldt(s, p)
        ? varsler.filter((v) => varslerOgsaaEtter3412(v.hjemmel))
        : [];
    const dagen = (v: Pick<Krav, 'id' | 'dokument'>) => sendt(v, s);
    const tidligste = varseletFoerSvaret([...varslene, ...andreVarsler], krav, foer, dagen);
    const eldreSvar = !ekstraVarselsvar && s.beslutningsgrunnlag.regelversjon < REGELVERSJON_VS_U98;
    const eget = varslene.find((v) => foer(v.id))?.id;
    const egetGjelder = (p.hjemmel !== '34.1.2' || eldreSvar) && p.gjelder === eget;
    // MM-U50: eldre svar kunne vise til kravet selv om et av de andre varslene kom først.
    const historisk =
      andreVarsler.length > 0 &&
      eldreSvar &&
      p.gjelder === varseletFoerSvaret(varslene, krav, foer, dagen);
    // Er det første varselet lagt til, gjelder svaret det (`varseletForForholdssvaret`, #3498).
    const iPaaberopelsen =
      krav.some((k) => k.id === tidligste && k.varsler) &&
      viserPaaberopelsenTil(p.gjelder, s, spor.forhold);
    if (p.gjelder !== tidligste && !egetGjelder && !historisk && !iPaaberopelsen)
      ugyldig(
        s.id,
        `påberopelsen etter § ${p.hjemmel} viser til ${p.gjelder}, men varselet før svaret er ${tidligste ?? 'ikke i saken'}`
      );
  }
}

/**
 * Svarene på én kravversjon, eller på ett varsel (VS-U77 punkt 33), er én kjede: ett første
 * svar, og hver revisjon erstatter det forrige. To første svar eller en forgrening gjør det tvetydig
 * hvilket svar som gjelder.
 */
export function kontrollerSvarkjedene(
  spor: Record<Spor, Sporutledning>,
  bortfaltVed: (id: string) => string | undefined,
  ugyldig: Ugyldig
): void {
  // OV-U144 punkt 3: svarene på det som er falt bort, er en egen kjede.
  const kjeden = (s: Parameters<typeof svarkjeden>[0]) =>
    `${svarkjeden(s)} ${bortfaltVed(s.gjelder) ?? ''}`;
  for (const n of SPOR) {
    // Kravpostvarslene fylles i sporet etter kontrollene, så varslene leses av svarene. Svarene
    // bare på varselet i en kravversjon er en egen kjede (VS-U96 punkt 38).
    const varslene = new Set(spor[n].svarPaaVarsler.map(kjeden));
    const kjedene = [
      ...spor[n].krav.map((k) => ({
        gjelder: kjeden({ spor: n, gjelder: k.id, bareVarselet: false }),
        svarene: spor[n].svar,
      })),
      ...[...varslene].map((v) => ({ gjelder: v, svarene: spor[n].svarPaaVarsler })),
    ];
    for (const { gjelder, svarene } of kjedene) {
      const paaKravet = svarene.filter((s) => kjeden(s) === gjelder);
      if (!paaKravet.length) continue;
      const foerste = paaKravet.filter((s) => s.erstatter === null);
      const kjede = new Set<string>();
      let neste: Svar[] = foerste.length === 1 ? foerste : [];
      while (neste.length === 1 && !kjede.has(neste[0].id)) {
        kjede.add(neste[0].id);
        const forrige = neste[0].id;
        neste = paaKravet.filter((s) => s.erstatter === forrige);
      }
      if (neste.length > 0 || kjede.size !== paaKravet.length)
        ugyldig(
          paaKravet.at(-1)!.id,
          'svarene på kravversjonen er ikke én kjede der hver revisjon erstatter det forrige'
        );
    }
  }
}

/** Trekket gjelder sporets gjeldende kravversjon da det ble registrert. */
export function kontrollerTrekk(
  trekk: readonly Utsagn<'trekk'>[],
  alleKrav: Map<string, Krav>,
  spor: Record<Spor, Sporutledning>,
  bakover: Bakover,
  ugyldig: Ugyldig
): void {
  for (const t of trekk) {
    const k = alleKrav.get(t.gjelder);
    const gjeldende = k && spor[k.spor].krav.filter((x) => bakover(t.id, x.id)).at(-1);
    if (!k || gjeldende?.id !== k.id)
      ugyldig(t.id, 'trekket viser ikke til gjeldende kravversjon i sporet');
  }
}

/**
 * Hvert utsagn som viser til et annet, viser bakover til noe det kan gjelde.
 * Et element uten virkning er bevart og vist (MM-U43 punkt 9), så et utsagn kan vise til det,
 * med samme krav til art og part.
 */
export function kontrollerHenvisningene(
  henvisninger: readonly Henvisning[],
  elementer: Record<string, Element>,
  besvart: readonly ForesporselOgSvar[],
  bakover: Bakover,
  ugyldig: Ugyldig
): void {
  for (const x of henvisninger) {
    const maal = elementer[x.gjelder];
    if (!maal || !bakover(x.id, x.gjelder) || !kanGjelde(x.art, maal))
      ugyldig(x.id, `${x.art} viser ikke til noe den kan gjelde før den`);
    // KA-U1: én begrunnelse per forespørsel, og ikke etter at et krav har svart.
    else if (x.art === 'foresporselssvar' && !besvart.some((f) => f.svar === x.id))
      ugyldig(x.id, 'begrunnelsen svarer på en forespørsel som alt er besvart');
  }
}

/**
 * GR-U34 punkt 6–7: henvisningen gjelder påberopelsen svarene i brevet regnes mot, den var ikke
 * besvart før brevet, og dokumentet er korrespondanse fra byggherren lagt til før den.
 */
export function kontrollerHenvisningeneTilSvar(
  tilSvar: readonly Utsagn<'henvisning_til_svar'>[],
  krav: ReadonlyMap<string, Krav>,
  dokumenter: ReadonlyMap<string, Dokument>,
  forholdssvar: readonly Svar[],
  bakover: Bakover,
  ugyldig: Ugyldig
): void {
  for (const x of tilSvar) {
    const brevet = [...dokumenter.values()].find((d) => d.utsagn.includes(x));
    if (
      krav.get(x.gjelder)?.spor !== 'forhold' ||
      !bakover(x.id, x.gjelder) ||
      brevet?.svar.some((s) => erKravspor(s.spor) && s.paaberopelse !== x.gjelder)
    )
      ugyldig(x.id, 'henvisningen viser ikke til påberopelsen svaret i brevet regnes mot');
    else if (forholdssvar.some((s) => s.gjelder === x.gjelder && bakover(x.id, s.id)))
      ugyldig(x.id, 'henvisningen står i et brev etter at påberopelsen er besvart');
    else if ('korrespondanse' in x) {
      const d = dokumenter.get(x.korrespondanse);
      if (!d || !erRegistrert(d.opplysninger) || d.avsender !== 'BH' || !bakover(x.id, d.id))
        ugyldig(x.id, 'henvisningen viser ikke til en korrespondanse fra byggherren før den');
    }
  }
}

/** Det utsagnet kan gjelde, etter arten. */
function kanGjelde(art: Henvisning['art'], maal: Element) {
  switch (art) {
    case 'foresporselssvar':
      // VS-U27: en forespørsel fra appen. Forespørselen er fra BH og svaret fra TE (format/leser.ts).
      return maal.art === 'foresporsel';
    case 'innlegg':
      // MM-U47 punkt 2: et brev i saken.
      return maal.art === 'dokument';
  }
}

/**
 * Punkt 8 og 18 i samlevedtaket for retting av sendt brev (MM-U59): rettingen viser til et varsel
 * eller et krav TE har lagt til som korrespondanse før den (D-1 og D-2 i BF-50).
 */
export function kontrollerRettingene(
  rettinger: readonly Utsagn<'retting'>[],
  elementer: Record<string, Element>,
  dokumenter: ReadonlyMap<string, Dokument>,
  bakover: Bakover,
  ugyldig: Ugyldig
): void {
  for (const x of rettinger) {
    const maal = elementer[x.gjelder];
    const d = maal && dokumenter.get(maal.hendelse);
    if (
      !maal ||
      !d ||
      !bakover(x.id, x.gjelder) ||
      (maal.art !== 'krav' && maal.art !== 'varsel') ||
      maal.part !== 'TE' ||
      !erRegistrert(d.opplysninger)
    )
      ugyldig(
        x.id,
        'rettingen viser ikke til et varsel eller et krav totalentreprenøren har lagt til før den'
      );
  }
}

/** SK-12: høyst ett varsel per hjemmel, utenom § 34.3.3 og § 34.4 (VS-U48, VS-U52). */
export function kontrollerVarslene(
  varsler: readonly LestVarsel[],
  faltFoer: FaltFoer,
  ugyldig: Ugyldig
): void {
  for (const hjemmel of Object.keys(VARSELSPOR) as Varselhjemmel[]) {
    if (erKravpostvarselhjemmel(hjemmel)) continue;
    const varslene = varsler.filter((v) => v.hjemmel === hjemmel);
    const andre = varslene.find((v, i) => varslene.slice(0, i).some((x) => !faltFoer(v.id, x.id)));
    if (andre) ugyldig(andre.id, `saken har to varsler etter § ${hjemmel} (SK-12)`);
  }
}
