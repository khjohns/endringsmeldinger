/**
 * Porten til kjernen for endringsordren i visningen (#3000, #2822): forhåndsvisningen av brevet
 * med kjernens `utstedelse`, hodet og kodene, og andre saker i prosjektet lest gjennom
 * saksinngangen, til «Knyttet til» og til KOE-sakene skjemaet legger til. Serveren håndhever
 * prosjektgrensen, så en sak i et annet prosjekt gir ingen rad. Komponentene når kjernen for
 * endringsordren bare gjennom denne fila.
 */

import {
  avslaarForholdet,
  sakeneIEndringsordren,
  betegnelsen,
  dager,
  endringsordrenGirEnighet,
  endringsordretittel,
  enighetensVirkning,
  enighetenOmDagene,
  fristnoekkel,
  fristeneTilPosten,
  innholdIVederlaget,
  KJERNE,
  kraveneISaken,
  kravposterI,
  kravetsNoekkel,
  ENDRINGSORDRENS_ORD,
  kroner,
  lesJournal,
  paaleggetErEtValg,
  preklusjonPaaberopt,
  sakenForPaalegget,
  sakensKode,
  sakstittelen,
  uenigUtenKrav,
  utled,
  venterPaaTilbud,
  utenKravsetningen,
  utstedelse,
} from '#kjerne/innganger/endringsordre.ts';
import type { LestEndringsordre } from '#kjerne/kommandoer/bestridelse.ts';
import type { LestKoeSak } from '#kjerne/kommandoer/endringsordre.ts';
import { hentKjernesak } from '#lib/api/kjerne.ts';
import { brevFraRad, stemplet, type Brev, type Saksmerking } from './brevtekst';
import {
  KRAVSPOR,
  type Avvisning,
  type Journalrad,
  type Kravspor,
  type Postfrist,
  type Oppgjoersform,
  type Sakskode,
} from '#kjerne/typer.ts';
import { somJournal } from './journal';

/** Saken med journalen, den tildelte koden og versjonen som ble lest (EO-U25, LV-U47). */
export interface SakIProsjektet {
  sakId: string;
  tittel: string | null;
  /** Koden saken har fått, eller `null` før sakens første brev fra løsningen (LV-U47). */
  sakskode: Sakskode | null;
  versjon: number;
  journal: Journalrad[];
}

/** En annen sak i prosjektet, slik saksvisningen viser den under «Knyttet til». */
export type Sakskortet = { sakId: string; kode: string | null; tittel: string | null };

/** Saken slik saksinngangen gir den. */
export async function lesSakIProsjektet(
  sakId: string,
  prosjektId: string
): Promise<SakIProsjektet> {
  const s = await hentKjernesak(sakId, prosjektId);
  const journal = somJournal(sakId, s.journal);
  return {
    sakId,
    tittel: sakstittelen(lesJournal(journal, KJERNE.leserformat)),
    sakskode: s.sakskode,
    versjon: s.versjon,
    journal,
  };
}

/** Kortet for saken, eller `null` når den ikke kan leses. */
export const sakskortet =
  (prosjektId: string) =>
  async (sakId: string): Promise<Sakskortet | null> => {
    try {
      const s = await lesSakIProsjektet(sakId, prosjektId);
      return { sakId, kode: s.sakskode ? sakensKode(s.sakskode) : null, tittel: s.tittel };
    } catch {
      return null;
    }
  };

/**
 * Brevet med endringsordren i en ny EO-sak (EO-U49 punkt 1 og 20, #3000), laget av kjernen med
 * `utstedelse` slik serveren lager det, mot KOE-sakene slik skjemaet har lest dem. Avvisningen
 * står ved skjemaet før brevkontrollen. Serveren prøver sakene igjen med versjonene skjemaet
 * leste, og brevet må stemme med det byggherren så (MM-U58). `endringsordrene` er EO-sakene KOE-sakene
 * bestrider utsagn i (`bestridtEndringsordre`).
 */
export function endringsordreMotNySak(
  kommando: object,
  sakId: string,
  merking: Saksmerking,
  omfattet: ReadonlyMap<string, LestKoeSak>,
  endringsordrene: ReadonlyMap<string, LestKoeSak>
): Brev {
  const utfall = utstedelse(kommando, stemplet(sakId, 'BH', merking), omfattet, KJERNE, {
    sendes: false,
    endringsordrene,
  });
  if (!utfall.godtatt) return { avvisning: utfall.avvisning };
  return brevFraRad(utfall.brev);
}

/** Sakens kode, som «KOE-17» (LV-U44). Beløpet i kroner og dagene, som i brevet. */
export { sakensKode, kroner, dager };

/**
 * En frist i posten som svarer på fristkravet, med nøkkelen postene og enigheten kjenner den på
 * (`fristnoekkel`).
 */
export interface KravfristISkjemaet {
  noekkel: string;
  frist_id?: number;
  nummer?: string;
  navn: string;
  /** Fristen slik kontrakten betegner den (U-1). */
  betegnelse: string;
  /** Dagene totalentreprenøren krever, eller `null` når det ikke er krevd noe for fristen (EO-U84). */
  krevd: number | null;
  /** Dagene de bestridte postene gir for fristen uten at det er krevd noe for dem. Posten skal ha dem med. */
  staar?: number;
  /** `staar` er summen fra flere poster. */
  staarIFlere?: true;
}

/**
 * Et krav eller en kravpost byggherren tar stilling til i skjemaet (EO-U49 punkt 69), lest av
 * kjernen med `kraveneISaken`, med det totalentreprenøren krevde.
 */
export type KravISkjemaet = {
  /** Nøkkelen kjernen kjenner kravet på i sakene (`kravetsNoekkel`). */
  noekkel: string;
  sakId: string;
  gjelder: string;
} & (
  | {
      spor: 'vederlag';
      saerskilt?: 'produktivitet';
      /** Kravpostens betegnelse og beskrivelse, også for en kravpost som er krevd særskilt (OV-U152). */
      betegnelse: string;
      beskrivelse: string;
      oppgjoersform: Oppgjoersform;
      justert: boolean;
      /** Det krevde beløpet med fast sum, eller kostnadsoverslaget ved regningsarbeid. */
      beloep: number | null;
      overslag: number | null;
    }
  | {
      spor: 'frist';
      frister: KravfristISkjemaet[];
      /** Dagene per frist partene er enige om, som en post kan gjengi (EO-U49 punkt 25, EO-U52). */
      enighet: Readonly<Record<string, number>> | null;
      /** Kravet er mot poster i en endringsordre, så dagene kan også komme fra dem (EO-U73, EO-U84). */
      motEndringsordren?: true;
    }
);

/**
 * EO-U71: byggherren svarer på om endringsordren også pålegger en endring. En sak kjernen ikke
 * forstår, avviser utstedelsen når brevet lages.
 */
export const spoerOmPaalegget = (sakene: readonly Pick<SakIProsjektet, 'journal'>[]): boolean =>
  paaleggetErEtValg(
    sakene.map(({ journal }) =>
      sakenForPaalegget(utled(lesJournal(journal, KJERNE.leserformat), KJERNE.regler))
    )
  );

/** EO-saken KOE-saken bestrider utsagn i, eller `null` (EO-U54). */
export const bestridtEndringsordre = (journal: Journalrad[]): string | null =>
  utled(lesJournal(journal, KJERNE.leserformat), KJERNE.regler).bestridelsen?.endringsordre ?? null;

/**
 * EO-saken KOE-saken bestrider utsagn i, med de andre KOE-sakene den omfatter, og dem som har bestridt
 * noe i den (`sakeneIEndringsordren`), slik forhåndsvisningen av brevet trenger den. `undefined` når
 * saken ikke bestrider noe. En sak som ikke kan leses, mangler i `saker`, og kjernen kaster
 * `SakErIkkeLest` når kommandoen må prøves mot den. Serveren leser sakene på nytt når brevet sendes.
 */
export async function lesEndringsordrenSakenBestrider(
  sakId: string,
  journal: Journalrad[],
  lesSak: (sakId: string) => Promise<SakIProsjektet>
): Promise<LestEndringsordre | undefined> {
  const eo = bestridtEndringsordre(journal);
  if (eo === null) return undefined;
  const lest = await lesSak(eo);
  if (!lest.sakskode) throw new Error(`EO-saken ${eo} har ikke fått en kode`);
  const andre = new Set(sakeneIEndringsordren(lesJournal(lest.journal, KJERNE.leserformat)));
  andre.delete(sakId);
  const saker = new Map<string, SakIProsjektet>();
  await Promise.all(
    [...andre].map(async (id) => {
      try {
        saker.set(id, await lesSak(id));
      } catch (e) {
        console.error(e);
      }
    })
  );
  return { sakId: eo, sakskode: lest.sakskode, journal: lest.journal, saker };
}

/** Setningen i brevet om det i `uenigUtenKrav`, for hver sak som har den. `bestrider` er EO-saken. */
export function utenKravISakene(
  sakene: readonly {
    sakId: string;
    journal: Journalrad[];
    omtalt: string;
    bestrider?: Pick<SakIProsjektet, 'sakskode'>;
  }[]
): { sakId: string; tekst: string }[] {
  const lest = sakene.map((s) => ({
    ...s,
    u: utled(lesJournal(s.journal, KJERNE.leserformat), KJERNE.regler),
  }));
  const utledningene = lest.map((x) => x.u);
  return lest.flatMap(({ sakId, omtalt, u, bestrider }) => {
    const kode = bestrider?.sakskode;
    return utenKravsetningen(
      uenigUtenKrav(u, utledningene),
      kode ? ENDRINGSORDRENS_ORD.bestridt.endringsordre(sakensKode(kode)) : null,
      omtalt
    ).map((tekst) => ({ sakId, tekst }));
  });
}

/** Det endringsordren endrer i saken når den sier at byggherren er enig i forholdet (EO-U80, EO-U86). */
export interface EndretStandpunkt {
  /** Byggherrens siste svar på forholdet, som endringsordren erstatter. */
  svaret: 'innsigelse' | 'avslag';
  /** Sporene der partene er enige om kravet, eller noen av kravpostene, og enigheten er betinget. */
  betinget: Kravspor[];
}

/** Standpunktet endringsordren endrer, eller `null` når byggherren ikke har svart eller ikke endrer svaret. */
export function endretStandpunkt(journal: Journalrad[]): EndretStandpunkt | null {
  const u = utled(lesJournal(journal, KJERNE.leserformat), KJERNE.regler);
  const svar = u.spor.forhold.sisteSvar;
  if (!u.forstaatt || !svar || !endringsordrenGirEnighet(u)) return null;
  const innsigelse = preklusjonPaaberopt(svar);
  if (!innsigelse && !avslaarForholdet(svar)) return null;
  return {
    svaret: innsigelse ? 'innsigelse' : 'avslag',
    betinget: KRAVSPOR.filter((spor) => {
      const { gjeldendeKrav: krav, gjeldendeSvar } = u.spor[spor];
      if (spor === 'frist' || !krav || !gjeldendeSvar)
        return enighetensVirkning(u, spor) === 'betinget';
      // OV-U115 punkt 25: kravpostene som venter på tilbud, er ikke med i enigheten.
      const poster = kravposterI(krav).flatMap((p) =>
        venterPaaTilbud(gjeldendeSvar, p.id) ? [] : [p.id]
      );
      return poster.length > 0 && enighetensVirkning(u, spor, poster) === 'betinget';
    }),
  };
}

/**
 * Kravene i KOE-saken byggherren tar stilling til i skjemaet, eller avvisningen kjernen gir for
 * saken (`kraveneISaken`). En sak kjernen ikke forstår, har ingen krav her; utstedelsen avviser
 * den når brevet lages.
 */
export function kraveneIKoeSaken(
  sakId: string,
  journal: Journalrad[],
  omtalt: string
): KravISkjemaet[] | Avvisning {
  const u = utled(lesJournal(journal, KJERNE.leserformat), KJERNE.regler);
  if (!u.forstaatt) return [];
  const kravene = kraveneISaken(u, omtalt);
  if (!Array.isArray(kravene)) return kravene;
  const kravposter = u.spor.vederlag.gjeldendeKrav
    ? innholdIVederlaget(u.spor.vederlag.gjeldendeKrav).kravposter
    : [];
  const enighet = enighetenOmDagene(u);
  return kravene.map((k): KravISkjemaet => {
    const felles = { noekkel: kravetsNoekkel(k.gjelder, k.saerskilt), sakId, gjelder: k.gjelder };
    if (k.spor === 'frist') {
      const fristen = (f: Omit<Postfrist, 'dager'>) => ({
        noekkel: fristnoekkel(f),
        ...(f.frist_id !== undefined ? { frist_id: f.frist_id } : {}),
        ...(f.nummer ? { nummer: f.nummer } : {}),
        navn: f.navn,
        betegnelse: betegnelsen(f),
      });
      const { krevd, uendret } = fristeneTilPosten(u, k);
      const krevde = new Set(krevd.map(fristnoekkel));
      const staar = new Map(uendret.map((x) => [fristnoekkel(x.frist), x]));
      const medStaar = (f: Omit<Postfrist, 'dager'>) => {
        const dagene = staar.get(fristnoekkel(f));
        return {
          ...fristen(f),
          ...(dagene === undefined
            ? {}
            : {
                staar: dagene.blir,
                ...(dagene.staar.length > 1 ? { staarIFlere: true as const } : {}),
              }),
        };
      };
      return {
        ...felles,
        spor: 'frist',
        frister: [
          ...krevd.map((f) => ({ ...medStaar(f), krevd: f.dager })),
          ...uendret
            .filter((x) => !krevde.has(fristnoekkel(x.frist)))
            .map((x) => ({ ...medStaar(x.frist), krevd: null })),
        ],
        enighet: enighet ? Object.fromEntries(enighet.dager) : null,
        ...(k.bestrider ? { motEndringsordren: true as const } : {}),
      };
    }
    const post = kravposter.find((p) => p.id === k.gjelder);
    if (!post) throw new Error(`Kravposten ${k.gjelder} er ikke i kravet som gjelder`);
    return {
      ...felles,
      spor: 'vederlag',
      ...(k.saerskilt === 'produktivitet' ? { saerskilt: k.saerskilt } : {}),
      betegnelse: post.betegnelse,
      beskrivelse: post.beskrivelse,
      oppgjoersform: post.oppgjoersform ?? 'tilbud',
      justert: post.justert === true,
      beloep: post.beloep ?? null,
      overslag: post.kostnadsoverslag ?? null,
    };
  });
}

/** Tittelen og nummeret på brev 1 i EO-saken før sendingen (LV-U46). */
export const endringsordrensHode = (merking: Saksmerking) => ({
  tittel: endringsordretittel(merking.sakskode),
  nummer: 1,
});
