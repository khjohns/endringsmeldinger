/**
 * Det byggherren har sagt om varslene i svarene sine (VS-U146 punkt 12 til 16). Den siste uttalelsen om et varsel, for
 * hver kravpost, gjelder: `for_sent` eller `i_tide`. En innsigelse gjelder bare varselet og kravposten den er gjort
 * gjeldende for.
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
  erStandpunktTilVarsel,
  type FoerstGitt,
  type Foresporselshenvisning,
  type OppgittInnsigelse,
  type Standpunkt,
  type Innsigelseshjemmel,
  type Krav,
  type Spor,
  type MenerOmVarselet,
  type Svar,
  type SvarPaaForholdet,
} from '../typer.ts';
import { alleKravene } from './bortfallet.ts';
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

/** Det siste byggherren har sagt om et varsel, for kravposten når varselet er for en. */
interface Uttalelsen extends Grunnlag {
  gitt?: FoerstGitt;
  ment?: Innsigelseskilde['ment'];
  frafalt?: SvaretIRekken;
  sier: 'for_sent' | 'i_tide';
  /** Svaret det først ble sagt i. */
  foerst: SvaretIRekken;
  /** Svaret det sist ble sagt i. */
  sist: SvaretIRekken;
  /** Det egne svaret på varselet som gjentok innsigelsen etterpå (VS-U146 punkt 16). */
  gjentatt?: SvaretIRekken;
}

const sammeVarsel = (a: Grunnlag, b: Grunnlag): boolean =>
  a.hjemmel === b.hjemmel &&
  (a.varselId === null || b.varselId === null ? a.varselId === b.varselId : a.varsel === b.varsel);

/** Innsigelsen byggherren ikke har gitt opp. */
const erInnsigelse = (x: Uttalelsen): boolean => x.sier === 'for_sent';

const denFoerste = (alle: readonly Uttalelsen[]): Uttalelsen | undefined =>
  [...alle].sort((a, b) => a.foerst.nr - b.foerst.nr)[0];

/** Det byggherren har sagt om varselet `v`. Et eget svar på varselet gjelder alle kravpostene som bygger på det (VS-U146 punkt 16). */
function sagtOm(sagt: readonly Uttalelsen[], v: Grunnlag): Uttalelsen | undefined {
  const om = sagt.filter((x) => sammeVarsel(x, v));
  if (v.post !== null) return om.find((x) => x.post === v.post) ?? om.find((x) => x.post === null);
  if (v.hjemmel === '34.1.2') {
    // VS-U164 og VS-U165. Det samlede standpunktet leses av postene i det siste svaret.
    const siste = om.at(-1);
    return denFoerste(om.filter((x) => x.sist === siste?.sist && erInnsigelse(x))) ?? siste;
  }
  const eget = om.find((x) => x.post === null);
  return eget && erInnsigelse(eget) ? eget : (denFoerste(om.filter(erInnsigelse)) ?? eget);
}

/** Uttalelsen om at varselet `v` kom i tide. */
const sagtITide = (sagt: readonly Uttalelsen[], v: Varselet): Uttalelsen | undefined =>
  sagt.find(
    (x) =>
      x.sier === 'i_tide' &&
      (x.post === v.post || (v.hjemmel === '34.1.2' && v.post === null)) &&
      sammeVarsel(x, v)
  );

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

/** VS-U146 nr. 13–14. Den første datoen består når byggherren legger til en grunn. */
const samletGrunn = (foer: Innsigelseskilde['ment'] | undefined, naa: Innsigelseskilde['ment']) =>
  foer && foer !== naa ? 'for_sent_og_mangler' : naa;

type VedSvaret = Grunnlag & Pick<VarseletVedSvaret, 'sendt' | 'kilde'>;

/** Det svaret sier om varselet `v`, lest mot det byggherren hadde sagt før, eller `null`. */
function uttalelsen(
  svaret: SvaretIRekken,
  v: VedSvaret,
  foer: readonly Uttalelsen[]
): Uttalelsen | null {
  const standpunktet = standpunktetTil(svaret.s, v);
  if (!standpunktet) return null;
  const her = { ...v, foerst: svaret, sist: svaret };
  const sist = sagtOm(foer, v);
  if (standpunktet.iTide)
    return {
      ...her,
      foerst: sagtITide(foer, v)?.foerst ?? svaret,
      sier: 'i_tide',
      frafalt: sist?.sier === 'for_sent' ? svaret : sist?.frafalt,
    };
  const kilde =
    standpunktet.art === 'rettidighet'
      ? standpunktet.foerstGitt?.find(
          (x) =>
            (x.post ?? null) === v.post &&
            (x.varsel === (v.varselId ?? v.varsel) || x.varsel === undefined)
        )
      : undefined;
  const kilder = foer.filter(
    (x) =>
      x.gitt &&
      x.gitt.hendelse === kilde?.hendelse &&
      x.hjemmel === v.hjemmel &&
      x.gitt.element === kilde.element &&
      x.gitt.varsel === kilde.varsel
  );
  // Svaret på fristen lagrer ikke hvor innsigelsen først ble gitt. Den leses av det forrige svaret om varselet.
  const tidligere =
    svaret.s.spor === 'frist'
      ? sist?.sier === 'for_sent'
        ? sist
        : undefined
      : (kilder.find((x) => x.post === v.post) ?? kilder[0]);
  const mener =
    standpunktet.art === 'rettidighet' ? (standpunktet.mener ?? 'for_sent') : 'for_sent';
  return {
    ...her,
    sier: 'for_sent',
    ment: samletGrunn(tidligere?.ment, mener),
    // VS-U146 punkt 13. Behold posten i kilden. Den aktuelle posten står i v.
    gitt:
      tidligere?.gitt ??
      (svaret.s.spor === 'frist' ? { varsel: v.varselId ?? v.varsel, ...svarsted(svaret) } : kilde),
    frafalt: sist?.frafalt,
    foerst: tidligere?.foerst ?? svaret,
  };
}

/** Uttalelsen `ny` erstatter `x`: den siste gjelder (VS-U146 punkt 12). */
const erstatter = (ny: Uttalelsen, x: Uttalelsen): boolean =>
  sammeVarsel(ny, x) && (ny.post === x.post || x.post === null);

/**
 * VS-U164. Svaret etter punkt 34.1.2 er samlet. Har det ingen innsigelse mot varselet, er innsigelsen også gitt opp for
 * kravposter som ikke er med lenger.
 */
function erGittOppSamlet(x: Uttalelsen, nye: readonly Uttalelsen[]): boolean {
  const om = nye.filter((ny) => sammeVarsel(ny, x));
  return x.hjemmel === '34.1.2' && erInnsigelse(x) && om.length > 0 && !om.some(erInnsigelse);
}

// VS-U146 punkt 12 og 16. Et svar bare på varselet omfatter alle postene som viser til det.
function erGittOpp(x: Uttalelsen, ny: Uttalelsen): boolean {
  return ny.sier === 'i_tide' && ny.post === null && erInnsigelse(x) && sammeVarsel(ny, x);
}

/** Innsigelsen i et eget svar gjelder også kravpostene byggherren før ikke hadde innsigelse for (VS-U146 punkt 16). */
const fremsettesPaaNytt = (ny: Uttalelsen, x: Uttalelsen): boolean =>
  ny.post === null && erInnsigelse(ny) && sammeVarsel(ny, x) && x.sier === 'i_tide';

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
        ? poster.map((post) => ({ ...v, post: post.gjelder }))
        : [v]
    );
    // VS-U167. Uten varsel gjelder innsigelsen påberopelsen. Den har ingen varseldato.
    if (spor === 'forhold' && !varslene.length)
      varslene.push({ ...utenVarsel(svaret.s.gjelder), sendt: null, kilde: 'brev' });
    const nye = varslene.flatMap((v) => uttalelsen(svaret, v, sagt) ?? []);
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
        const frafalt = nye.some((ny) => erGittOpp(x, ny)) || erGittOppSamlet(x, nye);
        const gjentatt = nye.some((ny) => fremsettesPaaNytt(ny, x));
        if (!frafalt && !gjentatt) {
          const eget = nye.find(
            (ny) => ny.post === null && ny.sier === 'for_sent' && sammeVarsel(ny, x)
          );
          return eget && x.sier === 'for_sent'
            ? { ...x, ment: samletGrunn(x.ment, eget.ment ?? 'for_sent'), gjentatt: svaret }
            : x;
        }
        return {
          ...x,
          sier: frafalt ? 'i_tide' : 'for_sent',
          // VS-U146 punkt 13. Etter frafall på denne posten teller det nye svaret (IV-83).
          gitt: gjentatt ? { varsel: x.varselId ?? x.varsel, ...svarsted(svaret) } : undefined,
          frafalt: frafalt ? svaret : x.frafalt,
          ment: undefined,
          foerst: svaret,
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
      const tidligere = her ?? denFoerste(samme.filter(erInnsigelse));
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

/** Det som er sagt i sporet, og standpunktene i et nytt svar med det siste som er sagt om hvert varsel de gjelder. */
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
  const standpunktene = [...iSvaret, ...varsleneUtenBehov(sagt, krav)].map(
    ({ andre, ...foerste }: Samlet) => ({
      hjemmel: foerste.hjemmel,
      post: foerste.post,
      gjelder: foerste.post ?? foerste.varsel,
      varslene: [foerste.varsel, ...(andre ?? deAndreVarslene(foerste, krav))].map((varsel) => {
        const v: Grunnlag = { ...foerste, varsel };
        return { ...v, sagt: sagtOm(sagt, v) };
      }),
    })
  );
  return { sagt, standpunktene };
}

/** Innsigelsene mot varslene et standpunkt gjelder. */
const innsigelseneMot = ({ varslene }: { varslene: readonly { sagt?: Uttalelsen }[] }) =>
  varslene.flatMap((v) => (v.sagt && erInnsigelse(v.sagt) ? [v.sagt] : []));

/** Innsigelsen med brevet den først ble gjort gjeldende i. */
const innsigelsen = (
  { gjelder, hjemmel }: { gjelder: string; hjemmel: Innsigelseshjemmel },
  x: Uttalelsen
): InnsigelseFoer => ({
  gjelder,
  hjemmel,
  dokument: x.foerst.s.dokument,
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

/**
 * Byggherrens innsigelser som står før brevet, én for hvert standpunkt. Gjelder standpunktet flere varsler, teller
 * innsigelsen som først ble gjort gjeldende (VS-U146 punkt 13).
 */
const staarFoer = ({ standpunktene }: ReturnType<typeof lest>): InnsigelseFoer[] =>
  standpunktene.flatMap((s) => {
    const x = denFoerste(innsigelseneMot(s));
    return x ? [innsigelsen(s, x)] : [];
  });

export const innsigelseneFoer = (
  p: Utledning,
  spor: Spor,
  gjelder?: string,
  valgte?: Foresporselshenvisning[]
): InnsigelseFoer[] => staarFoer(lest(p, spor, gjelder, valgte));

/**
 * VS-U146 punkt 12. Et svar uten innsigelse etter punkt 32.2 erstatter det forrige, også når påberopelsen har byttet
 * varsel uten at det nye er besvart. Brevet og skjemaet sier bare at innsigelsen er gitt opp når varselet er det samme.
 */
export function harInnsigelseEtter322(p: Utledning, gjelder: string): boolean {
  const { sagt, standpunktene } = lest(p, 'forhold', gjelder);
  return standpunktene
    .flatMap((s) => s.varslene)
    .some((v) => (v.sagt ? erInnsigelse(v.sagt) : sagt.some(erInnsigelse)));
}

/** Byggherrens tidligere innsigelse ved varselet eller kravposten `gjelder`, som svarskjemaet viser (#3454). */
export interface TidligereInnsigelse extends InnsigelseFoer {
  /** Varselet som vurderes. Flere varsler kan ha samme kravpost i `gjelder`. */
  varsel: string;
  /** Brevet med varselet kravet eller kravposten viser til nå, når det er et annet enn det innsigelsen gjelder. */
  annetVarsel: string | null;
  /** Brevet og grunnen som skal omtales. Ved endret grunn vises den gjeldende. Brevet viser til første innsigelse (VS-U146 punkt 13). */
  omtale?: { dokument: string; sendt: string; mener: Innsigelseskilde['ment'] };
  /** `staar`: «i tide» i svaret gir den opp. `vises`: den gjaldt et annet varsel eller en annen kravpost. */
  utfall: 'staar' | 'vises';
  /** Dagen brevet `dokument` ble sendt. */
  dag: string;
  /** Brevet med varselet den ble gjort gjeldende mot i brevet `dokument`, eller `null` uten et varsel. */
  motBrevet: string | null;
  /** Den er gjort gjeldende bare for en annen kravpost enn den i `gjelder`. */
  annenKravpost: boolean;
  /** Kravpostene den ble gjort gjeldende for i brevet `dokument` (MM-U50). */
  gjortGjeldendeFor: string[];
}

/** To uttalelser om den samme innsigelsen, for hver sin kravpost. */
const sammeInnsigelse = (a: Uttalelsen, b: Uttalelsen): boolean =>
  sammeVarsel(a, b) && a.foerst.s.dokument === b.foerst.s.dokument;

/** Grunnen byggherren ga i svaret, eller `null` når det ikke har en innsigelse mot varselet. */
function grunnenISvaret(s: Svar, om: Varselet): MenerOmVarselet | null {
  // VS-U146 punkt 16. Et eget svar på varselet gjelder varselet, ikke kravposten.
  const x = standpunktetTil(s, om) ?? standpunktetTil(s, { ...om, post: null });
  return x?.art === 'rettidighet' && !x.iTide ? (x.mener ?? 'for_sent') : null;
}

/** Brevet innsigelsen omtales med: det første når grunnen etter punkt 33.4 er den samme, ellers det siste. */
function omtalen(
  x: Uttalelsen,
  utfall: TidligereInnsigelse['utfall']
): TidligereInnsigelse['omtale'] {
  // Det egne svaret gjelder varselet samlet. En opplysning om en annen kravpost har grunnen fra svaret om den.
  const sist = (utfall === 'staar' && x.gjentatt) || x.sist;
  const siste = grunnenISvaret(sist.s, x);
  const { s, dag } =
    x.hjemmel === '33.4' && grunnenISvaret(x.foerst.s, x) === siste ? x.foerst : sist;
  const mener = grunnenISvaret(s, x);
  return mener ? { dokument: s.dokument, sendt: dag, mener } : undefined;
}

/**
 * Innsigelsene ved hvert varsel et nytt svar tar stilling til, for alle bestemmelsene: først dem som gjaldt et annet
 * varsel eller en annen kravpost, som en opplysning, og så den som er gjort gjeldende for varselet.
 */
export function tidligereInnsigelser(
  p: Utledning,
  spor: Spor,
  svaretGjelder?: string
): TidligereInnsigelse[] {
  const { sagt, standpunktene } = lest(p, spor, svaretGjelder);
  const iBruk = standpunktene.flatMap(innsigelseneMot);
  // VS-U163 punkt 2. Et varsel etter kravet kan besvares for seg, og endrer ikke svaret på kravet.
  const plassen = (id: string) => p.journal.findIndex((h) => h.id === p.elementer[id].hendelse);
  const krav = p.spor.frist.gjeldendeKrav;
  const etterKravet = (x: Uttalelsen) =>
    x.hjemmel === '33.4' && krav !== null && plassen(x.varsel) > plassen(krav.id);
  const motBrevet = (x: Uttalelsen) => {
    if (x.varsel === x.post || x.varselId === null) return null;
    if (x.hjemmel === '33.6.2')
      return (
        foresporsleneISvaret(x.foerst.s)?.find((h) => h.element === x.varsel)?.hendelse ?? null
      );
    return p.elementer[x.varsel].hendelse;
  };
  const vist = (
    v: Grunnlag & { gjelder: string },
    gjort: Uttalelsen,
    utfall: TidligereInnsigelse['utfall']
  ): TidligereInnsigelse => ({
    ...innsigelsen(v, gjort),
    varsel: v.varsel,
    omtale: omtalen(gjort, utfall),
    utfall,
    dag: gjort.gitt?.dato ?? gjort.foerst.dag,
    motBrevet: motBrevet(gjort),
    annenKravpost: v.post !== null && gjort.post !== null && gjort.post !== v.post,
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
  return standpunktene.flatMap(({ gjelder, post, hjemmel, varslene }) => {
    const andre = sagt.filter(
      (x) =>
        erInnsigelse(x) &&
        x.hjemmel === hjemmel &&
        !etterKravet(x) &&
        // VS-U164. Et samlet svar uten innsigelse mot varselet gir den også opp for en kravpost som er trukket.
        !(post === null && varslene.some((y) => y.sagt && sammeVarsel(x, y))) &&
        // VS-U146 punkt 16. Et eget svar på varselet gjelder også denne kravposten.
        !(svaretGjelderEtVarsel(x.sist.s) && varslene.some((y) => y.sagt && sammeVarsel(x, y))) &&
        ((post !== null && x.post === post && !iBruk.includes(x)) ||
          varslene.some((y) => !y.sagt && sammeVarsel(x, y)) ||
          !iBruk.some((y) => sammeInnsigelse(x, y)))
    );
    // Den samme innsigelsen for flere kravposter vises én gang, helst for den samme kravposten. Etter punkt 33.6.1 er
    // hver kravversjon et nytt varsel, og den første innsigelsen er den brevet viser til (VS-U171).
    const vises =
      hjemmel === '33.6.1'
        ? andre.slice(0, 1)
        : andre.filter(
            (x) =>
              (andre.find((y) => sammeInnsigelse(x, y) && y.post === post) ??
                andre.find((y) => sammeInnsigelse(x, y))) === x
          );
    return [
      ...vises.map((x) => vist({ ...varslene[0]!, gjelder }, x, 'vises')),
      ...varslene.flatMap((v) =>
        v.sagt && erInnsigelse(v.sagt) ? [vist({ ...v, gjelder }, v.sagt, 'staar')] : []
      ),
    ];
  });
}

/**
 * Byggherrens siste standpunkt til hvert varsel et nytt svar tar stilling til, også «i tide», som
 * visningen viser.
 */
export function standpunkteneTilVarslene(
  p: Utledning,
  spor: Spor = 'vederlag',
  svaretGjelder?: string
): StandpunktTilVarselet[] {
  return lest(p, spor, svaretGjelder).standpunktene.flatMap((s): StandpunktTilVarselet[] => {
    const x = denFoerste(innsigelseneMot(s));
    if (x) return [{ ...innsigelsen(s, x), iTide: false }];
    const { gjelder, hjemmel } = s;
    const { sagt } = s.varslene[0]!;
    return sagt ? [{ gjelder, hjemmel, iTide: true, dokument: sagt.sist.s.dokument }] : [];
  });
}

/** Innsigelsene før brevet i hvert spor, som skrivingen gir frysingen og brevteksten. */
function kildeneTilBrevet(
  sagt: readonly Uttalelsen[],
  frafallPaaVarsler: ReadonlySet<string>
): Innsigelseskilde[] {
  const kilder: Innsigelseskilde[] = [];
  for (const x of sagt) {
    if (x.sier !== 'for_sent' || !x.gitt) continue;
    // VS-U146 punkt 13. Les grunnen der den først ble gitt, og varselet ved postens eget svar.
    const post = x.gitt.post ?? null;
    const p = standpunktetTil(x.foerst.s, { ...x, post });
    if (p?.art !== 'rettidighet' && p?.art !== 'spesifisering') continue;
    const foerst = p.art === 'rettidighet' ? (p.mener ?? 'for_sent') : 'for_sent';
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
      kildeneTilBrevet(
        // Fristsvaret er samlet, og viser til den første av innsigelsene.
        spor === 'frist'
          ? [...foer.frist.sagt].sort((a, b) => a.foerst.nr - b.foerst.nr)
          : foer[spor].sagt,
        frafallPaaVarsler
      )
    ),
    forhold: staarFoer(foer.forhold),
    vederlag: staarFoer(foer.vederlag),
    frist: fristsvar.length
      ? fristsvar.flatMap((s) => innsigelseneFoer(p, 'frist', s.gjelder, foresporsleneISvaret(s)))
      : staarFoer(foer.frist),
  };
};
