/**
 * Bestridelsen av utsagn i en endringsordre i brevet med den første påberopelsen i en ny KOE
 * (EO-U54, EO-U55, EO-U58, EO-U59 regel 6 og 7, #3175). Kommandoen leser EO-saken, sakene
 * endringsordren omfatter og KOE-sakene som har bestridt utsagn i den, som serveren leser i
 * skrivetransaksjonen (`Kontekst.endringsordren`). Henvisningsraden i EO-saken skriver kalleren med
 * `henvisningForBestridelsen`.
 */

import { sakensKode } from '../format/brevet.ts';
import { lesJournal } from '../format/leser.ts';
import { innholdIForholdet } from '../spor/forhold/format.ts';
import {
  betegnelsen,
  fristnoekkel,
  innholdIFristen,
  utregningIFristen,
} from '../spor/frist/format.ts';
import { kravposterI, krevdIVederlaget } from '../spor/vederlag/format.ts';
import { omtalen, type OmtalteUtsagn, type OmtaltBestridelse } from '../frosset/brevdeler.ts';
import { BREVTEKSTENS_ORDLYD, dager, ENDRINGSORDRENS_ORD, stor } from '../frosset/ordlyd.ts';
import { endringsteksten } from '../frosset/oppgjoerstekst.ts';
import { utled } from '../sakstyper/register.ts';
import {
  avvis,
  ENDRINGSORDRE,
  KRAVSPOR,
  type Avvisning,
  type BestridtUtsagn,
  type Henvisning,
  type Journalrad,
  type Krav,
  type Kravet,
  type Kravspor,
  type Sakskode,
  type StaaendePost,
} from '../typer.ts';
import { ikkeOpphevet, postenISaken, virksommeBestridelser } from '../utledning/bestridelsen.ts';
import { fristeneSomErKrevd } from '../utledning/krevdefrister.ts';
import {
  bestridelseneIEndringsordren,
  endringsordrebrevet,
  erstatter,
  postensNavn,
  utsagneneIEndringsordren,
  type BestridtI,
  type UtsagnIEndringsordren,
} from '../utledning/endringsordre.ts';
import {
  bestridtAvFristkravet,
  bestridtAvKravposten,
  dageneBlir,
  dageneSomStaar,
  erFradrag,
  fellesPoster,
  gjelderFristen,
  gjelderSammePost,
  gruppen,
  posteneBlir,
  somStaar,
  staarEtterAvslaget,
  fristenIEnAnnenPost,
  ikkeLengerIFristkravet,
  uklartHvilkePoster,
  utsagneneDetGjelder,
  utsagnetKravpostenBestrider,
} from '../utledning/oppgjoeret.ts';
import type { Bestridelsen, Utledning } from '../utledning/typer.ts';
import type { Kjerne } from '../versjon.ts';
import { trekkerBestridelsenAv, type Kommando, type Svarutkast } from './kommando.ts';
import { kraveneISaken, kravetsNoekkel, posteneSomEmne } from './poster.ts';

/** En annen sak kommandoen leser, med koden den har fått (LV-U47). */
export interface LestAnnenSak {
  journal: Journalrad[];
  sakskode: Sakskode | null;
}

/**
 * EO-saken en ny KOE bestrider utsagn i, lest av serveren i skrivetransaksjonen, med sakene
 * endringsordren omfatter og KOE-sakene henvisningsradene i EO-saken viser til, etter `sak_id`.
 */
export interface LestEndringsordre {
  sakId: string;
  sakskode: Sakskode;
  journal: Journalrad[];
  saker: ReadonlyMap<string, LestAnnenSak>;
}

/** Det kommandoen bestrider, i kommandoen for påberopelsen. */
export interface Bestrider {
  endringsordre: string;
  utsagn: string[];
}

/** Bestridelsen kjernen skriver i brevet, og omtalen av den i brevteksten. */
export interface GodtattBestridelse {
  endringsordre: string;
  /** Byggherren svarte at endringsordren ikke pålegger en endring (EO-U71, EO-U87). */
  utenPaalegg: boolean;
  utsagn: BestridtUtsagn[];
  omtale: OmtaltBestridelse;
  /** Merkingen på brevet med endringsordren, som er Deres ref. (LV-U88 punkt 9). */
  deresRef: string | null;
}

/**
 * Det som hindrer at et bestridt utsagn bestrides på nytt, etter KOE-en `sak` som alt har bestridt
 * det, eller en post bak det: bestridelsen virker (EO-U49 punkt 38), eller en ny endringsordre har
 * gjort den opp, så bare posten eller avslaget der kan bestrides (punkt 40, EO-U59 regel 1).
 */
function alleredeBestridt(
  nytt: BestridtUtsagn,
  navn: string,
  u: Utledning,
  omtalt: string
): Avvisning | null {
  switch (postenISaken(nytt, u)) {
    case 'gjort_opp':
      return avvis(
        'UTSAGNET_ER_GJORT_OPP',
        `${navn} er gjort opp i en ny endringsordre etter bestridelsen i ${omtalt}. Bare posten eller avslaget i den endringsordren kan bestrides.`
      );
    case 'bestridt':
      return avvis(
        'UTSAGNET_ER_BESTRIDT',
        `${navn} er alt bestridt i ${omtalt}. Et utsagn kan bare bestrides av én KOE om gangen.`
      );
    case null:
      return null;
  }
}

/** Kalleren har ikke lest EO-saken, eller en annen sak kjernen må prøve kommandoen mot. */
export class SakErIkkeLest extends Error {
  readonly hva: 'endringsordren' | 'annen_sak';
  constructor(hva: 'endringsordren' | 'annen_sak', melding: string) {
    super(melding);
    this.hva = hva;
  }
}

/** En annen sak endringsordren viser til, med omtalen av den og utsagnene den bestred i første brev. */
function lesAndreSaken(
  sakId: string,
  endringsordren: LestEndringsordre,
  kjerne: Kjerne
): { u: Utledning; omtalt: string; bestred: BestridtUtsagn[] } {
  const s = endringsordren.saker.get(sakId);
  if (!s)
    throw new SakErIkkeLest(
      'annen_sak',
      `Kalleren leste ikke saken ${sakId} endringsordren viser til`
    );
  const lest = lesJournal(s.journal, kjerne.leserformat);
  const sak = lest.find((h) => h.art === 'sak');
  const tittel = sak?.art === 'sak' ? sak.tittel : null;
  return {
    u: utled(lest, kjerne.regler),
    omtalt: s.sakskode
      ? BREVTEKSTENS_ORDLYD.sak(sakensKode(s.sakskode), tittel ?? '')
      : ENDRINGSORDRENS_ORD.sakene.utenKode(tittel ?? sakId),
    bestred: lest.flatMap((h) =>
      h.art === 'dokument'
        ? h.dokument.utsagn.flatMap((x) => (x.art === 'bestridelse_av_utsagn' ? x.utsagn : []))
        : []
    ),
  };
}

/**
 * Om sakene i `tidligere` kan ha bestridt det samme som utsagnene `mine`. To avslag i samme
 * endringsordre kan ha latt den samme posten stå, når det første har en post bak seg.
 */
function kanGjeldeDetSamme(
  mine: readonly BestridtUtsagn[],
  utsagnene: ReadonlyMap<string, UtsagnIEndringsordren>
): (tidligere: BestridtI) => boolean {
  const erAvslag = (id: string) => utsagnene.get(id)?.art === 'avslag';
  return (tidligere) =>
    tidligere.utsagn.some((id) =>
      mine.some((b) => b.id === id || (b.staar?.length && erAvslag(b.id) && erAvslag(id)))
    );
}

/** Posten slik bestridelsen fryser den (DM-06). */
function staaendePost(
  x: Extract<UtsagnIEndringsordren, { art: 'post' }>,
  navn: string,
  endringsordre: string
): StaaendePost {
  const felles = { id: x.id, navn, endringsordre };
  if (x.spor === 'frist') return { ...felles, spor: 'frist', frister: x.frister };
  const { spor, oppgjoersform, justert, beloep, fradrag } = x;
  return {
    ...felles,
    spor,
    oppgjoersform,
    ...(justert ? { justert } : {}),
    ...(beloep === undefined ? {} : { beloep }),
    ...(fradrag ? { fradrag } : {}),
  };
}

/** Kravet et avslag i endringsordren gjelder, med omtalen av saken og postene avslaget lot stå. */
interface AvslaattKrav {
  k: Kravet;
  sak: string;
  staar: StaaendePost[];
}

const lesForstaatt = (
  sakId: string,
  endringsordren: LestEndringsordre,
  kjerne: Kjerne
): { u: Utledning; omtalt: string } | Avvisning => {
  const s = lesAndreSaken(sakId, endringsordren, kjerne);
  return s.u.forstaatt
    ? s
    : avvis('SAK_IKKE_FORSTAATT', `${s.omtalt} har hendelser denne versjonen ikke kan tolke.`);
};

/**
 * Kravet hvert avslag gjelder, i sakene endringsordren omfatter, for sporet, omtalen og postene
 * avslaget lot stå (EO-U73 ledd 1). Tomt uten et avslag i `valgt`.
 */
function avslaatteKrav(
  valgt: readonly UtsagnIEndringsordren[],
  utsagnene: ReadonlyMap<string, UtsagnIEndringsordren>,
  omfatter: readonly string[],
  andre: (sakId: string) => { u: Utledning; omtalt: string } | Avvisning
): Map<string, AvslaattKrav> | Avvisning {
  const avslaatt = new Map<string, AvslaattKrav>();
  if (!valgt.some((x) => x.art === 'avslag')) return avslaatt;
  const erstattet = new Set([...utsagnene.values()].flatMap(erstatter));
  for (const sakId of omfatter) {
    const s = andre(sakId);
    if ('regel' in s) return s;
    const kravene = kraveneISaken(s.u, s.omtalt);
    if (!Array.isArray(kravene)) return kravene;
    for (const kravet of kravene)
      avslaatt.set(kravetsNoekkel(kravet.gjelder, kravet.saerskilt), {
        k: kravet,
        sak: s.omtalt,
        staar: staarEtterAvslaget(
          (s.u.bestridelsen?.utsagn ?? []).filter((b) => kravet.bestrider?.includes(b.id)),
          erstattet
        ),
      });
  }
  return avslaatt;
}

/** Utsagnet inne i en setning: posten med navnet, eller avslaget med kravet det gjelder. */
const omtalenAvUtsagnet = (
  x: UtsagnIEndringsordren,
  utsagnene: ReadonlyMap<string, UtsagnIEndringsordren>,
  kravet?: Pick<AvslaattKrav, 'k' | 'sak'>
): string =>
  x.art === 'post'
    ? ENDRINGSORDRENS_ORD.bestridt.post(postensNavn(utsagnene.values(), x))
    : kravet!.k.spor === 'frist'
      ? ENDRINGSORDRENS_ORD.bestridt.avslag.frist(kravet!.sak)
      : ENDRINGSORDRENS_ORD.bestridt.avslag.kravpost(kravet!.k.betegnelse ?? '', kravet!.sak);

/**
 * Bestridelsen i påberopelsen `k`, prøvd mot saken før brevet og EO-saken i `endringsordren`, eller
 * det som hindrer den.
 */
export function bestridelsen(
  k: Extract<Kommando, { type: 'krav' }> & { bestrider: Bestrider },
  u: Utledning,
  endringsordren: LestEndringsordre | undefined,
  kjerne: Kjerne
): GodtattBestridelse | Avvisning {
  if (k.spor !== 'forhold')
    return avvis(
      'BESTRIDELSE_UTEN_PAABEROPELSE',
      'Totalentreprenøren bestrider utsagn i en endringsordre i brevet med påberopelsen.'
    );
  // EO-U55: bestridelsen står i den første påberopelsen, og en ny versjon kan ikke endre den.
  if (u.spor.forhold.krav.length)
    return avvis(
      'BESTRIDELSE_I_NY_VERSJON',
      'Påberopelsen er sendt, så en ny versjon kan ikke legge til eller endre en bestridelse. Et annet utsagn bestrides i en ny KOE.'
    );
  if (innholdIForholdet({ innhold: k.innhold }).underkategori !== 'endringsordre')
    return avvis(
      'BESTRIDELSE_UTEN_ENDRINGSORDRE',
      'En KOE som bestrider utsagn i en endringsordre, har forholdet endringsordre (EO-U49 punkt 36).'
    );
  if (endringsordren?.sakId !== k.bestrider.endringsordre)
    return avvis('ENDRINGSORDREN_FINNES_IKKE', 'Endringsordren KOE-en bestrider, finnes ikke.');
  const lest = lesJournal(endringsordren.journal, kjerne.leserformat);
  const eo = utled(lest, kjerne.regler);
  const sak = lest.find((h) => h.art === 'sak');
  const brevet = endringsordrebrevet(lest);
  if (sak?.art !== 'sak' || sak.sakstype !== ENDRINGSORDRE || !brevet)
    return avvis('ENDRINGSORDREN_FINNES_IKKE', 'Saken KOE-en viser til, er ikke en EO-sak.');
  const eoKode = sakensKode(endringsordren.sakskode);
  if (!eo.forstaatt)
    return avvis(
      'SAK_IKKE_FORSTAATT',
      `Endringsordre ${eoKode} har hendelser denne versjonen ikke kan tolke.`
    );
  const utsagnene = utsagneneIEndringsordren(brevet);
  const valgt: UtsagnIEndringsordren[] = [];
  for (const id of new Set(k.bestrider.utsagn)) {
    const x = utsagnene.get(id);
    if (!x)
      return avvis(
        'UTSAGNET_FINNES_IKKE',
        `Utsagnet KOE-en bestrider, er ikke en post eller et avslag i endringsordre ${eoKode}.`
      );
    valgt.push(x);
  }
  const andre = (sakId: string) => lesForstaatt(sakId, endringsordren, kjerne);
  const endringsordreutsagnet = brevet.utsagn[0];
  if (endringsordreutsagnet.art !== 'endringsordre') throw new Error('brevet er endringsordren');
  const avslaatt = avslaatteKrav(valgt, utsagnene, endringsordreutsagnet.omfatter, andre);
  if (!(avslaatt instanceof Map)) return avslaatt;
  const bestridt: BestridtUtsagn[] = [];
  const omtaler: string[] = [];
  for (const x of valgt) {
    const kravet =
      x.art === 'avslag' ? avslaatt.get(kravetsNoekkel(x.gjelder, x.saerskilt)) : undefined;
    if (x.art === 'avslag' && !kravet)
      throw new Error(`Avslaget ${x.id} gjelder ikke et krav i sakene endringsordren omfatter`);
    const spor = x.art === 'post' ? x.spor : kravet!.k.spor;
    const saerskilt =
      x.art === 'post'
        ? x.spor === 'vederlag'
          ? x.saerskilt
          : undefined
        : kravet!.k.saerskilt
          ? ('produktivitet' as const)
          : undefined;
    const postene =
      x.art === 'post'
        ? [staaendePost(x, postensNavn(utsagnene.values(), x), eoKode)]
        : kravet!.staar;
    bestridt.push({
      id: x.id,
      spor,
      ...(saerskilt ? { saerskilt } : {}),
      ...(postene.length ? { staar: postene } : {}),
    });
    omtaler.push(omtalenAvUtsagnet(x, utsagnene, kravet));
  }
  // EO-U58: en KOE som bestrider et fradrag, bestrider bare fradraget.
  const staar = somStaar(bestridt);
  if (staar.some(erFradrag) && (staar.length > 1 || bestridt.some((b) => !b.staar)))
    return avvis(
      'FRADRAG_MED_ANDRE_UTSAGN',
      'En KOE som bestrider et fradrag, bestrider bare fradraget. Det andre bestrides i en ny KOE.'
    );

  // EO-U49 punkt 38 og 40, EO-U56: et utsagn kan bare bestrides av én KOE om gangen, og bare det
  // siste utsagnet i kjeden kan bestrides.
  for (const tidligere of bestridelseneIEndringsordren(lest).filter(
    kanGjeldeDetSamme(bestridt, utsagnene)
  )) {
    const s = andre(tidligere.sak);
    if ('regel' in s) return s;
    for (const [i, b] of bestridt.entries()) {
      const hindrer = alleredeBestridt(b, omtaler[i], s.u, s.omtalt);
      if (hindrer) return hindrer;
    }
  }
  const omtaltBrev = omtalen(brevet);
  if (omtaltBrev === null) throw new Error('brevet med endringsordren har merking og dato');
  return {
    endringsordre: endringsordren.sakId,
    utenPaalegg: endringsordreutsagnet.paalegger_endring === false,
    utsagn: bestridt,
    omtale: {
      utsagn: omtaler,
      endringsordre: ENDRINGSORDRENS_ORD.bestridt.endringsordre(eoKode),
      brevet: omtaltBrev,
    },
    deresRef: brevet.merking,
  };
}

/** EO-saken saken bestrider utsagn i, slik kalleren har lest den. */
function endringsordrenSakenBestrider(
  { endringsordre }: Pick<Bestridelsen, 'endringsordre'>,
  lest: LestEndringsordre | undefined
): LestEndringsordre {
  if (!lest)
    throw new SakErIkkeLest(
      'endringsordren',
      `Kalleren leste ikke EO-saken ${endringsordre} KOE-en bestrider`
    );
  if (lest.sakId !== endringsordre)
    throw new Error(`Kalleren leste EO-saken ${lest.sakId}, ikke den KOE-en bestrider`);
  return lest;
}

/**
 * Det som hindrer at bestridelsen av utsagnene i `k` trekkes: et av dem er ikke bestridt, eller kravet
 * som står etter brevet, eller svaret på det, gjelder det fortsatt (EO-U96).
 */
export function trekketAvBestridelsen(k: Kommando, u: Utledning): Avvisning | null {
  const ider = trekkerBestridelsenAv(k);
  if (!ider.length) return null;
  const trukne = virksommeBestridelser(u).filter((b) => ider.includes(b.id));
  if (trukne.length !== ider.length)
    return avvis(
      'UTSAGNET_ER_IKKE_BESTRIDT',
      'Noe av det du har valgt, er ikke bestridt i denne saken. Last siden på nytt og velg igjen.'
    );
  const alle = u.bestridelsen!.utsagn;
  for (const spor of KRAVSPOR) {
    const { nytt, svart } = detSomStaarEtter(k, spor, u, alle);
    const fortsatt = (utsagn: readonly BestridtUtsagn[]) =>
      trukne.filter((b) => utsagn.some((x) => gjelderSammePost(b, x)));
    const [iKravet, iSvaret] = [fortsatt(nytt), fortsatt(svart)];
    const igjen = iKravet.length ? iKravet : iSvaret;
    if (!igjen.length) continue;
    const { emne } = posteneSomEmne(somStaar(igjen), 'avslaget i endringsordren');
    return avvis(
      'KRAVET_GJELDER_POSTEN',
      iKravet.length
        ? `${emne} er fortsatt med i kravet om ${spor === 'frist' ? 'fristforlengelse' : 'vederlagsjustering'}. Trekk også denne delen av kravet i det samme brevet.`
        : `${emne} er endret i byggherrens svar. Skal bestridelsen trekkes, må totalentreprenøren sende en ny versjon av kravet i samme brev.`
    );
  }
  return fristenGjelderOgsaaAndre(k, u, trukne);
}

/**
 * En frist i kravet som står etter brevet, gjelder både en post bestridelsen trekkes for, og en som
 * fortsatt er bestridt. Da må en ny versjon av kravet si hva det gjelder (EO-U96).
 */
function fristenGjelderOgsaaAndre(
  k: Kommando,
  u: Utledning,
  trukne: readonly BestridtUtsagn[]
): Avvisning | null {
  const krav = u.spor.frist.gjeldendeKrav;
  if (!krav || ('spor' in k && k.spor === 'frist')) return null;
  const mot = bestridtAvFristkravet(virksommeBestridelser(u), krav);
  return uklartHvilkePoster(innholdIFristen(krav).frister, mot, (b) => trukne.includes(b))
    ? avvis(
        'FRISTKRAVET_ER_UKLART',
        'Kravet om fristforlengelse har en frist som også gjelder en post eller et avslag som fortsatt er bestridt. Send en ny versjon av kravet i det samme brevet, og oppgi hva det gjelder.'
      )
    : null;
}

/** Utsagnene kravet i sporet gjelder etter brevet med `k`, og dem svaret på det gjelder i tillegg. */
function detSomStaarEtter(
  k: Kommando,
  spor: Kravspor,
  u: Utledning,
  alle: readonly BestridtUtsagn[]
): { nytt: BestridtUtsagn[]; svart: BestridtUtsagn[] } {
  if (k.type === 'krav' && k.spor === spor)
    return { nytt: utsagneneDetGjelder(alle, { krav: { spor, innhold: k.innhold } }), svart: [] };
  const { gjeldendeKrav: krav, gjeldendeSvar: svar } = u.spor[spor];
  if (!krav || (k.type === 'trekk' && k.spor === spor)) return { nytt: [], svart: [] };
  const over =
    k.type === 'aksept' && k.spor === spor && svar
      ? utsagneneDetGjelder(alle, { krav, avslag: svar })
      : [];
  const ikkeOver = (utsagn: BestridtUtsagn[]) => utsagn.filter((b) => !over.includes(b));
  return {
    nytt: ikkeOver(utsagneneDetGjelder(alle, { krav })),
    svart: svar?.gjelder === krav.id ? ikkeOver(utsagneneDetGjelder(alle, { krav, svar })) : [],
  };
}

const utsagneneFristkravetNevner = (k: Pick<Krav, 'innhold'>, u: Utledning): string[] => [
  ...(innholdIFristen(k).bestrider ?? []),
  ...ikkeLengerIFristkravet(u.bestridelsen?.utsagn ?? [], k, u.spor.frist.gjeldendeKrav).map(
    (b) => b.id
  ),
];

/**
 * De bestridte utsagnene brevet med `k` nevner, omtalt: dem bestridelsen trekkes for, og dem fristkravet
 * oppgir at det gjelder. `null` når brevet ikke nevner noen.
 */
export function utsagneneBrevetOmtaler(
  k: Kommando,
  u: Utledning,
  endringsordren: LestEndringsordre | undefined,
  kjerne: Kjerne
): OmtalteUtsagn | Avvisning | null {
  const ider = new Set([
    ...trekkerBestridelsenAv(k),
    ...(k.type === 'krav' && k.spor === 'frist' ? utsagneneFristkravetNevner(k, u) : []),
  ]);
  if (!u.bestridelsen || !ider.size) return null;
  const lestEo = endringsordrenSakenBestrider(u.bestridelsen, endringsordren);
  const eoKode = sakensKode(lestEo.sakskode);
  const lest = lesJournal(lestEo.journal, kjerne.leserformat);
  const brevet = endringsordrebrevet(lest);
  const utsagnet = brevet?.utsagn[0];
  if (!brevet || utsagnet?.art !== 'endringsordre' || !utled(lest, kjerne.regler).forstaatt)
    return avvis(
      'SAK_IKKE_FORSTAATT',
      `Endringsordre ${eoKode} har hendelser denne versjonen ikke kan tolke.`
    );
  const utsagnene = utsagneneIEndringsordren(brevet);
  const valgt = [...ider].map((id) => utsagnene.get(id)!);
  const avslaatt = avslaatteKrav(valgt, utsagnene, utsagnet.omfatter, (sakId) =>
    lesForstaatt(sakId, lestEo, kjerne)
  );
  if (!(avslaatt instanceof Map)) return avslaatt;
  return {
    navn: new Map(
      valgt.map((x) => [
        x.id,
        {
          art: x.art,
          navn: omtalenAvUtsagnet(
            x,
            utsagnene,
            x.art === 'avslag' ? avslaatt.get(kravetsNoekkel(x.gjelder, x.saerskilt)) : undefined
          ),
        },
      ])
    ),
    endringsordre: ENDRINGSORDRENS_ORD.bestridt.endringsordre(eoKode),
  };
}

/** Det sperren sier om kravet eller aksepten den stopper. */
const SPERREN = {
  krav: {
    behandlet: 'Kravet kan derfor ikke sendes her.',
    bestridt: 'Kravet kan ikke sendes',
  },
  aksept: {
    behandlet: 'Svaret kan derfor ikke godtas.',
    bestridt: 'Svaret kan ikke godtas',
  },
} as const;

/**
 * Det som hindrer et krav eller en aksept i en KOE som bestrider: en annen sak bestrider den samme
 * posten, eller en ny endringsordre har gjort den opp der (EO-U76 punkt 4, EO-U92). Et svar på
 * forholdet gjelder ikke posten.
 */
export function sperrenForPosten(
  k: Kommando,
  sakId: string,
  u: Utledning,
  endringsordren: LestEndringsordre | undefined,
  kjerne: Kjerne
): Avvisning | null {
  if (!u.bestridelsen || (k.type !== 'krav' && k.type !== 'aksept')) return null;
  if (k.spor === 'forhold') return null;
  const lestEo = endringsordrenSakenBestrider(u.bestridelsen, endringsordren);
  const mine =
    k.type === 'krav'
      ? utsagneneDetGjelder(u.bestridelsen.utsagn, { krav: k })
      : utsagneneISvaret(u, u.bestridelsen.utsagn, k.spor);
  if (!mine.length) return null;

  const eoKode = sakensKode(lestEo.sakskode);
  const { behandlet, bestridt } = SPERREN[k.type];
  const lest = lesJournal(lestEo.journal, kjerne.leserformat);
  const brevet = endringsordrebrevet(lest);
  if (!brevet || !utled(lest, kjerne.regler).forstaatt)
    return avvis(
      'SAK_IKKE_FORSTAATT',
      `Endringsordre ${eoKode} har innhold som ikke kan leses her. Det er derfor uklart om det samme er bestridt i en annen sak. Last siden på nytt og prøv igjen.`
    );
  const andre = bestridelseneIEndringsordren(lest)
    .filter((x) => x.sak !== sakId)
    .filter(kanGjeldeDetSamme(mine, utsagneneIEndringsordren(brevet)));
  const funnet: { art: 'gjort_opp' | 'bestridt'; poster: StaaendePost[]; sak: string }[] = [];
  for (const { sak } of andre) {
    const annen = lesAndreSaken(sak, lestEo, kjerne);
    // EO-U55: bestridelsen i det første brevet endres ikke av det kjernen ikke forstår etterpå.
    const bestredAnnet =
      annen.bestred.length > 0 &&
      !annen.bestred.some((x) => mine.some((b) => gjelderSammePost(b, x)));
    if (bestredAnnet) continue;
    if (!annen.u.forstaatt)
      return avvis(
        'SAK_IKKE_FORSTAATT',
        `${stor(annen.omtalt)} har innhold som ikke kan leses her. Det er derfor uklart om det samme er bestridt der. Last siden på nytt og prøv igjen.`
      );
    const art = mine.map((b) => postenISaken(b, annen.u)).find((x) => x !== null);
    if (art)
      funnet.push({
        art,
        poster: fellesPoster(mine, ikkeOpphevet(annen.u)),
        sak: annen.omtalt,
      });
  }
  // Er én post gjort opp, hjelper det ikke at bestridelsen av en annen avsluttes.
  const hinder = funnet.find((x) => x.art === 'gjort_opp') ?? funnet[0];
  if (!hinder) return null;
  const { emne, ordet } = posteneSomEmne(hinder.poster, `avslaget i endringsordre ${eoKode}`);
  return hinder.art === 'gjort_opp'
    ? avvis(
        'UTSAGNET_ER_GJORT_OPP',
        `${emne} er behandlet i en ny endringsordre for ${hinder.sak}. ${behandlet}`
      )
    : avvis(
        'UTSAGNET_ER_BESTRIDT',
        `${emne} er bestridt i ${hinder.sak}. ${bestridt} så lenge ${ordet} er bestridt der.`
      );
}

/** Utsagnene en aksept av svaret i sporet gjelder. Et svar på et varsel gjelder ikke et krav. */
function utsagneneISvaret(
  u: Utledning,
  bestridt: readonly BestridtUtsagn[],
  spor: Kravspor
): BestridtUtsagn[] {
  const { krav, gjeldendeSvar } = u.spor[spor];
  const besvart = krav.find((x) => x.id === gjeldendeSvar?.gjelder);
  return besvart && gjeldendeSvar
    ? utsagneneDetGjelder(bestridt, { krav: besvart, svar: gjeldendeSvar })
    : [];
}

/** Henvisningsraden i EO-saken for bestridelsen i brevet `rad`, eller `null` uten bestridelse. */
export function henvisningForBestridelsen(rad: Journalrad): {
  sakId: string;
  henvisning: Henvisning;
} | null {
  const utsagn = (rad.data.utsagn ?? []) as {
    art: string;
    endringsordre?: string;
    utsagn?: { id: string }[];
  }[];
  const b = utsagn.find((x) => x.art === 'bestridelse_av_utsagn');
  if (!b) return null;
  return {
    sakId: b.endringsordre!,
    henvisning: {
      art: 'bestridt_i_krav_om_endringsordre',
      fraSak: rad.sak_id,
      fraHendelse: rad.event_id,
      utsagn: b.utsagn!.map((x) => x.id),
    },
  };
}

/**
 * Det som hindrer et krav om vederlag eller frist i en KOE som bestrider: kravet er i en
 * vederlagsgruppe, eller i fristen, uten et bestridt utsagn (EO-U54, EO-U62). En post som ikke lenger
 * er bestridt, kan kreves igjen (EO-U76 punkt 4).
 */
export function kravetIBestridelsen(
  k: Extract<Kommando, { type: 'krav' }>,
  u: Utledning
): Avvisning | null {
  const b = u.bestridelsen;
  if (k.spor === 'forhold') return null;
  const kravposter = k.spor === 'vederlag' ? kravposterI({ innhold: k.innhold }) : [];
  const fristkravetBestrider = k.spor === 'frist' ? innholdIFristen(k).bestrider : undefined;
  if (fristkravetBestrider?.some((id) => !b?.utsagn.some((x) => x.id === id && x.spor === 'frist')))
    return avvis(
      'FRISTKRAVET_UTEN_UTSAGN',
      'Kravet om fristforlengelse kan bare gjelde poster og avslag om frist som er bestridt i denne saken. Velg blant dem.'
    );
  if (!b)
    return kravposter.some((p) => p.bestrider !== undefined)
      ? avvis(
          'KRAVPOSTEN_BESTRIDER_IKKE',
          'KOE-en bestrider ikke noe utsagn i en endringsordre, så kravposten kan ikke gjelde et.'
        )
      : null;
  if (!b.utsagn.some((x) => x.spor === k.spor))
    return avvis(
      'KRAV_UTENFOR_BESTRIDELSEN',
      `KOE-en bestrider ikke noe utsagn om ${k.spor === 'frist' ? 'fristen' : 'vederlaget'}, så kravet gjelder noe nytt og sendes i en ny KOE.`
    );
  if (k.spor !== 'vederlag')
    return uklartFristkrav(k, u) ?? fristenUtenKrav(k, u) ?? kravetErLavere(k, u);
  const saerskilte = kravposter.filter((p) => p.saerskilt);
  const vanlige = kravposter.filter((p) => !p.saerskilt);
  const bestrider = (g: 'vederlagsjustering' | 'produktivitet') =>
    b.utsagn.some((x) => gruppen(x) === g);
  if (vanlige.length && !bestrider('vederlagsjustering'))
    return avvis(
      'KRAV_UTENFOR_BESTRIDELSEN',
      'KOE-en bestrider ikke noe utsagn om vederlagsjusteringen, så kravpostene hører ikke til i den. Gjelder de en post i endringsordren, bestrides posten i en ny KOE, eller denne KOE-en trekkes og sendes på nytt med bestridelsen av begge. Gjelder de noe nytt, sendes de i en ny KOE.'
    );
  if (saerskilte.length && !bestrider('produktivitet'))
    return avvis(
      'KRAV_UTENFOR_BESTRIDELSEN',
      'KOE-en bestrider ikke noe utsagn om særskilt vederlagsjustering, så kravet om den hører ikke til i den. Gjelder det en post eller et avslag i endringsordren, bestrides utsagnet i en ny KOE, eller denne KOE-en trekkes og sendes på nytt med bestridelsen av begge. Gjelder det noe nytt, sendes det i en ny KOE.'
    );
  // EO-U75.
  for (const [i, p] of kravposter.entries()) {
    const id = utsagnetKravpostenBestrider(b.utsagn, p.bestrider, p.saerskilt);
    const gruppenTilPosten = gruppen({ spor: 'vederlag', saerskilt: p.saerskilt });
    if (!b.utsagn.some((x) => x.id === id && gruppen(x) === gruppenTilPosten))
      return avvis(
        'KRAVPOSTEN_UTEN_UTSAGN',
        `Kravpost nr. ${i + 1} sier ikke hvilken av postene KOE-en bestrider, den gjelder. Oppgi posten.`
      );
  }
  return kravetErLavere(k, u);
}

/** EO-U76 punkt 4, EO-U96: kravet sier hvilke poster det gjelder når det ikke kan leses av fristene. */
function uklartFristkrav(k: Extract<Kommando, { type: 'krav' }>, u: Utledning): Avvisning | null {
  const { frister, bestrider } = innholdIFristen(k);
  if (bestrider) {
    const frist = fristenIEnAnnenPost({ innhold: k.innhold }, u.bestridelsen!.utsagn);
    return frist
      ? avvis(
          'FRISTKRAVET_UTEN_UTSAGN',
          `Kravet gjelder frist ${betegnelsen(frist)}. Fristen står i en annen post enn dem kravet gjelder. Oppgi også den posten, eller ta fristen ut av kravet.`
        )
      : null;
  }
  const trukne = trekkerBestridelsenAv(k);
  const staar = new Set(
    virksommeBestridelser(u).flatMap((b) => (trukne.includes(b.id) ? [] : [b.id]))
  );
  return uklartHvilkePoster(frister, u.bestridelsen!.utsagn, (b) => !staar.has(b.id))
    ? avvis(
        'FRISTKRAVET_ER_UKLART',
        'Flere poster eller avslag i endringsordren gjelder den samme fristen, og ikke alle er bestridt lenger. Oppgi hvilke av dem kravet gjelder.'
      )
    : null;
}

/**
 * EO-U97: Skal en frist tilbake til dagene som står, trekkes kravet om den uttrykkelig. Står det da
 * ikke igjen noe krav, trekkes hele fristkravet.
 */
function fristenUtenKrav(k: Extract<Kommando, { type: 'krav' }>, u: Utledning): Avvisning | null {
  const { frister, trekker } = innholdIFristen({ innhold: k.innhold });
  const forrige = u.spor.frist.gjeldendeKrav;
  const staar = dageneSomStaar(bestridtAvFristkravet(virksommeBestridelser(u), k));
  const stod = forrige
    ? dageneSomStaar(bestridtAvFristkravet(u.bestridelsen!.utsagn, forrige))
    : null;
  const nye = new Map(frister.map((f) => [fristnoekkel(f), f.dager]));
  const tilbake = (forrige ? innholdIFristen(forrige).frister : []).find((f) => {
    const noekkel = fristnoekkel(f);
    const staaende = staar.get(noekkel);
    return (
      staaende !== undefined &&
      f.dager !== stod?.get(noekkel) &&
      nye.get(noekkel) === staaende &&
      !trekker.includes(f.id)
    );
  });
  if (tilbake)
    return avvis(
      'FRISTEN_ER_IKKE_TRUKKET',
      `Endringsordren gir allerede ${dager(staar.get(fristnoekkel(tilbake))!)} for fristen ${betegnelsen(tilbake)}. Trekk kravet om denne fristen hvis antallet skal stå.`
    );
  const ingenKrav = !utsagneneDetGjelder(u.bestridelsen!.utsagn, { krav: k }).length;
  return (trekker.length || k.trekker_bestridelsen) && ingenKrav
    ? avvis(
        'INGEN_FRIST_ER_KREVD',
        'Kravet har ikke lenger noen frist med et annet antall dager enn i endringsordren. Trekk hele kravet om fristforlengelse i stedet.'
      )
    : null;
}

/**
 * EO-U73 ledd 3: totalentreprenøren bekrefter et krav som er lavere enn posten eller dagene alt er
 * på.
 */
function kravetErLavere(k: Extract<Kommando, { type: 'krav' }>, u: Utledning): Avvisning | null {
  if (k.bekrefter_lavere_krav) return null;
  const krav = { innhold: k.innhold };
  const bestridt = u.bestridelsen!.utsagn;
  const endringene =
    k.spor === 'frist'
      ? dageneBlir(innholdIFristen(krav).frister, bestridtAvFristkravet(bestridt, krav))
      : posteneBlir(krevdIVederlaget(krav), bestridt);
  const mindre = endringene.filter((x) => x.forskjellen < 0);
  const bestrider = k.spor === 'frist' ? innholdIFristen(krav).bestrider : undefined;
  return mindre.length
    ? avvis(
        'KRAVET_ER_LAVERE',
        `${mindre.map((x) => endringsteksten(x, 'krav', bestrider)).join(' ')} Rett kravet, eller bekreft at det skal være lavere.`
      )
    : null;
}

/** Byggherren endrer dagene, også subsidiært, for en frist der bestridelsen er trukket (EO-U95, EO-U96). */
export function fristenErIkkeKrevd(
  s: Svarutkast,
  utregning: Record<string, unknown>,
  krav: Krav,
  u: Utledning
): Avvisning | null {
  if (s.spor !== 'frist' || !u.bestridelsen || !('frister' in utregning)) return null;
  const krevd = new Set(fristeneSomErKrevd(u, krav).map(fristnoekkel));
  const staar = dageneSomStaar(bestridtAvFristkravet(u.bestridelsen.utsagn, krav));
  const rader = new Map(utregningIFristen(utregning).frister.map((r) => [r.gjelder, r]));
  const endret = innholdIFristen(krav).frister.find((f) => {
    if (krevd.has(fristnoekkel(f))) return false;
    const rad = rader.get(f.id)!;
    const iEndringsordren = staar.get(fristnoekkel(f)) ?? 0;
    return [
      { resultat: rad.resultat, dager: rad.godkjent_dager },
      { resultat: rad.subsidiaert_resultat, dager: rad.subsidiaert_godkjent_dager },
    ].some((x) => x.resultat && x.resultat !== 'avslaatt' && x.dager !== iEndringsordren);
  });
  return endret
    ? avvis(
        'FRISTEN_ER_IKKE_KREVD',
        `Totalentreprenøren bestrider ikke lenger dagene for frist ${betegnelsen(endret)}. Endringsordren gir ${dager(staar.get(fristnoekkel(endret)) ?? 0)}, og svaret kan ikke endre det.`
      )
    : null;
}

/**
 * EO-U73 ledd 2: byggherren svarer at posten eller fristen skal bli 0, og avslår ikke kravet. Det
 * gjelder bare et krav mot en post eller en frist som står. Mot et fradrag er 0 kr et avslag, fordi
 * kravet er det totalentreprenøren krever i tillegg.
 */
export function nulletISvaret(s: Svarutkast, krav: Krav, u: Utledning): Avvisning | null {
  const v = s.vurderinger as Record<string, unknown>;
  const bestridt = u.bestridelsen?.utsagn ?? [];
  const blirNull = (x: unknown) => (x as { blir_null?: unknown } | null)?.blir_null === true;
  const staarBak: StaaendePost[][] = [];
  if (s.spor === 'frist' && Array.isArray(v.frister)) {
    const postene = somStaar(bestridtAvFristkravet(bestridt, krav));
    for (const [i, f] of innholdIFristen(krav).frister.entries())
      if (blirNull(v.frister[i])) staarBak.push(postene.filter((p) => gjelderFristen(p, f)));
  }
  if (s.spor === 'vederlag') {
    for (const p of (v.kravposter as { gjelder?: unknown }[] | undefined) ?? []) {
      if (!blirNull(p)) continue;
      const post = kravposterI(krav).find((x) => x.id === p.gjelder);
      staarBak.push(somStaar(bestridtAvKravposten(bestridt, post ?? {})));
    }
  }
  return staarBak.some((staar) => !staar.length || staar.some(erFradrag))
    ? avvis(
        'INGEN_POST_BLIR_NULL',
        'Byggherren kan bare svare at posten eller fristen skal bli 0 når kravet gjelder en post som står og ikke er et fradrag. Avslå kravet i stedet.'
      )
    : null;
}
