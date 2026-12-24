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
import { innholdIFristen } from '../spor/frist/format.ts';
import { innholdIVederlaget, kravposterI, krevdIVederlaget } from '../spor/vederlag/format.ts';
import { omtalen, type OmtaltBestridelse } from '../frosset/brevdeler.ts';
import { BREVTEKSTENS_ORDLYD, ENDRINGSORDRENS_ORD, liste } from '../frosset/ordlyd.ts';
import { endringsteksten, omtalenAvPosten } from '../frosset/oppgjoerstekst.ts';
import { utled } from '../sakstyper/register.ts';
import {
  avvis,
  ENDRINGSORDRE,
  type Avvisning,
  type BestridtUtsagn,
  type Henvisning,
  type Journalrad,
  type Krav,
  type Kravet,
  type Sakskode,
  type StaaendePost,
} from '../typer.ts';
import {
  gjortOpp,
  godtattAvslaatt,
  ikkeOpphevet,
  opphevedeGrupper,
} from '../utledning/bestridelsen.ts';
import {
  bestridelseneIEndringsordren,
  endringsordrebrevet,
  erstatter,
  postensNavn,
  utsagneneIEndringsordren,
  type UtsagnIEndringsordren,
} from '../utledning/endringsordre.ts';
import {
  bestridtAvKravet,
  dageneBlir,
  erFradrag,
  erstattesMed,
  gjelderFristen,
  gruppen,
  posteneBlir,
  somStaar,
  staarEtterAvslaget,
  utsagnetKravpostenBestrider,
} from '../utledning/oppgjoeret.ts';
import { alleKravene } from '../utledning/bortfallet.ts';
import type { Utledning } from '../utledning/typer.ts';
import type { Kjerne } from '../versjon.ts';
import { erRegistrering, type Kommando, type Svarutkast } from './kommando.ts';
import { kraveneISaken, kravetsNoekkel } from './poster.ts';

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
  const ider = new Set(erstattesMed([nytt]));
  const detSamme = (b: BestridtUtsagn) => erstattesMed([b]).some((id) => ider.has(id));
  if (gjortOpp(u).some(detSamme))
    return avvis(
      'UTSAGNET_ER_GJORT_OPP',
      `${navn} er gjort opp i en ny endringsordre etter bestridelsen i ${omtalt}. Bare posten eller avslaget i den endringsordren kan bestrides.`
    );
  if (ikkeOpphevet(u).some(detSamme))
    return avvis(
      'UTSAGNET_ER_BESTRIDT',
      `${navn} er alt bestridt i ${omtalt}. Et utsagn kan bare bestrides av én KOE om gangen.`
    );
  return null;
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
  if (alleKravene(u, 'forhold').length)
    return avvis(
      'BESTRIDELSE_I_NY_VERSJON',
      'Påberopelsen er sendt, så en ny versjon kan ikke legge til eller endre en bestridelse. Et annet utsagn bestrides i en ny KOE.'
    );
  if (innholdIForholdet({ innhold: k.innhold }).underkategori !== 'endringsordre')
    return avvis(
      'BESTRIDELSE_UTEN_ENDRINGSORDRE',
      'En KOE som bestrider utsagn i en endringsordre, har forholdet endringsordre (EO-U49 punkt 36).'
    );
  if (erRegistrering(k) && k.sendt !== undefined)
    return avvis(
      'BESTRIDELSE_LAGT_TIL',
      'Bestridelsen sendes fra løsningen. En påberopelse sendt utenfor løsningen legges til uten bestridelsen.'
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
  const andre = (sakId: string): { u: Utledning; omtalt: string } | Avvisning => {
    const s = endringsordren.saker.get(sakId);
    if (!s) throw new Error(`Kalleren leste ikke saken ${sakId} endringsordren viser til`);
    const l = lesJournal(s.journal, kjerne.leserformat);
    const tittel = l.find((h) => h.art === 'sak');
    const omtalt = s.sakskode
      ? BREVTEKSTENS_ORDLYD.sak(sakensKode(s.sakskode), tittel?.art === 'sak' ? tittel.tittel : '')
      : ENDRINGSORDRENS_ORD.sakene.utenKode(tittel?.art === 'sak' ? tittel.tittel : sakId);
    const su = utled(l, kjerne.regler);
    return su.forstaatt
      ? { u: su, omtalt }
      : avvis('SAK_IKKE_FORSTAATT', `${omtalt} har hendelser denne versjonen ikke kan tolke.`);
  };
  const navn = (x: UtsagnIEndringsordren, kravet?: { k: Kravet; sak: string }) =>
    x.art === 'post'
      ? ENDRINGSORDRENS_ORD.bestridt.post(postensNavn(utsagnene.values(), x))
      : kravet!.k.spor === 'frist'
        ? ENDRINGSORDRENS_ORD.bestridt.avslag.frist(kravet!.sak)
        : kravet!.k.saerskilt
          ? ENDRINGSORDRENS_ORD.bestridt.avslag.produktivitet(kravet!.sak)
          : ENDRINGSORDRENS_ORD.bestridt.avslag.kravpost(kravet!.k.betegnelse ?? '', kravet!.sak);

  // Kravet hvert avslag gjelder, i sakene endringsordren omfatter, for sporet, omtalen og postene
  // avslaget lot stå (EO-U73 ledd 1).
  const avslaatt = new Map<string, { k: Kravet; sak: string; staar: StaaendePost[] }>();
  const erstattet = new Set([...utsagnene.values()].flatMap(erstatter));
  const endringsordreutsagnet = brevet.utsagn[0];
  if (endringsordreutsagnet.art !== 'endringsordre') throw new Error('brevet er endringsordren');
  if (valgt.some((x) => x.art === 'avslag'))
    for (const sakId of endringsordreutsagnet.omfatter) {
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
  const bestridt: BestridtUtsagn[] = [];
  const omtaler: string[] = [];
  for (const x of valgt) {
    const kravet =
      x.art === 'avslag' ? avslaatt.get(kravetsNoekkel(x.gjelder, x.saerskilt)) : undefined;
    if (x.art === 'avslag' && !kravet)
      throw new Error(`Avslaget ${x.id} gjelder ikke et krav i sakene endringsordren omfatter`);
    const spor = x.art === 'post' ? x.spor : kravet!.k.spor;
    const saerskilt =
      x.art === 'post' ? (x.spor === 'vederlag' ? x.saerskilt : undefined) : kravet!.k.saerskilt;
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
    omtaler.push(navn(x, kravet));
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
  // To avslag i samme endringsordre kan ha latt den samme posten stå.
  const erAvslag = (id: string) => utsagnene.get(id)?.art === 'avslag';
  const kanVaereDetSamme = (id: string) =>
    bestridt.some((b) => b.id === id || (erAvslag(b.id) && erAvslag(id)));
  for (const tidligere of bestridelseneIEndringsordren(lest)) {
    if (!tidligere.utsagn.some(kanVaereDetSamme)) continue;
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
    utsagn: bestridt,
    omtale: {
      utsagn: omtaler,
      endringsordre: ENDRINGSORDRENS_ORD.bestridt.endringsordre(eoKode),
      brevet: omtaltBrev,
    },
    deresRef: brevet.merking,
  };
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
 * vederlagsgruppe, eller i fristen, uten et bestridt utsagn (EO-U54, EO-U62), eller det
 * tar inn igjen et krav der bestridelsen er opphevet (EO-U59 regel 6, BM-9, EO-U74).
 */
export function kravetIBestridelsen(
  k: Extract<Kommando, { type: 'krav' }>,
  u: Utledning
): Avvisning | null {
  const b = u.bestridelsen;
  if (k.spor === 'forhold') return null;
  const kravposter = k.spor === 'vederlag' ? kravposterI({ innhold: k.innhold }) : [];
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
  const godtatt = godtattAvslaatt(u);
  if (k.spor !== 'vederlag')
    return (
      avslagetErGodtatt(bestridtAvKravet(godtatt, { spor: 'frist' }), 'Fristkravet') ??
      kravetErLavere(k, u)
    );
  const opphevet = opphevedeGrupper(u);
  const innhold = innholdIVederlaget({ innhold: k.innhold });
  const bestrider = (g: 'vederlagsjustering' | 'produktivitet') =>
    b.utsagn.some((x) => gruppen(x) === g);
  if (innhold.kravposter.length && !bestrider('vederlagsjustering'))
    return avvis(
      'KRAV_UTENFOR_BESTRIDELSEN',
      'KOE-en bestrider ikke noe utsagn om vederlagsjusteringen, så kravpostene hører ikke til i den. Gjelder de en post i endringsordren, bestrides posten i en ny KOE, eller denne KOE-en trekkes og sendes på nytt med bestridelsen av begge. Gjelder de noe nytt, sendes de i en ny KOE.'
    );
  if (innhold.saerskilt.produktivitet && !bestrider('produktivitet'))
    return avvis(
      'KRAV_UTENFOR_BESTRIDELSEN',
      'KOE-en bestrider ikke noe utsagn om særskilt vederlagsjustering, så kravet om den hører ikke til i den. Gjelder det en post eller et avslag i endringsordren, bestrides utsagnet i en ny KOE, eller denne KOE-en trekkes og sendes på nytt med bestridelsen av begge. Gjelder det noe nytt, sendes det i en ny KOE.'
    );
  const iGruppen = (g: 'vederlagsjustering' | 'produktivitet') => opphevet.has(g) && bestrider(g);
  if (iGruppen('vederlagsjustering') && innhold.kravposter.length)
    return avvis(
      'KRAVET_ER_TRUKKET',
      'Totalentreprenøren har trukket kravpostene, og bestridelsen av postene om vederlagsjusteringen er opphevet. Kravpostene kan ikke tas inn igjen i denne KOE-en.'
    );
  if (iGruppen('produktivitet') && innhold.saerskilt.produktivitet)
    return avvis(
      'KRAVET_ER_TRUKKET',
      'Totalentreprenøren har trukket kravet om særskilt vederlagsjustering, og bestridelsen av postene om den er opphevet. Kravet kan ikke tas inn igjen i denne KOE-en.'
    );
  // EO-U75.
  for (const [i, p] of kravposter.entries()) {
    const id = utsagnetKravpostenBestrider(b.utsagn, p.bestrider);
    if (!b.utsagn.some((x) => x.id === id && gruppen(x) === 'vederlagsjustering'))
      return avvis(
        'KRAVPOSTEN_UTEN_UTSAGN',
        `Kravpost nr. ${i + 1} sier ikke hvilken av postene KOE-en bestrider, den gjelder. Oppgi posten.`
      );
  }
  return (
    avslagetErGodtatt(
      krevdIVederlaget({ innhold: k.innhold }).flatMap(({ saerskilt, bestrider }) =>
        bestridtAvKravet(b.utsagn, { spor: 'vederlag', saerskilt }, bestrider).filter((x) =>
          godtatt.includes(x)
        )
      )
    ) ?? kravetErLavere(k, u)
  );
}

/**
 * EO-U74 med EO-U59 regel 6: kravet mot de bestridte utsagnene `mot` er avslått ved enighet. For
 * fristen gjelder det hele gruppen, fordi den har ett krav.
 */
function avslagetErGodtatt(mot: readonly BestridtUtsagn[], hva = 'Kravet'): Avvisning | null {
  if (!mot.length) return null;
  const staar = somStaar(mot).map(omtalenAvPosten);
  return avvis(
    'AVSLAGET_ER_GODTATT',
    `Totalentreprenøren har godtatt at hele kravet${staar.length ? ` mot ${liste(staar)}` : ''} er avslått. ${hva} kan ikke tas inn igjen i denne KOE-en.`
  );
}

/**
 * EO-U73 ledd 3: totalentreprenøren bekrefter et krav som er lavere enn posten eller dagene alt er
 * på. Et krav lagt til er alt sendt, og bekreftes ikke (OV-U143).
 */
function kravetErLavere(k: Extract<Kommando, { type: 'krav' }>, u: Utledning): Avvisning | null {
  if (k.bekrefter_lavere_krav || (erRegistrering(k) && k.sendt !== undefined)) return null;
  const krav = { innhold: k.innhold };
  const bestridt = u.bestridelsen!.utsagn;
  const endringene =
    k.spor === 'frist'
      ? dageneBlir(innholdIFristen(krav).frister, bestridt)
      : posteneBlir(krevdIVederlaget(krav), bestridt);
  const mindre = endringene.filter((x) => x.forskjellen < 0);
  return mindre.length
    ? avvis(
        'KRAVET_ER_LAVERE',
        `${mindre.map((x) => endringsteksten(x, 'krav')).join(' ')} Rett kravet, eller bekreft at det skal være lavere.`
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
    const postene = somStaar(bestridtAvKravet(bestridt, { spor: 'frist' }));
    for (const [i, f] of innholdIFristen(krav).frister.entries())
      if (blirNull(v.frister[i])) staarBak.push(postene.filter((p) => gjelderFristen(p, f)));
  }
  if (s.spor === 'vederlag') {
    if (v.produktivitet_blir_null === true)
      staarBak.push(
        somStaar(bestridtAvKravet(bestridt, { spor: 'vederlag', saerskilt: 'produktivitet' }))
      );
    for (const p of (v.kravposter as { gjelder?: unknown }[] | undefined) ?? [])
      if (blirNull(p))
        staarBak.push(
          somStaar(
            bestridtAvKravet(
              bestridt,
              { spor: 'vederlag' },
              kravposterI(krav).find((x) => x.id === p.gjelder)?.bestrider
            )
          )
        );
  }
  return staarBak.some((staar) => !staar.length || staar.some(erFradrag))
    ? avvis(
        'INGEN_POST_BLIR_NULL',
        'Byggherren kan bare svare at posten eller fristen skal bli 0 når kravet gjelder en post som står og ikke er et fradrag. Avslå kravet i stedet.'
      )
    : null;
}
