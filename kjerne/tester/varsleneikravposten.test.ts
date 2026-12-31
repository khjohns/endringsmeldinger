/**
 * Varslene hver kravpost bygger på (VS-U146 punkt 8 til 10 og 17), og varselet etter punkt 34.1.2 som gjelder hele
 * vederlagskravet (VS-U163 punkt 2, VS-U164).
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { kravposterI } from '../spor/vederlag/format.ts';
import type { Kravpostvarsel } from '../typer.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { KJERNE } from '../versjon.ts';
import { varsleneSomKanVelgesEtter } from '../spor/vederlag/kommando.ts';
import { varseletFoerBrevet } from '../utledning/varslene.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, PAABEROPELSE, sak, vedlagt, vederlagskrav, vederlagssvar } from './brevsak.ts';
import { mellomlager } from './klient.ts';

const SVIKT: Data = {
  ...PAABEROPELSE,
  innhold: {
    hovedkategori: 'svikt',
    underkategori: 'medvirkning',
    klar_over_forholdet: '2026-09-01',
  },
};
const REGNING = { beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid' };
const FAST = { beskrivelse: 'Rydding', oppgjoersform: 'tilbud', beloep: 50000 };
const SAERSKILT = {
  beskrivelse: 'Forstyrrelser',
  saerskilt: 'produktivitet',
  oppgjoersform: 'tilbud',
  beloep: 80000,
};
type Sak = ReturnType<typeof sak>;
const paaberopt = (paaberopelsen: Data = PAABEROPELSE): Sak => {
  const s = sak();
  s.send('TE', paaberopelsen);
  return s;
};
const varsel = (hjemmel: string, gjelder: string, rest: Data = {}) => ({
  hjemmel,
  [hjemmel === '34.1.3' ? 'gjelder' : 'arbeid']: gjelder,
  ...rest,
});
const varsler = (s: Sak, ...liste: Data[]): string[] =>
  (s.send('TE', { type: 'send_varsel', varsler: liste }).data.utsagn as { id: string }[]).map(
    (u) => u.id
  );
const hovedvarsel = (s: Sak) => varsler(s, { hjemmel: '34.1.2' })[0]!;
/** Et dokument med ett varsel fra totalentreprenøren for hvert punkt. */
const dokument = (s: Sak, sendt: string, ...punkter: Data[]) => {
  const rad = s.send('TE', {
    type: 'registrert_brev',
    innhold: punkter.map((p) => ({ avsender: 'TE', art: 'varsel', spor: 'vederlag', ...p })),
    sendt,
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
  });
  const punktene = rad.data.innhold as { varsel_id: string }[];
  return (i = 0, dato = sendt) => ({
    varsel: punktene[i]!.varsel_id,
    dokument: rad.event_id,
    dato,
  });
};
const postene = (s: Sak) => kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
const varsletI = (s: Sak, post = 0) => postene(s)[post]!.varsler!;
const dagen = (s: Sak) => s.journal.at(-1)!.tidsstempel.slice(0, 10);
const neste = (dag: string, n = 1) => {
  const d = new Date(dag);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const forSent = (s: Sak, felt: Data = {}) => ({
  type: 'brev',
  svar: [
    vederlagssvar(
      s,
      { P1: { aksepterer: true, vurdering: 'godkjent' } },
      { hovedkrav_varslet_i_tide: false, ...felt }
    ),
  ],
});
/** Det innsigelsen etter punkt 34.1.2 i det siste svaret gjelder. */
const innsigelsenGjelder = (s: Sak) => {
  const p = s
    .u()
    .spor.vederlag.gjeldendeSvar!.standpunkter.find(
      (x) => x.art === 'rettidighet' && x.hjemmel === '34.1.2'
    )!;
  return 'gjelder' in p ? p.gjelder : null;
};
const brevteksten = (s: Sak) => JSON.stringify(s.journal.at(-1)!.data.brevtekst);

describe('valget mellom varselet og kravet selv (VS-U146 punkt 9)', () => {
  it('kreves når saken har et varsel etter bestemmelsen', () => {
    const s = paaberopt();
    const [id] = varsler(s, varsel('34.4', 'Graving'));
    const krav = (varslene?: Data[]) =>
      vederlagskrav([{ ...REGNING, ...(varslene ? { varsler: varslene } : {}) }]);
    expect(s.avvist('TE', krav())).toBe('VARSELVALGET_MANGLER');
    expect(s.avvist('TE', krav([{ hjemmel: '34.4', kravet: true }]))).toBeNull();
    s.send('TE', krav([{ hjemmel: '34.4', varsel: id }]));
    expect(varsletI(s)).toMatchObject([{ id, hjemmel: '34.4', gjelder: 'Graving' }]);
  });

  it('kreves ikke når saken bare har et varsel etter en annen bestemmelse', () => {
    const s = paaberopt();
    varsler(s, varsel('34.3.3', 'Stein'));
    s.send('TE', vederlagskrav([REGNING]));
    const [v] = varsletI(s);
    expect(v!.henvisning).toEqual({ hendelse: s.journal.at(-1)!.event_id, dato: dagen(s) });
  });

  it('kreves i hver versjon, og varselet beholder ID-en og datoen', () => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([REGNING]));
    const [p] = postene(s);
    const foerste = varsletI(s)[0]!;
    const versjon = (rest: Data) => vederlagskrav([{ ...REGNING, id: p!.id, ...rest }]);
    expect(s.avvist('TE', versjon({}))).toBe('VARSELVALGET_MANGLER');
    s.send('TE', versjon({ varsler: [{ hjemmel: '34.4', varsel: foerste.id }] }));
    expect(varsletI(s)).toEqual([foerste]);
  });

  it('kan være både varselet og kravet når noe er nytt', () => {
    const s = paaberopt();
    const [id] = varsler(s, varsel('34.4', 'Graving'));
    s.send(
      'TE',
      vederlagskrav([
        {
          ...REGNING,
          varsler: [
            { hjemmel: '34.4', varsel: id },
            { hjemmel: '34.4', kravet: true, gjelder: 'Sprengning' },
          ],
        },
      ])
    );
    expect(varsletI(s).map((v) => v.gjelder)).toEqual(['Graving', 'Sprengning']);
  });

  it('nevner ikke det samme varselet to ganger, men to varsler etter samme bestemmelse', () => {
    const s = paaberopt();
    const [a, b] = varsler(s, varsel('34.4', 'Graving'), varsel('34.4', 'Sprengning'));
    const krav = (...ider: (string | undefined)[]) =>
      vederlagskrav([{ ...REGNING, varsler: ider.map((id) => ({ hjemmel: '34.4', varsel: id })) }]);
    expect(s.avvist('TE', krav(a, a))).toBe('SAMME_VARSEL');
    s.send('TE', krav(a, b));
    expect(varsletI(s).map((v) => v.id)).toEqual([a, b]);
  });
});

describe('varselet i et dokument eller et annet brev (VS-U146 punkt 8 og 10)', () => {
  const krav = (valg: Data) =>
    vederlagskrav([{ ...REGNING, varsler: [{ hjemmel: '34.4', ...valg }] }]);

  it.each(['34.1.2', '34.1.3', '34.4'])(
    'VS-U125. Dokumentet med varsel etter %s ligger ved vederlagskravet én gang og kan ikke fjernes',
    (hjemmel) => {
      const s = paaberopt();
      const d = dokument(s, '2026-09-20', { hjemmel, gjelder: 'Graving' });
      const filer = s.journal.at(-1)!.data.dokumentasjon;
      const post = {
        ...(hjemmel === '34.4' ? REGNING : SAERSKILT),
        varsler: [
          { hjemmel, ...d(), ...(hjemmel === '34.1.3' && { klar_over_utgiftene: '2026-09-17' }) },
        ],
      };
      const k =
        hjemmel === '34.1.2'
          ? vederlagskrav([FAST], { viser_til: [d()] })
          : vederlagskrav(hjemmel === '34.4' ? [post, { ...post, beskrivelse: 'Grøft' }] : [post]);
      const rad = s.send('TE', k);
      expect(filer).toHaveLength(1);
      expect.soft(rad.data.dokumentasjon).toEqual(filer);
      expect.soft(brevteksten(s)).toContain('Brevet er vedlagt.');
      expect(utledJournal(s.journal, KJERNE).begrensninger).toEqual([]);
      for (const ekstra of [false, true]) {
        const endret = structuredClone(s.journal);
        const data = endret.at(-1)!.data;
        if (ekstra) {
          const liste = data.dokumentasjon as Data[];
          liste.push({ ...liste[0], vedlegg_id: randomUUID() });
        } else delete data.dokumentasjon;
        expect(utledJournal(endret, KJERNE).begrensninger).toContainEqual({
          hendelse: rad.event_id,
          grunn: 'antallet vedlegg stemmer ikke med den sendte blanketten (BL-16)',
        });
      }
    }
  );

  it('leseren avviser bytte av filnavn i journalen (LV-U14, MM-U60 punkt 1–2)', () => {
    const s = paaberopt();
    const d = dokument(s, '2026-09-20', { hjemmel: '34.4', gjelder: 'Graving' });
    const filer = (filnavn: string) => [
      ...mellomlager({ dokumentasjon: [randomUUID()] }, filnavn).values(),
    ];
    s.journal.at(-1)!.data.dokumentasjon = filer('A.pdf');
    const rad = s.send('TE', krav(d()));
    expect(vedlagt(rad)).toEqual(['1 A.pdf']);
    expect(utledJournal(s.journal, KJERNE).begrensninger).toEqual([]);

    rad.data.dokumentasjon = filer('B.pdf');
    expect(utledJournal(s.journal, KJERNE).begrensninger).toContainEqual({
      hendelse: rad.event_id,
      grunn: 'vedleggslisten avviker fra den sendte blanketten (BL-16)',
    });
  });

  it('samme dokumentpunkt kan ikke ha ulik dato på to kravposter', () => {
    const s = paaberopt();
    const d = dokument(s, '2026-09-20', { hjemmel: '34.4', gjelder: 'Graving' });
    const post = (beskrivelse: string, dato: string) => ({
      ...REGNING,
      beskrivelse,
      varsler: [{ hjemmel: '34.4', ...d(0, dato) }],
    });
    const k = (dato: string) => vederlagskrav([post('Grøft', '2026-09-20'), post('Vei', dato)]);
    expect(s.avvist('TE', k('2026-09-20'))).toBeNull();
    expect(s.avvist('TE', k('2026-09-21'))).toBe('VARSELDATOEN_KAN_IKKE_ENDRES');
  });

  it('har datoen totalentreprenøren oppgir, og brevet nevner dokumentet', () => {
    const s = paaberopt();
    const d = dokument(s, '2026-09-20', { hjemmel: '34.4', gjelder: 'Graving' });
    s.send('TE', krav(d()));
    expect(varsletI(s)[0]).toMatchObject({
      id: d().varsel,
      gjelder: 'Graving',
      henvisning: { dokument: d().dokument, dato: '2026-09-20' },
    });
    expect(brevteksten(s)).toContain('20. september 2026');
  });

  it('kan ikke ha en senere dato enn kravet, men dagen kravet sendes', () => {
    const s = paaberopt();
    const d = dokument(s, '2026-09-20', { hjemmel: '34.4' });
    const sendes = neste(dagen(s));
    expect(s.avvist('TE', krav(d(0, neste(sendes))))).toBe('DATO_ETTER_BREVET');
    expect(s.avvist('TE', krav(d(0, sendes)))).toBeNull();
  });

  it('beholder datoen i en ny versjon', () => {
    const s = paaberopt();
    const d = dokument(s, '2026-09-20', { hjemmel: '34.4' });
    s.send('TE', krav(d()));
    const versjon = (dato: string) => ({
      ...REGNING,
      id: postene(s)[0]!.id,
      varsler: [{ hjemmel: '34.4', ...d(0, dato) }],
    });
    expect(s.avvist('TE', vederlagskrav([versjon('2026-09-21')]))).toBe(
      'VARSELDATOEN_KAN_IKKE_ENDRES'
    );
    expect(s.avvist('TE', vederlagskrav([versjon('2026-09-20')]))).toBeNull();
  });

  it('er et varsel for seg etter en annen bestemmelse enn det ble gitt etter', () => {
    const s = paaberopt();
    const [id] = varsler(s, varsel('34.3.3', 'Stein'));
    s.send('TE', krav({ varsel: id }));
    const [v] = varsletI(s);
    expect(v!.id).not.toBe(id);
    expect(v!.henvisning).toMatchObject({ element: id });
  });

  it('må være fra totalentreprenøren', () => {
    const s = paaberopt();
    const fraByggherren = dokument(s, '2026-09-20', { hjemmel: '34.4', avsender: 'BH' });
    const egen = dokument(s, '2026-09-20', { hjemmel: '34.4' });
    expect(s.avvist('TE', krav({ ...egen(), varsel: 'ukjent' }))).toBe('UKJENT_VARSEL');
    expect(s.avvist('TE', krav({ ...egen(), dokument: fraByggherren().dokument }))).toBe(
      'UKJENT_VARSEL'
    );
    expect(s.avvist('TE', krav(fraByggherren()))).toBe('UKJENT_VARSEL');
    expect(s.avvist('TE', krav(egen()))).toBeNull();
  });
});

describe('flere varsler etter punkt 34.1.3 (VS-U146 V6 og punkt 17)', () => {
  const saerskilt = (beskrivelse: string, valg: Data) => ({
    ...SAERSKILT,
    beskrivelse,
    varsler: [{ hjemmel: '34.1.3', ...valg }],
  });

  it('kan sendes etter kravet, og sier hvilke utgifter de gjelder', () => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([SAERSKILT]));
    const send = (v: Data) => ({ type: 'send_varsel', varsler: [v] });
    expect(s.avvist('TE', send({ hjemmel: '34.1.3' }))).toBe('UGYLDIG_FORM');
    expect(s.avvist('TE', send(varsel('34.1.3', 'Omrigging')))).toBeNull();
  });

  it('har hver sin dato for når utgiftene ble kjent', () => {
    const s = paaberopt();
    const krav = vederlagskrav([
      saerskilt('Betong', { kravet: true, klar_over_utgiftene: '2026-09-15' }),
      saerskilt('Armering', { kravet: true, klar_over_utgiftene: '2026-09-16' }),
    ]);
    s.send('TE', krav);
    const [a, b] = [varsletI(s, 0)[0]!, varsletI(s, 1)[0]!];
    s.send('TE', {
      type: 'kunnskapsdato',
      gjelder: b.id,
      klar_over_utgiftene: '2026-09-18',
    });
    const siste = Object.fromEntries(
      s.u().kunnskapsdatoer.flatMap((o) => (o.blirSiste ? [[o.varsel, o.dato]] : []))
    );
    expect(siste).toEqual({ [a.id]: '2026-09-15', [b.id]: '2026-09-18' });
    expect(brevteksten(s)).toContain('16. september 2026');
  });

  it('har en dato et nytt krav ikke endrer', () => {
    const s = paaberopt();
    const [id] = varsler(s, varsel('34.1.3', 'Omrigging', { klar_over_utgiftene: '2026-09-15' }));
    const krav = (dato: string) =>
      vederlagskrav([saerskilt('Betong', { varsel: id, klar_over_utgiftene: dato })]);
    expect(s.avvist('TE', krav('2026-09-16'))).toBe('DATOEN_KAN_IKKE_ENDRES');
    expect(s.avvist('TE', krav('2026-09-15'))).toBeNull();
  });

  it('gir hver kravpost sin egen innsigelse', () => {
    const s = paaberopt();
    const [a, b] = varsler(s, varsel('34.1.3', 'Betong'), varsel('34.1.3', 'Armering'));
    s.send(
      'TE',
      vederlagskrav([saerskilt('Betong', { varsel: a }), saerskilt('Armering', { varsel: b })])
    );
    const svaret = { aksepterer: true, vurdering: 'godkjent' };
    s.send('BH', {
      type: 'brev',
      svar: [
        vederlagssvar(s, {
          P1: { ...svaret, saerskilt_varslet_i_tide: false, begrenset_beloep: 0 },
          P2: { ...svaret, saerskilt_varslet_i_tide: true },
        }),
      ],
    });
    const u = s.u();
    const varslene = u.varsleneVedSvaret[u.spor.vederlag.gjeldendeSvar!.id]!;
    expect(varslene.map((v) => v.varsel)).toEqual([a, b]);
  });
});

describe('varselet etter punkt 34.1.2 (VS-U163 punkt 2, VS-U164)', () => {
  it('kan sendes etter kravet, og endrer ikke hvilket varsel svaret gjelder', () => {
    const s = paaberopt(SVIKT);
    s.send('TE', vederlagskrav([FAST]));
    const krav = s.u().spor.vederlag.gjeldendeKrav!.id;
    hovedvarsel(s);
    s.send('BH', forSent(s));
    expect(innsigelsenGjelder(s)).toBe(krav);
    hovedvarsel(s);
    expect(s.u().spor.vederlag.gjeldendeSvar).not.toBeNull();
  });

  it('er det første av varslene som er sendt til og med kravet', () => {
    const s = paaberopt(SVIKT);
    const foerste = hovedvarsel(s);
    hovedvarsel(s);
    s.send('TE', vederlagskrav([FAST]));
    s.send('BH', forSent(s));
    expect(innsigelsenGjelder(s)).toBe(foerste);
  });

  it('er ikke et varsel gitt etter en annen bestemmelse', () => {
    const s = paaberopt(SVIKT);
    varsler(s, varsel('34.4', 'Graving'));
    s.send('TE', vederlagskrav([FAST]));
    s.send('BH', forSent(s));
    expect(innsigelsenGjelder(s)).toBe(s.u().spor.vederlag.gjeldendeKrav!.id);
  });

  it('kan være det samme brevet når kravet viser til det', () => {
    const s = paaberopt(SVIKT);
    const [id] = varsler(s, varsel('34.4', 'Graving'));
    s.send('TE', vederlagskrav([FAST], { viser_til: [{ varsel: id }] }));
    s.send('BH', forSent(s));
    expect(innsigelsenGjelder(s)).toBe(id);
  });

  it('kan stå i et dokument kravet viser til', () => {
    const s = paaberopt(SVIKT);
    const d = dokument(s, '2026-09-20', { hjemmel: '34.1.2' });
    s.send('TE', vederlagskrav([FAST], { viser_til: [d()] }));
    expect(brevteksten(s)).toContain('20. september 2026');
    s.send('BH', forSent(s));
    expect(innsigelsenGjelder(s)).toBe(d().varsel);
    expect(brevteksten(s)).toContain('20. september 2026');
    expect(utledJournal(s.journal, KJERNE).begrensninger).toEqual([]);
  });

  describe('i et kort brev etter kravet', () => {
    const vis = (...til: Data[]) => ({ type: 'viser_til_varsel', til });

    it('gjelder neste svar, og endrer ikke svaret eller retten til å godta det', () => {
      const s = paaberopt(SVIKT);
      s.send('TE', vederlagskrav([FAST]));
      const krav = s.u().spor.vederlag.gjeldendeKrav!.id;
      s.send('BH', forSent(s));
      const foer = s.u().spor.vederlag.gjeldendeSvar!;
      const d = dokument(s, '2026-09-20', { hjemmel: '34.1.2' });
      s.send('TE', vis(d()));
      expect(s.u().spor.vederlag).toMatchObject({
        gjeldendeKrav: { id: krav },
        gjeldendeSvar: { id: foer.id },
      });
      expect(innsigelsenGjelder(s)).toBe(krav);
      const aksept = {
        type: 'aksept',
        spor: 'vederlag',
        svar: foer.id,
        regelversjon: KJERNE.regler.versjon,
      };
      expect(s.avvist('TE', aksept)).toBeNull();
      const { svar } = forSent(s);
      s.send('BH', { type: 'revisjon', erstatter: foer.id, svar: svar[0] });
      expect(innsigelsenGjelder(s)).toBe(d().varsel);
    });

    it('kan ikke ha en senere dato enn kravet, men den samme', () => {
      const s = paaberopt(SVIKT);
      s.send('TE', vederlagskrav([FAST]));
      const sendt = dagen(s);
      const d = dokument(s, '2026-09-20', { hjemmel: '34.1.2' });
      expect(s.avvist('TE', vis(d(0, neste(sendt))))).toBe('VARSEL_ETTER_KRAVET');
      expect(s.avvist('TE', vis(d(0, sendt)))).toBeNull();
    });

    it('viser ikke til et varsel kravet alt bygger på', () => {
      const s = paaberopt(SVIKT);
      const id = hovedvarsel(s);
      const d = dokument(s, '2026-09-20', { hjemmel: '34.1.2' });
      expect(s.avvist('TE', vis(d()))).toBe('INGEN_KRAV');
      s.send('TE', vederlagskrav([FAST]));
      expect(s.avvist('TE', vis({ varsel: id }))).toBe('SAMME_VARSEL');
      s.send('TE', vis(d()));
      expect(s.avvist('TE', vis(d()))).toBe('SAMME_VARSEL');
    });

    it('kan vise til varselet igjen når kravet som viste til det, er trukket (VS-U163 punkt 2, VS-U164, #3603)', () => {
      const s = paaberopt(SVIKT);
      const d = dokument(s, '2026-09-20', { hjemmel: '34.1.2' });
      s.send('TE', vederlagskrav([FAST], { viser_til: [d()] }));
      s.send('TE', { type: 'trekk', spor: 'vederlag' });
      expect(s.avvist('TE', vederlagskrav([FAST], { viser_til: [d()] }))).toBeNull();
      s.send('TE', vederlagskrav([FAST]));
      const nytt = s.u().spor.vederlag.gjeldendeKrav!.id;
      expect(varseletFoerBrevet(s.u(), '34.1.2')).toBe(nytt);
      const bruktAv = () =>
        varsleneSomKanVelgesEtter(s.u(), '34.1.2').find((v) => v.valg.varsel === d().varsel)!
          .bruktAv;
      expect(bruktAv()).toEqual([]);
      s.send('TE', vis(d()));
      expect(varseletFoerBrevet(s.u(), '34.1.2')).toBe(d().varsel);
      expect(bruktAv()).toEqual([nytt]);
      expect(s.avvist('TE', vis(d()))).toBe('SAMME_VARSEL');
      expect(utledJournal(s.journal, KJERNE).begrensninger).toEqual([]);
    });

    it('kontrollsak: viser det nye kravet selv til dokumentet etter trekket, avvises brevet (#3603)', () => {
      const s = paaberopt(SVIKT);
      const d = dokument(s, '2026-09-20', { hjemmel: '34.1.2' });
      s.send('TE', vederlagskrav([FAST], { viser_til: [d()] }));
      s.send('TE', { type: 'trekk', spor: 'vederlag' });
      s.send('TE', vederlagskrav([FAST], { viser_til: [d()] }));
      expect(s.avvist('TE', vis(d()))).toBe('SAMME_VARSEL');
    });
  });
});

describe('et lagret krav som ikke henger sammen', () => {
  const medVarsel = (endre: (v: Kravpostvarsel) => Data) => {
    const s = paaberopt();
    const [id] = varsler(s, varsel('34.4', 'Graving'));
    s.send('TE', vederlagskrav([{ ...REGNING, varsler: [{ hjemmel: '34.4', varsel: id }] }]));
    const journal = structuredClone(s.journal);
    const [krav] = journal.at(-1)!.data.krav as { kravposter: { varsler: unknown[] }[] }[];
    const post = krav!.kravposter[0]!;
    post.varsler = post.varsler.map((v) => endre(v as Kravpostvarsel));
    return utledJournal(journal, KJERNE).forstaatt;
  };

  it('blir ikke forstått når brevet ikke har varselet, eller datoen er en annen', () => {
    expect(medVarsel((v) => ({ ...v }))).toBe(true);
    expect(medVarsel((v) => ({ ...v, id: randomUUID() }))).toBe(false);
    expect(medVarsel((v) => ({ ...v, henvisning: { ...v.henvisning, dato: '2026-09-02' } }))).toBe(
      false
    );
  });
});
