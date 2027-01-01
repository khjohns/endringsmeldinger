/**
 * Et dokument en part har lagt til, endrer ikke utfallet, brevene eller beløpene (OV-U150 punkt 1), og det
 * har alltid en fil (OV-U153). Resultat 1, 2, 3 og 6 i #3552.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { dokumenterI, lesJournal, registrertDato } from '../format/leser.ts';
import { vurder } from '../kommandoer/skriving.ts';
import {
  SPOR,
  VARSELSPOR,
  type Dokument,
  type Domenehendelse,
  type HenvisningTilHendelse,
  type Journalrad,
  type LagtTil,
  type Part,
  type Utfallshendelse,
  type Varselhjemmel,
} from '../typer.ts';
import type { Kommando, Punktutkast } from '../kommandoer/kommando.ts';
import type { Utledning } from '../utledning/typer.ts';
import { avsluttetAvTe } from '../utledning/predikater.ts';
import { utledBrevene } from '../utledning/utled.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { KJERNE } from '../versjon.ts';
import { minnebane, type Bane } from './bane.ts';
import { SOM_BREV } from './brevet.ts';
import { sakskodeFra } from './brukerforloep.ts';
import {
  type Data,
  INNLEGGET,
  laast,
  PAABEROPELSE,
  sak,
  svar,
  tilbud,
  utenFelt,
  vederlagssvar,
} from './brevsak.ts';
import { kjoer, Kjoering, MAALMODELL, type Forloep } from './kjoerer.ts';
import { mellomlager, type Handling } from './klient.ts';
import { fasteIder } from './testmiljoe.ts';

const ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;
const HJEMLER = Object.keys(VARSELSPOR) as Varselhjemmel[];

/** Et dokument med innholdet, slik skjemaet sender det. */
const dokument = (
  innhold: Punktutkast[],
  sendt = '2026-10-01',
  rest: Data = {}
): Extract<Kommando, { type: 'registrert_brev' }> => ({
  type: 'registrert_brev',
  innhold,
  sendt,
  ...SOM_BREV,
  dokumentasjon: [randomUUID()],
  ...rest,
});

/** Alt en part kan ha sagt i et dokument, i alle sporene. Et svar og en godtakelse viser til brevet `paa`. */
function altPartenKanSi(part: Part, paa: HenvisningTilHendelse | undefined): Punktutkast[] {
  const svarer = paa ? { svarer_paa: paa } : {};
  const iSporene = (art: Punktutkast['art'], rest: Partial<Punktutkast> = {}): Punktutkast[] =>
    SPOR.map((spor) => ({ avsender: part, art, spor, ...rest }));
  return part === 'TE'
    ? [
        ...HJEMLER.map(
          (hjemmel): Punktutkast => ({
            avsender: 'TE',
            art: 'varsel',
            spor: VARSELSPOR[hjemmel],
            hjemmel,
          })
        ),
        ...iSporene('krav'),
        ...iSporene('godtakelse', svarer),
        ...iSporene('trekk'),
      ]
    : [
        ...iSporene('svar', svarer),
        { avsender: 'BH', art: 'foresporsel', spor: 'frist' },
        { avsender: 'BH', art: 'annet' },
      ];
}

/** Saken uten versjonene, som følger antallet rader og ikke det partene har sagt. */
const utenVersjonene = (verdi: unknown): unknown =>
  JSON.parse(JSON.stringify(verdi, (felt, v: unknown) => (felt === 'versjon' ? undefined : v)));

/** Utfallet: alt utledningen har, unntatt radene og dokumentene. */
const utfallet = (u: Utledning) =>
  utenVersjonene(['journal', 'dokumentene', 'sammeKorrespondanse'].reduce(utenFelt, { ...u }));

/**
 * Banen der hver part legger til et dokument før det første brevet og etter hver rad. Dokumentene har egne
 * ID-er og tidspunktet til raden før, så brevene får de samme ID-ene og datoene som uten dem.
 */
function medDokumenter(bane: Bane, nyId: () => string): Bane & { lagtTil: Set<string> } {
  const lagtTil = new Set<string>();
  const leggTil = async () => {
    for (const part of ['TE', 'BH'] as const) {
      const journal = await bane.journal();
      const siste = journal.at(-1)!;
      const brev = [...dokumenterI(utledJournal(journal, KJERNE).journal)].at(-1);
      const kommando = dokument(
        altPartenKanSi(part, brev && { hendelse: brev.id, dato: registrertDato(brev) }),
        part === 'TE' ? '2026-08-01' : siste.tidsstempel.slice(0, 10)
      );
      const u = vurder(
        kommando,
        {
          sakId: bane.sakId,
          aktoerId: part.toLowerCase(),
          part,
          teamId: null,
          sakskode: bane.sakskode ?? { kode: 'koe', loepenummer: 17 },
          kontraktsforkortelse: 'K201',
          kontraktsfrister: [],
          endringsordren: undefined,
          tidspunkt: () => new Date(siste.tidsstempel),
          nyId,
        },
        journal,
        KJERNE,
        mellomlager(kommando)
      );
      if (!u.godtatt) expect.fail(`Dokumentet ble avvist: ${JSON.stringify(u.avvisning)}`);
      for (const rad of u.hendelser) lagtTil.add(rad.event_id);
      await bane.skriv(u.hendelser, siste.versjon);
    }
  };
  let startet: Promise<void> | null = null;
  return {
    ...bane,
    lagtTil,
    async journal() {
      await (startet ??= leggTil());
      return bane.journal();
    },
    async skriv(hendelser, forventet) {
      await bane.skriv(hendelser, forventet);
      await leggTil();
    },
  };
}

/** Brevene og utfallet i hver sak i forløpet, uten dokumentene testen la til. */
async function kjoert(f: Forloep, medDokument: boolean) {
  const nyId = fasteIder(f.id);
  const egneIder = fasteIder(`${f.id} dokumentene`);
  const lagtTil: Set<string>[] = [];
  const med = (bane: Bane, eo = false): Bane => {
    if (!medDokument || eo) return bane;
    const b = medDokumenter(bane, egneIder);
    lagtTil.push(b.lagtTil);
    return b;
  };
  const saker = (f.saker ?? []).map(({ kode, tittel }) => {
    const sakskode = sakskodeFra(kode);
    const eo = sakskode.kode === 'eo';
    return med(minnebane({ nyId, sakstittel: tittel, sakskode, tom: eo }), eo);
  });
  // Dokumentet har et varsel etter punkt 32.2. Velg fortsatt påberopelsen selv (#3631, VS-U146 punkt 9).
  const k = await kjoer(f, med(minnebane({ nyId })), {
    valg: { nyId, velgPaaberopelsenVedVarslingsplikt: medDokument },
    saker,
    kontroller: false,
  });
  const iTesten = (r: Journalrad) => lagtTil.some((s) => s.has(r.event_id));
  const ut: Record<string, unknown> = {};
  for (const [kode, bane] of k.saker) {
    const journal = await bane.journal();
    // Hvert brev, hver rad ellers og opprettelsen har dokumentene rett etter seg.
    if (medDokument && (bane.sakskode?.kode ?? 'koe') === 'koe')
      expect(
        journal.every((r, i) => iTesten(r) || (journal[i + 1] && iTesten(journal[i + 1])))
      ).toBe(true);
    ut[kode] = {
      radene: utenVersjonene(journal.filter((r) => !iTesten(r))),
      utfallet: utfallet(utledJournal(journal, KJERNE)),
    };
  }
  return ut;
}

describe('Et dokument mellom hver hendelse endrer ikke utfallet, brevene eller beløpene (OV-U150 punkt 1)', () => {
  it('med varsel i dokumentet krever første påberopelse et valg (#3631, VS-U146 punkt 9)', async () => {
    const bane = medDokumenter(minnebane(), fasteIder('varsel i dokumentet'));
    const k = new Kjoering(bane, KJERNE, { velgPaaberopelsenVedVarslingsplikt: true });
    const steg = { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring' };
    const utenValg = await k.prov(steg, (kommando) => {
      delete kommando.varsler;
    });
    expect(utenValg).toMatchObject({
      godtatt: false,
      avvisning: { regel: 'VARSELVALGET_MANGLER' },
    });
    expect(await k.send(steg)).toMatchObject({ godtatt: true });
    expect(k.skrevet).toHaveLength(1);
  });

  const forloepene = MAALMODELL.forlop.filter(
    (f) => !f.steg.some((h) => h.handling === 'regelendring' || h.handling === 'rad')
  );
  it.each(forloepene.map((f) => [f.id, f] as const))('%s', async (_, f) => {
    const [uten, med] = [await kjoert(f, false), await kjoert(f, true)];
    expect(med).toEqual(uten);
  });
});

describe('Et dokument når ikke utledningen av utfallet (OV-U150 punkt 1)', () => {
  // Typesjekken av kjernen er rød når en av linjene under ikke lenger er en typefeil.
  const iDokumentet = null as unknown as Extract<Domenehendelse, { art: 'lagt_til' }>;
  const iBrevet = null as unknown as Extract<Domenehendelse, { art: 'dokument' }>;

  it('typen avviser dokumentet og tar imot brevet', () => {
    const brevene: Parameters<typeof utledBrevene>[0] = [iBrevet];
    // @ts-expect-error et dokument er ikke en hendelse utfallet utledes av
    const dokumentene: Parameters<typeof utledBrevene>[0] = [iDokumentet];
    // @ts-expect-error heller ikke når dokumentet ikke hører til saken (OV-U18)
    const hendelse: Utfallshendelse = null as unknown as Extract<
      Domenehendelse,
      { art: 'ikke_i_saken' }
    >;
    // @ts-expect-error innholdet i dokumentet er ikke et brev
    const somBrev: Dokument = null as unknown as LagtTil;
    expect([brevene, dokumentene, hendelse, somBrev]).toHaveLength(4);
  });
});

describe('Et dokument har alltid en fil (OV-U153)', () => {
  const varselet = dokument([{ avsender: 'TE', art: 'varsel', spor: 'frist', hjemmel: '33.4' }]);

  it('kommandoen avviser dokumentet uten fil og godtar det samme med fil', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    expect(s.avvist('TE', { ...varselet, dokumentasjon: [] })).toBe('UGYLDIG_FORM');
    expect(s.avvist('TE', utenFelt(varselet, 'dokumentasjon'))).toBe('UGYLDIG_FORM');
    expect(s.avvist('TE', varselet)).toBeNull();
  });

  it('leseren forstår ikke saken når dokumentet mangler filen, og forstår den med fil', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const rad = s.send('TE', varselet);
    const data = utenFelt(rad.data, 'dokumentasjon');
    const med = (nye: Data) => [...s.journal.slice(0, -1), { ...rad, data: nye }];
    expect(utledJournal(med({ ...data, dokumentasjon: [] }), KJERNE).forstaatt).toBe(false);
    expect(utledJournal(med(data), KJERNE).forstaatt).toBe(false);
    expect(utledJournal(med(rad.data), KJERNE).forstaatt).toBe(true);
    expect(lesJournal(med(rad.data), KJERNE.leserformat).at(-1)?.art).toBe('lagt_til');
  });
});

describe('Punktene i et dokument (OV-U150 punkt 2 og 3)', () => {
  const krav = dokument([{ avsender: 'TE', art: 'krav', spor: 'frist' }]);

  it('det dokumentet svarer på, må stå i saken med datoen', () => {
    const s = sak();
    const brevet = s.send('TE', PAABEROPELSE).event_id;
    const lagtTil = s.send('TE', krav).event_id;
    const svaret = (hendelse: string, dato: string) =>
      dokument([{ avsender: 'BH', art: 'svar', spor: 'forhold', svarer_paa: { hendelse, dato } }]);
    const sendt = registrertDato([...dokumenterI(lesJournal(s.journal, KJERNE.format))][0]);
    expect(s.avvist('BH', svaret(brevet, sendt))).toBeNull();
    expect(s.avvist('BH', svaret(brevet, '2026-01-01'))).toBe('INGEN_BREV');
    expect(s.avvist('BH', svaret(lagtTil, krav.sendt))).toBeNull();
    expect(s.avvist('BH', svaret(lagtTil, '2026-01-01'))).toBe('INGEN_BREV');
    expect(s.avvist('BH', svaret(randomUUID(), krav.sendt))).toBe('INGEN_BREV');
  });

  it('et punkt i en retting må være et punkt i dokumentet som rettes', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const rettes = s.send('TE', krav).event_id;
    const { id } = s.u().dokumentene[0].innhold[0];
    const rettingen = (punkt: string) =>
      dokument([{ ...krav.innhold[0], id: punkt }], krav.sendt, { retter: rettes });
    expect(s.avvist('TE', rettingen(id))).toBeNull();
    expect(s.avvist('TE', rettingen(randomUUID()))).toBe('UKJENT_PUNKT');
  });
});

describe('Et brev kan vise til et dokument (OV-U150 punkt 3 og 6)', () => {
  const eposten = utenFelt(
    dokument([{ avsender: 'BH', art: 'svar', spor: 'forhold' }], '2026-10-02', {
      korrespondansetype: 'e_post',
    }),
    'sendemaate'
  );

  it('svaret på vederlaget avviser henvisningen selv om e-posten er lagt til (GR-U47)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    const korrespondanse = s.send('BH', eposten).event_id;
    const brev = {
      type: 'brev',
      svar: [vederlagssvar(s, { P1: { aksepterer: true, vurdering: 'godkjent' } })],
    };
    expect(
      s.avvisning('BH', { ...brev, svart_utenfor_loesningen: { korrespondanse } })
    ).toMatchObject({
      regel: 'UGYLDIG_FORM',
      melding: expect.stringContaining('$.svart_utenfor_loesningen: ukjent felt'),
    });
    const rad = s.send('BH', brev);
    expect(laast(rad)[0]).toBe(
      '1 Forholdet\n\nByggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.'
    );
    expect(s.u().spor.forhold.gjeldendeSvar).toBeNull();
  });

  it('innlegget fra totalentreprenøren viser til byggherrens e-post', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const lagtTil = s.send('BH', eposten);
    expect(lagtTil.tidsstempel.slice(0, 10)).toBe('2026-10-03');
    const rad = s.send('TE', { ...INNLEGGET, gjelder: lagtTil.event_id });
    expect(laast(rad).join('\n')).toContain('byggherrens e-post av 2. oktober 2026');
  });

  it('innlegget omtaler et notat fra byggherren som et dokument (LV-U42)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const notat = s.send('BH', { ...eposten, korrespondansetype: 'notat' });
    const rad = s.send('TE', { ...INNLEGGET, gjelder: notat.event_id });
    expect(laast(rad).join('\n')).toContain('byggherrens dokument av 2. oktober 2026');
  });
});

/** Feilene der utfallet fulgte av rekkefølgen brevene ble lagt til i (#3481, #3490 og #3492). */
describe('Dokumentene kan legges til i hvilken som helst rekkefølge', () => {
  const paaberopelsen: Handling = {
    handling: 'krav',
    spor: 'forhold',
    underkategori: 'irregulaer_endring',
    navn: 'K-g',
  };
  const fristkravet = (dager: number, rest: Data = {}): Handling => ({
    handling: 'krav',
    spor: 'frist',
    dager,
    navn: `K-${dager}`,
    ...rest,
  });
  const fristsvaret = (navn: string, iTide: boolean, dager: number, rest: Data = {}): Handling => ({
    handling: 'brev',
    svar: [
      {
        spor: 'frist',
        navn,
        varsel_i_tide: iTide,
        spesifisering_i_tide: true,
        hindring: true,
        dager,
      },
    ],
    ...rest,
  });
  const vederlagssvaret = (navn: string, belop: number, rest: Data = {}): Handling => ({
    handling: 'brev',
    svar: [{ spor: 'vederlag', navn, vurdering: 'delvis', godkjent_belop: belop }],
    ...rest,
  });
  const svaretPaaForholdet = (navn: string, resultat: string, rest: Data = {}): Handling => ({
    handling: 'brev',
    svar: [{ spor: 'forhold', navn, resultat, varslet_i_tide: true }],
    ...rest,
  });

  const rekkefoelgene = <T>(liste: readonly T[]): T[][] =>
    liste.length < 2
      ? [[...liste]]
      : liste.flatMap((x, i) =>
          rekkefoelgene(liste.filter((_, j) => j !== i)).map((r) => [x, ...r])
        );

  /** Saken etter stegene, der hvert steg må godtas. ID-ene er nummerert etter rekkefølgen i brevene. */
  async function saken(steg: Handling[]) {
    const nyId = fasteIder('rekkefølgen');
    const k = await kjoer(
      { id: 'rekkefølgen', rader: [], start: null, steg, kontroller: [] },
      minnebane({ nyId }),
      { valg: { nyId } }
    );
    const u = await k.utledning();
    const nummer = new Map<string, string>();
    for (const r of (await k.bane.journal()).filter((x) => x.event_type !== 'dokument_lagt_til'))
      for (const [id] of JSON.stringify(r).matchAll(new RegExp(ID, 'g')))
        if (!nummer.has(id)) nummer.set(id, `id ${nummer.size + 1}`);
    const utenIder = JSON.stringify(utfallet(u)).replace(
      new RegExp(ID, 'g'),
      (id) => nummer.get(id) ?? `ID-en ${id} er fra et dokument`
    );
    return { u, id: (navn: string) => k.navn.id(navn), utfall: JSON.parse(utenIder) as unknown };
  }

  /**
   * Saken med bare brevene, etter at den er prøvd med dokumentene lagt til samlet på hvert sted, i hver
   * rekkefølge. Hvert dokument må godtas og stå i saken, og utfallet må være det samme.
   */
  async function uansettRekkefoelgen(brevene: Handling[], dokumentene: Handling[]) {
    const bare = await saken(brevene);
    for (const rekke of rekkefoelgene(dokumentene))
      for (let sted = 1; sted <= brevene.length; sted++) {
        const med = await saken([...brevene.slice(0, sted), ...rekke, ...brevene.slice(sted)]);
        expect(med.utfall, `lagt til etter brev ${sted}`).toEqual(bare.utfall);
        expect(med.u.dokumentene.map((d) => d.sendt)).toEqual(rekke.map((d) => d.sendt));
      }
    return bare;
  }

  it('et nytt svar på en kravversjon som senere er erstattet, kan legges til (#3481 tilfelle 1)', async () => {
    const { u, id } = await uansettRekkefoelgen(
      [
        paaberopelsen,
        { handling: 'krav', spor: 'vederlag', belop: 125000, navn: 'K-1' },
        vederlagssvaret('S-1', 60000),
        { handling: 'krav', spor: 'vederlag', belop: 140000, navn: 'K-2' },
      ],
      [vederlagssvaret('S-2', 90000, { sendt: '2026-09-18', korrespondansetype: 'e_post' })]
    );
    expect(u.spor.vederlag.gjeldendeKrav?.id).toBe(id('K-2'));
    expect(u.spor.vederlag.gjeldendeSvar).toBeNull();
  });

  it('en godtakelse av et svar på et krav som senere falt bort, kan legges til (#3481 tilfelle 2)', async () => {
    const { u } = await uansettRekkefoelgen(
      [
        paaberopelsen,
        { handling: 'krav', spor: 'vederlag', belop: 100000, navn: 'K-v' },
        vederlagssvaret('S-v', 60000),
        svaretPaaForholdet('S-g', 'avslaatt'),
        { handling: 'aksept', spor: 'forhold' },
      ],
      [{ handling: 'aksept', spor: 'vederlag', sendt: '2026-09-18' }]
    );
    expect(avsluttetAvTe(u)).toBe(true);
    expect(u.spor.vederlag.gjeldendeKrav).toBeNull();
    expect(u.bortfalt.vederlag.krav).toHaveLength(1);
    expect(u.bortfalt.vederlag.enighet).toBeNull();
  });

  it('innsigelsen i et eldre svar avvises ikke, og står i dokumentet (#3490, den ene veien)', async () => {
    const eldre = fristsvaret('S-30', false, 0, { sendt: '2026-09-05', navn: 'E-posten' });
    const brevene = [paaberopelsen, fristkravet(40), fristsvaret('S-40', true, 40)];
    const { u } = await uansettRekkefoelgen(brevene, [
      fristkravet(30, { sendt: '2026-09-03' }),
      eldre,
    ]);
    // VS-U146 punkt 12 og 13: brevet godkjenner kravet uten innsigelsen, og bare det gir utfallet.
    expect(u.spor.frist.enighet).not.toBeNull();
    const etter = await saken([...brevene, eldre]);
    expect(
      etter.u.dokumentene.map((d) =>
        d.innhold.map(({ avsender, art, spor }) => [avsender, art, spor])
      )
    ).toEqual([[['BH', 'svar', 'frist']]]);
  });

  it('en innsigelse som er gitt opp i dokumentene, blir ikke stående (#3490, den andre veien)', async () => {
    const { u } = await uansettRekkefoelgen(
      [paaberopelsen, fristkravet(108)],
      [
        fristkravet(103, { sendt: '2026-09-03' }),
        fristsvaret('S-1', false, 0, { sendt: '2026-09-04' }),
        fristsvaret('S-2', true, 0, { sendt: '2026-09-05' }),
      ]
    );
    expect(u.spor.frist.svar).toEqual([]);
    expect(u.spor.frist.gjeldendeSvar).toBeNull();
  });

  it('et ja til forholdet i et dokument endrer ikke et avslag som er godtatt (#3492 tilfelle 1)', async () => {
    const brevene = [
      paaberopelsen,
      fristkravet(20),
      svaretPaaForholdet('S-nei', 'avslaatt'),
      { handling: 'aksept', spor: 'forhold' },
    ];
    const { u } = await uansettRekkefoelgen(brevene, [
      svaretPaaForholdet('S-ja', 'godkjent', { sendt: '2026-09-06' }),
    ]);
    expect(avsluttetAvTe(u)).toBe(true);
    expect(u.spor.frist.gjeldendeKrav).toBeNull();
    // Det samme svaret i et brev endrer utfallet.
    const medBrev = await saken([
      ...brevene.slice(0, 3),
      {
        handling: 'revisjon',
        spor: 'forhold',
        navn: 'S-ja',
        resultat: 'godkjent',
        varslet_i_tide: true,
      },
    ]);
    expect(medBrev.u.forholdAvvist).toBe(false);
    expect(medBrev.u.spor.frist.gjeldendeKrav?.id).toBe(medBrev.id('K-20'));
  });

  it('en innsigelse i et dokument, frafalt eller ikke, endrer ikke enigheten i brevene (#3492 tilfelle 2 og 3)', async () => {
    const brevene = [paaberopelsen, fristkravet(20), fristsvaret('S-20', true, 20)];
    const forSent = fristsvaret('S-1', false, 0, { sendt: '2026-09-04' });
    const iTide = fristsvaret('S-2', true, 0, { sendt: '2026-09-05' });
    for (const dokumentene of [[forSent, iTide], [forSent]]) {
      const { u, id } = await uansettRekkefoelgen(brevene, dokumentene);
      expect(u.spor.frist.enighet?.grunnlag.svar).toBe(id('S-20'));
    }
    // Den samme innsigelsen i et brev gir ingen enighet.
    const medBrev = await saken([paaberopelsen, fristkravet(20), fristsvaret('S-1', false, 20)]);
    expect(medBrev.u.spor.frist.enighet).toBeNull();
  });
});

describe('et dokument påberopelsen viser til (OV-U150 punkt 1 og 2, VS-U146 punkt 10)', () => {
  const varselpunktet: Punktutkast = {
    avsender: 'TE',
    art: 'varsel',
    spor: 'forhold',
    hjemmel: '32.2',
  };

  /** Et forløp der påberopelsen bygger på et varsel i et dokument. `etter` kjøres etter hvert brev. */
  function forloepet(etter: (s: ReturnType<typeof sak>, dokumentet: string) => void) {
    const s = sak();
    const rad = s.send('TE', dokument([varselpunktet], '2026-09-20'), true);
    const [punktet] = rad.data.innhold as { varsel_id: string }[];
    const varselet = { dokument: rad.event_id, varsel: punktet!.varsel_id, dato: '2026-09-20' };
    const utfallene: unknown[] = [];
    const brevene: string[][] = [];
    const send = (part: Part, kommando: Data) => {
      brevene.push(laast(s.send(part, kommando)));
      etter(s, varselet.dokument);
      const u = s.u();
      expect(u.begrensninger).toEqual([]);
      const alene = utledBrevene(
        lesJournal(s.journal, KJERNE.leserformat).filter(
          (h): h is Utfallshendelse => h.art !== 'lagt_til' && h.art !== 'ikke_i_saken'
        ),
        KJERNE.regler
      );
      expect(utfallet(alene)).toEqual(utfallet(u));
      const { forhold } = u.spor;
      utfallene.push({
        varsler: forhold.gjeldendeKrav?.varsler?.map((v) => v.henvisning.dato),
        innsigelsen: forhold.gjeldendeSvar?.standpunkter.map((p) =>
          p.art === 'rettidighet' ? [p.iTide, p.gjelder === varselet.varsel] : p.art
        ),
        avklart: [u.forholdAvklart, u.preklusjonGodtatt, u.frafalt, avsluttetAvTe(u)],
      });
    };
    const svaret = (resultat: string, iTide: boolean) =>
      svar('forhold', s.krav('forhold'), { resultat, grunnlag_varslet_i_tide: iTide });
    send('TE', { ...PAABEROPELSE, varsler: [varselet] });
    send('BH', { type: 'brev', svar: [svaret('avslaatt', false)] });
    send('TE', { ...PAABEROPELSE, varsler: [{ varsel: varselet.varsel }] });
    send('BH', { type: 'brev', svar: [svaret('avslaatt', false)] });
    send('TE', {
      type: 'aksept',
      spor: 'forhold',
      svar: s.u().spor.forhold.gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });
    return { utfallene, brevene };
  }

  const uendret = () => forloepet(() => {});

  it('gir innsigelsen mot varselet i dokumentet i hvert svar', () => {
    expect(uendret().utfallene).toMatchObject([
      { varsler: ['2026-09-20'] },
      { innsigelsen: [[false, true], 'forhold'] },
      { varsler: ['2026-09-20'] },
      { innsigelsen: [[false, true], 'forhold'] },
      // Det godtatte avslaget avslutter saken (VS-U146 punkt 20).
      { avklart: [false, true, false, true] },
    ]);
  });

  it.each([1, 2, 3, 4, 5])('endrer ikke utfallet når det rettes etter brev nr. %i', (nr) => {
    let sendt = 0;
    const rettet = forloepet((s, retter) => {
      if (++sendt === nr) s.send('TE', dokument([varselpunktet], '2026-09-28', { retter }), true);
    });
    expect(rettet).toEqual(uendret());
  });

  it.each([1, 2, 3, 4, 5])(
    'endrer ikke utfallet når det ikke hører til saken etter brev nr. %i',
    (nr) => {
      let sendt = 0;
      const rettet = forloepet((s, retter) => {
        if (++sendt === nr) s.send('TE', { type: 'ikke_i_saken', retter }, true);
      });
      expect(rettet).toEqual(uendret());
    }
  );
});

describe('et dokument kan legges til i en sak som ikke er forstått (OV-U150 punkt 1–3)', () => {
  it('og svare på et krav i et brev i saken, men ikke på et krav som ikke står i brevet', () => {
    const s = sak();
    const brevet = s.send('TE', PAABEROPELSE);
    const [krav] = brevet.data.krav as { id: string }[];
    const svaretPaa = (element: string) =>
      s.avvist('BH', {
        ...dokument([
          {
            avsender: 'BH',
            art: 'svar',
            spor: 'forhold',
            svarer_paa: {
              hendelse: brevet.event_id,
              element,
              dato: brevet.tidsstempel.slice(0, 10),
            },
          },
        ]),
      });
    expect(svaretPaa(krav!.id), 'saken er forstått').toBeNull();
    const siste = s.journal.at(-1)!;
    s.journal.push({
      ...siste,
      event_id: randomUUID(),
      event_type: 'ukjent_hendelse',
      versjon: siste.versjon + 1,
    });
    expect(s.u().forstaatt, 'forutsetning').toBe(false);
    expect(svaretPaa(krav!.id)).toBeNull();
    expect(svaretPaa(randomUUID())).toBe('INGEN_BREV');
  });
});
