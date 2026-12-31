/**
 * Byggherrens innsigelse mot et varsel (VS-U137): om den står, om byggherren må ta stilling, eller om den
 * bare vises. `vurderingen` avgjør det for alle bestemmelsene av det byggherren har sagt (`detSomErSagt`),
 * varselet og det fristen regnes fra (`FRISTEN_REGNES_FRA`).
 */

import { foresporsleneISvaret, vedFristkravet, foresporslerTilSvaret } from './foresporsler.ts';
import { lesVarselIder } from '../format/skjema.ts';
import { dokumenterI, registrertDato } from '../format/leser.ts';
import type {
  InnsigelseFoer,
  Innsigelseskilde,
  InnsigelseneISporene,
  StandpunktTilVarselet,
} from '../frosset/standpunkt.ts';
import { fristvarseletsHjemmel, svaretGjelderFristvarselet } from '../spor/frist/format.ts';
import { varselkilder } from '../spor/forhold/format.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { varseletVedKravposten, varsleneForKravpostene } from '../spor/vederlag/utledning.ts';
import { svaretGjelderEtVarsel, varslenePostenTrenger } from '../spor/vederlag/format.ts';
import {
  erKravpostvarselhjemmel,
  erStandpunktTilVarsel,
  type FoerstGitt,
  type Foresporselshenvisning,
  type OppgittInnsigelse,
  type Standpunkt,
  type Innsigelseshjemmel,
  type Krav,
  type Kravpostvarselhjemmel,
  type Spor,
  SPOR,
  type Svar,
  type SvarPaaForholdet,
} from '../typer.ts';
import { alleKravene, sendtEtter } from './bortfallet.ts';
import type { LestVarsel, Utledning, Varselet, VarseletVedSvaret } from './typer.ts';
import {
  foerstSendt,
  foersteFristvarsel,
  varsleneForFristkravet,
  varselIdIKravet,
  varseletFoerBrevet,
  varseletForSeg,
  varslerEtter336,
  varsleneForVederlagskravet,
} from './varslene.ts';

/** Et svar innsigelsene leses av, med dagen det ble sendt. */
interface SvaretFoer {
  s: Svar;
  dag: string;
}

/** VS-U137 punkt 2: det fristen for varselet regnes fra. */
const FRISTEN_REGNES_FRA: Record<Innsigelseshjemmel, 'saken' | 'varselet' | 'kravposten'> = {
  '32.2': 'saken',
  '33.4': 'saken',
  '33.6.1': 'saken',
  // Varselet er det første svaret på forespørselen, så en ny forespørsel har et annet.
  '33.6.2': 'varselet',
  '34.1.2': 'saken',
  // Et krav kan ha flere særskilte kravposter, med hver sine utgifter (OV-U152).
  '34.1.3': 'kravposten',
  // Uten grunnen til justeringen (#3413) er den kjent bare for den samme kravposten.
  '34.3.3': 'kravposten',
  '34.4': 'kravposten',
};

/** Svaret med plassen det har blant svarene i sporet. */
interface SvaretIRekken extends SvaretFoer {
  nr: number;
}

/** VS-U167. Uten varsel gjelder innsigelsen påberopelsen, også når TE reviderer den. */
interface Grunnlag extends Varselet {
  varselId?: string | null;
}

const utenVarsel = (paaberopelse: string): Grunnlag => ({
  hjemmel: '32.2',
  post: null,
  varsel: paaberopelse,
  varselId: null,
});

interface VarseletOgFristen extends Grunnlag {
  fristenFra: string;
}

/** Det siste byggherren har sagt om et varsel, for kravposten når varselet er for en. */
interface Uttalelsen extends VarseletOgFristen {
  gitt?: FoerstGitt;
  ment?: Innsigelseskilde['ment'];
  frafalt?: SvaretIRekken;
  /** `uavklart`: innsigelsen er gjort mot varselet etter at byggherren sa at den ikke gjaldt kravposten. */
  sier: 'for_sent' | 'i_tide' | 'gjelder_ikke' | 'uavklart';
  /** Svaret det først ble sagt i. */
  foerst: SvaretIRekken;
  /** Varselet svaret `foerst` gjaldt. Et ja mot et annet varsel endrer det ikke. */
  mot: string;
  /** Svaret det sist ble sagt i. */
  sist: SvaretIRekken;
}

interface Vurderingen {
  utfall: 'staar' | 'ta_stilling';
  innsigelsen: Uttalelsen;
}

/** Et varsel for en kravpost som er besvart uten kravposten, sier ikke hvilken kravpost det gjelder. */
function medFristen<T extends Grunnlag>(v: T): T & VarseletOgFristen {
  const fra = FRISTEN_REGNES_FRA[v.hjemmel];
  return {
    ...v,
    fristenFra: fra === 'saken' ? fra : fra === 'varselet' ? v.varsel : (v.post ?? v.varsel),
  };
}

const sammeVarsel = (a: Grunnlag, b: Grunnlag): boolean =>
  a.hjemmel === b.hjemmel &&
  (a.varselId === null || b.varselId === null ? a.varselId === b.varselId : a.varsel === b.varsel);
const sammeFrist = (a: VarseletOgFristen, b: VarseletOgFristen): boolean =>
  a.hjemmel === b.hjemmel && a.fristenFra === b.fristenFra;

/** VS-U163 punkt 2 og VS-U146 punkt 16. Et eget svar gjelder bare sitt varsel. */
const gjelderOgsaa = (x: Uttalelsen, v: VarseletOgFristen, forSeg: boolean): boolean =>
  sammeFrist(x, v) &&
  (v.hjemmel === '33.6.1'
    ? !forSeg
    : v.hjemmel !== '33.4' || (!forSeg && !svaretGjelderFristvarselet(x.sist.s)));

/** Det byggherren har sagt om varselet `v`, med den samme fristen. */
function sagtOm(sagt: readonly Uttalelsen[], v: VarseletOgFristen): Uttalelsen | undefined {
  // VS-U164 og VS-U165. Det samlede standpunktet leses av postene i det siste svaret.
  if (v.hjemmel === '34.1.2' && v.post === null) {
    let siste: Uttalelsen | undefined;
    for (let i = sagt.length - 1; i >= 0; i--) {
      const x = sagt[i]!;
      if (sammeVarsel(x, v)) {
        siste = x;
        break;
      }
    }
    return (
      sagt.find((x) => x.sist === siste?.sist && sammeVarsel(x, v) && x.sier === 'for_sent') ??
      siste
    );
  }
  return sagt.find(
    (x) => sammeVarsel(x, v) && sammeFrist(x, v) && (v.hjemmel !== '34.1.2' || x.post === v.post)
  );
}

/** Uttalelsen om at varselet `v` kom i tide. */
const sagtITide = (sagt: readonly Uttalelsen[], v: Varselet): Uttalelsen | undefined =>
  sagt.find(
    (x) =>
      x.sier === 'i_tide' &&
      (x.post === v.post || (v.hjemmel === '34.1.2' && v.post === null)) &&
      sammeVarsel(x, v)
  );

/** Svaret gjelder varselet for kravpostene, og ikke én av dem. */
const gjelderHverKravpost = (v: Varselet): boolean =>
  v.post === null && (v.hjemmel === '34.1.3' || erKravpostvarselhjemmel(v.hjemmel));

/**
 * Beslutningstabellen i VS-U137 punkt 3–5 (IM-01 til IM-09): det byggherren har sagt om varselet,
 * gjelder. Ellers må byggherren ta stilling når enten varselet eller det fristen regnes fra, er det samme
 * som i en innsigelse. `null` er at ingen innsigelse gjelder varselet.
 */
function vurderingen(
  sagt: readonly Uttalelsen[],
  v: VarseletOgFristen,
  forSeg: boolean
): Vurderingen | null {
  const omVarselet = sagtOm(sagt, v);
  switch (omVarselet?.sier) {
    case 'for_sent':
      return { utfall: 'staar', innsigelsen: omVarselet };
    case 'uavklart':
      return { utfall: 'ta_stilling', innsigelsen: omVarselet };
    case 'i_tide':
    case 'gjelder_ikke':
      // Punkt 4: innsigelsen for en kravpost kan være gjort etter det byggherren sa om varselet.
      if (!gjelderHverKravpost(v)) return null;
  }
  const mulige = sagt
    .filter((x) => x.sier === 'for_sent' && (sammeVarsel(x, v) || gjelderOgsaa(x, v, forSeg)))
    .sort((a, b) => a.foerst.nr - b.foerst.nr);
  // #3462 JA C punkt 3. Se etter det samme varselet før et annet med samme frist.
  const innsigelsen = mulige.find((x) => sammeVarsel(x, v)) ?? mulige[0];
  if (!innsigelsen) return null;
  return { utfall: gjelderHverKravpost(v) ? 'staar' : 'ta_stilling', innsigelsen };
}

/**
 * Svaret sier ikke noe om varselet for kravposten `v`, men gjør innsigelse mot det for en annen. Da gjelder
 * den ikke `v` (VS-U137 punkt 7).
 */
const avgrensetTilAndre = (v: Varselet, forSent: readonly Varselet[]): boolean =>
  v.hjemmel === '34.4' && forSent.some((x) => sammeVarsel(x, v));

/**
 * VS-U146 punkt 12 og 15. Har byggherren pekt ut enkelte varsler, gjelder
 * innsigelsen bare dem. De andre varslene i samme standpunkt er i tide.
 */
export const utenforInnsigelsen = (s: Rettidighet, varsel: string): boolean =>
  !!s.motVarslene?.length && !s.motVarslene.includes(varsel);

/** Standpunktet til varselet `v` i svaret. */
const standpunktetTil = (s: Svar, v: Varselet) => {
  const standpunkt = s.standpunkter
    .filter(erStandpunktTilVarsel)
    .find(
      (x) =>
        x.hjemmel === v.hjemmel &&
        (x.hjemmel === '33.6.2'
          ? x.art === 'rettidighet' && x.foresporsler?.some((h) => h.element === v.varsel)
          : x.gjelder === (v.post ?? v.varsel) ||
            x.hjemmel === '32.2' ||
            (x.hjemmel === '33.4' && !svaretGjelderFristvarselet(s)) ||
            (x.hjemmel === '34.1.2' && !svaretGjelderEtVarsel(s)))
    );
  if (
    v.hjemmel === '34.1.2' &&
    v.post &&
    standpunkt &&
    s.standpunkter.some(
      (x) => x.art === 'beloep' && x.gjelder === v.post && x.hvisForSent === 'gjelder_ikke'
    )
  )
    return { ...standpunkt, iTide: true };
  return standpunkt?.art === 'rettidighet' && utenforInnsigelsen(standpunkt, v.varsel)
    ? { ...standpunkt, iTide: true }
    : standpunkt;
};

/**
 * Fristen (#3629). Varselet `v` ble gitt etter svaret (VS-U137 punkt 11 og 13). Et varsel i et dokument har bare datoen
 * totalentreprenøren har oppgitt (VS-U146 punkt 10).
 */
const gittEtter = (
  u: Utledning,
  { varsel, sendt, kilde }: Pick<VarseletVedSvaret, 'varsel' | 'sendt' | 'kilde'>,
  svaret: SvaretFoer
): boolean => {
  if (sendt === null) return false;
  return kilde === 'brev'
    ? sendtEtter(u, svaret.s.dokument, u.elementer[varsel].hendelse)
    : sendt > svaret.dag;
};

/** VS-U146 nr. 13–14. Den første datoen består når byggherren legger til en grunn. */
const samletGrunn = (foer: Innsigelseskilde['ment'] | undefined, naa: Innsigelseskilde['ment']) =>
  foer && foer !== naa ? 'for_sent_og_mangler' : naa;

type VedSvaret = VarseletOgFristen & Pick<VarseletVedSvaret, 'sendt' | 'kilde'>;

/** Det svaret sier om varselet `v`, lest mot det byggherren hadde sagt før, eller `null`. */
function uttalelsen(
  p: Utledning,
  svaret: SvaretIRekken,
  v: VedSvaret,
  foer: readonly Uttalelsen[],
  forSent: readonly Varselet[]
): Uttalelsen | null {
  const standpunktet = standpunktetTil(svaret.s, v);
  const vurdert = vurderingen(foer, v, svaretGjelderFristvarselet(svaret.s));
  const her = { ...v, foerst: svaret, mot: v.varsel, sist: svaret };
  if (!standpunktet) {
    return !vurdert && !sagtOm(foer, v) && avgrensetTilAndre(v, forSent)
      ? { ...her, sier: 'gjelder_ikke' }
      : null;
  }
  const sist = sagtOm(foer, v);
  if (standpunktet.iTide)
    return {
      ...her,
      foerst: sagtITide(foer, v)?.foerst ?? svaret,
      sier: 'i_tide',
      frafalt:
        sist?.sier === 'for_sent' || (vurdert && kanGisOpp(v, vurdert.innsigelsen))
          ? svaret
          : sist?.frafalt,
    };
  if (standpunktet.art === 'rettidighet' && svaret.s.spor !== 'frist') {
    const kilde = standpunktet.foerstGitt?.find(
      (x) =>
        (x.post ?? null) === v.post &&
        (x.varsel === (v.varselId ?? v.varsel) || x.varsel === undefined)
    );
    const kilder = foer.filter(
      (x) =>
        x.gitt &&
        x.gitt.hendelse === kilde?.hendelse &&
        x.hjemmel === v.hjemmel &&
        x.gitt.element === kilde.element &&
        x.gitt.varsel === kilde.varsel
    );
    const tidligere = kilder.find((x) => x.post === v.post) ?? kilder[0];
    const mener = standpunktet.mener ?? 'for_sent';
    return {
      ...her,
      sier: 'for_sent',
      ment: samletGrunn(tidligere?.ment, mener),
      // VS-U146 punkt 13. Behold posten i kilden. Den aktuelle posten står i v.
      gitt: tidligere?.gitt ?? kilde,
      frafalt: sist?.frafalt,
      foerst: tidligere?.foerst ?? svaret,
    };
  }
  const foerst = vurdert?.innsigelsen.foerst;
  const nyInnsigelse = vurdert?.utfall === 'ta_stilling' && foerst && gittEtter(p, v, foerst);
  const bevares = foerst && !nyInnsigelse;
  const mot = bevares ? vurdert.innsigelsen.mot : v.varsel;
  return { ...her, foerst: bevares ? foerst : svaret, mot, sier: 'for_sent' };
}

/** Uttalelsen `ny` erstatter `x`: den siste gjelder (VS-U137 punkt 4). */
const erstatter = (ny: Uttalelsen, x: Uttalelsen): boolean =>
  sammeVarsel(ny, x) && (ny.post === x.post || x.post === null);

// VS-U146 punkt 12 og 16. Et svar bare på varselet omfatter alle postene som viser til det.
function erGittOpp(x: Uttalelsen, ny: Uttalelsen): boolean {
  return (
    ny.sier === 'i_tide' &&
    ny.post === null &&
    erInnsigelse(x) &&
    (sammeVarsel(ny, x) ||
      (ny.sist.s.spor === 'frist' && gjelderOgsaa(x, ny, svaretGjelderFristvarselet(ny.sist.s))))
  );
}

/**
 * Innsigelsen `ny` er gjort mot varselet etter at byggherren sa at den ikke gjaldt kravposten i `x`. For den
 * er den fremsatt på nytt (VS-U137 punkt 12).
 */
const fremsettesPaaNytt = (ny: Uttalelsen, x: Uttalelsen): boolean =>
  ny.post === null &&
  ny.sier === 'for_sent' &&
  sammeVarsel(ny, x) &&
  (x.sier === 'i_tide' || x.sier === 'gjelder_ikke');

/**
 * Det siste byggherren har sagt om hvert varsel i sporet, i rekkefølgen i journalen.
 */
function detSomErSagt(
  p: Utledning,
  spor: Spor,
  kontroller?: (s: SvaretIRekken, sagt: readonly Uttalelsen[]) => void
): Uttalelsen[] {
  const { varsleneVedSvaret } = p;
  const svarene = [...dokumenterI(p.journal)]
    .flatMap((d) => d.svar.map((s) => ({ s, dag: registrertDato(d) })))
    .filter(({ s }) => s.spor === spor && s.id in varsleneVedSvaret)
    .map((x, nr) => ({ ...x, nr }));
  let sagt: Uttalelsen[] = [];
  for (const svaret of svarene) {
    kontroller?.(svaret, sagt);
    const poster = posteneEtter3412(svaret.s.standpunkter);
    const varslene: VedSvaret[] = varsleneVedSvaret[svaret.s.id].flatMap((v) =>
      v.hjemmel === '34.1.2' && poster.length
        ? poster.map((post) => medFristen({ ...v, post: post.gjelder }))
        : [medFristen(v)]
    );
    // VS-U167. Uten varsel gjelder innsigelsen påberopelsen. Den har ingen varseldato.
    if (spor === 'forhold' && !varslene.length)
      varslene.push(
        medFristen({
          ...utenVarsel(svaret.s.gjelder),
          sendt: null,
          kilde: 'brev' as const,
        })
      );
    const forSent = varslene.filter((v) => standpunktetTil(svaret.s, v)?.iTide === false);
    const nye = varslene.flatMap((v) => uttalelsen(p, svaret, v, sagt, forSent) ?? []);
    // VS-U146 nr. 12 og 16. Et kravsvar erstatter alt. Et eget svar erstatter
    // standpunktet til hele det samme utsagnet, også etter et mellomliggende kravsvar.
    const hjemmel = fristvarseletsHjemmel(svaret.s);
    const erstattede = hjemmel === '33.6.2' ? foresporslerTilSvaret(p, svaret.s.gjelder) : [];
    const foer = sagt
      .filter(
        (x) =>
          x.hjemmel !== '33.6.2' ||
          (hjemmel !== null && !erstattede.some((f) => f.foresporsel === x.varsel))
      )
      .filter((x) => !nye.some((ny) => erstatter(ny, x)))
      .map((x): Uttalelsen => {
        const frafalt = nye.some((ny) => erGittOpp(x, ny));
        const gjentatt = nye.some((ny) => fremsettesPaaNytt(ny, x));
        if (!frafalt && !gjentatt) return x;
        return {
          ...x,
          sier: frafalt ? 'i_tide' : 'uavklart',
          // VS-U146 punkt 13. Etter frafall på denne posten teller det nye svaret (IV-83).
          gitt: gjentatt ? { varsel: x.varselId ?? x.varsel, ...svarsted(svaret) } : undefined,
          frafalt: frafalt ? svaret : x.frafalt,
          foerst: svaret,
          mot: x.varsel,
          sist: svaret,
        };
      });
    sagt = [...foer, ...nye];
  }
  return sagt;
}

type Rettidighet = Extract<Standpunkt, { art: 'rettidighet' }>;
type InnsigelseEtter322 = NonNullable<SvarPaaForholdet['innsigelser']>[number];
type Svarsted = Pick<FoerstGitt, 'hendelse' | 'element' | 'dato'>;

const svarsted = ({ s, dag }: SvaretFoer): Svarsted => ({
  hendelse: s.dokument,
  element: s.id,
  dato: dag,
});

/** VS-U146 punkt 13. Bare byggherren kan peke ut innsigelsen i fritekst. */
function oppgittSted(
  u: Utledning,
  sted: Pick<FoerstGitt, 'hendelse' | 'element'>,
  spor: Spor,
  brevet: Svarsted,
  frafalt?: SvaretIRekken
): Svarsted | null {
  const { hendelse, element } = sted;
  const h = u.journal.find((x) => x.id === hendelse);
  const versjon = (id: string) => u.journal.find((x) => x.id === id)?.versjon ?? Infinity;
  if (!h || h.versjon >= versjon(brevet.hendelse)) return null;
  let dato: string;
  if (h.art === 'lagt_til') {
    // OV-U150 punkt 2 og MM-U79: en senere retting endrer ikke det sendte svaret.
    const rettetAv = u.dokumentene.find((d) => d.id === hendelse)?.rettetAv;
    if (rettetAv && versjon(rettetAv) < versjon(brevet.hendelse)) return null;
    const punkt = h.lagtTil.innhold.find((x) => x.id === element);
    if (punkt?.avsender !== 'BH' || (punkt.spor && punkt.spor !== spor)) return null;
    dato = h.lagtTil.sendt;
    if (frafalt && dato <= frafalt.dag) return null;
  } else {
    if (
      h.art !== 'dokument' ||
      h.dokument.avsender !== 'BH' ||
      !h.dokument.utsagn.some((x) => x.art === 'innlegg' && x.id === element)
    )
      return null;
    if (frafalt && h.versjon <= versjon(frafalt.s.dokument)) return null;
    dato = registrertDato(h.dokument);
  }
  return dato > brevet.dato ? null : { hendelse, element, dato };
}

// VS-U164 og VS-U165. Svaret på varslingen er samlet, men kan unnta kravposter.
const posteneEtter3412 = (punkter: readonly Standpunkt[]) =>
  punkter.filter((p) => p.art === 'beloep');

// VS-U146 punkt 16. Et eget svar på varselet i et trukket krav viser til kravets ID.
function varselIdForStandpunkt(u: Utledning, hjemmel: Innsigelseshjemmel, gjelder: string): string {
  if (hjemmel !== '34.1.2') return gjelder;
  const krav = alleKravene(u, 'vederlag').find((k) => k.id === gjelder);
  return krav ? varselIdIKravet(krav) : gjelder;
}

/** Samme oppslag ved skriving og kontroll av det sendte svaret (MM-U79). */
function foersteSteder(
  u: Utledning,
  spor: Spor,
  sagt: readonly Uttalelsen[],
  p: Rettidighet | InnsigelseEtter322,
  punkter: readonly Standpunkt[],
  brev: Svarsted,
  oppgitt?: Set<OppgittInnsigelse>
): FoerstGitt[] | null {
  const forhold = 'mot_varslene' in p;
  const lagrede = forhold ? p.foerst_gitt : p.foerstGitt;
  const varsler = forhold ? undefined : (p.motVarslene ?? p.alleVarslene);
  const mot = forhold
    ? lesVarselIder(p.mot_varslene)
    : (varsler ?? [varselIdForStandpunkt(u, p.hjemmel, p.gjelder)]);
  const poster = p.hjemmel === '34.1.2' ? posteneEtter3412(punkter) : [];
  const gjelder = poster.length
    ? poster.filter((x) => x.hvisForSent !== 'gjelder_ikke').map((x) => x.gjelder)
    : [!forhold && varsler ? p.gjelder : null];
  const steder: FoerstGitt[] = [];
  for (const post of gjelder)
    for (const varsel of mot.length ? mot : [undefined]) {
      const samme = sagt.filter((x) => {
        if (x.hjemmel !== p.hjemmel) return false;
        if (forhold) return x.varselId === (varsel ?? null);
        return (
          (x.varselId ?? x.varsel) === (varsel ?? post) ||
          (varsel === undefined && post === x.post && x.gitt && !x.gitt.varsel)
        );
      });
      const her = samme.find((x) => x.post === post);
      // #3462 JA C punkt 3. Hvert varsel har sin egen første dato.
      const tidligere =
        her ?? samme.filter(erInnsigelse).sort((a, b) => a.foerst.nr - b.foerst.nr)[0];
      const kilde = tidligere && erInnsigelse(tidligere) ? tidligere.gitt : undefined;
      const gjelderHer = (x: FoerstGitt | OppgittInnsigelse) =>
        x.varsel === varsel && (x.post ?? null) === post;
      const valgt = oppgitt && [...oppgitt].find((x) => x.hjemmel === p.hjemmel && gjelderHer(x));
      if (valgt) oppgitt?.delete(valgt);
      const lagret = lagrede?.find(gjelderHer);
      const henvisning = oppgitt
        ? valgt
        : lagret && lagret.hendelse !== brev.hendelse && lagret.hendelse !== kilde?.hendelse
          ? lagret
          : undefined;
      if (valgt && kilde && valgt.hendelse === kilde.hendelse && valgt.element !== kilde.element)
        return null;
      const sted = henvisning
        ? oppgittSted(u, henvisning, spor, brev, her?.frafalt)
        : (kilde ?? brev);
      if (
        !sted ||
        (kilde && henvisning && sted.hendelse !== kilde.hendelse && sted.dato >= kilde.dato)
      )
        return null;
      steder.push({
        ...(post && { post }),
        ...(varsel && { varsel }),
        hendelse: sted.hendelse,
        element: sted.element,
        dato: sted.dato,
      });
    }
  return steder;
}

export function frysInnsigelsene(
  u: Utledning,
  spor: Spor,
  valg: Standpunkt[] | SvarPaaForholdet,
  brev: Svarsted,
  henvisninger: OppgittInnsigelse[] = []
): boolean {
  if (spor === 'frist') return !henvisninger.length;
  const oppgitt = new Set(henvisninger);
  const sagt = detSomErSagt(u, spor);
  for (const p of Array.isArray(valg) ? valg : (valg.innsigelser ?? [])) {
    if ('art' in p && (p.art !== 'rettidighet' || p.iTide)) continue;
    const steder = foersteSteder(u, spor, sagt, p, Array.isArray(valg) ? valg : [], brev, oppgitt);
    if (!steder) return false;
    if ('mot_varslene' in p) p.foerst_gitt = steder;
    else p.foerstGitt = steder;
  }
  return !oppgitt.size;
}

const sammeSted = (x: FoerstGitt, v: FoerstGitt) =>
  x.post === v.post &&
  x.varsel === v.varsel &&
  x.hendelse === v.hendelse &&
  x.element === v.element &&
  x.dato === v.dato;

export function avvikIFoersteInnsigelse(u: Utledning) {
  const feil: Utledning['begrensninger'] = [];
  for (const spor of ['forhold', 'vederlag'] as const) {
    detSomErSagt(u, spor, (svaret, sagt) => {
      const { s } = svaret;
      for (const p of s.spor === 'forhold' ? (s.innsigelser ?? []) : s.standpunkter) {
        if ('art' in p && p.art !== 'rettidighet') continue;
        const ventet =
          'art' in p && p.iTide
            ? []
            : foersteSteder(u, spor, sagt, p, s.standpunkter, svarsted(svaret));
        const lest = ('mot_varslene' in p ? p.foerst_gitt : p.foerstGitt) ?? [];
        if (
          !ventet ||
          ventet.length !== lest.length ||
          ventet.some((v) => !lest.some((x) => sammeSted(x, v)))
        )
          feil.push({
            hendelse: s.dokument,
            grunn: `Feil henvisning til første innsigelse etter punkt ${p.hjemmel}.`,
          });
      }
    });
  }
  return feil;
}

/** Kravet `gjelder` med varslene det bygger på nå, eller det gjeldende (VS-U146 punkt 11). */
function kravetSvaretGjelder(p: Utledning, spor: Spor, gjelder?: string): Krav | null {
  const { gjeldendeKrav, krav } = p.spor[spor];
  return gjeldendeKrav?.id === gjelder
    ? gjeldendeKrav
    : (krav.find((k) => k.id === gjelder) ?? gjeldendeKrav);
}

/** Ett standpunkt kan gjelde flere varsler etter samme bestemmelse (VS-U164, VS-U166). */
type Samlet = Grunnlag & { andre?: string[] };

function varsleneSvaretGjelder(
  p: Utledning,
  spor: Spor,
  krav: Krav | null,
  alene: LestVarsel | undefined,
  valgte?: Foresporselshenvisning[]
): Samlet[] {
  const varselet = (hjemmel: Innsigelseshjemmel, varsel?: string, andre?: string[]): Samlet[] =>
    varsel === undefined ? [] : [{ post: null, hjemmel, varsel, andre }];
  if (alene && spor !== 'forhold') return varselet(alene.hjemmel, alene.id);
  switch (spor) {
    case 'forhold': {
      const [foerste, ...andre] = varselkilder([...dokumenterI(p.journal)], krav);
      if (!foerste && krav) return [utenVarsel(krav.id)];
      return varselet('32.2', foerste, andre);
    }
    case 'frist': {
      const alle = krav ? varsleneForFristkravet(p, krav) : [];
      const foerste = foersteFristvarsel(alle);
      return [
        ...varselet(
          '33.4',
          foerste?.id ?? varseletFoerBrevet(p, '33.4'),
          alle.filter((v) => v !== foerste).map((v) => v.id)
        ),
        ...(krav
          ? (valgte ?? vedFristkravet(p, krav)).flatMap((h) => varselet('33.6.2', h.element))
          : []),
        ...varselet('33.6.1', krav?.id),
      ];
    }
    case 'vederlag': {
      if (!krav) return varselet('34.1.2', varseletFoerBrevet(p, '34.1.2'));
      const alle = varsleneForVederlagskravet(p, krav);
      const foerste = foerstSendt(alle, (v) => v.dato);
      return [
        ...varselet(
          '34.1.2',
          foerste?.id,
          alle.filter((v) => v !== foerste).map((v) => v.id)
        ),
        ...varsleneForKravpostene(krav),
      ];
    }
  }
}

/** Varslene kravpostene ikke trenger, og som byggherren likevel har uttalt seg om (VS-U167). */
const varsleneUtenBehov = (sagt: readonly Uttalelsen[], krav: Krav | null): Varselet[] =>
  krav?.spor !== 'vederlag'
    ? []
    : kravposterI(krav).flatMap((post) =>
        (['34.1.3', '34.3.3'] as const)
          .filter(
            (hjemmel) =>
              !varslenePostenTrenger(post).includes(hjemmel) &&
              sagt.some((x) => x.post === post.id && x.hjemmel === hjemmel)
          )
          .map((hjemmel) => varseletVedKravposten(post, hjemmel))
      );

/** De andre varslene etter samme bestemmelse kravposten i `v` bygger på. */
const deAndreVarslene = (v: Varselet, krav: Krav | null): string[] =>
  v.post === null || krav?.spor !== 'vederlag'
    ? []
    : (kravposterI(krav).find((p) => p.id === v.post)?.varsler ?? [])
        .filter((x) => x.hjemmel === v.hjemmel && x.id !== v.varsel)
        .map((x) => x.id);

/** Det som er sagt i sporet, og vurderingen av hvert varsel et nytt svar tar stilling til. */
function lest(p: Utledning, spor: Spor, gjelder?: string, valgte?: Foresporselshenvisning[]) {
  const sagt = detSomErSagt(p, spor);
  const krav = kravetSvaretGjelder(p, spor, gjelder);
  const alene =
    gjelder === undefined || gjelder === krav?.id ? undefined : varseletForSeg(p, spor, gjelder);
  const egne =
    spor === 'frist' && gjelder && gjelder !== krav?.id
      ? varslerEtter336(p).filter((v) => v.id === gjelder)
      : [];
  const iSvaret = egne.length && !alene ? [] : varsleneSvaretGjelder(p, spor, krav, alene, valgte);
  for (const { id, hjemmel } of egne) {
    if (hjemmel === '33.6.1') iSvaret.push({ post: null, hjemmel, varsel: id });
    if (hjemmel === '33.6.2')
      for (const f of foresporslerTilSvaret(p, id))
        if (!valgte || valgte.some((h) => h.element === f.foresporsel))
          iSvaret.push({ post: null, hjemmel, varsel: f.foresporsel });
  }
  const vurder = ({ andre, ...foerste }: Samlet, trengs: boolean) => {
    // En innsigelse mot et av de andre varslene står også ved et samlet svar.
    const flere = (andre ?? deAndreVarslene(foerste, krav)).map((varsel) => ({
      ...foerste,
      varsel,
    }));
    const vurdert = [foerste, ...flere].map((v) => ({
      v,
      vurdert: vurderingen(sagt, medFristen(v), !!alene || egne.length > 0),
    }));
    // VS-U146 punkt 13. Ved et samlet svar teller første innsigelse som fortsatt står,
    // uansett hvilken rekkefølge totalentreprenøren varslet i.
    if (foerste.hjemmel === '33.4')
      vurdert.sort(
        (a, b) =>
          (a.vurdert?.innsigelsen.foerst.nr ?? Infinity) -
          (b.vurdert?.innsigelsen.foerst.nr ?? Infinity)
      );
    // VS-U146 punkt 12. Samme svar kan avgrense én innsigelse og frafalle en annen.
    // Ved bytte skal en innsigelse mot et tidligere varsel ikke fortrenge disse.
    const forPosten = vurdert.filter(
      (x) => x.v.post !== null && x.vurdert && sammeVarsel(x.v, x.vurdert.innsigelsen)
    );
    const valgt =
      vurdert.find((x) => x.vurdert?.utfall === 'staar') ??
      forPosten[0] ??
      vurdert.find((x) => x.vurdert) ??
      vurdert[0]!;
    const ogsaa = forPosten.flatMap((x) => (x !== valgt && x.vurdert ? [x.vurdert] : []));
    return {
      ...valgt.v,
      gjelder: foerste.post ?? foerste.varsel,
      vurdert: valgt.vurdert,
      ogsaa,
      trengs,
    };
  };
  const varslene = [
    ...iSvaret.map((v) => vurder(v, true)),
    ...varsleneUtenBehov(sagt, krav).map((v) => vurder(v, false)),
  ];
  return { sagt, varslene };
}

/** Frafallet skal også omfatte grunnen som står etter en revisjon. */
function endretGrunn(x: Uttalelsen) {
  if (x.hjemmel !== '33.4' || x.foerst === x.sist) return false;
  const grunn = ({ s }: SvaretIRekken) => {
    const p = standpunktetTil(s, x);
    return p?.art === 'rettidighet' ? (p.mener ?? 'for_sent') : undefined;
  };
  return grunn(x.foerst) !== grunn(x.sist);
}

/** Innsigelsen med brevet den først ble gjort gjeldende i. */
const innsigelsen = (
  { gjelder, hjemmel }: { gjelder: string; hjemmel: Innsigelseshjemmel },
  x: Uttalelsen
): InnsigelseFoer => ({
  gjelder,
  hjemmel,
  dokument: x.foerst.s.dokument,
  ...(endretGrunn(x) ? { endretGrunn: true } : {}),
});

/** VS-U164, VS-U167. Svaret etter 34.1.2 er samlet. Ved «Mangler» på en enkeltpost
 * viser alleVarslene hva posten bygger på, ikke hva byggherren har pekt ut. */
export function harHattInnsigelseMotVarselet(
  u: Utledning,
  spor: Spor,
  varsel: string,
  hjemmel: Innsigelseshjemmel
): boolean {
  const id = varselIdForStandpunkt(u, hjemmel, varsel);
  return [...dokumenterI(u.journal)].some((d) =>
    d.svar.some(
      (s) =>
        s.spor === spor &&
        s.standpunkter.some((st) => {
          if (st.art === 'ikke_svar')
            return hjemmel === st.hjemmel && st.foresporsler.some((h) => h.element === varsel);
          if (!erStandpunktTilVarsel(st) || st.iTide || st.hjemmel !== hjemmel) return false;
          if (st.art === 'spesifisering') return st.gjelder === varsel;
          if (st.hjemmel === '33.6.2') return st.foresporsler?.some((h) => h.element === varsel);
          return (
            st.gjelder === varsel ||
            st.motVarslene?.includes(id) ||
            ((hjemmel === '34.1.2' || st.mener !== 'mangler') && st.alleVarslene?.includes(id))
          );
        })
    )
  );
}

/** Ved 33.6.2 gjelder innsigelsen den valgte forespørselen, selv når flere ble besvart i samme brev. */
export function harHattInnsigelse(
  u: Utledning,
  spor: Spor,
  st: Extract<Standpunkt, { art: 'rettidighet' | 'spesifisering' }>
): boolean {
  if (st.art === 'rettidighet' && st.hjemmel === '33.6.2')
    return (
      !!st.foresporsler?.length &&
      st.foresporsler.every((h) => harHattInnsigelseMotVarselet(u, spor, h.element, st.hjemmel))
    );
  return harHattInnsigelseMotVarselet(u, spor, st.gjelder, st.hjemmel);
}

type LestVarselISvaret = ReturnType<typeof lest>['varslene'][number];

function perVarsel(v: LestVarselISvaret): LestVarselISvaret[] {
  return [
    v,
    ...v.ogsaa.map((vurdert) => ({ ...v, varsel: vurdert.innsigelsen.varsel, vurdert, ogsaa: [] })),
  ];
}

const staarFoer = (v: LestVarselISvaret): InnsigelseFoer[] =>
  v.vurdert?.utfall === 'staar' ? [innsigelsen(v, v.vurdert.innsigelsen)] : [];

/** Byggherrens innsigelser som står før brevet. */
export const innsigelseneFoer = (
  p: Utledning,
  spor: Spor,
  gjelder?: string,
  valgte?: Foresporselshenvisning[]
): InnsigelseFoer[] => lest(p, spor, gjelder, valgte).varslene.flatMap(staarFoer);

/** Innsigelsene et «i tide» i et nytt svar er et svar på: de som står, og de som er uavklart. */
export const innsigelserAaSvarePaa = (
  p: Utledning,
  spor: Spor,
  gjelder?: string
): InnsigelseFoer[] =>
  lest(p, spor, gjelder).varslene.flatMap((v) =>
    v.vurdert ? [innsigelsen(v, v.vurdert.innsigelsen)] : []
  );

/** Byggherrens tidligere innsigelse ved varselet eller kravposten `gjelder`, som svarskjemaet viser (#3454). */
export interface TidligereInnsigelse extends InnsigelseFoer {
  /** Varselet som vurderes. Flere varsler kan ha samme kravpost i `gjelder`. */
  varsel: string;
  /** Brevet med varselet kravet eller kravposten viser til nå, når det er et annet enn det innsigelsen gjelder. */
  annetVarsel: string | null;
  /** Brevet og grunnen som skal omtales. Ved endret grunn vises den gjeldende. Brevet viser til første innsigelse (VS-U146 punkt 13). */
  omtale?: { dokument: string; sendt: string; mener: Innsigelseskilde['ment'] };
  /** `vises`: innsigelsen gjelder ikke varselet eller kravposten (VS-U137 punkt 5 og 6). */
  utfall: Vurderingen['utfall'] | 'vises';
  /** Det «i tide» i svaret gjør med innsigelsen (VS-U137 punkt 12), eller `null` når det ikke endrer den. */
  iTideBetyr: 'gir_opp' | 'gjelder_ikke' | null;
  /** Dagen brevet `dokument` ble sendt. */
  dag: string;
  /** Brevet med varselet den ble gjort gjeldende mot i brevet `dokument`, eller `null` uten et varsel. */
  motBrevet: string | null;
  /** Kravpostene den ble gjort gjeldende for i brevet `dokument` (MM-U50). */
  gjortGjeldendeFor: string[];
}

/** Innsigelsen byggherren ikke har gitt opp. */
const erInnsigelse = (x: Uttalelsen): boolean => x.sier === 'for_sent' || x.sier === 'uavklart';

/** To uttalelser om den samme innsigelsen, for hver sin kravpost. */
const sammeInnsigelse = (a: Uttalelsen, b: Uttalelsen): boolean =>
  sammeVarsel(a, b) && a.foerst.s.dokument === b.foerst.s.dokument;

/**
 * Innsigelsene ved hvert varsel et nytt svar tar stilling til, for alle bestemmelsene: dem etter samme
 * bestemmelse som ikke gjelder noe varsel i svaret, og til slutt den som står eller byggherren må ta stilling til.
 */
export function tidligereInnsigelser(
  p: Utledning,
  spor: Spor,
  svaretGjelder?: string
): TidligereInnsigelse[] {
  const { sagt, varslene } = lest(p, spor, svaretGjelder);
  const iBruk = varslene
    .flatMap(perVarsel)
    .flatMap((v) => (v.vurdert ? [v.vurdert.innsigelsen] : []));
  const utenVarsel = sagt.filter(
    (x, i) =>
      erInnsigelse(x) &&
      !iBruk.some((y) => sammeInnsigelse(x, y)) &&
      sagt.findIndex((y) => erInnsigelse(y) && sammeInnsigelse(x, y)) === i
  );
  const omtaltStandpunkt = (gjort: Uttalelsen): TidligereInnsigelse['omtale'] => {
    const { s, dag } = gjort.hjemmel === '33.4' && !endretGrunn(gjort) ? gjort.foerst : gjort.sist;
    const x = standpunktetTil(s, gjort);
    return (s.spor !== 'frist' || svaretGjelderFristvarselet(s)) &&
      x?.art === 'rettidighet' &&
      !x.iTide
      ? { dokument: s.dokument, sendt: dag, mener: x.mener ?? 'for_sent' }
      : undefined;
  };
  const motBrevet = (gjort: Uttalelsen) => {
    if (gjort.mot === gjort.post || gjort.varselId === null) return null;
    if (gjort.hjemmel === '33.6.2') {
      return (
        foresporsleneISvaret(gjort.foerst.s)?.find((h) => h.element === gjort.mot)?.hendelse ?? null
      );
    }
    return p.elementer[gjort.mot].hendelse;
  };
  const vist = (
    v: Grunnlag & { gjelder: string },
    gjort: Uttalelsen,
    utfall: TidligereInnsigelse['utfall']
  ): TidligereInnsigelse => ({
    ...innsigelsen(v, gjort),
    varsel: v.varsel,
    omtale: omtaltStandpunkt(gjort),
    utfall,
    // Som `erGittOpp`.
    iTideBetyr:
      utfall === 'vises' || (utfall === 'ta_stilling' && annetVarselForPosten(v, gjort))
        ? null
        : utfall === 'ta_stilling' &&
            (v.post !== null ? !kanGisOpp(v, gjort) : spor !== 'frist' && !sammeVarsel(v, gjort))
          ? 'gjelder_ikke'
          : 'gir_opp',
    dag: gjort.gitt?.dato ?? gjort.foerst.dag,
    motBrevet: motBrevet(gjort),
    gjortGjeldendeFor: p.varsleneVedSvaret[gjort.foerst.s.id].flatMap((x) =>
      x.post !== null &&
      sammeVarsel(x, gjort) &&
      standpunktetTil(gjort.foerst.s, x)?.iTide === false
        ? [x.post]
        : []
    ),
    // Uten et varsel står kravposten i stedet (`varsleneForKravpostene`).
    annetVarsel:
      v.varselId === null || gjort.varsel === v.varsel || v.varsel === v.post
        ? null
        : v.hjemmel === '33.6.2'
          ? p.spor.frist.foresporsler.find((f) => f.foresporsel === v.varsel)!.hendelse
          : p.elementer[v.varsel].hendelse,
  });
  return varslene.flatMap((v) => {
    const her = medFristen(v);
    return [
      ...sagt
        .filter((x) => {
          if (!erInnsigelse(x) || x.hjemmel !== v.hjemmel || sammeVarsel(x, her)) return false;
          if (v.ogsaa.some((y) => sammeVarsel(x, y.innsigelsen))) return false;
          // #3462 JA C punkt 3. Etter bytte står den tidligere innsigelsen separat.
          if (sammeFrist(x, her)) {
            if (spor === 'frist' || v.vurdert?.utfall !== 'staar') return false;
            if (v.post !== null) return x.post === v.post;
          }
          return utenVarsel.includes(x);
        })
        .map((x) => vist(v, x, 'vises')),
      ...perVarsel(v).flatMap((v) => {
        if (!v.vurdert) return [];
        const utfall = v.vurdert.utfall === 'ta_stilling' && !v.trengs ? 'vises' : v.vurdert.utfall;
        return [vist(v, v.vurdert.innsigelsen, utfall)];
      }),
    ];
  });
}

/**
 * Innsigelsene byggherren må ta stilling til før et svar på kravet kan sendes. Det gjelder bare varslene
 * kravet bygger på (VS-U146 punkt 12).
 */
export const uavklarteInnsigelser = (
  p: Utledning,
  spor: Spor,
  svaretGjelder?: string
): TidligereInnsigelse[] =>
  tidligereInnsigelser(p, spor, svaretGjelder).filter((x) => x.utfall === 'ta_stilling');

/**
 * Byggherrens siste standpunkt til hvert varsel et nytt svar tar stilling til, også «i tide», som
 * visningen viser.
 */
export function standpunkteneTilVarslene(
  p: Utledning,
  spor: Spor = 'vederlag',
  svaretGjelder?: string
): StandpunktTilVarselet[] {
  const { sagt, varslene } = lest(p, spor, svaretGjelder);
  return varslene.flatMap(({ gjelder, hjemmel, vurdert, ...v }): StandpunktTilVarselet[] => {
    if (vurdert)
      return vurdert.utfall === 'staar'
        ? [{ ...innsigelsen({ gjelder, hjemmel }, vurdert.innsigelsen), iTide: false }]
        : [];
    const iTide =
      sagtITide(sagt, { ...v, hjemmel }) ?? sagtITide(sagt, { ...v, hjemmel, post: null });
    return iTide ? [{ gjelder, hjemmel, iTide: true, dokument: iTide.sist.s.dokument }] : [];
  });
}

/**
 * En innsigelse mot varselet etter § 34.3.3 eller § 34.4 som ikke står mot noen kravpost, eller som
 * byggherren må ta stilling til for en kravpost (VS-U137 punkt 5).
 */
export interface InnsigelseUtenKravpost {
  hjemmel: Kravpostvarselhjemmel;
  /** Varselet innsigelsen gjelder, også et krav som selv var varselet. */
  varsel: string;
  /** Brevet den først ble gjort gjeldende i. */
  dokument: string;
  /** Kravpostene den gjelder. Tom når den bare gjelder varselet. */
  poster: string[];
  /**
   * Kravpostene i det gjeldende kravet som viser til varselet, med svaret byggherren ga opp innsigelsen
   * for dem i, eller `null` når den ikke er gitt opp for dem.
   */
  viserTil: { post: string; gittOppI: string | null }[];
  /** Kravpostene i kravet byggherren må ta stilling til innsigelsen for. */
  uavklartFor: string[];
}

/**
 * Innsigelsene byggherren ikke har gitt opp, som ikke står mot noen kravpost i det gjeldende vederlagskravet,
 * også fra før påberopelsen ble trukket, og dem byggherren må ta stilling til. Er partene enige om kravet, er det
 * ikke noe å ta stilling til (IV-55). Bare visningen leser dem.
 */
export function innsigelserUtenKravpost(u: Utledning): InnsigelseUtenKravpost[] {
  const { gjeldendeKrav: kravet, enighet } = u.spor.vederlag;
  if (!kravet) return [];
  const { sagt, varslene } = lest(u, 'vederlag', kravet.id);
  const iKravet = varslene.flatMap(perVarsel).filter((v) => v.post !== null);
  const forSent = sagt.filter((x) => erInnsigelse(x) && erKravpostvarselhjemmel(x.hjemmel));
  return forSent.flatMap((x) => {
    const uttalelsene = forSent.filter((y) => sammeInnsigelse(x, y));
    if (uttalelsene[0] !== x || x.varsel === x.post) return [];
    const { hjemmel, varsel, foerst } = x;
    const medUtfall = (utfall: Vurderingen['utfall']) =>
      iKravet.flatMap(({ gjelder, vurdert, trengs }) =>
        vurdert?.utfall === utfall &&
        (trengs || utfall === 'staar') &&
        uttalelsene.includes(vurdert.innsigelsen)
          ? [gjelder]
          : []
      );
    const uavklartFor = enighet ? [] : medUtfall('ta_stilling');
    if (medUtfall('staar').length && !uavklartFor.length) return [];
    return [
      {
        hjemmel: hjemmel as Kravpostvarselhjemmel,
        varsel,
        dokument: foerst.s.dokument,
        poster: uttalelsene.flatMap((y) => (y.sier === 'for_sent' ? (y.post ?? []) : [])),
        viserTil: iKravet
          .filter((v) => sammeVarsel(v, x))
          .map((v) => ({
            post: v.gjelder,
            gittOppI: sagtITide(sagt, v)?.foerst.s.dokument ?? null,
          })),
        uavklartFor,
      },
    ];
  });
}

/** Innsigelsene før brevet i hvert spor, som skrivingen gir frysingen og brevteksten. */
function kildeneTilBrevet(
  sagt: readonly Uttalelsen[],
  frafallPaaVarsler: ReadonlySet<string>
): Innsigelseskilde[] {
  const kilder: Innsigelseskilde[] = [];
  for (const x of sagt) {
    // En uavklart post viser til innsigelsen i varselsvaret, som har sin egen rad.
    if (x.sier !== 'for_sent' || !x.gitt) continue;
    // VS-U146 punkt 13. Les grunnen der den først ble gitt, og varselet ved postens eget svar.
    const post = x.gitt.post ?? null;
    const p = standpunktetTil(x.foerst.s, { ...x, post });
    if (p?.art !== 'rettidighet') continue;
    const foerst = p.mener ?? 'for_sent';
    const ment = x.ment ?? foerst;
    let gitt = post === x.post ? x.gitt : { ...x.gitt, post: x.post ?? undefined };
    // VS-U146 nr. 12 og 16. Et eget frafall gjelder varselet på tvers av postene.
    // Samme kilde omtales én gang med alle grunnene som fortsatt står.
    if (x.hjemmel === '34.1.2' && frafallPaaVarsler.has(x.varsel)) {
      const { hendelse, element, dato } = gitt;
      gitt = { varsel: x.varsel, hendelse, element, dato };
      const tidligere = kilder.find((k) => k.hjemmel === x.hjemmel && sammeSted(k.gitt, gitt));
      if (tidligere) {
        tidligere.ment = samletGrunn(tidligere.ment, ment);
        continue;
      }
    }
    const svar = post !== x.post ? x.sist.s : x.foerst.s;
    kilder.push({ hjemmel: x.hjemmel, gitt, foerst, ment, svar: svar.id });
  }
  return kilder;
}

/** VS-U146 punkt 12 og 16. For en kravpost gjelder frafallet bare det samme varselet. */
const annetVarselForPosten = (v: Grunnlag, gjort: Uttalelsen): boolean =>
  v.post !== null && !sammeVarsel(v, gjort);

// VS-U146 punkt 12 og 16. Et «i tide» for posten gir opp innsigelsen fra et eget
// varselsvar. En innsigelse for en annen post kan bare avgrenses, selv med samme første dato.
const kanGisOpp = (v: Grunnlag, gjort: Uttalelsen): boolean =>
  (gjort.post === null || gjort.post === v.post) && sammeVarsel(v, gjort);

function uavklart(samlet: LestVarselISvaret): InnsigelseneISporene['uavklart'] {
  return perVarsel(samlet).flatMap((v): InnsigelseneISporene['uavklart'] => {
    if (v.vurdert?.utfall !== 'ta_stilling') return [];
    const gjort = v.vurdert.innsigelsen;
    if (annetVarselForPosten(v, gjort)) return [];
    if (v.post === null) return [innsigelsen(v, gjort)];
    if (kanGisOpp(v, gjort)) return [];
    return [{ ...innsigelsen(v, gjort), gitt: gjort.gitt }];
  });
}

export function uavklarteIBrevet(p: Utledning, spor: Spor, gjelder?: string): InnsigelseFoer[] {
  return lest(p, spor, gjelder).varslene.flatMap(uavklart);
}

export const innsigelseneISporene = (
  p: Utledning,
  svarene: readonly Pick<Svar, 'spor' | 'gjelder' | 'standpunkter'>[]
): InnsigelseneISporene => {
  const frafallPaaVarsler = new Set(
    svarene.flatMap((s) =>
      s.spor === 'vederlag' &&
      svaretGjelderEtVarsel(s) &&
      s.standpunkter.some((x) => x.art === 'rettidighet' && x.hjemmel === '34.1.2' && x.iTide)
        ? [s.gjelder]
        : []
    )
  );
  const gjelder = (spor: Spor) => svarene.find((s) => s.spor === spor)?.gjelder;
  // Brevteksten, frafallet og kildene bygger på samme lesing av hvert spor.
  const foer = {
    forhold: lest(p, 'forhold', gjelder('forhold')),
    vederlag: lest(p, 'vederlag', gjelder('vederlag')),
    frist: lest(p, 'frist', gjelder('frist')),
  };
  const fristsvar = svarene.filter((s) => s.spor === 'frist');
  return {
    kilder: [...new Set(svarene.map((s) => s.spor))].flatMap((spor) =>
      spor === 'frist' ? [] : kildeneTilBrevet(foer[spor].sagt, frafallPaaVarsler)
    ),
    forhold: foer.forhold.varslene.flatMap(staarFoer),
    vederlag: foer.vederlag.varslene.flatMap(perVarsel).flatMap((v) => {
      const x = v.vurdert;
      return x && (x.utfall === 'staar' || (v.post !== null && kanGisOpp(v, x.innsigelsen)))
        ? [innsigelsen(v, x.innsigelsen)]
        : [];
    }),
    frist: fristsvar.length
      ? fristsvar.flatMap((s) => innsigelseneFoer(p, 'frist', s.gjelder, foresporsleneISvaret(s)))
      : foer.frist.varslene.flatMap(staarFoer),
    uavklart: SPOR.flatMap((spor) => foer[spor].varslene.flatMap(uavklart)),
  };
};
