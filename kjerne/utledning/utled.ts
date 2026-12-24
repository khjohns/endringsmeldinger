/**
 * `utledKravOmEndringsordre(journal, regler)`: predikatene kjernen regner av journalen i en
 * KOE-sak (2.6 i modellforslaget), valgt gjennom registeret i `sakstyper/register.ts`.
 * Kommandoene, handlingene og visningen leser denne utledningen. Den har ingen status; statusen er en etikett i visningen.
 *
 * Det er én beregning per svar, som alle leser:
 * - brevet slik det ble sendt: virkningene i beslutningsgrunnlaget (MM-U9);
 * - en eventuell enighet: en aksept av svaret, eller sammenfall i brevet. Innholdet
 *   er brevets (KA-U10 og MM-U3, opphevet av MM-U50);
 * - predikatene av relasjonene: hva svaret `gjelder`, hva det `erstatter`, om
 *   en rettidighetsvurdering gjelder det registrerte varselet (MM-U8 (opphevet av MM-U50)), og om
 *   vilkåret for enigheten er oppfylt (GR-U7).
 *
 * Regelsettet brukes ikke til å vurdere et sendt brev på nytt. Relasjonene
 * bestemmer, ikke rekkefølgen: hver referanse leses etter lesereglene i 4.2 i
 * designnotatet, og gjeldende svar er svaret på gjeldende krav som ikke er
 * erstattet. Løses en relasjon ikke entydig, eller er en hendelse
 * ukjent, er saken ikke forstått, og ingenting utledes (MM-U2, 2.7 regel 1).
 */

import { avvikIKildene } from '../format/blanketten.ts';
import { iEndringsordren } from '../format/brevet.ts';
import { erRegistrert, foerDagen, kalenderdag, oppgittDagSendt } from '../format/leser.ts';
import {
  kontrollerKunnskapsdatoene,
  opplysningerOmKunnskapsdatoen,
  varsleneForKravpostene,
} from '../spor/vederlag/utledning.ts';
import {
  erLagtTil,
  flytter,
  iRekkefoelge,
  medNyVurdering,
  medRelasjonene,
  modus,
  sendtDaBrevetBleSendt,
  senere,
  tell,
  vurdererPaaNytt,
} from './etterdagen.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { hjemmelenGjelder } from '../frosset/byggeklosser.ts';
import { svarPaaForesporsler } from '../spor/frist/frysing.ts';
import {
  type Dokument,
  type Domenehendelse,
  erStandpunktTilVarsel,
  type Krav,
  type Opplysning,
  type Part,
  type Spor,
  SPOR,
  type Svar,
  type Utsagn as Utsagnet,
} from '../typer.ts';
import { type Retting, sakenPaaDagen, sisteRettingFor } from './rettingen.ts';
import {
  forholdssvaretsVirkning,
  kontrollerEndringsordrene,
  kontrollerKorrigeringene,
  opplysningerOmDatoen,
} from '../spor/forhold/utledning.ts';
import { kontrollerAksepter } from './aksepten.ts';
import { avslutningeneI, bortfalletVed, stoPaaDagen, svaretGjelder } from './bortfallet.ts';
import {
  kontrollerHenvisningene,
  kontrollerHenvisningeneTilSvar,
  kontrollerI,
  kontrollerKravkjedene,
  kontrollerRettingene,
  kontrollerSvarene,
  kontrollerSvarkjedene,
  kontrollerTrekk,
  kontrollerVarslene,
} from './kontroller.ts';
import {
  dokumentasjonIBrevet,
  ikkeVurderte,
  kanStride,
  registreringer,
  strid,
} from './registreringen.ts';
import type {
  Avslutning,
  Bakover,
  Bortfall,
  Element,
  FaltFoer,
  GjaldtVedSvaret,
  Henvisning,
  InngaarIEndringsordre,
  Bestridelsen,
  LestVarsel,
  Saksutsagn,
  Sporutledning,
  Ugyldig,
  Utledning,
  Utsagn,
  VarseletVedSvaret,
} from './typer.ts';
import {
  dagene,
  delSporene,
  settAnnetVarsel,
  settDatoopplysningene,
  settEnighetene,
  settForholdssvarene,
  settKunnskapsdatoene,
  settSubsidiaer,
  svarberegninger,
} from './utfylling.ts';

/**
 * Svaret gjelder et varsel, ikke en kravversjon (VS-U79), eller bare varselet i kravversjonen
 * (VS-U96 punkt 38 og 39). At varselet kan besvares alene, kontrollerer `kontrollerSvarPaaVarselet`
 * og `Sporskontroller.svaretBarePaaVarselet`. Tekstlaget leser det samme (`frosset/brevdeler.ts`).
 */
const erSvarPaaVarselet = (
  s: Pick<Svar, 'gjelder' | 'bareVarselet'>,
  elementer: Record<string, Element>
) => s.bareVarselet || elementer[s.gjelder]?.art === 'varsel';

const tomtSpor = (): Sporutledning => ({
  krav: [],
  kravUtenforRekken: [],
  svarUtenforRekken: [],
  gjeldendeKrav: null,
  svar: [],
  gjeldendeSvar: null,
  sisteSvar: null,
  enighet: null,
  enigheterOmEldreSvar: [],
  varsler: {},
  kravpostvarsler: [],
  tidligereVarsler: [],
  svarPaaVarsler: [],
  foresporsler: [],
  subsidiaer: [],
});

const tommeSpor = (): Record<Spor, Sporutledning> => ({
  forhold: tomtSpor(),
  vederlag: tomtSpor(),
  frist: tomtSpor(),
});

/** Utledningen av en sak kjernen ikke forstår, med det som hindrer (MM-U2). */
export function ikkeForstaatt(
  journal: Domenehendelse[],
  regler: Regelsett,
  begrensninger: Utledning['begrensninger']
): Utledning {
  const { brev, samme } = registreringer(journal);
  return {
    versjon: journal.at(-1)?.versjon ?? 0,
    regelversjon: regler.versjon,
    forstaatt: false,
    begrensninger,
    journal,
    svar: {},
    opplysninger: [],
    elementer: {},
    datoopplysninger: [],
    kunnskapsdatoer: [],
    rettinger: [],
    datoerVedSvar: {},
    varsleneVedSvaret: {},
    utenVirkning: [],
    spor: tommeSpor(),
    bortfalt: tommeSpor(),
    bortfall: {},
    forholdAvklart: false,
    forholdAvvist: false,
    inngaarIEndringsordre: null,
    bestridelsen: null,
    preklusjonGodtatt: false,
    paaberopelserUtenVarsel3412: [],
    frafalt: false,
    endringsordre: 'nei',
    registrerteBrev: brev,
    sammeKorrespondanse: samme,
    ikkeVurderteBrev: [],
    sendtSammeDag: [],
  };
}

/**
 * Utledningen av journalen. Hvert dokument kontrolleres mot journalen før det
 * (MM-U43 punkt 6 og 9, `strid`): en strid i en hendelse som ikke er et registrert brev, gjør
 * saken ikke forstått, og i et registrert brev får elementet ingen virkning.
 */
export function utledKravOmEndringsordre(lagret: Domenehendelse[], regler: Regelsett): Utledning {
  let journal = [...iRekkefoelge(lagret)];
  // a: hvert svar som er lagt til, vurderes av det som var sendt den dagen. Rekkefølgen er journalens.
  if (modus() === 'a')
    journal = journal.map((h) => {
      if (!erLagtTil(h) || !h.dokument.svar.length) return h;
      const foer = utledSaken(sendtDaBrevetBleSendt(lagret, h.dokument), regler);
      return { ...h, dokument: medNyVurdering(h.dokument, foer, regler) };
    });
  const ut = utledSaken(journal, regler);
  if (flytter()) {
    // Visningen, låsingen og rettingene leser journalen slik den er lagret.
    const { brev, samme, feil } = registreringer(lagret);
    if (feil.length) return ikkeForstaatt(lagret, regler, [...ut.begrensninger, ...feil]);
    ut.journal = lagret;
    ut.versjon = lagret.at(-1)?.versjon ?? 0;
    ut.registrerteBrev = brev;
    ut.sammeKorrespondanse = samme;
  }
  return ut;
}

function utledSaken(journal: Domenehendelse[], regler: Regelsett): Utledning {
  const uten = new Map<string, { hendelse: string; grunn: string }>();
  const utenforRekken = new Set<string>();
  const avslutninger: Avslutning[] = [];
  const falt = new Map<string, Bortfall>();
  const sendtSammeDag: Utledning['sendtSammeDag'] = [];
  const konflikter: Utledning['begrensninger'] = [];
  const dokumenter: Dokument[] = [];
  for (const [i, rad] of journal.entries()) {
    if (rad.art !== 'dokument') continue;
    let h = rad;
    const kan = kanStride(h.dokument);
    dokumenter.push(h.dokument);
    if (!kan) continue;
    // Kontrollen trenger saken slik den var før dokumentet, så prefikset utledes for
    // hvert dokument som kan endre utfallet. Kostnaden er målt i #400.
    const foer = utledSporene(journal.slice(0, i), regler, uten, utenforRekken, falt);
    if (!foer.forstaatt) break;
    if (flytter()) {
      let dokument = medRelasjonene(h.dokument, foer);
      if (vurdererPaaNytt()) dokument = medNyVurdering(dokument, foer, regler);
      journal[i] = h = { ...h, dokument };
      senere.krav = journal
        .slice(i + 1)
        .flatMap((x) => (x.art === 'dokument' ? x.dokument.krav : []));
    }
    const registrert = erRegistrert(h.dokument.opplysninger);
    const dokumentasjon = dokumentasjonIBrevet(h.dokument);
    const samme = (element: string, med: string) => {
      if (!sendtSammeDag.some((x) => x.element === element && x.med === med))
        sendtSammeDag.push({ element, med });
    };
    const stridene = strid(h.dokument, foer, uten, samme);
    for (const x of stridene) {
      if (!registrert && flytter()) tell(`leseren: ${x.grunn}`);
      else if (!registrert) konflikter.push({ hendelse: h.id, grunn: x.grunn });
      else if (dokumentasjon.has(x.element)) continue;
      else if (x.utenforRekken) utenforRekken.add(x.element);
      else uten.set(x.element, { hendelse: h.id, grunn: x.grunn });
    }
    if (konflikter.length) break;
    const harVirkning = (id: string) => !uten.has(id) && !dokumentasjon.has(id);
    const nye = avslutningeneI(h.dokument, foer, harVirkning);
    for (const [id, a] of bortfalletVed(h.dokument, foer, nye, avslutninger, harVirkning, samme))
      falt.set(id, { ...a, versjon: h.versjon });
    avslutninger.push(...nye);
  }
  const u = utledSporene(journal, regler, uten, utenforRekken, falt);
  const ut = konflikter.length
    ? ikkeForstaatt(journal, regler, [...u.begrensninger, ...konflikter])
    : u;
  ut.ikkeVurderteBrev = ikkeVurderte(
    journal,
    ut.registrerteBrev,
    ut.sammeKorrespondanse,
    ut.utenVirkning,
    ut.forstaatt
  );
  if (ut.forstaatt) ut.sendtSammeDag = sendtSammeDag;
  return ut;
}

/**
 * Utledningen med elementene i `uten` og dokumentasjonen i registrerte brev uten virkning:
 * de plasseres, men leses ikke inn i sporene. Kravene og svarene i `utenforRekken` leses inn
 * utenfor rekken av kravversjoner (OV-U102) og svar (OV-U103). Det som er falt bort (`falt`), er
 * kontrollert mot journalen før det falt bort, og leses inn i `bortfalt`.
 */
function utledSporene(
  journal: Domenehendelse[],
  regler: Regelsett,
  uten: Map<string, { hendelse: string; grunn: string }>,
  utenforRekken: ReadonlySet<string>,
  falt: ReadonlyMap<string, Bortfall>
): Utledning {
  const begrensninger: Utledning['begrensninger'] = [];
  const spor = tommeSpor();
  /** Hendelsen og saksversjonen hvert element står i. */
  const plass = new Map<string, { hendelse: string; versjon: number }>();
  const elementer: Record<string, Element> = {};
  const aksepter: Utsagn<'aksept'>[] = [];
  const trekk: Utsagn<'trekk'>[] = [];
  const varsler: LestVarsel[] = [];
  const henvisninger: Henvisning[] = [];
  const henvisningerTilSvar: Utsagn<'henvisning_til_svar'>[] = [];
  const foresporsler: Utsagn<'foresporsel'>[] = [];
  const korrigeringer: Utsagn<'korrigering'>[] = [];
  const kunnskapsdatoer: Utsagn<'kunnskapsdato'>[] = [];
  const rettinger: Utsagn<'retting'>[] = [];
  const opplysninger: Opplysning[] = [];
  /** Hvert krav i saken, også de uten virkning (MM-U43 punkt 9). */
  const kravMedUten = new Map<string, Krav>();
  const dobbelt = new Set<string>();
  let inngaarIEndringsordre: InngaarIEndringsordre | null = null;
  let bestridelsen: Bestridelsen | null = null;
  const plasser = (id: string, h: { id: string; versjon: number }) => {
    if (plass.has(id)) dobbelt.add(id);
    plass.set(id, { hendelse: h.id, versjon: h.versjon });
  };
  const registrer = (id: string, h: { id: string }, part: Part, art: Element['art']) =>
    (elementer[id] = { hendelse: h.id, part, art });

  /** Legger utsagnet med virkning i lista for arten. */
  const sorter = (u: Utsagnet) => {
    switch (u.art) {
      case 'aksept':
        return aksepter.push(u);
      case 'trekk':
        return trekk.push(u);
      case 'varsel':
        return varsler.push(u);
      case 'foresporsel':
        return foresporsler.push(u);
      case 'korrigering':
        return korrigeringer.push(u);
      case 'kunnskapsdato':
        return kunnskapsdatoer.push(u);
      case 'retting':
        return rettinger.push(u);
      case 'henvisning_til_svar':
        return henvisningerTilSvar.push(u);
      case 'bestridelse_av_utsagn':
        bestridelsen = {
          endringsordre: u.endringsordre,
          utsagn: u.utsagn,
        };
        return;
      // Gjør saken ikke forstått i `lesDokumentet`.
      case 'endringsordre':
      case 'post':
      case 'avslag':
        return;
      default:
        return henvisninger.push(u);
    }
  };

  /** Plasserer elementene i dokumentet, og leser dem med virkning inn i sporene etter arten. */
  const lesDokumentet = (h: Extract<Domenehendelse, { art: 'dokument' }>) => {
    const d = h.dokument;
    const dokumentasjon = dokumentasjonIBrevet(d);
    const harVirkning = (id: string) => !uten.has(id) && !dokumentasjon.has(id);
    registrer(h.id, h, d.lagtTilAv, 'dokument');
    for (const k of d.krav) {
      plasser(k.id, h);
      registrer(k.id, h, d.avsender, 'krav');
      kravMedUten.set(k.id, k);
      // En annen strid enn OV-U102 gir kravet ingen virkning (`uten`).
      if (harVirkning(k.id))
        (utenforRekken.has(k.id) ? spor[k.spor].kravUtenforRekken : spor[k.spor].krav).push(k);
    }
    for (const s of d.svar) {
      plasser(s.id, h);
      registrer(s.id, h, d.avsender, 'svar');
      for (const p of s.standpunkter) {
        plasser(p.id, h);
        registrer(p.id, h, d.avsender, 'standpunkt');
      }
      if (harVirkning(s.id))
        (erSvarPaaVarselet(s, elementer)
          ? spor[s.spor].svarPaaVarsler
          : utenforRekken.has(s.id)
            ? spor[s.spor].svarUtenforRekken
            : spor[s.spor].svar
        ).push(s);
    }
    for (const u of d.utsagn) {
      // EO-U49 punkt 1: endringsordren utstedes i en EO-sak, og en KOE-sak med den er ikke forstått
      // (MM-U2).
      if (iEndringsordren(u.art))
        begrensninger.push({ hendelse: h.id, grunn: 'endringsordren står bare i en EO-sak' });
      plasser(u.id, h);
      registrer(u.id, h, d.avsender, u.art);
      if (harVirkning(u.id)) sorter(u);
    }
    for (const o of d.opplysninger) {
      plasser(o.id, h);
      registrer(o.id, h, d.lagtTilAv, 'opplysning');
    }
    opplysninger.push(...d.opplysninger);
  };

  for (const h of journal) {
    if (h.art === 'ukjent') {
      begrensninger.push({ hendelse: h.id, grunn: h.grunn });
      continue;
    }
    // EO-U49 punkt 7: saken inngår i høyst én endringsordre, og en andre henvisning er en sak
    // kjernen ikke forstår (MM-U2). Basen avviser den med `sakrelasjon_hoeyst_en_endringsordre`.
    if (h.art === 'henvisning') {
      // MM-U2: en relasjonsart kjernen ikke har en virkning for, gjør saken ikke forstått.
      if (h.henvisning.art !== 'inngaar_i_endringsordre')
        begrensninger.push({
          hendelse: h.id,
          grunn: `kjernen kjenner ikke virkningen av henvisningen ${String(h.henvisning.art)}`,
        });
      else if (inngaarIEndringsordre)
        begrensninger.push({
          hendelse: h.id,
          grunn: `saken inngår alt i endringsordren i saken ${inngaarIEndringsordre.sak}`,
        });
      else
        inngaarIEndringsordre = {
          sak: h.henvisning.fraSak,
          hendelse: h.henvisning.fraHendelse,
          henvisning: h.id,
        };
      continue;
    }
    plasser(h.id, h);
    if (h.art !== 'sak') lesDokumentet(h);
  }

  // Lesereglene i 4.2: hver referanse finnes i saken, har riktig art og spor, og
  // peker på en rad med lavere saksversjon. Ingen referanse løses etter plassen i
  // journalen.
  const alleSvar = new Map(
    SPOR.flatMap((n) => [...spor[n].svar, ...spor[n].svarUtenforRekken]).map((s) => [s.id, s])
  );
  // VS-U79: også svarene på varslene viser bakover til det de gjelder.
  const svareneSomKontrolleres = new Map([
    ...alleSvar,
    ...SPOR.flatMap((n) => spor[n].svarPaaVarsler).map((s) => [s.id, s] as const),
  ]);
  const alleKrav = new Map(SPOR.flatMap((n) => spor[n].krav).map((k) => [k.id, k]));
  const fraLoesningen = new Set(
    journal.flatMap((h) => (h.art === 'dokument' && !erLagtTil(h) ? [h.id] : []))
  );
  const ugyldig: Ugyldig = (id, grunn) => {
    const hendelse = plass.get(id)?.hendelse ?? id;
    if (flytter() && fraLoesningen.has(hendelse)) return tell(`kontrollene: ${grunn}`);
    begrensninger.push({ hendelse, grunn });
  };
  const bakover: Bakover = (fra, til) =>
    (plass.get(til)?.versjon ?? Infinity) < (plass.get(fra)?.versjon ?? -Infinity);
  const faltFoer: FaltFoer = (fra, til) => {
    const b = falt.get(til);
    return !!b && b.utsagn !== fra && b.versjon <= (plass.get(fra)?.versjon ?? -Infinity);
  };
  // OV-U144: et brev kontrolleres mot det som sto da det ble skrevet, også når noe av det senere
  // falt bort, og ikke mot det som var falt bort før det.
  const stod: Bakover = (fra, til) => bakover(fra, til) && !faltFoer(fra, til);
  for (const id of dobbelt) ugyldig(id, 'to elementer i saken har samme ID');
  const dokumenter = new Map(
    journal.flatMap((h) => (h.art === 'dokument' ? [[h.id, h.dokument] as const] : []))
  );
  // #3168: henvisningene i blanketten viser til et tidligere brev i saken.
  for (const [id, d] of dokumenter) {
    const avvik = avvikIKildene(d, (kilde) =>
      bakover(id, kilde) ? dokumenter.get(kilde) : undefined
    );
    if (avvik) ugyldig(id, avvik);
  }
  // VS-U17, VS-U19: hver forespørsel og det som svarte på den.
  const besvart = svarPaaForesporsler(dokumenter.values());

  kontrollerKravkjedene(spor, faltFoer, ugyldig);
  // Lesingen kaster ikke for en dato den ikke kan lese; uten dato gjelder det egne varselet.
  const dokumentet = new Map([...dokumenter.values()].map((d) => [d.id, d]));
  const sendt = (v: Pick<Krav, 'id' | 'dokument'>): string | null => {
    const d = dokumentet.get(v.dokument);
    if (!d) return null;
    const oppgitt = oppgittDagSendt(v, d.opplysninger);
    return oppgitt === undefined ? kalenderdag(d.registrert) : oppgitt;
  };
  const rettingene: Retting[] = rettinger.map((x) => ({
    id: x.id,
    dokument: elementer[x.id].hendelse,
    gjelder: x.gjelder,
    dato: x.dato,
    sendt: sendt({ id: x.id, dokument: elementer[x.id].hendelse }),
  }));
  // Punkt 19 i samlevedtaket for retting av sendt brev (MM-U59): svaret står med datoen som gjaldt
  // da det ble sendt. Et svar lagt til leser rettingene sendt til og med dagen det oppgir (OV-U98).
  // Også for hva som var gjeldende da et krav ble sendt (A1 i #2509).
  const rettingVedSvaret = (gjelder: string, svar: Pick<Svar, 'id' | 'dokument'>) =>
    sisteRettingFor(
      rettingene,
      gjelder,
      (r) => bakover(svar.id, r.id) && !foerDagen(sendt(svar), r.sendt)
    );
  const gjaldtVedSvaret: GjaldtVedSvaret = (v, svar) =>
    rettingVedSvaret(v.id, svar)?.dato ?? sendt(v);
  for (const n of SPOR) {
    const eldre = (k: Krav) =>
      spor[n].kravUtenforRekken
        .filter((e) => stod(k.id, e.id) && foerDagen(gjaldtVedSvaret(e, k), sendt(k)))
        .sort((a, b) => (gjaldtVedSvaret(a, k) ?? '').localeCompare(gjaldtVedSvaret(b, k) ?? ''));
    // VS-U114: et krav kan bare vise til et varsel sendt samme dag eller før.
    // MM-U70, VS-U116: datoen for varselet etter TEs rettinger, og rekkefølgen avgjør sperren, så
    // bare rettingene før kravet regnes med.
    const sendtFoerKravet = (v: LestVarsel, k: Krav) =>
      !foerDagen(
        sendt(k),
        sisteRettingFor(rettingene, v.id, (r) => bakover(k.id, r.id))?.dato ?? sendt(v)
      );
    kontrollerI(n).kravene(
      spor[n].krav,
      spor[n].kravUtenforRekken,
      varsler,
      stod,
      ugyldig,
      eldre,
      sendtFoerKravet
    );
  }
  // OV-U143: et svar lagt til regnes mot påberopelsen som sto da det ble sendt (`paaberopelsenPaaDagen`).
  const paaberopelsenSto: Bakover = (svar, paaberopelse) => {
    const s = svareneSomKontrolleres.get(svar);
    return (
      stod(svar, paaberopelse) ||
      (!!s && bakover(svar, paaberopelse) && stoPaaDagen(falt.get(paaberopelse), sendt(s)))
    );
  };
  kontrollerSvarene(
    svareneSomKontrolleres,
    alleKrav,
    spor,
    varsler,
    besvart,
    stod,
    bakover,
    paaberopelsenSto,
    gjaldtVedSvaret,
    ugyldig
  );
  kontrollerSvarkjedene(spor, (id) => falt.get(id)?.utsagn, ugyldig);
  kontrollerAksepter(aksepter, alleSvar, bakover, ugyldig);
  kontrollerTrekk(trekk, alleKrav, spor, stod, ugyldig);
  kontrollerEndringsordrene(opplysninger, dokumenter, ugyldig);
  kontrollerHenvisningene(henvisninger, elementer, besvart, stod, ugyldig);
  kontrollerHenvisningeneTilSvar(
    henvisningerTilSvar,
    kravMedUten,
    dokumenter,
    [...spor.forhold.svar, ...spor.forhold.svarUtenforRekken],
    bakover,
    ugyldig
  );
  const saken: Saksutsagn = {
    dokumenter: journal.flatMap((h) => (h.art === 'dokument' ? [h.dokument] : [])),
    foresporsler,
    henvisninger,
    elementer,
    kravMedUten,
    besvart,
  };
  for (const n of SPOR) kontrollerI(n).saken(saken, bakover, stod, ugyldig);
  kontrollerVarslene(varsler, faltFoer, ugyldig);
  kontrollerKorrigeringene(korrigeringer, kravMedUten, elementer, bakover, ugyldig);
  kontrollerRettingene(rettinger, elementer, dokumenter, bakover, ugyldig);
  kontrollerKunnskapsdatoene(
    kunnskapsdatoer,
    spor.vederlag,
    varsler,
    kravMedUten,
    bakover,
    faltFoer,
    ugyldig
  );

  if (!flytter()) begrensninger.push(...registreringer(journal).feil);
  if (begrensninger.length) return ikkeForstaatt(journal, regler, begrensninger);

  const datoopplysninger = opplysningerOmDatoen(journal, spor.forhold.krav, korrigeringer);
  const svar = svarberegninger(alleSvar);
  settDatoopplysningene(svar, datoopplysninger, (id) => plass.get(id)!.versjon);
  const kunnskapsopplysninger = opplysningerOmKunnskapsdatoen(
    journal,
    spor.vederlag,
    varsler,
    kunnskapsdatoer
  );
  const dageneISaken = dagene(journal);
  settKunnskapsdatoene(
    svar,
    kunnskapsopplysninger,
    (id) => plass.get(id)!.versjon,
    dageneISaken.dagen
  );
  settForholdssvarene(
    svar,
    spor.forhold.svar,
    spor.forhold.svarUtenforRekken,
    (id) => plass.get(id)!.versjon,
    dageneISaken
  );
  // OV-U144: det som står, og det som er falt bort, hver for seg.
  const { staar, bortfalt } = delSporene(spor, falt, varsler, besvart);
  for (const sporene of [staar, bortfalt]) {
    settEnighetene(
      sporene,
      aksepter,
      (id) => plass.get(id)!.hendelse,
      (id) => plass.get(id)!.versjon
    );
    settSubsidiaer(sporene, staar.forhold, svar);
  }
  const datoerVedSvar: Utledning['datoerVedSvar'] = {};
  // A3 i #2509: saken slik den var da svaret ble sendt, med kravene og rettingene før det.
  const sakenForSvaret = (s: Svar) => {
    const foer = <T extends { id: string }>(xs: readonly T[]) => xs.filter((x) => stod(s.id, x.id));
    return sakenPaaDagen(
      {
        journal,
        rettinger: foer(rettingene),
        spor: {
          ...spor,
          vederlag: {
            ...spor.vederlag,
            krav: foer(spor.vederlag.krav),
            kravUtenforRekken: foer(spor.vederlag.kravUtenforRekken),
          },
        },
      },
      sendt(s)
    );
  };
  const varsleneISvaret = (s: Svar): VarseletVedSvaret[] => {
    const krav = s.spor === 'vederlag' ? kravMedUten.get(s.gjelder) : undefined;
    const iKravpostene = krav ? varsleneForKravpostene(sakenForSvaret(s), krav) : [];
    const varslene = s.standpunkter
      .filter(erStandpunktTilVarsel)
      .filter((p) => !iKravpostene.some((v) => v.post === p.gjelder))
      .map((p) => ({ post: null, hjemmel: p.hjemmel, varsel: p.gjelder }));
    return [...iKravpostene, ...varslene].map((v) => ({
      ...v,
      sendt:
        v.varsel in elementer
          ? gjaldtVedSvaret({ id: v.varsel, dokument: elementer[v.varsel].hendelse }, s)
          : null,
    }));
  };
  const varsleneVedSvaret = Object.fromEntries(
    [...svareneSomKontrolleres.values()].map((s) => [s.id, varsleneISvaret(s)])
  );
  if (rettingene.length) {
    for (const s of svareneSomKontrolleres.values()) {
      const gjelder = new Set([
        s.gjelder,
        ...varsleneVedSvaret[s.id]
          .filter((v) => svaretGjelder(s, v.post ?? v.varsel))
          .map((v) => v.varsel),
      ]);
      for (const id of gjelder) {
        const siste = sisteRettingFor(rettingene, id);
        if (!siste) continue;
        const vedSvaret = rettingVedSvaret(id, s);
        if (siste === vedSvaret) continue;
        const utsagn = { id, dokument: elementer[id].hendelse };
        const dato = vedSvaret?.dato ?? sendt(utsagn);
        if (dato !== null)
          (datoerVedSvar[s.dokument] ??= []).push({
            gjelder: id,
            dato,
            dokument: vedSvaret?.dokument ?? utsagn.dokument,
          });
      }
    }
  }
  const u: Utledning = {
    ...ikkeForstaatt(journal, regler, begrensninger),
    forstaatt: true,
    svar,
    elementer,
    datoopplysninger,
    kunnskapsdatoer: kunnskapsopplysninger,
    rettinger: rettingene,
    datoerVedSvar,
    varsleneVedSvaret,
    utenVirkning: [...uten].map(([element, x]) => ({ element, ...x })),
    opplysninger: opplysninger.map((o) => ({ opplysning: o })),
    spor: staar,
    bortfalt,
    bortfall: Object.fromEntries(falt),
    ...forholdssvaretsVirkning(staar, spor.forhold.svar, svar, dokumenter),
    inngaarIEndringsordre,
    bestridelsen,
    paaberopelserUtenVarsel3412: spor.forhold.krav
      .filter((k) => !hjemmelenGjelder('34.1.2', k, regler))
      .map((k) => k.id),
  };
  settAnnetVarsel(
    u,
    svar,
    (id) => plass.get(id)!.versjon,
    (id) => plass.get(id)!.hendelse
  );
  return u;
}
