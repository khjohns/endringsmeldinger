/**
 * Saken i demoruta (#1330): journalen til et brukerforløp i minnet, fra startjournalen
 * ved et kontrollpunkt. `hent` og `send` har formen `lagKjernesak` tar, så saksvisningen
 * er den samme som i saksruta. Det brukeren sender, vurderes og skrives av kjernen i
 * nettleseren med demoaktøren for siden, som testkjøreren gjør; ingenting sendes.
 * Demoen beviser ikke tilgang, CSRF eller aktørstempling, som serveren har ansvaret for.
 *
 * ID-ene og tidspunktene er faste: ID-ene er nummerert i navnerommet startjournalen gir,
 * og klokka går ett minutt per hendelse fra siste rad, eller fra tidspunktet kontrollpunktet
 * har når tid har gått (`klokke`). Brevkontrollen lager teksten med den samme klokka. En omstart fra samme kontrollpunkt
 * med de samme handlingene gir derfor samme journal.
 */

import startjournaler from '../../../docs/domenetabell/brukerforlop/startjournaler.json';
import { ApiError } from '#lib/api/client.ts';
import {
  nySakKropp,
  type hentKjernesakMedMerking,
  type Journallinje,
  type Kjernevedlegg,
  type lastOppKjernevedlegg,
  type slettKjernevedlegg,
  type NySakTilServeren,
  type sendKommando,
} from '#lib/api/kjerne.ts';
import { brevfeltINySak, dokumentetINySak, feilINySak, medVarseletI } from '../kontroll/nysak';
import { opprettelse } from '#kjerne/kommandoer/opprettelse.ts';
import { forhaandsvis, vurder } from '#kjerne/kommandoer/skriving.ts';
import type {
  Adresse,
  Brevhode,
  Journalrad,
  Part,
  Partsopplysninger,
  Sakskode,
  Vedlegg,
} from '#kjerne/typer.ts';
import {
  bestridtEndringsordre,
  lesEndringsordrenSakenBestrider,
  sakensKode,
  type SakIProsjektet,
  type Sakskortet,
} from './endringsordre';
import { KJERNE } from '#kjerne/versjon.ts';
import { brevFor, harTekst, opprettelsesrad, type Saksmerking } from './brevtekst';
import type { Varselposten } from '#kjerne/kommandoer/kommando.ts';

/**
 * Koden, kontraktsforkortelsen og fristtabellen i demoen, de samme som startjournalene er skrevet
 * med i `kjerne/tester/kjoerer.ts`, så teksten i demoen er den forløpet har. Fristtabellen
 * (`FRISTTABELLEN`) kommer med startjournalene (#2691). Datoene for fristene i den, og en
 * endringsordre i en annen sak, er eksempeldata for gjeldende frist på siden for
 * fristforlengelsen (BF-45 U-5).
 */
export const DEMOMERKING = {
  sakskode: { kode: 'koe', loepenummer: 17 },
  kontraktsforkortelse: 'K201',
  kontraktsfrister: startjournaler.kontraktsfrister,
  fristdatoer: [
    {
      fristId: 1,
      dato: '2027-08-16',
      dagmulktbelagt: true,
      forlengelser: [
        {
          sakId: 'demo-annen-sak',
          sakskode: { kode: 'eo', loepenummer: 3 },
          dager: 10,
          erstattesAv: [],
          bestridtAv: [],
        },
      ],
    },
    { fristId: 2, dato: '2027-06-01', dagmulktbelagt: false, forlengelser: [] },
  ],
  sakerIkkeForstaatt: [],
} satisfies Saksmerking;

/** Startjournalen for et forløp, som `node kjerne/tester/brukerforloep.ts --skriv` lager den. */
export interface Startjournal {
  id: string;
  tittel: string;
  brukerhistorie: string;
  aktoerer: Record<Part, { aktor_id: string; aktor_team_id: string }>;
  idhode: string;
  kontrollpunkter: {
    id: string;
    beskrivelse: string;
    versjon: number;
    forstaaelse: string[];
    endringsordre?: string;
    part?: Part;
    neste: { part: Part; handling: string } | null;
    /** Tidspunktet klokka står på når et steg før kontrollpunktet har latt tid gå (BF-46 G-1). */
    klokke?: string;
    /** Versjonen til hver av de andre sakene ved kontrollpunktet, etter koden (#3057). */
    saker?: Record<string, number>;
  }[];
  journal: Journalrad[];
  /** De andre sakene i prosjektet forløpet bruker, med hele journalen (#3057). */
  saker?: { kode: string; sakskode: Sakskode; sakId: string; journal: Journalrad[] }[];
}

/** `data` med gjeldende regelversjon der startjournalene har en (`FAST_REGELVERSJON`, #2294). */
export const medGjeldendeRegelversjon = <T>(data: T): T =>
  JSON.parse(JSON.stringify(data), (felt, verdi: unknown) =>
    felt === 'regelversjon' && typeof verdi === 'number' ? KJERNE.regler.versjon : verdi
  ) as T;

export const FORLOEP = medGjeldendeRegelversjon(
  startjournaler as unknown as { forlop: Startjournal[] }
).forlop;

export const finnForloep = (id: string): Startjournal | null =>
  FORLOEP.find((f) => f.id === id) ?? null;

/** Kommando-ID-en for opprettelsen i demoruta, som ikke sender noe og ikke prøver idempotens. */
const DEMOKOMMANDO = '00000000-0000-4000-8000-000000000000';

/** Prosjektet i demoruta. Det finnes ikke på serveren, og ingenting sendes dit. */
export const DEMOPROSJEKT = 'demo';

/** Partene og prosjektet i demoruta, med eksempelnavnene fra `/mockup/oversikt`. TS-stien har ikke navnene ennå (#1398). */
export const DEMOKONTRAKT = {
  prosjekt: 'Operatunnelen — Parsell 3',
  kontraktsform: 'Totalentreprise NS 8407',
  byggherre: 'Oslobygg KF',
  entreprenoer: 'Veidekke Entreprenør AS',
};

/**
 * Brevhodet for avsenderens side i demoruta, som serveren lager det av prosjektet og den innloggede
 * (`brevgrunnlag` i `server/lager.ts`), så brevkontrollen og brevene i demoen har organisasjonene
 * og navnet på plassen til underskriften (#2701). Navnene er eksempler.
 */
const DEMOREPRESENTANT: Record<Part, string> = { BH: 'Kari Lund', TE: 'Per Moen' };
const INGEN_OPPLYSNINGER: Partsopplysninger = {
  organisasjonsnummer: null,
  organisasjonsform: null,
  forretningsadresse: null,
  postadresse: null,
  epost: null,
  telefon: null,
};

/** Eksempelpostadressene som `saksrute.ts` fører i basen (LV-U103). */
const DEMOPOSTADRESSE: Record<Part, Adresse> = {
  BH: { adresse: 'Postboks 1', postnummer: '0101', poststed: 'OSLO' },
  TE: { adresse: 'Postboks 2', postnummer: '0102', poststed: 'OSLO' },
};

export const demobrevhode = (part: Part): Brevhode => {
  const mottaker = part === 'TE' ? 'BH' : 'TE';
  const organisasjon = (p: Part) =>
    p === 'BH' ? DEMOKONTRAKT.byggherre : DEMOKONTRAKT.entreprenoer;
  return {
    prosjektnavn: DEMOKONTRAKT.prosjekt,
    kontraktsnavn: null,
    websak_saksnummer: null,
    avsender: {
      navn: DEMOREPRESENTANT[part],
      organisasjon: organisasjon(part),
      opplysninger: { ...INGEN_OPPLYSNINGER, postadresse: DEMOPOSTADRESSE[part] },
    },
    mottaker: {
      navn: DEMOREPRESENTANT[mottaker],
      stilling: null,
      organisasjon: organisasjon(mottaker),
    },
    kopi: [],
  };
};

/** Merkingen i demoruta med brevhodet for avsenderens side, som serveren gir den (#2701). */
export const demomerking = (part: Part) => ({ ...DEMOMERKING, brevhode: demobrevhode(part) });

export const kreverVederlagsvarsel = (kategori: string | null) =>
  KJERNE.regler.gjelderVarslingspliktenForVederlag(kategori);

/**
 * BF-05 (#2807). Kjernen kan foreløpig bare vise varslene etter påberopelsen.
 * Prøv hvert av dem mot samme midlertidige journal uten å sende eller endre demosaken.
 */
export function visVarslerINySak(
  tittel: string,
  paaberopelse: Record<string, unknown>,
  vedlegg: Map<string, Vedlegg>,
  varsler: Varselposten[]
) {
  if (!varsler.length) return [];
  const sakId = crypto.randomUUID();
  const merking = demomerking('TE');
  const rad = opprettelsesrad(
    { type: 'opprett_sak', sakstittel: tittel.trim() },
    'TE',
    merking,
    sakId
  );
  if ('avvisning' in rad) return rad.avvisning.melding;
  const vist = forhaandsvis(
    paaberopelse,
    {
      sakId,
      aktoerId: '',
      part: 'TE',
      teamId: null,
      tidspunkt: () => new Date(),
      nyId: () => crypto.randomUUID(),
      ...merking,
      endringsordren: undefined,
    },
    [rad],
    KJERNE,
    vedlegg
  );
  if (!vist.godtatt) return vist.avvisning.melding;
  const journal = [rad, ...vist.hendelser];
  const tekster: string[] = [];
  for (const varsel of varsler) {
    const brev = brevFor(
      { type: 'send_varsel', varsler: [varsel] },
      sakId,
      'TE',
      merking,
      journal,
      KJERNE
    );
    if ('avvisning' in brev) return brev.avvisning.melding;
    if (!harTekst(brev)) return 'Kunne ikke vise varselet.';
    tekster.push(brev.avsnitt.map((a) => a.laast).join('\n\n'));
  }
  return tekster;
}

/**
 * Sakene i forløpet slik de er ved kontrollpunktet, med forløpets egen sak først (#3057). En sak
 * uten rader finnes ikke ennå, som EO-saken før endringsordren er sendt.
 */
function sakeneVedPunktet(forloep: Startjournal, punkt: Startjournal['kontrollpunkter'][number]) {
  return [
    {
      sakId: forloep.journal[0].sak_id,
      sakskode: DEMOMERKING.sakskode as Sakskode,
      hele: forloep.journal,
      versjon: punkt.versjon,
    },
    ...(forloep.saker ?? []).map((s) => ({
      sakId: s.sakId,
      sakskode: s.sakskode,
      hele: s.journal,
      versjon: punkt.saker?.[s.kode] ?? 0,
    })),
  ].map((s) => ({ ...s, rader: s.hele.filter((r) => r.versjon <= s.versjon) }));
}

/**
 * Om saken i forløpet finnes ved kontrollpunktet, så demoruta kan åpne den (#3057). EO-saken finnes
 * ikke før endringsordren er sendt.
 */
export function sakenFinnesVedPunktet(forloep: Startjournal, punktId: string, sakId: string) {
  const punkt = forloep.kontrollpunkter.find((p) => p.id === punktId);
  if (!punkt) return false;
  if (sakId === forloep.journal[0]?.sak_id) return true;
  const sak = forloep.saker?.find((s) => s.sakId === sakId);
  return !!sak && (punkt.saker?.[sak.kode] ?? 0) > 0;
}

/**
 * Demosaken ved kontrollpunktet, for saken `aapneSak` i forløpet, ellers forløpets egen sak. Sakene
 * er hver for seg i minnet: det brukeren sender i én sak, står ikke i en annen når den åpnes.
 */
export function lagDemosak(forloep: Startjournal, punktId: string, part: Part, aapneSak?: string) {
  const punkt = forloep.kontrollpunkter.find((p) => p.id === punktId);
  if (!punkt) throw new Error(`${forloep.id} har ikke kontrollpunktet ${punktId}`);
  const sakene = sakeneVedPunktet(forloep, punkt);
  const saken = aapneSak ? sakene.find((s) => s.sakId === aapneSak) : sakene[0];
  if (!saken) throw new Error(`${forloep.id} har ikke saken ${aapneSak}`);
  const rader: Journalrad[] = structuredClone(saken.rader);
  // Et forløp som oppretter saken (BF-05), starter uten rader; saken får ID-en og
  // tidspunktet fra startjournalen.
  const sakId = saken.sakId;
  // Et forløp med flere saker har de andre sakene selv, så eksempelforlengelsen i en sak utenfor
  // forløpet tas bort: lenken til den ville ikke føre til noen sak (#3057).
  const merkingen = (p: Part) => ({
    ...demomerking(p),
    sakskode: saken.sakskode,
    ...(forloep.saker?.length
      ? {
          fristdatoer: DEMOMERKING.fristdatoer.map((f) => ({ ...f, forlengelser: [] })),
        }
      : {}),
  });
  let nummer = 0;
  // Klokka går fra den siste raden i alle sakene, så et brev i en annen sak ikke er eldre.
  const sisteRad = Math.max(
    ...sakene.flatMap((s) => s.rader.map((r) => Date.parse(r.tidsstempel)))
  );
  let klokke = Math.max(
    sisteRad > -Infinity ? sisteRad : Date.parse(forloep.journal[0].tidsstempel) - 60_000,
    punkt.klokke ? Date.parse(punkt.klokke) : -Infinity
  );

  /** Kortet for en sak i forløpet til «Knyttet til», eller `null` når den ikke finnes ennå. */
  const oppslag = async (id: string): Promise<Sakskortet | null> => {
    const s = sakene.find((x) => x.sakId === id);
    const opprettet = s?.rader.find((r) => r.event_type === 'sak_opprettet');
    if (!s || !opprettet) return null;
    const tittel = opprettet.data.sakstittel;
    return {
      sakId: id,
      kode: sakensKode(s.sakskode),
      tittel: typeof tittel === 'string' ? tittel : null,
    };
  };
  /** En annen sak i forløpet, som `lesSakIProsjektet`. */
  const lesSak = async (id: string): Promise<SakIProsjektet> => {
    const s = sakene.find((x) => x.sakId === id);
    if (!s?.rader.length) throw new ApiError(404, 'Saken finnes ikke.');
    return {
      sakId: id,
      tittel: (await oppslag(id))?.tittel ?? null,
      sakskode: s.sakskode,
      versjon: s.versjon,
      journal: s.rader,
    };
  };
  const nyId = () =>
    `${forloep.idhode}-0000-4000-8000-${(++nummer).toString(16).padStart(12, '0')}`;

  // Vedleggene, som mellomlageret på serveren. Kjernen slår dem opp.
  const mellomlager = new Map<string, Vedlegg>();

  const linje = ({
    event_id,
    versjon,
    event_type,
    tidsstempel,
    aktor_rolle,
    format,
    data,
  }: Journalrad): Journallinje => ({
    event_id,
    versjon,
    event_type,
    tidsstempel,
    aktor_rolle,
    format,
    data,
  });

  const merking = () => ({
    ...merkingen(demosak.part),
    klokka: { iBasen: new Date(klokke).toISOString(), iNettleserenVedLastingen: Date.now() },
  });

  const hent: typeof hentKjernesakMedMerking = async () => {
    if (!rader.length) throw new ApiError(404, 'Saken finnes ikke.');
    return {
      versjon: rader.at(-1)!.versjon,
      part: demosak.part,
      sakskode: saken.sakskode,
      kontraktsforkortelse: DEMOMERKING.kontraktsforkortelse,
      kan_foreslaa_sakskode: false,
      visning: {} as Awaited<ReturnType<typeof hentKjernesakMedMerking>>['visning'],
      journal: rader.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      // Brevkontrollen lager teksten med demoens klokke, som sendingen, ikke nettleserens (U-5 i BF-46).
      merking: merking(),
    };
  };

  /** Svaret på hver kommando som er lagret, som kvitteringen i basen. */
  const kvitteringene = new Map<string, Awaited<ReturnType<typeof sendKommando>>>();
  const send: typeof sendKommando = async (_sak, forventet, kommandoId, kommando) => {
    const kvittering = kvitteringene.get(kommandoId);
    if (kvittering) return kvittering;
    const naa = rader.at(-1)?.versjon ?? 0;
    if (naa !== forventet)
      throw new ApiError(409, 'Saken er endret siden den ble lastet.', {
        error: 'VERSJONSKONFLIKT',
      });
    const { aktor_id, aktor_team_id } = forloep.aktoerer[demosak.part];
    const endringsordren = bestridtEndringsordre(rader)
      ? await lesEndringsordrenSakenBestrider(sakId, rader, lesSak)
      : undefined;
    const utfall = vurder(
      kommando,
      {
        sakId,
        aktoerId: aktor_id,
        part: demosak.part,
        teamId: aktor_team_id,
        tidspunkt: () => new Date((klokke += 60_000)),
        nyId,
        ...merkingen(demosak.part),
        endringsordren,
      },
      rader,
      KJERNE,
      mellomlager
    );
    if (!utfall.godtatt)
      // Samme form som regelavvisningen fra TS-serveren (`server/app.ts`).
      throw new ApiError(400, utfall.avvisning.melding, {
        success: false,
        error: utfall.feil,
        rule: utfall.avvisning.regel,
        message: utfall.avvisning.melding,
      });
    utfall.hendelser.forEach((h, i) => rader.push({ ...h, versjon: naa + i + 1 }));
    const svar = {
      event_id: utfall.hendelser.at(-1)!.event_id,
      leveringsoppdrag: '',
      versjon: rader.at(-1)!.versjon,
    };
    kvitteringene.set(kommandoId, svar);
    return svar;
  };

  /**
   * Saken og påberopelsen i én handling (KT-U11), som grensen `SendNySak` i Varden: saken
   * skrives bare når kjernen godtar begge, så en avvisning etterlater ingen sak. Kroppen er
   * den `sendNySak` sender, prøvd med serverens kontroll (#1526 punkt 3).
   */
  const opprett = async (nySak: NySakTilServeren) => {
    if (rader.length || nySak.sakId !== sakId)
      throw new ApiError(409, 'Saken er alt opprettet.', { error: 'VERSJONSKONFLIKT' });
    const kropp = nySakKropp(nySak, DEMOKOMMANDO);
    const feil = feilINySak(kropp);
    if (feil)
      // Samme form som `ugyldig` i `server/inngang.ts`.
      throw new ApiError(400, feil, {
        success: false,
        error: 'UGYLDIG_FORESPOERSEL',
        message: feil,
      });
    const opprettet = opprettelse({ type: 'opprett_sak', sakstittel: kropp.tittel }, demosak.part);
    if (!opprettet.godtatt)
      throw new ApiError(400, opprettet.avvisning.melding, {
        success: false,
        error: opprettet.feil,
        rule: opprettet.avvisning.regel,
        message: opprettet.avvisning.melding,
      });
    const { aktor_id, aktor_team_id } = forloep.aktoerer[demosak.part];
    rader.push({
      event_id: nyId(),
      sak_id: sakId,
      event_type: 'sak_opprettet',
      versjon: 1,
      tidsstempel: new Date((klokke += 60_000)).toISOString(),
      aktor_id,
      aktor_rolle: demosak.part,
      aktor_team_id,
      refererer_til_event_id: null,
      format: opprettet.format,
      data: opprettet.data,
    });
    try {
      const krav = { ...kropp.paaberopelse, ...brevfeltINySak(kropp) };
      const sendt = (kommando: Record<string, unknown>) =>
        send(sakId, rader.length, crypto.randomUUID(), kommando, DEMOPROSJEKT);
      if (kropp.varsel) await sendt(dokumentetINySak(kropp.varsel));
      await sendt(kropp.varsel ? medVarseletI(krav, rader.at(-1)!) : krav);
    } catch (e) {
      rader.length = 0;
      throw e;
    }
    return { sakId };
  };

  /** Grensen for vedleggene til den nye saken, som `lastOppVedleggForNySak`. Ingenting sendes. */
  const vedleggForNySak = {
    async lastOpp(fil: File): Promise<Kjernevedlegg> {
      const sum = await crypto.subtle.digest('SHA-256', await fil.arrayBuffer());
      const vedlegg = {
        vedlegg_id: crypto.randomUUID(),
        filnavn: fil.name,
        innhold_sha256: [...new Uint8Array(sum)]
          .map((b) => b.toString(16).padStart(2, '0'))
          .join(''),
        stoerrelse: fil.size,
      };
      const { vedlegg_id, filnavn, innhold_sha256 } = vedlegg;
      mellomlager.set(vedlegg_id, { vedlegg_id, filnavn, innhold_sha256 });
      return vedlegg;
    },
    async slett(vedleggId: string) {
      mellomlager.delete(vedleggId);
      return { success: true as const };
    },
  };

  // Vedlegget i saken legges i det samme mellomlageret i minnet, så et dokument fra kravskjemaet
  // kan legges ved (VS-U53, BF-14). Ingenting sendes.
  const lastOppVedlegg: typeof lastOppKjernevedlegg = (_sakId, fil) => vedleggForNySak.lastOpp(fil);
  const slettVedlegg: typeof slettKjernevedlegg = (_sakId, vedleggId) =>
    vedleggForNySak.slett(vedleggId);

  const demosak = {
    sakId,
    forloep,
    punkt,
    /** Versjonen saken har ved kontrollpunktet, som kan være en annen sak enn forløpets egen. */
    versjonVedPunktet: saken.versjon,
    oppslag,
    lesSak,
    /** Siden brukeren handler som. Visningen lages på nytt når den byttes. */
    part,
    hent,
    send,
    opprett,
    vedleggForNySak,
    lastOppVedlegg,
    slettVedlegg,
    /** Journalen slik kjernen har skrevet den, med demoaktørene. */
    journal: (): Journalrad[] => structuredClone(rader),
    /** Klokka i demoen, også før saken finnes (G-11 i BF-46). */
    klokke: (): string => new Date(klokke).toISOString(),
  };
  return demosak;
}

export type Demosak = ReturnType<typeof lagDemosak>;
