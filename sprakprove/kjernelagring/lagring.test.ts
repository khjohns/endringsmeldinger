/**
 * Forløp A–E fra kjernen mot testbasen i SQL Server (#304, #308, #273, #932): hver
 * kommando lagres i `koe.hendelse` med testskriveren i `bane.ts`, og journalen
 * leses med serverens `lesJournal` før hver utledning. Prøvene 7.1–7.3 i
 * designnotatet for #273 mot basen. Krever `KOE_SQLSERVER_TILKOBLING`.
 */

import { FRISTVARSLER, proevFristvarselet } from '../../kjerne/tester/fristvarsel334.ts';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { partensTekster } from '../../kjerne/format/blanketten.ts';
import { laastTekst, utledJournal } from '../../kjerne/kommandoer/skriving.ts';
import type { Avsnitt, Journalrad } from '../../kjerne/typer.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { kravposterI } from '../../kjerne/spor/vederlag/format.ts';
import { bygg } from '../../kjerne/tester/baner.ts';
import { minnebane } from '../../kjerne/tester/bane.ts';
import { sakskodeFra } from '../../kjerne/tester/brukerforloep.ts';
import { avvikFraFormatet, utenAvsnitt } from '../../kjerne/tester/formatprove.ts';
import { Kjoering, kjoer, MAALMODELL } from '../../kjerne/tester/kjoerer.ts';
import { Versjonskonflikt } from '../../server/lager.ts';
import type { Foresp } from '../../server/tester/sqlserver_migrert.ts';
import { lagOppsett, rydd, type Oppsett } from '../../server/tester/testbase.ts';
import {
  basebane,
  GRENSER,
  journalen,
  nySak,
  skrivRader,
  somEier,
  SQLSERVER_TILKOBLING,
} from './bane.ts';

vi.setConfig(GRENSER);

describe.skipIf(!SQLSERVER_TILKOBLING)('forløp A–E gjennom testbasen', () => {
  let o: Oppsett;
  beforeAll(async () => {
    o = await lagOppsett();
  });
  afterAll(async () => {
    if (o) await rydd(o);
  });

  // Et forløp med flere saker kjøres bare i minnet (#3057, #3175).
  const enSak = MAALMODELL.forlop.filter((f) => !f.saker?.length);
  it.each(FRISTVARSLER)('33.4 – $navn', async (tilfelle) => {
    await proevFristvarselet(await basebane(o, '2026-09-17T07:00:00Z'), tilfelle);
  });

  it.each(enSak.map((f) => [f.id, f] as const))('%s', async (_id, forloep) => {
    const bane = await basebane(o);
    const k = await kjoer(forloep, bane, {
      paastand: (holder, melding) => expect(holder, melding).toBe(true),
    });
    // 7.1.2: hver rad kjernen skrev, har formen i skriveformatet slik basen gir den tilbake.
    const skrevet = (await bane.journal()).filter((r) => k.skrevet.includes(r.event_id));
    expect(skrevet.flatMap(avvikFraFormatet)).toEqual([]);
    // LV-U3: hvert utsagn i et brev appen sendte, står i brevteksten.
    expect(skrevet.flatMap(utenAvsnitt)).toEqual([]);
  });

  // Kjøreren skriver endringsordren bare i minnet, så radene flyttes til en EO-sak i basen.
  it('en endringsordre uten KOE og en post uten krav lagres med tomme lister, og leses igjen (EO-U49, #3181)', async () => {
    const eo = minnebane({ sakskode: sakskodeFra('EO-14'), tom: true });
    const k = await kjoer(MAALMODELL.forlop.find((f) => f.id === 'F-3181-1')!, minnebane(), {
      saker: [eo],
    });
    const sakId = await nySak(o, 'endringsordre');
    const rader = (await eo.journal())
      .filter((r) => k.skrevet.includes(r.event_id))
      .map((r) => ({
        ...r,
        sak_id: sakId,
        aktor_id: r.aktor_rolle === 'TE' ? o.te.id : o.bh.id,
      }));
    await skrivRader(o, rader, 0);
    const lest = await journalen(o, sakId);
    expect(lest.map((r) => r.data)).toEqual(rader.map((r) => r.data));
    expect(lest.find((r) => r.data.utsagn)?.data.utsagn).toEqual([
      expect.objectContaining({ art: 'endringsordre', omfatter: [] }),
      expect.objectContaining({ art: 'post', gjelder: [] }),
    ]);
    expect(lest.flatMap(avvikFraFormatet)).toEqual([]);
    expect(utledJournal(lest, KJERNE).forstaatt).toBe(true);
  });

  /**
   * 7.3: brevet i forløp A, steg 2, med tre svar, avbrutt etter at raden er skrevet
   * og før COMMIT (invariant 3 i hovedplanen). Leveringsintensjonen og det frosne
   * dokumentgrunnlaget finnes ikke i TS-stien ennå; de hører til #310, og prøven
   * viser bare journalen og saksversjonen.
   */
  it.each([
    ['en krok som kaster', async () => Promise.reject(new Error('avbrutt før COMMIT'))],
    [
      'en avbrutt forbindelse',
      // En sesjon kan ikke avslutte seg selv, så eieren gjør det fra en annen forbindelse.
      async (r: Foresp) => {
        const { spid } = (await r().query<{ spid: number }>('SELECT @@SPID AS spid')).recordset[0];
        await o.datalag.base.pool.request().batch(`KILL ${Number(spid)}`);
      },
    ],
  ] as const)(
    'et brev med tre svar lagres samlet eller ikke: %s (7.3)',
    async (_hva, foerCommit) => {
      const [brev, ...foer] = [...MAALMODELL.prefikser.forlop_a_brev].reverse();
      const bane = await basebane(o);
      const k = await bygg(bane, foer.reverse());
      const journal = await bane.journal();
      const utfall = await k.prov(brev);
      if (!utfall.godtatt)
        throw new Error(`Forutsetning: brevet ble avvist: ${utfall.avvisning.regel}`);
      const [rad] = utfall.hendelser;
      if ((rad.data.svar as unknown[]).length !== 3)
        throw new Error('Forutsetning: brevet har tre svar');

      await expect(
        skrivRader(o, utfall.hendelser, journal.at(-1)!.versjon, { foerCommit })
      ).rejects.toThrow();
      expect(await bane.journal()).toEqual(journal);
      const lagret = await somEier(o, (r) =>
        r()
          .input('event_id', rad.event_id)
          .query('SELECT 1 FROM koe.hendelse WHERE event_id = @event_id')
      );
      expect(lagret.recordset).toHaveLength(0);

      // Samme kommando igjen gir ett dokument med tre svar, hvert med sitt beslutningsgrunnlag.
      expect((await k.send(brev))?.godtatt).toBe(true);
      const etter = await bane.journal();
      expect(etter).toHaveLength(journal.length + 1);
      const ny = etter.at(-1)!;
      expect(ny.versjon).toBe(journal.at(-1)!.versjon + 1);
      const svar = ny.data.svar as Record<string, unknown>[];
      expect(svar.map((s) => s.spor)).toEqual(['forhold', 'vederlag', 'frist']);
      const [forhold, ...kravsvar] = svar;
      expect(forhold).toMatchObject({
        regelversjon: KJERNE.regler.versjon,
        varslingsplikt: true,
        godkjenner: { resultat: 'avslaatt' },
      });
      const u = utledJournal(etter, KJERNE);
      expect(u.forstaatt).toBe(true);
      expect(kravsvar.map((s) => u.svar[s.id as string].svar.beslutningsgrunnlag)).toMatchObject([
        {
          regelversjon: KJERNE.regler.versjon,
          godkjenner_hele_kravet: false,
        },
        {
          regelversjon: KJERNE.regler.versjon,
          godkjenner_hele_kravet: true,
        },
      ]);
      const frist = u.svar[kravsvar[1].id as string];
      expect(frist.forholdssvaret).toBe(forhold.id);
      expect(u.spor.frist.subsidiaer).toEqual(['avslaatt']);
      expect(frist.svar.utregning.frister).toMatchObject([
        { resultat: 'godkjent', godkjent_dager: 20 },
      ]);
      const tekst = laastTekst(ny)!.join(' ').replace(/\s/g, ' ');
      expect(tekst).toContain('Sluttfristen 20 dager På vilkårene i del 1: 20 dager');
      expect(tekst).toContain(
        'punkt 33.1 Byggherren legger til grunn at forholdet har hindret fremdriften.'
      );
      expect(tekst).toContain('Godkjent fristforlengelse 20 dager');
      // MM-U79, OV-U155 og VS-U146 punkt 15.
      const vederlag = u.svar[kravsvar[0].id as string];
      const [post] = kravposterI(u.spor.vederlag.gjeldendeKrav!);
      expect(vederlag.svar.utregning).toMatchObject({
        poster: [
          { gjelder: post.id, ledd: [{ foererFram: [], foererIkkeFram: [], beloep: 60000 }] },
        ],
      });
      expect(vederlag.forholdssvaret).toBe(forhold.id);
      expect(u.spor.vederlag.subsidiaer).toEqual(['avslaatt']);
    }
  );

  it('varselet etter punkt 34.4, sendt og i et dokument, lagres og leses igjen, og kravposten viser til varselet den velger (OV-U150 punkt 1, VS-U48, VS-U52, VS-U55, VS-U87 punkt 23)', async () => {
    const bane = await basebane(o);
    const k = await bygg(bane, [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring' },
      { handling: 'varsel', spor: 'vederlag', hjemmel: '34.4', arbeid: 'Pumping', navn: 'V' },
      { handling: 'varsel', spor: 'vederlag', hjemmel: '34.4', sendt: '2026-09-10' },
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [{ oppgjoersform: 'regningsarbeid', varsel: 'V' }],
      },
    ]);
    const lest = await journalen(o, bane.sakId);
    const u = utledJournal(lest, KJERNE);
    expect(u.forstaatt).toBe(true);
    expect(u.spor.vederlag.kravpostvarsler.map((v) => v.hjemmel)).toEqual(['34.4']);
    expect(u.dokumentene.map((d) => d.innhold)).toMatchObject([
      [{ avsender: 'TE', art: 'varsel', hjemmel: '34.4' }],
    ]);
    const post = kravposterI(u.spor.vederlag.gjeldendeKrav!)[0];
    expect(post.varsler).toEqual([
      {
        id: k.navn.id('V#varsel'),
        hjemmel: '34.4',
        henvisning: { hendelse: k.navn.id('V'), dato: '2026-09-20' },
        gjelder: 'Pumping',
      },
    ]);
    const kravet = lest.at(-1)!.data as { brevtekst: { laast: string }[] };
    expect(kravet.brevtekst.map((a) => a.laast).join(' ')).toContain(
      'Regningsarbeid punkt\u00a034.4\tEtter regning'
    );
    expect(kravet.brevtekst.map((a) => a.laast).join(' ')).not.toContain('Kravet er varsel');
    // VS-U87 punkt 23: kravet viser til varselet TE valgte, sendt fra løsningen.
    expect(kravet.brevtekst.map((a) => a.laast).join(' ')).toContain(
      'Totalentreprenøren varslet i brev 2 av 20. september 2026 at arbeidet i P1 utføres som regningsarbeid (punkt\u00a034.4). Varselet gjelder «Pumping».'
    );
  });

  it('flere varsler i ett brev, hvert med arbeidet, lagres og leses igjen med ett punkt per varsel (VS-U87 punkt 27, beslutningsdelen, U-6 i BF-37)', async () => {
    const bane = await basebane(o);
    await bygg(bane, [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring' },
      {
        handling: 'varsel',
        spor: 'vederlag',
        varsler: [
          { hjemmel: '34.4', arbeid: 'Graving ved kum 4' },
          { hjemmel: '34.3.3', arbeid: 'Spunt' },
        ],
      },
    ]);
    const lest = await journalen(o, bane.sakId);
    expect(utledJournal(lest, KJERNE).forstaatt).toBe(true);
    const brevet = lest.at(-1)!.data as {
      utsagn: { hjemmel: string; arbeid: string }[];
      brevtekst: { punkt?: string; overskrift?: string }[];
    };
    expect(brevet.utsagn.map((x) => [x.hjemmel, x.arbeid])).toEqual([
      ['34.4', 'Graving ved kum 4'],
      ['34.3.3', 'Spunt'],
    ]);
    expect(brevet.brevtekst.map((a) => a.overskrift)).toEqual([
      '1 Forholdet',
      '2 Varsler',
      undefined,
    ]);
  });

  it('et brev motparten sendte, lagt til som dokument, lagres og leses igjen med avsenderen og parten som la det til (OV-U150, #2069)', async () => {
    const bane = await basebane(o);
    const k = await bygg(bane, [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring' },
    ]);
    const journal = await bane.journal();
    const utfall = await k.prov({
      handling: 'registrert_brev',
      part: 'TE',
      avsender: 'BH',
      sendt: '2026-09-10',
      beskrivelse: 'Brev fra byggherren om fremdriften',
    });
    if (!utfall.godtatt)
      throw new Error(`Forutsetning: brevet ble avvist: ${utfall.avvisning.regel}`);
    await skrivRader(o, utfall.hendelser, journal.at(-1)!.versjon);
    const lest = await journalen(o, bane.sakId);
    const raden = lest.at(-1)!;
    expect(raden.aktor_rolle).toBe('TE');
    expect(raden.data.innhold).toMatchObject([{ avsender: 'BH' }]);
    const u = utledJournal(lest, KJERNE);
    expect(u.forstaatt).toBe(true);
    expect(u.dokumentene).toMatchObject([{ innhold: [{ avsender: 'BH' }], lagtTilAv: 'TE' }]);
  });

  it('samme korrespondanse lagt til av begge sider lagres, og raden leses igjen med henvisningen til dokumentet motparten la til (OV-U130, OV-U131, #2506)', async () => {
    const bane = await basebane(o);
    const k = await bygg(bane, [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring' },
    ]);
    const leggTil = async (
      part: 'TE' | 'BH',
      endre?: (kommando: Record<string, unknown>) => void
    ) => {
      const journal = await bane.journal();
      const utfall = await k.prov(
        {
          handling: 'registrert_brev',
          part,
          avsender: 'TE',
          sendt: part === 'BH' ? '2026-09-11' : '2026-09-10',
          beskrivelse: 'Brev fra totalentreprenøren om fremdriften',
        },
        endre
      );
      if (!utfall.godtatt)
        throw new Error(`Forutsetning: brevet ble avvist: ${utfall.avvisning.regel}`);
      await skrivRader(o, utfall.hendelser, journal.at(-1)!.versjon);
      return utfall.hendelser[0].event_id;
    };
    const bh = await leggTil('BH');
    const te = await leggTil('TE', (kommando) => {
      kommando.samme_korrespondanse = bh;
    });
    const lest = await journalen(o, bane.sakId);
    expect(lest.at(-1)!.data.samme_korrespondanse).toBe(bh);
    const u = utledJournal(lest, KJERNE);
    expect(u.forstaatt).toBe(true);
    expect(u.sammeKorrespondanse).toMatchObject([
      { dokument: te, ogsaa: [bh], henvisningFra: ['TE'] },
    ]);
  });

  it('fristkravet med forbeholdet og et vedlegg ved kravet lagres, og raden leses igjen med begge (KA-U82, LV-U74, #1823)', async () => {
    const bane = await basebane(o);
    const k = await bygg(bane, [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring' },
    ]);
    const plan = randomUUID();
    const forbehold = 'Kravet forutsetter at pelearbeidet kan gjøres på dagtid.';
    const journal = await bane.journal();
    const utfall = await k.prov({ handling: 'krav', spor: 'frist', dager: 20 }, (kommando) => {
      kommando.forbehold = forbehold;
      kommando.dokumentasjon = [plan];
    });
    if (!utfall.godtatt)
      throw new Error(`Forutsetning: kravet ble avvist: ${utfall.avvisning.regel}`);
    await skrivRader(o, utfall.hendelser, journal.at(-1)!.versjon);
    const lest = await journalen(o, bane.sakId);
    expect(utledJournal(lest, KJERNE).forstaatt).toBe(true);
    const kravet = lest.at(-1)!.data as {
      brevtekst: Avsnitt[];
      dokumentasjon: { vedlegg_id: string }[];
    };
    expect(
      kravet.brevtekst.flatMap(partensTekster).find((t) => t.noekkel === 'forbehold')?.tekst
    ).toBe(forbehold);
    expect(kravet.dokumentasjon.map((v) => v.vedlegg_id)).toContain(plan);
  });

  it('vederlagskravet som trekker den særskilte vederlagsjusteringen og har et vedlegg ved kravet, lagres og leses igjen med begge (KA-U83, #1823)', async () => {
    const bane = await basebane(o);
    const k = await bygg(bane, [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring' },
      { handling: 'krav', spor: 'vederlag', belop: 120000, produktivitet: 40000, navn: 'K-v1' },
    ]);
    const plan = randomUUID();
    const journal = await bane.journal();
    const utfall = await k.prov(
      { handling: 'krav', spor: 'vederlag', belop: 120000, trekker_saerskilt: true },
      (kommando) => {
        kommando.dokumentasjon = [plan];
      }
    );
    if (!utfall.godtatt)
      throw new Error(`Forutsetning: kravet ble avvist: ${utfall.avvisning.regel}`);
    await skrivRader(o, utfall.hendelser, journal.at(-1)!.versjon);
    const lest = await journalen(o, bane.sakId);
    const u = utledJournal(lest, KJERNE);
    expect(u.forstaatt).toBe(true);
    expect(u.begrensninger).toEqual([]);
    const kravet = lest.at(-1)!.data as {
      krav: { trekker?: string[]; kravposter: { id: string; saerskilt?: unknown }[] }[];
      brevtekst: { punkt?: string; laast: string }[];
      dokumentasjon: { vedlegg_id: string }[];
    };
    expect(kravet.krav[0]!.trekker).toEqual([k.navn.id('K-v1#P2')]);
    expect(kravet.krav[0]!.kravposter.map((p) => p.id)).toEqual([k.navn.id('K-v1#P1')]);
    expect(kravet.krav[0]!.kravposter[0].saerskilt).toBeUndefined();
    expect(kravet.brevtekst.find((a) => a.punkt === 'P2')?.laast).toBe(
      'Totalentreprenøren trekker kravet i P2 Den særskilte kravposten i bevis-saken, fremsatt i brev 2 av 20. september 2026.'
    );
    expect(kravet.dokumentasjon.map((v) => v.vedlegg_id)).toEqual([plan]);
  });

  it('en referanse til et svar i en annen sak gir en sak som ikke er forstått (7.1.4)', async () => {
    const a = await bygg(await basebane(o), ['forlop_a']);
    const baneB = await basebane(o);
    await bygg(baneB, ['krav_eo']);
    const journalB = await baneB.journal();
    const siste = journalB.at(-1)!;
    const aksept: Journalrad = {
      ...siste,
      event_id: randomUUID(),
      aktor_id: o.te.id,
      aktor_rolle: 'TE',
      data: {
        utsagn: [
          {
            id: randomUUID(),
            art: 'aksept',
            gjelder: a.navn.id('S-v2'),
            regelversjon: KJERNE.regler.versjon,
          },
        ],
      },
    };
    if (!utledJournal(journalB, KJERNE).forstaatt)
      throw new Error('Forutsetning: sak B er forstått');
    await skrivRader(o, [aksept], siste.versjon);
    const lest = await journalen(o, baneB.sakId);
    expect(lest.map((r) => r.event_id)).toContain(aksept.event_id);
    expect(lest.every((r) => r.sak_id === baneB.sakId)).toBe(true);
    expect(utledJournal(lest, KJERNE).forstaatt).toBe(false);
  });

  it('avviser en aksept forhåndsvist før en senere hendelse, og journalen er uendret (expected_version, 2.5)', async () => {
    const forloep = MAALMODELL.forlop.find((f) => f.id === 'F-MM-A1')!;
    const bane = await basebane(o);
    const k = new Kjoering(bane);
    for (const h of MAALMODELL.prefikser[forloep.start!])
      expect((await k.send(h))?.godtatt).toBe(true);
    const foran = (await bane.journal()).at(-1)!.versjon;
    const aksept = await k.prov({ handling: 'aksept', spor: 'vederlag' });
    if (!aksept.godtatt)
      throw new Error(`Forutsetning: aksepten ble avvist: ${aksept.avvisning.regel}`);

    // Byggherren reviderer svaret mens TE ser på forhåndsvisningen.
    expect(
      (
        await k.send({
          handling: 'revisjon',
          spor: 'vederlag',
          vurdering: 'delvis',
          godkjent_belop: 65000,
        })
      )?.godtatt
    ).toBe(true);
    const etterRevisjon = await bane.journal();
    await expect(bane.skriv(aksept.hendelser, foran)).rejects.toBeInstanceOf(Versjonskonflikt);
    expect(await bane.journal()).toEqual(etterRevisjon);

    // Kontrollsak: samme aksept på versjonen den ble regnet fra, lagres.
    const ny = await k.prov({ handling: 'aksept', spor: 'vederlag' });
    if (!ny.godtatt) throw new Error(`Forutsetning: aksepten ble avvist: ${ny.avvisning.regel}`);
    await bane.skriv(ny.hendelser, etterRevisjon.at(-1)!.versjon);
    expect((await k.utledning()).spor.vederlag.enighet?.grunnlag.utfall.beloep).toBe(65000);
  });
});
