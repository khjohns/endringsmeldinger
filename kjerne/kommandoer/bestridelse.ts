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
import { innholdIVederlaget } from '../spor/vederlag/format.ts';
import { byggherrenHarBedtOmTilbud, sisteUtgaveAvKravposten } from '../spor/vederlag/utledning.ts';
import { omtalen, type OmtaltBestridelse } from '../frosset/brevdeler.ts';
import { BREVTEKSTENS_ORDLYD, ENDRINGSORDRENS_ORD } from '../frosset/ordlyd.ts';
import { kroner } from '../frosset/tekst.ts';
import { utled } from '../sakstyper/register.ts';
import {
  avvis,
  ENDRINGSORDRE,
  etterBeregningsregel,
  type Avvisning,
  type BestridtUtsagn,
  type Henvisning,
  type Journalrad,
  type Kravet,
  type Kravpost,
  type Sakskode,
} from '../typer.ts';
import { gjortOpp, gruppen, ikkeOpphevet, opphevedeGrupper } from '../utledning/bestridelsen.ts';
import {
  bestridelseneIEndringsordren,
  endringsordrebrevet,
  erFradrag,
  postensNavn,
  utsagneneIEndringsordren,
  type UtsagnIEndringsordren,
} from '../utledning/endringsordre.ts';
import type { Utledning } from '../utledning/typer.ts';
import type { Kjerne } from '../versjon.ts';
import { erRegistrering, type Kommando } from './kommando.ts';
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
 * det: bestridelsen virker (EO-U49 punkt 38), eller en ny endringsordre har gjort den opp og
 * erstattet utsagnet, så bare det som erstatter, kan bestrides (punkt 40, EO-U59 regel 1).
 */
function alleredeBestridt(
  id: string,
  navn: string,
  u: Utledning,
  omtalt: string
): Avvisning | null {
  if (gjortOpp(u).some((b) => b.id === id))
    return avvis(
      'UTSAGNET_ER_ERSTATTET',
      `${navn} er erstattet i en ny endringsordre etter bestridelsen i ${omtalt}. Bare utsagnet som erstatter, kan bestrides.`
    );
  if (ikkeOpphevet(u).some((b) => b.id === id))
    return avvis(
      'UTSAGNET_ER_BESTRIDT',
      `${navn} er alt bestridt i ${omtalt}. Et utsagn kan bare bestrides av én KOE om gangen.`
    );
  return null;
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
  // EO-U58: en KOE som bestrider et fradrag, bestrider bare fradraget.
  if (valgt.length > 1 && valgt.some(erFradrag))
    return avvis(
      'FRADRAG_MED_ANDRE_UTSAGN',
      'En KOE som bestrider et fradrag, bestrider bare fradraget. Det andre bestrides i en ny KOE.'
    );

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

  // Kravet hvert avslag gjelder, i sakene endringsordren omfatter, for sporet og omtalen.
  const avslaatt = new Map<string, { k: Kravet; sak: string }>();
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
    const fradrag =
      erFradrag(x) && x.art === 'post' && x.spor === 'vederlag'
        ? x.beloep === undefined
          ? 'uten_beloep'
          : 'med_beloep'
        : undefined;
    bestridt.push({
      id: x.id,
      spor,
      ...(saerskilt ? { saerskilt } : {}),
      ...(fradrag ? { fradrag } : {}),
    });
    omtaler.push(navn(x, kravet));
  }

  // EO-U49 punkt 38 og 40, EO-U56: et utsagn kan bare bestrides av én KOE om gangen, og bare det
  // siste utsagnet i kjeden kan bestrides.
  for (const tidligere of bestridelseneIEndringsordren(lest)) {
    const felles = bestridt.filter((b) => tidligere.utsagn.includes(b.id));
    if (!felles.length) continue;
    const s = andre(tidligere.sak);
    if ('regel' in s) return s;
    for (const b of felles) {
      const hindrer = alleredeBestridt(b.id, omtaler[bestridt.indexOf(b)], s.u, s.omtalt);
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
 * tar inn igjen et krav i en gruppe der bestridelsen er opphevet (EO-U59 regel 6, BM-9).
 */
export function kravetIBestridelsen(
  k: Extract<Kommando, { type: 'krav' }>,
  u: Utledning
): Avvisning | null {
  const b = u.bestridelsen;
  if (!b || k.spor === 'forhold') return null;
  if (!b.utsagn.some((x) => x.spor === k.spor))
    return avvis(
      'KRAV_UTENFOR_BESTRIDELSEN',
      `KOE-en bestrider ikke noe utsagn om ${k.spor === 'frist' ? 'fristen' : 'vederlaget'}, så kravet gjelder noe nytt og sendes i en ny KOE.`
    );
  if (k.spor !== 'vederlag') return null;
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
  return kravetMotFradraget(k, b.utsagn, u);
}

/**
 * Formen på og beløpet i kravpostene mot et bestridt fradrag, i et krav som sendes fra løsningen
 * (EO-U58). EO-U66: et krav lagt til prøves ikke mot regelen.
 */
function kravetMotFradraget(
  k: Extract<Kommando, { type: 'krav' }>,
  utsagn: readonly BestridtUtsagn[],
  u: Utledning
): Avvisning | null {
  const fradrag = utsagn.find((x) => x.fradrag)?.fradrag;
  if (!fradrag || erRegistrering(k)) return null;
  for (const [i, p] of innholdIVederlaget({ innhold: k.innhold }).kravposter.entries()) {
    const foer = sisteUtgaveAvKravposten(u, p.id);
    const posten = foer ? `kravposten ${foer.betegnelse}` : `kravpost nr. ${i + 1}`;
    const hinder =
      fradrag === 'med_beloep'
        ? motFradragMedBeloep(p, foer, posten)
        : motFradragUtenBeloep(p, foer, posten, u);
    if (hinder) return hinder;
  }
  return null;
}

/** EO-U58: kravposten har fast sum. EO-U68: en kravpost etter enhetspriser kan stå uendret. */
function motFradragMedBeloep(
  p: Kravpost,
  foer: Kravpost | undefined,
  posten: string
): Avvisning | null {
  if (!etterBeregningsregel(p)) return null;
  const sto = foer?.oppgjoersform === 'enhetspriser';
  if (sto && p.oppgjoersform === 'enhetspriser' && !p.justert === !foer.justert) return null;
  return avvis(
    'KRAV_MOT_FRADRAGET_UTEN_BELOEP',
    `KOE-en bestrider et fradrag med beløp, så ${posten} må ha fast sum. Oppgi beløpet totalentreprenøren krever i tillegg.${
      sto
        ? ` Kravposten kan også stå uendret, etter ${foer.justert ? 'justerte enhetspriser' : 'enhetspriser uten justering'}.`
        : ''
    }`
  );
}

/**
 * EO-U58: kravposten har ikke fast sum. EO-U65, EO-U69: den kan ha det når byggherren har bedt om
 * tilbud for den. EO-U68: en fast sum kan stå eller settes ned.
 */
function motFradragUtenBeloep(
  p: Kravpost,
  foer: Kravpost | undefined,
  posten: string,
  u: Utledning
): Avvisning | null {
  if (etterBeregningsregel(p) || byggherrenHarBedtOmTilbud(u, p.id)) return null;
  const videre = 'Ber byggherren om et tilbud for kravposten, kan den sendes med fast sum.';
  if (foer?.beloep === undefined)
    return avvis(
      'KRAV_MOT_FRADRAGET_MED_BELOEP',
      `KOE-en bestrider et fradrag uten beløp, så ${posten} kan ikke ha fast sum. Send den etter enhetspriser eller regningsarbeid. ${videre}`
    );
  if (p.beloep! <= foer.beloep) return null;
  return avvis(
    'KRAV_MOT_FRADRAGET_OEKT',
    `KOE-en bestrider et fradrag uten beløp, så beløpet i ${posten} kan stå på ${kroner(foer.beloep)} eller settes ned, men ikke økes. Krever totalentreprenøren mer, sendes kravposten etter enhetspriser eller regningsarbeid. ${videre}`
  );
}
