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

import { innholdIFristen, svaretGjelderFristvarselet } from '../spor/frist/format.ts';
import { oppslagIBrevene, utgifterIVarselbrev } from '../format/varselendringer.ts';
import { iEndringsordren } from '../format/brevet.ts';
import { gjelderBareVarselet, registrertDato } from '../format/leser.ts';
import { Uforstaatt } from '../format/skjema.ts';
import {
  kontrollerKunnskapsdatoene,
  sisteKunnskapsdatoer,
  opplysningerOmKunnskapsdatoen,
  varseletVedKravposten,
  varsleneForKravpostene,
} from '../spor/vederlag/utledning.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { svarplikt3412 } from '../frosset/byggeklosser.ts';
import { foresporsleneISvaret, svarPaaForesporsler } from './foresporsler.ts';
import {
  type Utfallshendelse,
  type Domenehendelse,
  erStandpunktTilVarsel,
  type Part,
  type Spor,
  KRAVSPOR,
  SPOR,
  type Svar,
  type Utsagn as Utsagnet,
  type VarselIPaaberopelsen,
} from '../typer.ts';
import { avvikIVarslene } from './varselendringer.ts';
import {
  varselendringene,
  endringsordrenGirEnighet,
  forholdssvaretsVirkning,
  kontrollerKorrigeringene,
  opplysningerOmDatoen,
} from '../spor/forhold/utledning.ts';
import { harGodtattSvarPaaKravet } from './aksepten.ts';
import { alleKravene } from './bortfallet.ts';
import { kontrollerAksepter } from './aksepten.ts';
import { fristkravetNaa } from './krevdefrister.ts';
import { avslutningeneI, bortfalletVed, varsleneIKravene } from './bortfallet.ts';
import {
  svaretGjelderEtVarsel,
  erKravetSelv,
  kravposterI,
  vederlagsvarsleneI,
} from '../spor/vederlag/format.ts';
import {
  settDokumenteneVedSvaret,
  trukketMedKravet,
  varselIdIKravet,
  varselIdEtter3412,
  varsleneEtter3412VedSvaret,
} from './varslene.ts';
import {
  kontrollerHenvisningene,
  kontrollerHenvisningeneTilSvar,
  kontrollerI,
  kontrollerKravkjedene,
  kontrollerSvarene,
  kontrollerSvarkjedene,
  kontrollerBestridteUtsagn,
  kontrollerTrekk,
  kontrollerVarslene,
} from './kontroller.ts';
import { elementetMedVarselet, stedet } from '../spor/forhold/format.ts';
import { avvikIHenvisningene, dokumenteneI } from './dokumentene.ts';
import { grunnlagFraForholdet, ikkeErstattet } from './gjeldende.ts';
import { kanStride, strid } from './striden.ts';
import type {
  Bakover,
  Bortfall,
  Element,
  FaltFoer,
  Henvisning,
  InngaarIEndringsordre,
  Bestridelsen,
  LestVarsel,
  Saksutsagn,
  Sporutledning,
  Ugyldig,
  Utledning,
  Utsagn,
  Varselet,
  VarseletVedSvaret,
} from './typer.ts';
import {
  delSporene,
  settDatoopplysningene,
  settEnighetene,
  settForholdssvarene,
  settSubsidiaer,
  svarberegninger,
} from './utfylling.ts';

const tomtSpor = (): Sporutledning => ({
  krav: [],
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
  return {
    versjon: journal.at(-1)?.versjon ?? 0,
    regelversjon: regler.versjon,
    forstaatt: false,
    begrensninger,
    journal,
    svar: {},
    elementer: {},
    datoopplysninger: [],
    kunnskapsdatoer: [],
    varsleneVedSvaret: {},
    spor: tommeSpor(),
    bortfalt: tommeSpor(),
    bortfall: {},
    forholdAvklart: false,
    avklartVedEndringsordren: false,
    forholdAvvist: false,
    inngaarIEndringsordre: null,
    bestridelsen: null,
    preklusjonGodtatt: false,
    paaberopelserUtenVarsel3412: [],
    frafalt: false,
    endringsordre: null,
    dokumentene: [],
    sammeKorrespondanse: [],
  };
}

/**
 * Utledningen av journalen. Hvert brev kontrolleres mot brevene før det (MM-U43 punkt 6, `strid`), og
 * en strid gjør saken ikke forstått. Dokumentene partene har lagt til, tas ut her og når ikke
 * utledningen av utfallet (OV-U150 punkt 1).
 */
export function utledKravOmEndringsordre(lest: Domenehendelse[], regler: Regelsett): Utledning {
  const { dokumentene, samme, feil: iDokumentene } = dokumenteneI(lest);
  const feil = [...iDokumentene, ...avvikIHenvisningene(lest)];
  const { journal: brevene, ...u } = utledBrevene(lest.filter(endrerUtfallet), regler);
  const utledet = new Map(brevene.map((h) => [h.id, h]));
  const felles = {
    versjon: lest.at(-1)?.versjon ?? 0,
    journal: lest.map((h) => utledet.get(h.id) ?? h),
    dokumentene,
    sammeKorrespondanse: samme,
  };
  const sak = { ...u, ...felles };
  if (sak.forstaatt && !feil.length) settDokumenteneVedSvaret(sak);
  return feil.length
    ? { ...ikkeForstaatt(felles.journal, regler, [...u.begrensninger, ...feil]), ...felles }
    : sak;
}

const endrerUtfallet = (h: Domenehendelse): h is Utfallshendelse =>
  h.art !== 'lagt_til' && h.art !== 'ikke_i_saken';

export function utledBrevene(lest: readonly Utfallshendelse[], regler: Regelsett): Utledning {
  const journal = [...lest];
  const falt = new Map<string, Bortfall>();
  for (const [i, h] of lest.entries()) {
    if (h.art !== 'dokument' || !kanStride(h.dokument)) continue;
    // Kontrollen trenger saken slik den var før brevet, så prefikset utledes for hvert brev som kan
    // endre utfallet. Kostnaden er målt i #400.
    const foer = utledSporene(journal.slice(0, i), regler, falt);
    if (!foer.forstaatt) break;
    const avvik = avvikIVarslene(h.dokument, foer);
    let dokument = h.dokument;
    if (!avvik) {
      try {
        const svar = h.dokument.svar.map((s) => {
          if (gjelderBareVarselet(s, foer.elementer[s.gjelder]?.art === 'varsel')) return s;
          const sendt = alleKravene(foer, s.spor).find((k) => k.id === s.gjelder);
          const krav = sendt && fristkravetNaa(foer, sendt);
          const b = s.beslutningsgrunnlag;
          if (
            b.godkjenner_hele_kravet !== undefined &&
            !!b.maa_godtas_paa_nytt !==
              (b.godkjenner_hele_kravet && harGodtattSvarPaaKravet(foer, s.spor, s.gjelder))
          )
            throw new Uforstaatt(
              s.spor === 'frist'
                ? 'fristsvarets godtakelse stemmer ikke med tidligere svar (VS-U146 punkt 12)'
                : 'vederlagssvarets godtakelse stemmer ikke med kravet og tidligere svar'
            );
          return kontrollerI(s.spor).utledSvar(s, krav, foer);
        });
        dokument = { ...h.dokument, svar };
      } catch (feil) {
        if (!(feil instanceof Uforstaatt)) throw feil;
        return ikkeForstaatt(journal, regler, [
          ...foer.begrensninger,
          { hendelse: h.id, grunn: feil.message },
        ]);
      }
    }
    const stridene = avvik ? [avvik] : strid(dokument, foer);
    if (stridene.length) {
      const u = utledSporene(journal, regler, falt);
      const konflikter = stridene.map((grunn) => ({ hendelse: h.id, grunn }));
      return ikkeForstaatt(journal, regler, [...u.begrensninger, ...konflikter]);
    }
    journal[i] = { ...h, dokument };
    for (const [id, a] of bortfalletVed(foer, avslutningeneI(dokument, foer)))
      falt.set(id, { ...a, versjon: h.versjon });
  }
  return utledSporene(journal, regler, falt);
}

/**
 * Utledningen av brevene. Det som er falt bort (`falt`), er kontrollert mot journalen før det falt bort, og
 * leses inn i `bortfalt`.
 */
function utledSporene(
  journal: Utfallshendelse[],
  regler: Regelsett,
  falt: ReadonlyMap<string, Bortfall>
): Utledning {
  const begrensninger: Utledning['begrensninger'] = [];
  const spor = tommeSpor();
  /** Hendelsen og saksversjonen hvert element står i. */
  const plass = new Map<string, { hendelse: string; versjon: number }>();
  const elementer: Record<string, Element> = {};
  const aksepter: Utsagn<'aksept'>[] = [];
  const trekk: Utsagn<'trekk'>[] = [];
  const trekkAvBestridelsen: Utsagn<'trekk_av_bestridelse'>[] = [];
  const varsler: LestVarsel[] = [];
  const henvisninger: Henvisning[] = [];
  const henvisningerTilSvar: Utsagn<'henvisning_til_svar'>[] = [];
  const korrigeringer: Utsagn<'korrigering'>[] = [];
  const kunnskapsdatoer: Utsagn<'kunnskapsdato'>[] = [];
  const dobbelt = new Set<string>();
  let inngaarIEndringsordre: InngaarIEndringsordre | null = null;
  let bestridelsen: Bestridelsen | null = null;
  const plasser = (id: string, h: { id: string; versjon: number }) => {
    if (plass.has(id)) dobbelt.add(id);
    plass.set(id, { hendelse: h.id, versjon: h.versjon });
  };
  const registrer = (id: string, h: { id: string }, part: Part, art: Element['art']) =>
    (elementer[id] = { hendelse: h.id, part, art });

  /** Et varsel i et dokument er kjent gjennom henvisningen i brevet (OV-U150 punkt 1). */
  const registrerVarselet = (v: Pick<VarselIPaaberopelsen, 'id' | 'henvisning'>) => {
    if ('dokument' in v.henvisning) registrer(v.id, { id: v.henvisning.dokument }, 'TE', 'varsel');
  };

  /** Varslene i vederlaget som ikke er et eget utsagn, har bare ID-en henvisningen gir dem. */
  const registrerVederlagsvarslene = (h: Extract<Utfallshendelse, { art: 'dokument' }>) => {
    for (const v of vederlagsvarsleneI(h.dokument)) {
      const { henvisning } = v;

      if (erKravetSelv(v, h.id) && !plass.has(v.id)) plasser(v.id, h);
      if (!elementer[v.id])
        registrer(
          v.id,
          { id: 'dokument' in henvisning ? henvisning.dokument : henvisning.hendelse },
          'TE',
          'varsel'
        );
    }
  };

  /** Legger utsagnet i lista for arten. */
  const sorter = (u: Utsagnet) => {
    switch (u.art) {
      case 'aksept':
        return aksepter.push(u);
      case 'trekk':
        return trekk.push(u);
      case 'varsel':
        return varsler.push(u);
      case 'foresporsel':
        return;
      case 'korrigering':
        return korrigeringer.push(u);
      case 'kunnskapsdato':
        return kunnskapsdatoer.push(u);
      case 'bytte_av_varsel':
        for (const v of u.til) if (v.hjemmel === '32.2') registrerVarselet(v);
        return;
      // Leses av `varsleneEtter`, og prøves av `avvikIVarslene`.
      case 'retting_av_varseldato':
        return;
      // Et dokumentpunkt får først betydning gjennom henvisningen i brevet.
      case 'viser_til_varsel':
        for (const v of u.til) if (v.hjemmel === '33.4') registrerVarselet(v);
        return;
      case 'henvisning_til_svar':
        return henvisningerTilSvar.push(u);
      case 'bestridelse_av_utsagn':
        bestridelsen = {
          endringsordre: u.endringsordre,
          utenPaalegg: u.uten_paalegg === true,
          utsagn: u.utsagn,
        };
        return;
      case 'trekk_av_bestridelse':
        return trekkAvBestridelsen.push(u);
      // Gjør saken ikke forstått i `lesBrevet`.
      case 'endringsordre':
      case 'post':
      case 'avslag':
        return;
      default:
        return henvisninger.push(u);
    }
  };

  /** Plasserer elementene i brevet, og leser dem inn i sporene etter arten. */
  const lesBrevet = (h: Extract<Utfallshendelse, { art: 'dokument' }>) => {
    const d = h.dokument;
    registrer(h.id, h, d.avsender, 'dokument');
    registrerVederlagsvarslene(h);
    for (const k of d.krav) {
      plasser(k.id, h);
      registrer(k.id, h, d.avsender, 'krav');
      // Varselet påberopelsen selv er, har sin egen ID. Senere brev viser til den.
      for (const v of k.varsler ?? []) {
        if (stedet(v) === h.id) plasser(v.id, h);
        registrerVarselet(v);
      }
      if (k.spor === 'frist') for (const v of innholdIFristen(k).viser_til) registrerVarselet(v);
      spor[k.spor].krav.push(k);
    }
    for (const s of d.svar) {
      plasser(s.id, h);
      registrer(s.id, h, d.avsender, 'svar');
      for (const p of s.standpunkter) {
        plasser(p.id, h);
        registrer(p.id, h, d.avsender, 'standpunkt');
      }
      const varsel = gjelderBareVarselet(s, elementer[s.gjelder]?.art === 'varsel');
      (varsel ? spor[s.spor].svarPaaVarsler : spor[s.spor].svar).push(s);
    }
    for (const u of d.utsagn) {
      // EO-U49 punkt 1: endringsordren utstedes i en EO-sak, og en KOE-sak med den er ikke forstått
      // (MM-U2).
      if (iEndringsordren(u.art))
        begrensninger.push({ hendelse: h.id, grunn: 'endringsordren står bare i en EO-sak' });
      plasser(u.id, h);
      registrer(u.id, h, d.avsender, u.art);
      sorter(u);
    }
  };

  for (const h of journal) {
    if (h.art === 'ukjent') {
      begrensninger.push({ hendelse: h.id, grunn: h.grunn });
      continue;
    }
    // EO-U49 punkt 7: saken inngår i høyst én endringsordre, og en andre henvisning er en sak
    // kjernen ikke forstår (MM-U2). Basen avviser den med `sakrelasjon_hoeyst_en_endringsordre`.
    if (h.art === 'henvisning') {
      // GR-U40 punkt 10: den nye saken endrer ingenting i denne.
      if (h.henvisning.art === 'ny_sak_opprettet') continue;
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
    if (h.art !== 'sak') lesBrevet(h);
  }

  // Lesereglene i 4.2: hver referanse finnes i saken, har riktig art og spor, og
  // peker på en rad med lavere saksversjon. Ingen referanse løses etter plassen i
  // journalen.
  const alleSvar = new Map(SPOR.flatMap((n) => spor[n].svar).map((s) => [s.id, s]));
  // VS-U79: også svarene på varslene viser bakover til det de gjelder.
  const svareneSomKontrolleres = new Map([
    ...alleSvar,
    ...SPOR.flatMap((n) => spor[n].svarPaaVarsler).map((s) => [s.id, s] as const),
  ]);
  const alleKrav = new Map(SPOR.flatMap((n) => spor[n].krav).map((k) => [k.id, k]));
  const ugyldig: Ugyldig = (id, grunn) =>
    begrensninger.push({ hendelse: plass.get(id)?.hendelse ?? id, grunn });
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
  // VS-U17, VS-U19: hver forespørsel og det som svarte på den.
  const besvart = svarPaaForesporsler(dokumenter.values());
  for (const f of besvart) {
    if (f.kilde !== 'sendt_herfra') continue;
    const krav = spor.frist.krav.filter((k) => stod(f.foresporsel, k.id)).at(-1);
    if (krav) f.kravVedSending = krav.id;
  }

  const brevene = [...dokumenter.values()];
  const oppslagVed = oppslagIBrevene(brevene);
  const varsleneVedForholdssvaret = (s: Svar): readonly VarselIPaaberopelsen[] => {
    const krav = s.spor === 'forhold' ? alleKrav.get(s.gjelder) : undefined;
    return krav ? oppslagVed(s).forPost(krav) : [];
  };
  const etter334Ved = (s: Svar, oppslag = oppslagVed(s)) => {
    const krav = s.spor === 'frist' && alleKrav.get(s.gjelder);
    if (!krav) return undefined;
    return oppslag.forFristkravet(krav);
  };
  const paaberopelserUtenVarsel3412 = spor.forhold.krav
    .filter((k) => !svarplikt3412(k, regler))
    .map((k) => k.id);
  const etter3412Ved = (s: Svar) =>
    varsleneEtter3412VedSvaret(
      brevene,
      s,
      (id) => {
        if (!bakover(s.id, id)) return null;
        if (!faltFoer(s.id, id)) return 'staar';
        return trukketMedKravet(falt.get(id));
      },
      paaberopelserUtenVarsel3412
    );
  kontrollerKravkjedene(spor, faltFoer, ugyldig);
  for (const n of SPOR) kontrollerI(n).kravene(spor[n].krav, varsler, stod, ugyldig);
  kontrollerSvarene(
    svareneSomKontrolleres,
    alleKrav,
    spor,
    [...varsler, ...varsleneIKravene(alleKrav.values())],
    besvart,
    stod,
    bakover,
    (v) => registrertDato(dokumenter.get(v.dokument)!),
    varsleneVedForholdssvaret,
    etter334Ved,
    etter3412Ved,
    ugyldig
  );
  kontrollerSvarkjedene(spor, (id) => falt.get(id)?.utsagn, ugyldig);
  kontrollerAksepter(aksepter, alleSvar, bakover, ugyldig);
  kontrollerTrekk(trekk, alleKrav, spor, stod, ugyldig);
  kontrollerBestridteUtsagn(bestridelsen, trekkAvBestridelsen, spor.frist.krav, ugyldig);
  kontrollerHenvisningene(henvisninger, besvart, ugyldig);
  const grunnlagVed = (kilde: Svar | null, foer: string) =>
    grunnlagFraForholdet(kilde, (id) =>
      aksepter.some((a) => a.gjelder === id && bakover(foer, a.id))
    );
  // GR-U34 og VS-U168. En henvisning leses mot samme grunnlag som svaret i brevet.
  const forholdssvarFoer = (paaberopelse: string, foer: string) => {
    const [svar] = ikkeErstattet(
      spor.forhold.svar.filter((s) => bakover(foer, s.id)),
      paaberopelse
    );
    return grunnlagVed(svar ?? null, foer);
  };
  kontrollerHenvisningeneTilSvar(
    henvisningerTilSvar,
    alleKrav,
    dokumenter,
    forholdssvarFoer,
    bakover,
    ugyldig
  );
  const saken: Saksutsagn = {
    dokumenter: journal.flatMap((h) => (h.art === 'dokument' ? [h.dokument] : [])),
    henvisninger,
    elementer,
    alleKrav,
    besvart,
  };
  for (const n of SPOR) kontrollerI(n).saken(saken, bakover, stod, ugyldig);
  kontrollerVarslene(varsler, faltFoer, ugyldig);
  kontrollerKorrigeringene(korrigeringer, alleKrav, elementer, bakover, ugyldig);
  kontrollerKunnskapsdatoene(
    kunnskapsdatoer,
    spor.vederlag,
    varsler,
    brevene.flatMap((d) =>
      d.utsagn.filter((x): x is Utsagn<'bytte_av_varsel'> => x.art === 'bytte_av_varsel')
    ),
    bakover,
    ugyldig
  );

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

  settForholdssvarene(svar, spor.forhold.svar, forholdssvarFoer);
  const iSammeRekke = (krav: string, annet: string) =>
    falt.get(krav)?.utsagn === falt.get(annet)?.utsagn;
  // OV-U144: det som står, og det som er falt bort, hver for seg.
  const { staar, bortfalt } = delSporene(spor, falt, varsler, besvart);
  for (const sporene of [staar, bortfalt]) {
    settEnighetene(
      sporene,
      aksepter,
      (id) => plass.get(id)!.hendelse,
      (id) => plass.get(id)!.versjon
    );
  }
  const virkning = forholdssvaretsVirkning(staar, spor.forhold.svar);
  for (const delen of [staar, bortfalt])
    settSubsidiaer(delen, spor.forhold, grunnlagVed, faltFoer, iSammeRekke);
  // SU-52, EO-U49 punkt 15 og 19: endringsordren er byggherrens svar på forholdet.
  const avklartVedEndringsordren =
    inngaarIEndringsordre !== null &&
    endringsordrenGirEnighet({ spor: staar, bestridelsen, ...virkning });
  if (avklartVedEndringsordren) {
    virkning.forholdAvklart = true;
    for (const n of KRAVSPOR) staar[n].subsidiaer = [];
  }
  if (spor.forhold.svar.length || spor.vederlag.krav.length) {
    const naa = oppslagVed();
    for (const s of spor.forhold.svar)
      svar[s.id]!.varselendringer = varselendringene(
        varsleneVedForholdssvaret(s),
        naa.forPost(alleKrav.get(s.gjelder)!)
      );
    for (const { vederlag } of [staar, bortfalt])
      if (vederlag.gjeldendeKrav) vederlag.gjeldendeKrav = naa.krav(vederlag.gjeldendeKrav);
  }
  const frieVarsler = new Map(varsler.map((v) => [v.id, v]));
  const varsleneISvaret = (s: Svar): VarseletVedSvaret[] => {
    if (s.spor === 'forhold')
      return varsleneVedForholdssvaret(s).map((v) => ({
        post: null,
        hjemmel: '32.2',
        varsel: elementetMedVarselet(v, brevene)?.id ?? v.id,
        varselId: v.id,
        dokument: stedet(v),
        element: v.henvisning.element ?? v.id,
        sendt: v.henvisning.dato,
        kilde: 'dokument' in v.henvisning ? 'dokument' : 'brev',
        kunnskapsdato: null,
      }));
    const opprinnelig =
      s.spor === 'vederlag' && !svaretGjelderEtVarsel(s) ? alleKrav.get(s.gjelder) : undefined;
    const oppslag = oppslagVed(s);
    const krav = opprinnelig ? oppslag.krav(opprinnelig) : undefined;
    const datoer = sisteKunnskapsdatoer(kunnskapsopplysninger.filter((o) => bakover(s.id, o.id)));
    const iKravpostene = krav ? varsleneForKravpostene(krav) : [];
    const poster = krav ? kravposterI(krav) : [];
    const alleForPosten = (
      v: Varselet
    ): (Varselet & {
      varselId?: string;
      om?: string;
      utgifter?: LestVarsel['utgifter'];
      sted?: VarselIPaaberopelsen['henvisning'];
    })[] => {
      if (v.hjemmel === '33.4' && !svaretGjelderFristvarselet(s)) {
        const alle = etter334Ved(s, oppslag);
        if (alle) return alle.map((x) => ({ ...v, varsel: x.id, sted: x.henvisning }));
      }
      if (v.hjemmel === '34.1.2' && krav)
        return etter3412Ved(s).map((x) => ({ ...v, varsel: x.id, varselId: varselIdEtter3412(x) }));
      if (v.hjemmel === '34.1.2') {
        const trukket = alleKrav.get(v.varsel);
        if (trukket) return [{ ...v, varselId: varselIdIKravet(trukket) }];
      }
      const post = poster.find((p) => p.id === v.post);
      const alle = post?.varsler?.filter((x) => x.hjemmel === v.hjemmel);
      return alle?.length
        ? alle.map((x) => ({
            ...v,
            varsel: x.id,
            sted: x.henvisning,
            ...(x.gjelder && { om: x.gjelder }),
            ...(x.hjemmel === '34.1.3' && { utgifter: x.utgifter ?? post?.saerskilt }),
          }))
        : [v];
    };
    const foresporsler = (foresporsleneISvaret(s) ?? []).map(
      (h): VarseletVedSvaret => ({
        post: null,
        hjemmel: '33.6.2',
        varsel: h.element,
        dokument: h.hendelse,
        element: h.element,
        sendt: h.dato,
        kilde: dokumenter.has(h.hendelse) ? 'brev' : 'dokument',
        kunnskapsdato: null,
      })
    );
    const varslene = s.standpunkter
      .filter(erStandpunktTilVarsel)
      .filter((p) => p.hjemmel !== '33.6.2')
      .filter((p) => !iKravpostene.some((v) => v.post === p.gjelder && v.hjemmel === p.hjemmel))
      .map((p) => {
        const post = poster.find((k) => k.id === p.gjelder);
        return post && (p.hjemmel === '34.1.3' || p.hjemmel === '34.3.3')
          ? varseletVedKravposten(post, p.hjemmel)
          : { post: null, hjemmel: p.hjemmel, varsel: p.gjelder };
      });
    const vedSvaret = [...iKravpostene, ...varslene]
      .flatMap(alleForPosten)
      .map(({ sted, ...v }): VarseletVedSvaret => {
        const h = sted ?? oppslag.kjente.get(v.varselId ?? v.varsel)?.varsel.henvisning;
        const brevet = dokumenter.get(elementer[v.varsel]?.hendelse);
        const fritt = frieVarsler.get(h?.element ?? v.varsel);
        const om = v.om ?? fritt?.arbeid ?? fritt?.gjelder;
        const opprinnelig =
          !fritt && v.hjemmel === '34.1.3' && h && 'hendelse' in h && h.element
            ? utgifterIVarselbrev(dokumenter.get(h.hendelse), h.element)
            : fritt?.utgifter;
        const utgifter = opprinnelig ?? v.utgifter;
        return {
          ...v,
          ...(om && { om }),
          ...(utgifter && { utgifter }),
          kilde: h && 'dokument' in h ? 'dokument' : 'brev',
          dokument: h && 'dokument' in h ? h.dokument : (h?.hendelse ?? brevet?.id),
          element: h?.element ?? v.varsel,
          sendt: h?.dato ?? (brevet ? registrertDato(brevet) : null),
          kunnskapsdato: v.hjemmel === '34.1.3' ? (datoer.get(v.varsel)?.dato ?? null) : null,
        };
      });
    const beregning = svar[s.id];
    const etter3413 = new Set(vedSvaret.filter((v) => v.hjemmel === '34.1.3').map((v) => v.varsel));
    if (beregning && etter3413.size === 1) {
      const [id] = etter3413;
      beregning.kunnskapsdato = datoer.get(id!)?.id ?? null;
    }
    return [...vedSvaret, ...foresporsler];
  };
  const varsleneVedSvaret = Object.fromEntries(
    [...svareneSomKontrolleres.values()].map((s) => [s.id, varsleneISvaret(s)])
  );
  const u: Utledning = {
    ...ikkeForstaatt(journal, regler, begrensninger),
    forstaatt: true,
    svar,
    elementer,
    datoopplysninger,
    kunnskapsdatoer: kunnskapsopplysninger,
    varsleneVedSvaret,
    spor: staar,
    bortfalt,
    bortfall: Object.fromEntries(falt),
    ...virkning,
    avklartVedEndringsordren,
    inngaarIEndringsordre,
    bestridelsen,
    paaberopelserUtenVarsel3412,
  };
  const { frist } = staar;
  if (frist.gjeldendeKrav) frist.gjeldendeKrav = fristkravetNaa(u, frist.gjeldendeKrav);
  return u;
}
