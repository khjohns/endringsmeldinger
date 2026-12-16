/**
 * Byggherrens utstedelse av en endringsordre i en ny EO-sak (EO-U39 punkt 1, 5–8 og 20, #2999
 * del 1). Kommandoen står utenfor `Kommando`, som opprettelsen av en KOE-sak, fordi EO-saken ikke
 * finnes før den er skrevet. Den gir `sak_opprettet` og brevet med endringsordren, og sakene den
 * omfatter, som serveren skriver en henvisningsrad i med arten `inngaar_i_endringsordre`
 * (`henvisningsrad`). Postene om vederlag og frist kommer i del 2.
 */

import { SAK_OPPRETTET } from '../format/format.ts';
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
import { KanIkkeUttrykkes } from '../frosset/brevdeler.ts';
import { endringsordretekst, endringsordretittel, type OmfattetSak } from '../frosset/brevtekst.ts';
import { utled } from '../sakstyper/register.ts';
import {
  forholdetErEnEndring,
  forholdetErIkkeBesvartEllerAvslaatt,
  kanInngaaIEo,
} from '../spor/forhold/utledning.ts';
import {
  avvis,
  ENDRINGSORDRE,
  KRAV_OM_ENDRINGSORDRE,
  type Avvisning,
  type Dokument,
  type Journalrad,
  type Konsekvenser,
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
  /** KOE-sakene endringsordren omfatter, som `sak_id`-er (EO-U39 punkt 5). */
  omfatter: string[];
  /** Byggherrens pålegg, som beskriver hele endringen (EO-U39 punkt 20). */
  beskrivelse: string;
  konsekvenser?: Konsekvenser;
}

/** En KOE-sak kommandoen omfatter, lest av serveren etter at saken er låst. */
export interface LestKoeSak {
  journal: Journalrad[];
  /** Koden saken har fått, eller `null` når den ikke har brev fra løsningen ennå (LV-U47). */
  sakskode: Sakskode | null;
}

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

const SKJEMA = objekt(
  {
    type: { const: 'utstede_endringsordre' },
    sakstittel: TEKST,
    omfatter: { type: 'array', items: TEKST },
    beskrivelse: TEKST,
    konsekvenser: objekt(
      {
        sha: { type: 'boolean' },
        kvalitet: { type: 'boolean' },
        annet: { type: 'boolean' },
        beskrivelse: TEKST,
      },
      ['sha', 'kvalitet', 'annet']
    ),
    ...BREVFELT,
  },
  ['type', 'sakstittel', 'omfatter', 'beskrivelse']
);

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
 * Det i KOE-saken som hindrer at endringsordren omfatter den (EO-U39 punkt 7, 8 og 19, MM-U2), med
 * saken omtalt med kode og tittel. `inngaarI` er koden til EO-saken den alt inngår i.
 */
function hindrer(
  journal: Journalrad[],
  omtalt: string,
  kjerne: Kjerne,
  inngaarI: (sakId: string) => Sakskode | null
): { avvisning: Avvisning } | { sak: Omit<OmfattetSak, 'sakskode'> } {
  const lest = lesJournal(journal, kjerne.leserformat);
  const u = utled(lest, kjerne.regler);
  const sak = lest.find((h) => h.art === 'sak');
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
  if (u.forholdAvvist)
    return {
      avvisning: avvis(
        'FORHOLD_AVVIST',
        `Totalentreprenøren har godtatt avslaget på forholdet i ${omtalt}, og saken er lukket.`
      ),
    };
  if (u.spor.forhold.trukket)
    return {
      avvisning: avvis(
        'KRAV_TRUKKET',
        `Totalentreprenøren har trukket forholdet i ${omtalt}, og saken er lukket.`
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
  // OV-U127 punkt 4: EO-U22 nevner sporene endringsordren har poster for, og postene er del 2.
  if (!forholdetErEnEndring(u))
    return {
      avvisning: avvis(
        'IKKE_I_FOERSTE_VERSJON',
        `${omtalt} gjelder svikt eller et annet forhold som ikke er en endring. En endringsordre for et slikt forhold kommer med postene om vederlag og frist.`
      ),
    };
  if (!kanInngaaIEo(u)) throw new Error(`kanInngaaIEo avviser ${omtalt} uten en grunn over`);
  const dokumentene = lest.flatMap((h) => (h.art === 'dokument' ? [h.dokument] : []));
  return {
    sak: {
      tittel: sak.tittel,
      paaberopelsen: dokumentene.find((d) => d.id === krav.dokument) as Dokument,
      dokumentene,
      enigIForholdet: forholdetErIkkeBesvartEllerAvslaatt(u),
    },
  };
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
  }: { sendes?: boolean; inngaarI?: (sakId: string) => Sakskode | null } = {}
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
  // EO-U39 punkt 1: bare byggherren utsteder en endringsordre.
  if (kontekst.part !== 'BH')
    return regelbrudd(avvis('FEIL_PART', 'Bare byggherren kan utstede en endringsordre.'));

  const sakene: OmfattetSak[] = [];
  for (const id of k.omfatter) {
    const lest = omfattet.get(id);
    if (!lest) throw new Error(`Serveren har ikke lest saken ${id} endringsordren omfatter.`);
    const sak = lesJournal(lest.journal, kjerne.leserformat).find((h) => h.art === 'sak');
    const omtalt = lest.sakskode
      ? `Sak ${sakensKode(lest.sakskode)}`
      : `Saken «${sak?.art === 'sak' ? sak.tittel : id}»`;
    const funnet = hindrer(lest.journal, omtalt, kjerne, inngaarI);
    if ('avvisning' in funnet) return regelbrudd(funnet.avvisning);
    sakene.push({ ...funnet.sak, sakskode: lest.sakskode });
  }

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
    ...(k.konsekvenser ? { konsekvenser: { ...k.konsekvenser } } : {}),
  };
  let brevtekst;
  try {
    brevtekst = endringsordretekst(utsagnet, sakene);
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
    utsagn: [utsagnet],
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
    const avvik = tekstavvik(k as Partial<ForhaandsvistBrev>, forhaandsvistBrev(brev));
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
