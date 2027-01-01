/**
 * Byggherrens utstedelse av en endringsordre i en ny EO-sak (EO-U49 punkt 1, 5–8 og 20, #2999
 * del 1). Kommandoen står utenfor `Kommando`, som opprettelsen av en KOE-sak, fordi EO-saken ikke
 * finnes før den er skrevet. Den gir `sak_opprettet` og brevet med endringsordren, og sakene den
 * omfatter, som serveren skriver en henvisningsrad i med arten `inngaar_i_endringsordre`
 * (`henvisningsrad`). Postene og avslagene prøves i `poster.ts` (#2999 del 2).
 */

import { paaberopelsenErTrukket } from '../utledning/bortfallet.ts';
import { avsluttetAvTe, kanInngaaIEo } from '../utledning/predikater.ts';
import type { LestAnnenSak } from './bestridelse.ts';
import { ENDRINGSORDRENS_ORD, type Kravbrev } from '../frosset/ordlyd.ts';
import { virksommeBestridelser } from '../utledning/bestridelsen.ts';
import {
  endringsordrebrevet,
  postensNavn,
  gjeldendeKravene,
  utsagneneIEndringsordren,
} from '../utledning/endringsordre.ts';
import { erFradrag, erstattesMed } from '../utledning/oppgjoeret.ts';
import { krevdFor } from '../utledning/telling.ts';
import type { Utledning } from '../utledning/typer.ts';
import { POSTFRIST_I_KOMMANDOEN, SAK_OPPRETTET, VEDERLAG_I_POSTEN } from '../format/format.ts';
import { lesJournal } from '../format/leser.ts';
import {
  erObjekt,
  feilI,
  kommandoenHarTegnSomIkkeKanVises,
  objekt,
  TEKST,
  tegnSomIkkeKanVises,
  tekstSomIkkeKanLagres,
} from '../format/skjema.ts';
import { sakensKode } from '../format/brevet.ts';
import { KanIkkeUttrykkes, omtalen } from '../frosset/brevdeler.ts';
import { endringsordretekst, endringsordretittel, type OmfattetSak } from '../frosset/brevtekst.ts';
import { utled } from '../sakstyper/register.ts';
import { enighetenOmDagene } from '../spor/frist/utledning.ts';
import {
  kraveneISaken,
  postene,
  type AvslagIKommandoen,
  type BestridtISaken,
  type PostIKommandoen,
  type SakenForPostene,
} from './poster.ts';
import { endringsordrenGirEnighet, forholdetErEnEndring } from '../spor/forhold/utledning.ts';
import {
  avvis,
  ENDRINGSORDRE,
  KRAV_OM_ENDRINGSORDRE,
  type Avvisning,
  type Dokument,
  type Journalrad,
  type Krav,
  type Sakskode,
  type Utsagn,
} from '../typer.ts';
import type { Kjerne } from '../versjon.ts';
import { BREVFELT, BREVFELTENE, type ForhaandsvistBrev } from './kommando.ts';
import {
  forhaandsvistBrev,
  frysBrevdelene,
  Skrivefeil,
  tekstavvik,
  type Kontekst,
} from './skriving.ts';

export interface Utstedelse {
  type: 'utstede_endringsordre';
  /** Tittelen på EO-saken, som `sak_opprettet` lagrer. */
  sakstittel: string;
  /** KOE-sakene endringsordren omfatter, som `sak_id`-er (EO-U49 punkt 5). */
  omfatter: string[];
  /** Byggherrens pålegg, som beskriver hele endringen (EO-U49 punkt 20). */
  beskrivelse: string;
  /** Byggherrens svar på om endringsordren pålegger en endring, når ingen av sakene gjelder en (EO-U71). */
  paalegger_endring?: boolean;
  /** Postene om vederlag og frist (EO-U49 punkt 21–24). */
  poster?: PostIKommandoen[];
  /** Kravene og kravpostene byggherren avslår (EO-U49 punkt 69 og 70). */
  avslag?: AvslagIKommandoen[];
}

/**
 * De bestridte utsagnene i saken som virker, med utsagnet i endringsordren, omtalen og saken
 * (EO-U59 regel 6), eller avvisningen når kjernen ikke forstår EO-saken (MM-U2). Kalleren har lest
 * EO-saken bestridelsen gjelder.
 */
function bestridteUtsagn(
  u: Utledning,
  endringsordrene: ReadonlyMap<string, LestAnnenSak>,
  kjerne: Kjerne
): BestridtISaken[] | Avvisning {
  const virker = virksommeBestridelser(u);
  if (!virker.length) return [];
  const eoSak = u.bestridelsen!.endringsordre;
  const lest = endringsordrene.get(eoSak);
  if (!lest?.sakskode)
    throw new Error(`Serveren har ikke lest EO-saken ${eoSak} saken bestrider utsagn i.`);
  const eoLest = lesJournal(lest.journal, kjerne.leserformat);
  const kode = sakensKode(lest.sakskode);
  if (!utled(eoLest, kjerne.regler).forstaatt)
    return avvis(
      'SAK_IKKE_FORSTAATT',
      `Endringsordre ${kode}, som totalentreprenøren bestrider utsagn i, har hendelser denne versjonen ikke kan tolke.`
    );
  const brevet = endringsordrebrevet(eoLest);
  if (!brevet) throw new Error(`EO-saken ${eoSak} har ikke brevet med endringsordren`);
  const utsagnene = utsagneneIEndringsordren(brevet);
  const kravene = gjeldendeKravene(u);
  // Avslagene på hver sin kravpost mot samme post er ett oppgjør (`vederlagskravetPerPost`).
  return virker.map((b) => {
    const bak = new Set(erstattesMed([b]));
    const samme = new Set(
      virker.filter((x) => erstattesMed([x]).some((id) => bak.has(id))).map((x) => x.id)
    );
    const utsagnet = utsagnene.get(b.id);
    if (!utsagnet) throw new Error(`${b.id} er ikke et utsagn i endringsordren i ${eoSak}`);
    return {
      b,
      omtale:
        utsagnet.art === 'post'
          ? ENDRINGSORDRENS_ORD.erstatter.post(postensNavn(utsagnene.values(), utsagnet), kode)
          : ENDRINGSORDRENS_ORD.erstatter.avslag(kode),
      krevd: krevdFor(
        u,
        kravene.flatMap((k) => (k.bestrider?.some((id) => samme.has(id)) ? [k.gjelder] : []))
      ),
    };
  });
}

/** En KOE-sak kommandoen omfatter, lest av serveren etter at saken er låst. */
export type LestKoeSak = LestAnnenSak;

export type Utstedelsesutfall =
  | {
      godtatt: true;
      /** `sak_opprettet` i EO-saken, versjon 1. */
      opprettet: Journalrad;
      /** Brevet med endringsordren, versjon 2. */
      brev: Journalrad;
      /** Sakene som får en henvisningsrad, i rekkefølgen i kommandoen. */
      omfatter: string[];
    }
  | { godtatt: false; feil: 'UGYLDIG_FORM' | 'REGELBRUDD'; avvisning: Avvisning };

/** En post i kommandoen, uten ID og uten `gjengir`, som kjernen setter (`postene`). */
/** Kravene posten gjelder. Tom er det en post uten krav (EO-U42). */
const KRAVENE = { type: 'array', items: TEKST };
/** EO-U49 punkt 39 og 40: de bestridte utsagnene en post uten krav erstatter. */
const ERSTATTER = { type: 'array', minItems: 1, items: TEKST };

const POST_I_KOMMANDOEN = {
  anyOf: [
    objekt(
      {
        spor: { const: 'vederlag' },
        gjelder: KRAVENE,
        omtale: TEKST,
        ...VEDERLAG_I_POSTEN,
        erstatter: ERSTATTER,
      },
      ['spor', 'gjelder', 'oppgjoersform']
    ),
    objekt(
      {
        spor: { const: 'frist' },
        gjelder: KRAVENE,
        omtale: TEKST,
        frister: { type: 'array', minItems: 1, items: POSTFRIST_I_KOMMANDOEN },
        erstatter: ERSTATTER,
      },
      ['spor', 'gjelder', 'frister']
    ),
  ],
};

const SKJEMA = objekt(
  {
    type: { const: 'utstede_endringsordre' },
    sakstittel: TEKST,
    omfatter: { type: 'array', items: TEKST },
    beskrivelse: TEKST,
    paalegger_endring: { type: 'boolean' },
    poster: { type: 'array', items: POST_I_KOMMANDOEN },
    avslag: {
      type: 'array',
      items: objekt({ gjelder: TEKST, saerskilt: { const: 'produktivitet' } }, ['gjelder']),
    },
    ...BREVFELT,
  },
  ['type', 'sakstittel', 'omfatter', 'beskrivelse']
);

/** VS-U146 punkt 20: byggherren kan gi endringsordren uten den avsluttede saken. */
const UTEN_SAKEN =
  'En endringsordre kan ikke omfatte saken, men byggherren kan sende den uten saken.';

const ugyldig = (avvisning: Avvisning): Utstedelsesutfall => ({
  godtatt: false,
  feil: 'UGYLDIG_FORM',
  avvisning,
});

const regelbrudd = (avvisning: Avvisning): Utstedelsesutfall => ({
  godtatt: false,
  feil: 'REGELBRUDD',
  avvisning,
});

/**
 * Det i KOE-saken som hindrer at endringsordren omfatter den (EO-U49 punkt 7, 8 og 19, MM-U2), med
 * saken omtalt med kode og tittel. `inngaarI` er koden til EO-saken den alt inngår i.
 */
function hindrer(
  id: string,
  journal: Journalrad[],
  sakskode: Sakskode | null,
  kjerne: Kjerne,
  inngaarI: (sakId: string) => Sakskode | null,
  endringsordrene: ReadonlyMap<string, LestAnnenSak>
): { avvisning: Avvisning } | { sak: OmfattetSak; forPostene: SakenForPostene } {
  const lest = lesJournal(journal, kjerne.leserformat);
  const u = utled(lest, kjerne.regler);
  const sak = lest.find((h) => h.art === 'sak');
  const omtalt = sakskode
    ? `Sak ${sakensKode(sakskode)}`
    : `Saken «${sak?.art === 'sak' ? sak.tittel : id}»`;
  if (!u.forstaatt)
    return {
      avvisning: avvis(
        'SAK_IKKE_FORSTAATT',
        `${omtalt} har hendelser denne versjonen ikke kan tolke, og endringsordren kan ikke omfatte den.`
      ),
    };
  if (sak?.art !== 'sak' || sak.sakstype !== KRAV_OM_ENDRINGSORDRE)
    return {
      avvisning: avvis(
        'FEIL_SAKSTYPE',
        `${omtalt} er ikke en KOE-sak. En endringsordre omfatter KOE-saker.`
      ),
    };
  if (u.inngaarIEndringsordre) {
    const eo = inngaarI(u.inngaarIEndringsordre.sak);
    return {
      avvisning: avvis(
        'INNGAAR_ALLEREDE_I_ENDRINGSORDRE',
        `${omtalt} inngår alt i ${eo ? `endringsordre ${sakensKode(eo)}` : 'en annen endringsordre'}. En sak inngår i høyst én endringsordre.`
      ),
    };
  }
  // VS-U146 punkt 20.
  if (paaberopelsenErTrukket(u))
    return {
      avvisning: avvis(
        'KRAV_TRUKKET',
        `Totalentreprenøren har trukket påberopelsen i ${omtalt}, så saken er avsluttet. ${UTEN_SAKEN}`
      ),
    };
  if (avsluttetAvTe(u))
    return {
      avvisning: avvis(
        'FORHOLD_AVVIST',
        `Totalentreprenøren har godtatt avslaget på forholdet i ${omtalt}, så saken er avsluttet. ${UTEN_SAKEN}`
      ),
    };
  const krav = u.spor.forhold.gjeldendeKrav;
  if (krav === null)
    return {
      avvisning: avvis(
        'PAABEROPELSE_IKKE_SENDT',
        `Totalentreprenøren har ikke påberopt forholdet i ${omtalt}.`
      ),
    };
  if (!kanInngaaIEo(u)) throw new Error(`kanInngaaIEo avviser ${omtalt} uten en grunn over`);
  const dokumentene = lest.flatMap((h) => (h.art === 'dokument' ? [h.dokument] : []));
  // Saken omtalt inne i en setning, i avvisningene under.
  const iSetningen = omtalt[0].toLowerCase() + omtalt.slice(1);
  // LV-U44, LV-U53: brevet viser til et brev i saken med merkingen og datoen (#3060).
  const brevetMed = (k: Krav): string | null =>
    omtalen(dokumentene.find((d) => d.id === k.dokument) as Dokument);
  const utenMerking = (det: string) => ({
    avvisning: avvis(
      'BREVET_KAN_IKKE_OMTALES',
      `Brevet med ${det} i ${iSetningen} har ingen merking endringsordren kan vise til det med. Det skjer når prosjektet ikke hadde en kontraktsforkortelse da brevet ble sendt.`
    ),
  });
  const paaberopelsen = brevetMed(krav);
  if (paaberopelsen === null) return utenMerking('påberopelsen');
  const kravene = kraveneISaken(u, iSetningen);
  if (!Array.isArray(kravene)) return { avvisning: kravene };
  // LV-U88 punkt 9, LV-U117: brevene med kravene byggherren tar stilling til.
  const kravbrevene: Kravbrev[] = [];
  for (const spor of ['vederlag', 'frist'] as const) {
    if (!kravene.some((k) => k.spor === spor)) continue;
    const brev = brevetMed(u.spor[spor].gjeldendeKrav!);
    if (brev === null) return utenMerking(spor === 'frist' ? 'fristkravet' : 'vederlagskravet');
    kravbrevene.push({ spor, brev });
  }
  // EO-U49 punkt 21 og 25: brevet med enigheten om dagene, som en post kan gjengi. Holderen er
  // hendelsen med aksepten, eller svaret ved sammenfall (`Enighet.holder`).
  const enighet = enighetenOmDagene(u);
  const enighetsbrev = enighet
    ? lest.find(
        (h): h is Extract<typeof h, { art: 'dokument' }> =>
          h.art === 'dokument' &&
          (h.id === enighet.holder || h.dokument.svar.some((x) => x.id === enighet.holder))
      )?.dokument
    : undefined;
  const enighetsomtale = enighetsbrev ? omtalen(enighetsbrev) : null;
  // En enighet brevet ikke kan vise til, kan ikke gjengis, og posten er da et tilbud.
  const enigheten =
    enighet && enighetsomtale ? { holder: enighet.holder, brevet: enighetsomtale } : null;
  // EO-U49 punkt 39, EO-U59 regel 6: de bestridte utsagnene som virker, med utsagnet i endringsordren.
  const bestridt = bestridteUtsagn(u, endringsordrene, kjerne);
  if (!Array.isArray(bestridt)) return { avvisning: bestridt };
  const bestridtSak = u.bestridelsen && endringsordrene.get(u.bestridelsen.endringsordre)?.sakskode;
  if (u.bestridelsen && !bestridtSak)
    throw new Error(`Serveren har ikke lest EO-saken ${u.bestridelsen.endringsordre}.`);
  const bestridtKode = bestridtSak ? sakensKode(bestridtSak) : null;
  return {
    forPostene: {
      omtalt: iSetningen,
      kravene,
      enighet: enigheten ? enighet : null,
      bestridt,
    },
    sak: {
      sakskode,
      tittel: sak.tittel,
      paaberopelsen,
      kravbrevene,
      kravene,
      enigheten,
      // EO-U49 punkt 19: en sak om svikt får den faste teksten i stedet for setningen om enighet.
      enigIForholdet: endringsordrenGirEnighet(u),
      forholdet: krav,
      gjelderEndring: forholdetErEnEndring(u),
      bestridt: erstattesMed(bestridt.map((x) => x.b)),
      bestridtEndringsordre:
        bestridtKode && ENDRINGSORDRENS_ORD.bestridt.endringsordre(bestridtKode),
    },
  };
}

/**
 * EO-U71: byggherren svarer på om endringsordren også pålegger en endring, når den omfatter saker og
 * ingen av dem gjelder en endring. En sak kjernen ikke forstår, sier ikke hva forholdet er, og teller
 * ikke med (MM-U2).
 */
export function paaleggetErEtValg(
  sakene: readonly (Pick<OmfattetSak, 'gjelderEndring'> | 'ikke_forstaatt')[]
): boolean {
  const forstaatte = sakene.filter((s) => s !== 'ikke_forstaatt');
  return forstaatte.length > 0 && !forstaatte.some((s) => s.gjelderEndring);
}

/** Saken slik `paaleggetErEtValg` tar den, lest av utledningen før utstedelsen. */
export const sakenForPaalegget = (
  u: Pick<Utledning, 'forstaatt' | 'spor' | 'bestridelsen'>
): Pick<OmfattetSak, 'gjelderEndring'> | 'ikke_forstaatt' =>
  u.forstaatt ? { gjelderEndring: forholdetErEnEndring(u) } : 'ikke_forstaatt';

/** EO-U71: svaret mangler, er gitt uten at det er et valg, eller er nei når arbeid går ut. */
function hindrerPaalegget(
  k: Pick<Utstedelse, 'paalegger_endring' | 'poster'>,
  sakene: readonly OmfattetSak[]
): Avvisning | null {
  if (!paaleggetErEtValg(sakene))
    return k.paalegger_endring === undefined
      ? null
      : avvis(
          'PAALEGGET_ER_IKKE_ET_VALG',
          'Byggherren svarer bare på om endringsordren pålegger en endring når den omfatter saker, og ingen av dem gjelder en endring.'
        );
  if (k.paalegger_endring === undefined)
    return avvis(
      'PAALEGGET_ER_IKKE_BESVART',
      'Ingen av sakene gjelder en endring. Svar på om endringsordren også pålegger en endring.'
    );
  const utgaar = (k.poster ?? []).some(
    (p) => p.spor === 'vederlag' && !p.saerskilt && erFradrag(p)
  );
  return utgaar && !k.paalegger_endring
    ? avvis(
        'FRADRAG_UTEN_PAALEGG',
        'Endringsordren har et fradrag for arbeid som går ut av kontrakten, så den må pålegge en endring.'
      )
    : null;
}

/**
 * Radene utstedelsen gir, eller avvisningen. `kontekst` har EO-saken: ID-en klienten ga, koden og
 * løpenummeret saken får, og basens klokke. `omfattet` har journalen og koden til hver sak
 * kommandoen omfatter, lest av serveren, og `inngaarI` koden til en EO-sak en av dem alt inngår i.
 * Med `sendes` må brevet stemme med det klienten forhåndsviste (MM-U58).
 */
export function utstedelse(
  kommando: unknown,
  kontekst: Kontekst,
  omfattet: ReadonlyMap<string, LestKoeSak>,
  kjerne: Kjerne,
  {
    sendes = true,
    inngaarI = () => null,
    endringsordrene = new Map(),
  }: {
    sendes?: boolean;
    inngaarI?: (sakId: string) => Sakskode | null;
    /** EO-sakene med utsagnene sakene bestrider, etter `sak_id` (#3175). */
    endringsordrene?: ReadonlyMap<string, LestAnnenSak>;
  } = {}
): Utstedelsesutfall {
  const ulagringsbar = tekstSomIkkeKanLagres(kommando);
  if (ulagringsbar) return ugyldig(ulagringsbar);
  const feil = erObjekt(kommando) ? feilI(kommando, SKJEMA) : ['Kommandoen må være et objekt.'];
  const k = kommando as Utstedelse & Record<string, unknown>;
  if (!feil.length) {
    if (!k.sakstittel.trim()) feil.push('$.sakstittel: saken må ha en tittel');
    if (!k.beskrivelse.trim()) feil.push('$.beskrivelse: endringsordren må beskrive endringen');
    if (new Set(k.omfatter).size !== k.omfatter.length)
      feil.push('$.omfatter: samme sak står to ganger');
  }
  if (feil.length) return ugyldig({ regel: 'UGYLDIG_FORM', melding: feil.join('; ') });
  const innholdet = Object.fromEntries(
    Object.entries(k).filter(([felt]) => !BREVFELTENE.includes(felt))
  );
  // #801: sakstittelen og beskrivelsen står i brevet, og PDF-en må kunne vise dem.
  const tegn = kommandoenHarTegnSomIkkeKanVises(innholdet);
  if (tegn) return ugyldig(tegn);
  // EO-U49 punkt 1: bare byggherren utsteder en endringsordre.
  if (kontekst.part !== 'BH')
    return regelbrudd(avvis('FEIL_PART', 'Bare byggherren kan utstede en endringsordre.'));

  const sakene: OmfattetSak[] = [];
  const forPostene: SakenForPostene[] = [];
  for (const id of k.omfatter) {
    const lest = omfattet.get(id);
    if (!lest) throw new Error(`Serveren har ikke lest saken ${id} endringsordren omfatter.`);
    const funnet = hindrer(id, lest.journal, lest.sakskode, kjerne, inngaarI, endringsordrene);
    if ('avvisning' in funnet) return regelbrudd(funnet.avvisning);
    sakene.push(funnet.sak);
    forPostene.push(funnet.forPostene);
  }
  const paalegget = hindrerPaalegget(k, sakene);
  if (paalegget) return regelbrudd(paalegget);
  const provd = postene(k.poster ?? [], k.avslag ?? [], forPostene, kontekst);
  if ('feil' in provd) return { godtatt: false, ...provd };

  const tidspunkt = kontekst.tidspunkt();
  const opprettet: Journalrad = {
    event_id: kontekst.nyId(),
    sak_id: kontekst.sakId,
    event_type: 'sak_opprettet',
    versjon: 1,
    tidsstempel: tidspunkt.toISOString(),
    aktor_id: kontekst.aktoerId,
    aktor_rolle: kontekst.part,
    aktor_team_id: kontekst.teamId,
    refererer_til_event_id: null,
    format: kjerne.format,
    data: { sakstittel: k.sakstittel.trim(), sakstype: ENDRINGSORDRE },
  };
  const ikkeForstaatt = feilI(opprettet.data, SAK_OPPRETTET);
  if (ikkeForstaatt.length)
    throw new Skrivefeil(
      `Kjernen forstår ikke saken den selv oppretter: ${ikkeForstaatt.join('; ')}`
    );

  const utsagnet: Extract<Utsagn, { art: 'endringsordre' }> = {
    id: kontekst.nyId(),
    art: 'endringsordre',
    omfatter: [...k.omfatter],
    beskrivelse: k.beskrivelse,
    ...(k.paalegger_endring === undefined ? {} : { paalegger_endring: k.paalegger_endring }),
  };
  let brevtekst;
  try {
    brevtekst = endringsordretekst(utsagnet, sakene, provd.poster, provd.avslag, provd.omtaler);
  } catch (feil) {
    if (feil instanceof KanIkkeUttrykkes)
      throw new Skrivefeil(`Kjernen kan ikke lage brevteksten: ${feil.message}`);
    throw feil;
  }
  // #801: titlene til sakene står i brevteksten.
  const ikkeVist = brevtekst.reduce<Avvisning | null>(
    (funnet, a) =>
      funnet ?? tegnSomIkkeKanVises(a.laast, `Punktet «${a.overskrift}» i brevteksten`),
    null
  );
  if (ikkeVist) return ugyldig(ikkeVist);
  const data: Record<string, unknown> = {
    utsagn: [utsagnet, ...provd.poster, ...provd.avslag],
  };
  const tittel = endringsordretittel(kontekst.sakskode);
  frysBrevdelene(
    data,
    brevtekst,
    {
      brevtittel: tittel,
      tittelopplysninger: { sak: kontekst.sakskode },
      traadtittel: tittel,
    },
    [],
    kontekst,
    kjerne,
    1,
    tidspunkt
  );
  const brev: Journalrad = {
    event_id: kontekst.nyId(),
    sak_id: kontekst.sakId,
    event_type: 'dokument_registrert',
    versjon: 2,
    tidsstempel: tidspunkt.toISOString(),
    aktor_id: kontekst.aktoerId,
    aktor_rolle: kontekst.part,
    aktor_team_id: kontekst.teamId,
    refererer_til_event_id: null,
    format: kjerne.format,
    data,
  };
  if (sendes) {
    const laget = forhaandsvistBrev(brev);
    if (!laget) throw new Skrivefeil('Endringsordren har ingen brevtekst.');
    const avvik = tekstavvik(k as Partial<ForhaandsvistBrev>, laget);
    if (avvik) return regelbrudd(avvik);
  }
  // Kjernen må forstå det den selv skriver (MM-U2).
  const u = utled(lesJournal([opprettet, brev], kjerne.leserformat), kjerne.regler);
  if (!u.forstaatt)
    throw new Skrivefeil(
      `Kjernen forstår ikke endringsordren den selv skriver: ${u.begrensninger.map((b) => b.grunn).join('; ')}`
    );
  return { godtatt: true, opprettet, brev, omfatter: [...k.omfatter] };
}
