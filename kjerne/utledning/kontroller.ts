/**
 * Lesereglene som går på tvers av radene: kravkjedene, svarene, standpunktene, henvisningene,
 * trekkene og varslene. Det som er sporets eget, slås opp gjennom `KONTROLLER`
 * (#1783). Bryter en rad dem, er saken ikke forstått (MM-U2).
 */

import { fristvarseletsHjemmel } from '../spor/frist/format.ts';
import { erVarselsvar } from '../format/leser.ts';
import { KONTROLLER_I_VEDERLAGET } from '../spor/vederlag/utledning.ts';
import { KONTROLLER_I_FRISTEN } from '../spor/frist/utledning.ts';
import { sammenfallStemmer } from '../frosset/standpunkt.ts';
import { iSporet } from '../frosset/byggeklosser.ts';
import {
  besvartISammeUtsagn,
  foresporsleneISvaret,
  standpunktTilForesporslene,
  type ForesporselOgSvar,
} from './foresporsler.ts';
import {
  type Dokument,
  erKravpostvarselhjemmel,
  erSvarbarVarselhjemmel,
  erVarselhjemmel,
  type Krav,
  type Spor,
  type SvarbarVarselhjemmel,
  SPOR,
  type Standpunkt,
  type Svar,
  type VarselIPaaberopelsen,
  type VarselOmFristen,
  type Varselhjemmel,
  VARSELSPOR,
  erKravspor,
} from '../typer.ts';
import { KONTROLLER_I_FORHOLDET } from '../spor/forhold/utledning.ts';
import type {
  Bakover,
  FaltFoer,
  Henvisning,
  LestVarsel,
  Sporskontroller,
  Sporutledning,
  Ugyldig,
  Utsagn,
} from './typer.ts';
import { stedet } from '../spor/forhold/format.ts';
import {
  egetFristvarsel,
  foerstSendt,
  foersteFristvarsel,
  kravSomVarsler,
  varseletFoerSvaret,
  varselIdEtter3412,
  type varsleneEtter3412,
} from './varslene.ts';

/**
 * VS-U146 punkt 8 og 16. Hvert fristvarsel har sin egen kjede også når flere varsler står i
 * samme krav. For bare_varselet i vederlaget går kjeden på tvers av kravversjonene.
 */
export function svarkjeden(
  s: Pick<Svar, 'spor' | 'gjelder' | 'bareVarselet'> & Partial<Pick<Svar, 'standpunkter'>>,
  hjemmel?: SvarbarVarselhjemmel
): string {
  if (s.bareVarselet) return `bare_varselet ${s.spor}`;
  const h = hjemmel ?? (s.standpunkter && fristvarseletsHjemmel({ standpunkter: s.standpunkter }));
  // Et utkast på 33.4 kan fortsatt identifiseres med utsagns-ID alene.
  return s.spor === 'frist' && h && h !== '33.4' ? `${s.gjelder} ${h}` : s.gjelder;
}

/** Dagen brevet med varselet eller kravet ble sendt. */
type Sendedagen = (v: Pick<Krav, 'id' | 'dokument'>) => string;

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

/** Varslene påberopelsen svaret gjelder, bygget på da svaret ble sendt. Andre svar har ingen. */
export type VarsleneVedSvaret = (s: Svar) => readonly VarselIPaaberopelsen[];

type VarsleneEtter334VedSvaret = (s: Svar) => readonly VarselOmFristen[] | undefined;

/** Varslene etter § 34.1.2 kravet bygget på da svaret ble sendt. */
export type VarsleneEtter3412VedSvaret = (s: Svar) => ReturnType<typeof varsleneEtter3412>;

/** Hvert svar viser bakover til kravet, svaret det reviderer og påberopelsesversjonen. */
export function kontrollerSvarene(
  alleSvar: Map<string, Svar>,
  alleKrav: Map<string, Krav>,
  spor: Record<Spor, Sporutledning>,
  varsler: readonly LestVarsel[],
  besvart: readonly ForesporselOgSvar[],
  bakover: Bakover,
  medBortfalt: Bakover,
  sendt: Sendedagen,
  varsleneVed: VarsleneVedSvaret,
  etter334Ved: VarsleneEtter334VedSvaret,
  etter3412Ved: VarsleneEtter3412VedSvaret,
  ugyldig: Ugyldig
): void {
  for (const s of alleSvar.values()) {
    const krav = alleKrav.get(s.gjelder);
    const hjemmel = s.spor === 'frist' && fristvarseletsHjemmel(s);
    const etter336 = hjemmel === '33.6.1' || hjemmel === '33.6.2';
    const iKravet: LestVarsel | undefined =
      krav && erVarselsvar(s)
        ? s.spor === 'frist'
          ? egetFristvarsel(krav)
          : { id: krav.id, art: 'varsel', hjemmel: '34.1.2', dokument: krav.dokument }
        : undefined;
    const varselet = s.bareVarselet
      ? undefined
      : (varsler.find((v) => v.id === s.gjelder) ?? iKravet);
    if (etter336) {
      const p = s.standpunkter[0]!;
      const riktigUtsagn =
        hjemmel === '33.6.1'
          ? krav?.spor === 'frist'
          : besvartISammeUtsagn(besvart, foresporsleneISvaret(s) ?? [], s.gjelder);
      if (
        !riktigUtsagn ||
        s.bareVarselet ||
        s.akseptfrist !== null ||
        !medBortfalt(s.id, s.gjelder) ||
        !('gjelder' in p) ||
        p.gjelder !== s.gjelder
      )
        ugyldig(s.id, 'svaret gjelder ikke varselet etter punkt ' + hjemmel);
    } else if (varselet)
      kontrollerSvarPaaVarselet(s, varselet, iKravet ? medBortfalt : bakover, ugyldig);
    else if (krav?.spor !== s.spor || !bakover(s.id, s.gjelder))
      ugyldig(s.id, 'svaret viser til et krav som ikke står før det i sporet');
    if (s.erstatter !== null) {
      const forrige = alleSvar.get(s.erstatter);
      if (
        !forrige ||
        (s.spor === 'frist' && erVarselsvar(forrige) !== erVarselsvar(s)) ||
        svarkjeden(forrige) !== svarkjeden(s) ||
        !bakover(s.id, s.erstatter)
      )
        ugyldig(s.id, 'revisjonen erstatter et svar som ikke står før den på samme krav');
    }
    // #342, HF-U1: et svar på vederlag eller frist viser til påberopelsesversjonen det ble regnet mot.
    if (
      erKravspor(s.spor) !== (s.paaberopelse !== null) ||
      (s.paaberopelse !== null &&
        (alleKrav.get(s.paaberopelse)?.spor !== 'forhold' || !bakover(s.id, s.paaberopelse)))
    )
      ugyldig(s.id, 'svaret viser ikke til en grunnlagsversjon før det');
    // MM-U43 punkt 8: sammenfallet er appens vurdering av samme brev og må stemme med standpunktene.
    if (!sammenfallStemmer(s))
      ugyldig(
        s.id,
        'sammenfallet stemmer ikke med standpunktene i brevet (GR-U10, MM-U18 (opphevet av MM-U43))'
      );
    for (const p of s.standpunkter) {
      if (etter336 || !varselet)
        kontrollerStandpunktet(
          s,
          p,
          spor,
          varsler,
          besvart,
          bakover,
          medBortfalt,
          sendt,
          varsleneVed,
          etter334Ved,
          etter3412Ved,
          ugyldig
        );
    }
    if (varselet || etter336) continue;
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
        ? p.gjelder !== s.gjelder || p.hjemmel !== varselet.hjemmel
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
 * Påberopelsen svaret gjelder, sier at den bygger på varselet: et utsagn, eller påberopelsen i brevet
 * det viser til (VS-U146 punkt 9, #3524).
 */
function viserPaaberopelsenTil(
  varsel: string,
  varslene: readonly VarselIPaaberopelsen[],
  { krav }: Sporutledning
): boolean {
  const brevet = krav.find((k) => k.id === varsel)?.dokument;
  return varslene.some(
    (v) =>
      v.id === varsel ||
      v.henvisning.element === varsel ||
      (brevet !== undefined && stedet(v) === brevet)
  );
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
  sendt: Sendedagen,
  varsleneVed: VarsleneVedSvaret,
  etter334Ved: VarsleneEtter334VedSvaret,
  etter3412Ved: VarsleneEtter3412VedSvaret,
  ugyldig: Ugyldig
): void {
  // HF-U1, VS-U4: spesifiseringen gjelder kravversjonen svaret gjelder.
  if (p.art === 'spesifisering' && p.gjelder !== s.gjelder)
    ugyldig(s.id, 'spesifiseringen viser ikke til kravet svaret gjelder');
  if ((p.art === 'rettidighet' || p.art === 'ikke_svar') && p.hjemmel === '33.6.2') {
    const valg = p.foresporsler ?? [];
    const relasjon = standpunktTilForesporslene(valg, besvart, s.gjelder, (id) =>
      medBortfalt(s.id, id)
    );
    const fantes = valg.every((h) =>
      besvart.some(
        (f) =>
          f.foresporsel === h.element && (f.kilde === 'dokument' || bakover(s.id, f.foresporsel))
      )
    );
    if (p.art === 'ikke_svar') {
      if (
        !fantes ||
        relasjon?.gjelder !== p.gjelder ||
        relasjon.art !== 'begrunnelse' ||
        !medBortfalt(s.id, s.gjelder)
      )
        ugyldig(
          s.id,
          'standpunktet om at begrunnelsen ikke er et svar, viser ikke til en begrunnelse etter § 33.6.2 annet ledd b før svaret på fristkravet'
        );
    } else if (!fantes || relasjon?.gjelder !== p.gjelder)
      ugyldig(
        s.id,
        'påberopelsen etter § 33.6.2 viser ikke til et svar på en forespørsel før svaret'
      );
    return;
  }
  if (p.art !== 'rettidighet') return;
  // VS-U86 punkt 6 og 10: påberopelsen gjelder varselet `varseletFoerSvaret` gir, og en senere
  // versjon er ikke et nytt varsel. Et svar sendt før VS-U70 viser til det egne varselet,
  // og står med det (MM-U50). I svaret på kravet gjelder den etter § 34.1.3, § 34.3.3 og § 34.4
  // kravposten (`kontrollerPostene`).
  const forKravposten =
    p.hjemmel === '34.1.3' && spor.vederlag.krav.some((k) => k.id === s.gjelder);
  const avvik = (varselet: string | undefined) =>
    ugyldig(
      s.id,
      `påberopelsen etter § ${p.hjemmel} viser til ${p.gjelder}, men varselet før svaret er ${varselet ?? 'ikke i saken'}`
    );
  // VS-U164 og VS-U166: en samlet innsigelse omfatter hvert varsel én gang.
  const samlet = (alle: string[]) => {
    if (p.iTide) return;
    const mot = new Set(p.alleVarslene);
    if (
      mot.size !== p.alleVarslene?.length ||
      mot.size !== alle.length ||
      alle.some((id) => !mot.has(id))
    )
      ugyldig(
        s.id,
        `innsigelsen etter punkt ${p.hjemmel} gjelder ikke de samme varslene som kravet`
      );
  };
  if (p.hjemmel === '32.2') samlet(varsleneVed(s).map((v) => v.id));
  if (p.hjemmel === '33.4') {
    const alle = etter334Ved(s);
    if (!alle) {
      const eget = varsler.find(
        (v) => v.hjemmel === '33.4' && v.id === s.gjelder && bakover(s.id, v.id)
      );
      if (!eget || p.gjelder !== eget.id) avvik(eget?.id);
    } else if (s.bareVarselet) {
      if (p.gjelder !== s.gjelder || !alle.some((v) => v.id === s.gjelder)) avvik(s.gjelder);
    } else {
      samlet(alle.map((v) => v.id));
      const foerste = foersteFristvarsel(alle)?.id;
      if (p.gjelder !== foerste) avvik(foerste);
    }
    return;
  }
  if (p.hjemmel === '34.1.2') {
    const alle = etter3412Ved(s);
    samlet(alle.map(varselIdEtter3412));
    const varselet = foerstSendt(alle, (v) => v.dato)?.id;
    if (p.gjelder !== varselet) avvik(varselet);
    return;
  }
  if (erVarselhjemmel(p.hjemmel) && !erKravpostvarselhjemmel(p.hjemmel) && !forKravposten) {
    const n = VARSELSPOR[p.hjemmel];
    const varslene = varsler.filter((v) => v.hjemmel === p.hjemmel);
    const foer = (v: string) => bakover(s.id, v);
    const tidligste = varseletFoerSvaret(varslene, kravSomVarsler(spor[n], foer), foer, sendt);
    const egetGjelder = p.gjelder === varslene.find((v) => foer(v.id))?.id;
    const iPaaberopelsen = viserPaaberopelsenTil(p.gjelder, varsleneVed(s), spor.forhold);
    if (p.gjelder !== tidligste && !egetGjelder && !iPaaberopelsen) avvik(tidligste);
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
 * VS-U27, KA-U1: begrunnelsen etter § 33.6.2 annet ledd b viser til en forespørsel før den som ikke alt er
 * besvart. Et innlegg kan også gjelde et dokument, og prøves av `avvikIHenvisningene`.
 */
export function kontrollerHenvisningene(
  henvisninger: readonly Henvisning[],
  besvart: readonly ForesporselOgSvar[],
  ugyldig: Ugyldig
): void {
  for (const x of henvisninger) {
    if (x.art === 'innlegg') continue;
    // avvikIHenvisningene kontrollerer kilde, avsender, dato og rekkefølge i journalen.
    for (const h of x.svarer_paa) {
      const f = besvart.find((f) => f.foresporsel === h.element);
      if (f && f.svar !== x.id)
        ugyldig(x.id, 'begrunnelsen svarer på en forespørsel som alt er besvart');
    }
  }
}

/**
 * GR-U34 punkt 6–7: henvisningen gjelder påberopelsen svarene i brevet regnes mot, og den var ikke
 * besvart før brevet. Dokumentet den viser til, prøves av `avvikIHenvisningene`.
 */
export function kontrollerHenvisningeneTilSvar(
  tilSvar: readonly Utsagn<'henvisning_til_svar'>[],
  krav: ReadonlyMap<string, Krav>,
  brevene: ReadonlyMap<string, Dokument>,
  forholdssvar: readonly Svar[],
  bakover: Bakover,
  ugyldig: Ugyldig
): void {
  for (const x of tilSvar) {
    const brevet = [...brevene.values()].find((d) => d.utsagn.includes(x));
    if (
      krav.get(x.gjelder)?.spor !== 'forhold' ||
      !bakover(x.id, x.gjelder) ||
      brevet?.svar.some((s) => erKravspor(s.spor) && s.paaberopelse !== x.gjelder)
    )
      ugyldig(x.id, 'henvisningen viser ikke til påberopelsen svaret i brevet regnes mot');
    else if (forholdssvar.some((s) => s.gjelder === x.gjelder && bakover(x.id, s.id)))
      ugyldig(x.id, 'henvisningen står i et brev etter at påberopelsen er besvart');
  }
}

/** SK-12: høyst ett varsel per hjemmel utenom vederlaget (VS-U146 V6, VS-U164). */
export function kontrollerVarslene(
  varsler: readonly LestVarsel[],
  faltFoer: FaltFoer,
  ugyldig: Ugyldig
): void {
  for (const hjemmel of Object.keys(VARSELSPOR) as Varselhjemmel[]) {
    if (VARSELSPOR[hjemmel] !== 'forhold') continue;
    const varslene = varsler.filter((v) => v.hjemmel === hjemmel);
    const andre = varslene.find((v, i) => varslene.slice(0, i).some((x) => !faltFoer(v.id, x.id)));
    if (andre) ugyldig(andre.id, `saken har to varsler etter § ${hjemmel} (SK-12)`);
  }
}
