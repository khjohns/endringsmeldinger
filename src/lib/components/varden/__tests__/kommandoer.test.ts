/**
 * BHs svar på vederlagskravet slik Varden sender det (`vederlagssvaret`), fra valgene i
 * skjemaet og til kjernen tar imot kommandoen. Forventningene sto ved den fjernede
 * `vederlagssvarFraSkjema` (#1678) og prøves her mot det Varden faktisk sender.
 */

import { describe, expect, it } from 'vitest';
import { laastTekst, utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import { medVederlag, opprettet, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import {
  somNyttSvar,
  tomPost,
  tomtSvar,
  valgFraSvaret,
  vederlagssvaret,
  type Postvalg,
  type Svarvalg,
} from '../kommandoer';
import { vederlagsutkastet } from '#kjerne/spor/vederlag/kommando.ts';

const grunnforhold = skrevet([opprettet], 'TE', {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'svikt',
    underkategori: 'grunnforhold',
    klar_over_forholdet: '2026-10-01',
  },
  utdypning: 'Leire der rapporten sa fjell.',
});

const medKrav = (beloep: number) =>
  skrevet(grunnforhold, 'TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: { kravposter: [{ beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep }] },
    utdypning: 'Tilbudet gjelder ekstra masseutskifting.',
  });

const svar = (
  journal: Journalrad[],
  {
    begrunnelser = {},
    forbehold = '',
    punktene = [],
    ...post
  }: Partial<Postvalg> & {
    begrunnelser?: Record<string, string>;
    forbehold?: string;
    punktene?: string[];
  }
) =>
  vederlagssvaret(
    {
      ...tomtSvar(),
      omVarselet: 'ingen',
      poster: { P1: { ...tomPost(), form: 'godtar', ...post } },
      begrunnelser,
      forbehold,
    },
    utledJournal(journal, KJERNE),
    KJERNE.regler,
    punktene
  )!;

describe('resultatet Varden sender, regnes av kjernen (#1301, B-13)', () => {
  it('40 øre under det krevde er «delvis godkjent» etter OV-U59, og kjernen skriver svaret med ørene', () => {
    const journal = medKrav(125_000);
    const kommando = svar(journal, { beloep: 'deler', delbeloep: '124 999,60' });
    expect(kommando.svar[0].resultat).toMatchObject({
      resultat: 'delvis_godkjent',
      godkjent_beloep: 124_999.6,
    });
    // Beløpene har hardt mellomrom som tusenskille.
    const tekst = laastTekst(skrevet(journal, 'BH', kommando).at(-1)!)!
      .join(' ')
      .replace(/\s/g, ' ');
    expect(tekst).toContain('124 999,60 kr');
  });

  it('godkjent hele beløpet gir kjernens resultat for vurderingene', () => {
    const journal = medKrav(150_000);
    const krav = utledJournal(journal, KJERNE).spor.vederlag.gjeldendeKrav!;
    const kommando = svar(journal, { beloep: 'hele' });
    expect(kommando.svar[0].resultat).toStrictEqual({
      resultat: 'godkjent',
      godkjent_beloep: 150_000,
      // OV-U155: posten har ett ubetinget ledd.
      poster: [
        {
          gjelder: kravposterI(krav)[0]!.id,
          ledd: [{ beloep: 150_000, foererFram: [], foererIkkeFram: [] }],
        },
      ],
    });
  });

  it('vurderinger kjernen ikke kan regne ut, gir ikke noe resultat, og kjernen avviser svaret (KA-U42)', () => {
    const journal = medKrav(150_000);
    const kommando = svar(journal, { beloep: 'deler', delbeloep: '0' });
    expect(kommando.svar[0].resultat).toEqual({});
    expect(() => skrevet(journal, 'BH', kommando)).toThrow(
      /Vurderingene kan ikke regnes ut: .*«delvis»/
    );
  });
});

describe('postene i svaret', () => {
  it('en kravpost uten et særskilt krav, der byggherren ikke har sagt noe om varselet etter punkt 34.1.3, får ingen vurdering av det (OV-U23, OV-U152)', () => {
    const kommando = svar(medKrav(125_000), { beloep: 'deler', delbeloep: '100 000' });
    expect(
      Object.keys(
        (kommando.svar[0].vurderinger.kravposter as Record<string, unknown>[])[0]!
      ).filter((f) => f.startsWith('saerskilt_') || f === 'begrenset_beloep')
    ).toEqual([]);
    expect(kommando.svar[0].resultat).toMatchObject({ godkjent_beloep: 100_000 });
  });

  it('svaret har ingen felt for rigg og drift, som ikke er i kjernens format (#1171)', () => {
    expect(JSON.stringify(svar(medKrav(125_000), { beloep: 'hele' }))).not.toMatch(/rigg_/);
  });

  it('utdypningen er bare teksten BH skrev: tomt forbehold og tom begrunnelse gir ingen utdypning (KA-U41, bindende i KA-U43)', () => {
    const journal = medKrav(125_000);
    const tomt = svar(journal, {
      beloep: 'hele',
      forbehold: '   ',
      begrunnelser: { P1: '  ' },
      punktene: ['P1'],
    }).svar[0];
    expect(tomt).not.toHaveProperty('utdypning');
    expect(tomt).not.toHaveProperty('utdypninger');
    expect(
      svar(journal, { beloep: 'hele', forbehold: '  Forbehold om mengdene. ' }).svar[0].utdypning
    ).toBe('Forbehold om mengdene.');
  });

  it('begrunnelsen står per punkt, og bare for punktene brevet har (KA-U46, LV-U71)', () => {
    const journal = medKrav(125_000);
    const begrunnelser = { P1: ' Godtatt etter befaring. ', '34.1.2': 'Varselet kom sent.' };
    expect(
      svar(journal, { beloep: 'hele', begrunnelser, punktene: ['P1'] }).svar[0].utdypninger
    ).toEqual({ P1: 'Godtatt etter befaring.' });
  });
});

describe('svaret per kravpost (KA-U57, #1663)', () => {
  const toPoster = skrevet(grunnforhold, 'TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        { beskrivelse: 'Graving', oppgjoersform: 'tilbud', beloep: 100_000 },
        { beskrivelse: 'Rør', oppgjoersform: 'tilbud', beloep: 40_000 },
      ],
    },
    utdypning: 'To kravposter med fast sum.',
  });

  it('hver kravpost får vurderingen BH valgte under betegnelsen, med kravpostens id i `gjelder`, og uten beløp når BH mener en annen oppgjørsform (KA-U72)', () => {
    const u = utledJournal(toPoster, KJERNE);
    const [p1, p2] = kravposterI(u.spor.vederlag.gjeldendeKrav!);
    const kommando = vederlagssvaret(
      {
        omVarselet: 'ingen',
        poster: {
          P1: { ...tomPost(), form: 'godtar', beloep: 'hele', delbeloep: '' },
          P2: { ...tomPost(), form: 'regningsarbeid', beloep: 'deler', delbeloep: '30 000' },
        },
        begrunnelser: {},
        forbehold: '',
      },
      u,
      KJERNE.regler
    )!;
    expect(kommando.svar[0].vurderinger.kravposter).toEqual([
      { gjelder: p1!.id, vurdering: 'godkjent', godkjent_beloep: 100_000, aksepterer: true },
      { gjelder: p2!.id, aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' },
    ]);
  });

  it('lagene i en kravpost står også før oppgjørsformen er besvart, med standpunktet ubesvart, og den besvarte kravposten har sitt eget svar (KA-U57, OV-U33, #1925)', () => {
    const u = utledJournal(toPoster, KJERNE);
    const [p1, p2] = kravposterI(u.spor.vederlag.gjeldendeKrav!);
    const valg = {
      omVarselet: 'ingen',
      poster: {
        P1: { ...tomPost(), form: 'regningsarbeid', beloep: 'hele', delbeloep: '' },
        P2: { ...tomPost(), form: null, beloep: 'hele', delbeloep: '' },
      },
      begrunnelser: {},
      forbehold: '',
    } satisfies Parameters<typeof vederlagssvaret>[0];
    const utkast = vederlagssvaret(valg, u, KJERNE.regler)!.svar[0];
    const [v1, v2] = utkast.vurderinger.kravposter as Record<string, unknown>[];
    expect(v1).toMatchObject({ gjelder: p1!.id, aksepterer: false });
    expect(v2, 'P2 uten valgt form sendes uten den').not.toHaveProperty('aksepterer');
    const formen = (id: string) =>
      vederlagsutkastet(utkast, u, KJERNE.regler).standpunkter.find(
        (x) => x.art === 'oppgjoersform' && x.gjelder === id
      );
    expect(formen(p1!.id)?.besvart, 'laget for oppgjørsformen i P1').toBe(true);
    expect(formen(p2!.id)?.besvart, 'laget for oppgjørsformen i P2, ubesvart').toBe(false);
  });

  it('en kravpost uten valg står uten vurdering, så kjernen avviser svaret', () => {
    const u = utledJournal(toPoster, KJERNE);
    const kommando = vederlagssvaret(
      {
        omVarselet: 'ingen',
        poster: { P1: { ...tomPost(), form: 'godtar', beloep: 'hele', delbeloep: '' } },
        begrunnelser: {},
        forbehold: '',
      },
      u,
      KJERNE.regler
    )!;
    expect((kommando.svar[0].vurderinger.kravposter as unknown[])[1]).toEqual({
      gjelder: kravposterI(u.spor.vederlag.gjeldendeKrav!)[1]!.id,
    });
  });
});

describe('svaret på en kravpost etter en beregningsregel (#1756, BF-14 D-7, D-14, D-15)', () => {
  const regelkrav = skrevet(grunnforhold, 'TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        { beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' },
        {
          beskrivelse: 'Spunt',
          oppgjoersform: 'enhetspriser',
          justert: true,
          enhetspris: '1 100 kr per tonn',
        },
      ],
    },
    utdypning: 'To kravposter etter en beregningsregel.',
  });
  const u = utledJournal(regelkrav, KJERNE);
  const krav = u.spor.vederlag.gjeldendeKrav!;
  const [p1, p2] = kravposterI(krav);
  const valgene = (P1: Partial<Postvalg>, P2: Partial<Postvalg> = {}): Svarvalg => ({
    ...tomtSvar(),
    omVarselet: 'ingen',
    poster: { P1: { ...tomPost(), ...P1 }, P2: { ...tomPost(), ...P2 } },
  });
  const kravpostene = (P1: Partial<Postvalg>, P2: Partial<Postvalg> = {}) =>
    vederlagssvaret(valgene(P1, P2), u, KJERNE.regler)!.svar[0].vurderinger.kravposter as Record<
      string,
      unknown
    >[];

  it('en godkjent beregningsregel sendes uten beløp, og kravet om tilbud som står igjen i valgene, sendes ikke (KA-U66, KA-U71, #1756 punkt 3)', () => {
    expect(
      kravpostene(
        { form: 'godtar', kreverTilbud: true, beloep: 'hele' },
        { form: 'godtar', omVarselet: 'ingen' }
      )
    ).toEqual([
      { gjelder: p1!.id, aksepterer: true },
      { gjelder: p2!.id, aksepterer: true, varslet_i_tide: true, godtar_justering: true },
    ]);
  });

  it('kravet om tilbud uten en annen beregningsregel er at regelen ikke godtas (KA-U71, svar 3 A 10.11)', () => {
    expect(kravpostene({ form: null, kreverTilbud: true })[0]).toEqual({
      gjelder: p1!.id,
      aksepterer: false,
      krever_tilbud: true,
    });
    expect(kravpostene({ form: 'enhetspriser', kreverTilbud: true })[0]).toEqual({
      gjelder: p1!.id,
      aksepterer: false,
      oensket_oppgjoersform: 'enhetspriser',
      krever_tilbud: true,
    });
  });

  it.each([
    ['ingen', { varslet_i_tide: true }],
    ['for_sent', { varslet_i_tide: false, mener_om_varselet: 'for_sent' }],
    ['mangler', { varslet_i_tide: false, mener_om_varselet: 'mangler' }],
    ['for_sent_og_mangler', { varslet_i_tide: false, mener_om_varselet: 'for_sent_og_mangler' }],
    [null, {}],
  ] as const)(
    'for punkt 34.4 sendes svaret «%s» om varselet, også når byggherren mener enhetspriser (VS-U146 punkt 12 og 14, #2171)',
    (omVarselet, ventet) => {
      expect(kravpostene({ form: 'godtar', omVarselet })[0]).toEqual({
        gjelder: p1!.id,
        aksepterer: true,
        ...ventet,
      });
      expect(kravpostene({ form: 'enhetspriser', omVarselet })[0]).toEqual({
        gjelder: p1!.id,
        aksepterer: false,
        oensket_oppgjoersform: 'enhetspriser',
        ...ventet,
      });
    }
  );

  it('en innsigelse etter punkt 34.4 gjentas ikke av seg selv: den er ubesvart i det nye svaret, og kjernen avviser svaret til den er gjentatt eller frafalt (VS-U146 punkt 12)', () => {
    const medSvar = skrevet(
      regelkrav,
      'BH',
      vederlagssvaret(
        valgene(
          { form: 'godtar', omVarselet: 'for_sent' },
          { form: 'godtar', omVarselet: 'ingen' }
        ),
        u,
        KJERNE.regler
      )
    );
    const etter = utledJournal(medSvar, KJERNE);
    const { gjeldendeSvar, gjeldendeKrav } = etter.spor.vederlag;
    const fylt = valgFraSvaret(gjeldendeSvar!, gjeldendeKrav!, new Set());
    expect([fylt.poster.P1!.omVarselet, fylt.poster.P2!.omVarselet]).toEqual([null, 'ingen']);
    const nytt = (omVarselet: Postvalg['omVarselet']) =>
      somNyttSvar(
        vederlagssvaret(
          { ...fylt, poster: { ...fylt.poster, P1: { ...fylt.poster.P1!, omVarselet } } },
          etter,
          KJERNE.regler
        )!,
        fylt.erstatter
      );
    expect(() => skrevet(medSvar, 'BH', nytt(null))).toThrow(/varslet_i_tide: mangler/);
    expect(() => skrevet(medSvar, 'BH', nytt('for_sent'))).not.toThrow();
    expect(() => skrevet(medSvar, 'BH', nytt('ingen'))).not.toThrow();
  });

  it('med en annen beregningsregel står varselet etter punkt 34.3.3 og justeringen subsidiært, og kjernen tar imot svaret (VS-U158, VS-U160)', () => {
    const kommando = vederlagssvaret(
      valgene(
        { form: 'godtar', omVarselet: 'ingen' },
        { form: 'regningsarbeid', omVarselet: 'for_sent', godtarJustering: false }
      ),
      u,
      KJERNE.regler
    )!;
    expect(kommando.svar[0].vurderinger.kravposter).toEqual([
      { gjelder: p1!.id, aksepterer: true, varslet_i_tide: true },
      {
        gjelder: p2!.id,
        aksepterer: false,
        oensket_oppgjoersform: 'regningsarbeid',
        varslet_i_tide: false,
        mener_om_varselet: 'for_sent',
        hvis_kravets_form: true,
        godtar_justering: false,
      },
    ]);
    const tekst = laastTekst(skrevet(regelkrav, 'BH', kommando).at(-1)!)!.join('\n');
    // LV-U107: brevet sier hva svaret på justeringen og varselet forutsetter. Avslaget på justeringen
    // går foran innsigelsen mot varselet (VS-U158).
    expect(
      tekst
        .replaceAll('\u00a0', ' ')
        .split('\n')
        .flatMap((l) => l.match(/(?:Standpunktet|Innsigelsen) .* fører frem\.$/) ?? [])
    ).toEqual([
      'Standpunktet til justeringen gjelder bare hvis avslaget på oppgjørsformen ikke fører frem.',
      'Innsigelsen har bare betydning hvis verken avslaget på oppgjørsformen eller avslaget på justeringen av enhetsprisene fører frem.',
    ]);
  });

  it('lagene kan regnes før oppgjørsformen er besvart: beløpet står med regelen godtatt, og oppgjørsformen ubesvart (#1756 punkt 1, #1925)', () => {
    const utkast = vederlagssvaret(valgene({}), u, KJERNE.regler)!.svar[0];
    expect((utkast.vurderinger.kravposter as Record<string, unknown>[])[0]).toEqual({
      gjelder: p1!.id,
    });
    const lag = vederlagsutkastet(utkast, u, KJERNE.regler);
    expect(
      lag.standpunkter.find((x) => x.art === 'oppgjoersform' && x.gjelder === p1!.id)?.besvart
    ).toBe(false);
  });
});

describe('varselet etter punkt 34.1.2 i svaret (#1842)', () => {
  it('også ved endring etter punkt 34.1.1 sendes svaret om varselet (VS-U167)', () => {
    const k = vederlagssvaret(
      { ...tomtSvar(), omVarselet: 'ingen', poster: { P1: { ...tomPost(), form: 'godtar' } } },
      utledJournal(medVederlag, KJERNE),
      KJERNE.regler
    )!;
    expect(k.svar[0]!.vurderinger).toMatchObject({ hovedkrav_varslet_i_tide: true });
  });

  it('ved svikt sendes svaret om varselet (kontrollsak)', () => {
    expect(svar(medKrav(100000), {}).svar[0]!.vurderinger).toMatchObject({
      hovedkrav_varslet_i_tide: true,
    });
  });
});

describe('nytt svar på kravet (`revidere:vederlag`, #2365)', () => {
  const toPoster = skrevet(grunnforhold, 'TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        { beskrivelse: 'Graving', oppgjoersform: 'tilbud', beloep: 100_000 },
        { beskrivelse: 'Rør', oppgjoersform: 'tilbud', beloep: 40_000 },
      ],
    },
    utdypning: 'To kravposter med fast sum.',
  });
  const foerste: Svarvalg = {
    ...tomtSvar(),
    omVarselet: 'ingen',
    poster: {
      P1: { ...tomPost(), form: 'godtar', beloep: 'hele' },
      // Beløpet med hardt mellomrom som tusenskille, som `visKroner` skriver det.
      P2: { ...tomPost(), form: 'godtar', beloep: 'deler', delbeloep: '30\u00a0000' },
    },
  };
  const medSvar = skrevet(
    toPoster,
    'BH',
    vederlagssvaret(foerste, utledJournal(toPoster, KJERNE), KJERNE.regler)
  );
  const u = utledJournal(medSvar, KJERNE);

  it('skjemaet åpner med standpunktene i svaret det erstatter, og begrunnelsene skrives på nytt (prototypen `forholdssvar.html`: «Det forrige svaret er fylt ut, og du endrer det du vil»)', () => {
    expect(
      valgFraSvaret(u.spor.vederlag.gjeldendeSvar!, u.spor.vederlag.gjeldendeKrav!, new Set())
    ).toEqual({
      ...foerste,
      erstatter: u.spor.vederlag.gjeldendeSvar!.id,
    });
  });

  it('det nye svaret er en revisjon av det gjeldende svaret, og kjernen tar det imot (HF-U29, VS-U65)', () => {
    const fylt = valgFraSvaret(
      u.spor.vederlag.gjeldendeSvar!,
      u.spor.vederlag.gjeldendeKrav!,
      new Set()
    );
    const endret = {
      ...fylt,
      poster: { ...fylt.poster, P2: { ...fylt.poster.P2!, delbeloep: '35 000' } },
    };
    const kommando = somNyttSvar(vederlagssvaret(endret, u, KJERNE.regler)!, endret.erstatter);
    expect(kommando).toMatchObject({
      type: 'revisjon',
      erstatter: u.spor.vederlag.gjeldendeSvar!.id,
    });
    const etter = utledJournal(skrevet(medSvar, 'BH', kommando), KJERNE).spor.vederlag
      .gjeldendeSvar!;
    expect(etter.erstatter).toBe(u.spor.vederlag.gjeldendeSvar!.id);
    expect(etter.standpunkter.filter((s) => s.art === 'beloep').map((s) => s.godkjent)).toEqual([
      100_000, 35_000,
    ]);
  });

  it('uten et svar det erstatter er svaret et brev (kontrollsak)', () => {
    const uten = utledJournal(toPoster, KJERNE);
    expect(somNyttSvar(vederlagssvaret(foerste, uten, KJERNE.regler)!, undefined).type).toBe(
      'brev'
    );
  });

  it('et nytt svar fylt ut fra et svar som ikke lenger er det gjeldende, avvises av kjernen og erstatter ikke det nyere svaret (Codex-reviewet av #2374)', () => {
    const fylt = valgFraSvaret(
      u.spor.vederlag.gjeldendeSvar!,
      u.spor.vederlag.gjeldendeKrav!,
      new Set()
    );
    const kollega = somNyttSvar(
      vederlagssvaret(
        {
          ...fylt,
          poster: {
            ...fylt.poster,
            P1: { ...fylt.poster.P1!, beloep: 'deler', delbeloep: '90 000' },
          },
        },
        u,
        KJERNE.regler
      )!,
      fylt.erstatter
    );
    const etterKollegaen = skrevet(medSvar, 'BH', kollega);
    const sent = somNyttSvar(
      vederlagssvaret(fylt, utledJournal(etterKollegaen, KJERNE), KJERNE.regler)!,
      fylt.erstatter
    );
    expect(() => skrevet(etterKollegaen, 'BH', sent)).toThrow(/Svaret er endret/);
  });

  it('en annen oppgjørsform, kravet om tilbud og justeringen fylles ut som de ble sendt, uten beløp der det ikke ble spurt om det, og innsigelsene velges på nytt (KA-U71, KA-U72, VS-U146 punkt 12)', () => {
    const regelkrav = skrevet(grunnforhold, 'TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          { beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' },
          {
            beskrivelse: 'Spunt',
            oppgjoersform: 'enhetspriser',
            justert: true,
            enhetspris: '1 100 kr per tonn',
          },
          { beskrivelse: 'Rør', oppgjoersform: 'tilbud', beloep: 40_000 },
        ],
      },
      utdypning: 'Tre kravposter.',
    });
    const svaret: Svarvalg = {
      ...tomtSvar(),
      omVarselet: 'for_sent',
      poster: {
        P1: { ...tomPost(), form: 'godtar', omVarselet: 'for_sent' },
        P2: {
          ...tomPost(),
          form: null,
          kreverTilbud: true,
          omVarselet: 'ingen',
          godtarJustering: false,
        },
        P3: { ...tomPost(), form: 'regningsarbeid' },
      },
    };
    const sendt = utledJournal(
      skrevet(
        regelkrav,
        'BH',
        vederlagssvaret(svaret, utledJournal(regelkrav, KJERNE), KJERNE.regler)
      ),
      KJERNE
    );
    expect(
      valgFraSvaret(
        sendt.spor.vederlag.gjeldendeSvar!,
        sendt.spor.vederlag.gjeldendeKrav!,
        new Set()
      )
    ).toEqual({
      ...svaret,
      // En innsigelse velges på nytt (VS-U146 punkt 12).
      omVarselet: null,
      poster: { ...svaret.poster, P1: { ...svaret.poster.P1!, omVarselet: null } },
      erstatter: sendt.spor.vederlag.gjeldendeSvar!.id,
    });
  });
});

describe('kravposten med et særskilt krav etter § 34.1.3 annet ledd (#2422, OV-U152)', () => {
  const medSaerskilt = skrevet(grunnforhold, 'TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        { beskrivelse: 'Peling', oppgjoersform: 'tilbud', beloep: 150_000 },
        {
          beskrivelse: 'Forstyrrelser',
          oppgjoersform: 'tilbud',
          beloep: 40_000,
          saerskilt: 'produktivitet',
        },
      ],
    },
  });
  const valgene: Svarvalg = {
    ...tomtSvar(),
    omVarselet: 'ingen',
    poster: {
      P1: { ...tomPost(), form: 'godtar', beloep: 'hele' },
      P2: {
        ...tomPost(),
        // OV-U106: standpunktet til oppgjørsformen for posten.
        form: 'godtar',
        omSaerskiltVarsel: 'for_sent',
        begrenset: '10\u00a0000',
        beloep: 'deler',
        delbeloep: '30\u00a0000',
      },
    },
  };
  const medSvar = skrevet(
    medSaerskilt,
    'BH',
    vederlagssvaret(valgene, utledJournal(medSaerskilt, KJERNE), KJERNE.regler)
  );
  const u = utledJournal(medSvar, KJERNE);
  const saerskilt = kravposterI(u.spor.vederlag.gjeldendeKrav!)[1]!.id;

  it('kjernen tar imot svaret med begrensningen prinsipalt og beløpet subsidiært (VS-U5)', () => {
    const svaret = u.spor.vederlag.gjeldendeSvar!;
    // OV-U106: valget for oppgjørsformen står i kommandoen som for en kravpost.
    expect(
      svaret.standpunkter.find((s) => s.art === 'oppgjoersform' && s.gjelder === saerskilt)
    ).toMatchObject({ hjemmel: '34.2.2', aksepterer: true });
    expect(
      svaret.standpunkter.find(
        (s) => s.art === 'rettidighet' && s.hjemmel === '34.1.3' && s.gjelder === saerskilt
      )
    ).toMatchObject({ iTide: false, begrenset: 10_000 });
    expect(
      svaret.standpunkter.find((s) => s.art === 'beloep' && s.gjelder === saerskilt)
    ).toMatchObject({ godkjent: 30_000 });
  });

  it('et nytt svar åpner med svaret på posten slik det ble sendt, og innsigelsen velges på nytt (HF-U29, VS-U146 punkt 12)', () => {
    expect(
      valgFraSvaret(u.spor.vederlag.gjeldendeSvar!, u.spor.vederlag.gjeldendeKrav!, new Set())
    ).toEqual({
      ...valgene,
      poster: { ...valgene.poster, P2: { ...valgene.poster.P2!, omSaerskiltVarsel: null } },
      erstatter: u.spor.vederlag.gjeldendeSvar!.id,
    });
  });

  it('tilbudet for posten ikke akseptert: kjernen tar imot svaret uten beløpet og begrensningen som står i valgene (KA-U72, OV-U106)', () => {
    const avslaatt: Svarvalg = {
      ...valgene,
      poster: { ...valgene.poster, P2: { ...valgene.poster.P2!, form: 'regningsarbeid' } },
    };
    const u = utledJournal(
      skrevet(
        medSaerskilt,
        'BH',
        vederlagssvaret(avslaatt, utledJournal(medSaerskilt, KJERNE), KJERNE.regler)
      ),
      KJERNE
    );
    const svaret = u.spor.vederlag.gjeldendeSvar!;
    expect(
      svaret.standpunkter.find((s) => s.art === 'oppgjoersform' && s.gjelder === saerskilt)
    ).toMatchObject({ aksepterer: false, oensket: 'regningsarbeid' });
    expect(
      svaret.standpunkter.find(
        (s) => s.art === 'rettidighet' && s.hjemmel === '34.1.3' && s.gjelder === saerskilt
      )
    ).not.toHaveProperty('begrenset');
    expect(
      svaret.standpunkter.find((s) => s.art === 'beloep' && s.gjelder === saerskilt)
    ).not.toHaveProperty('godkjent');
  });

  it('kontrollsak: et krav uten posten får ikke svaret på den i valgene', () => {
    const uten = utledJournal(medKrav(125_000), KJERNE);
    const kommando = vederlagssvaret(valgene, uten, KJERNE.regler)!;
    expect(kommando.svar[0].vurderinger.kravposter).toEqual([
      expect.objectContaining({
        gjelder: kravposterI(uten.spor.vederlag.gjeldendeKrav!)[0]!.id,
      }),
    ]);
  });
});
