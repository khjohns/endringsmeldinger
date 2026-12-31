/** #3629, VS-U170, VS-U146 punkt 8–11 og OV-U150 punkt 2 og 3. */
import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { utledJournal } from '../kommandoer/skriving.ts';
import { varsleneEtterDato } from '../spor/forhold/utledning.ts';
import type { Dokumentpunkt, VarselIPaaberopelsen, Vedlegg } from '../typer.ts';
import { varsleneForFristkravet } from '../utledning/varslene.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { FRIST_FULLT, FRISTKRAV, KLAR_OVER, PAABEROPELSE, sak, svar } from './brevsak.ts';
import { tekst } from './omleggingsforloep.ts';

const dato = '2026-09-20';
const a = { art: 'varsel', avsender: 'TE', spor: 'forhold', hjemmel: '32.2' };
const b = { ...a, spor: 'frist', hjemmel: '33.4' };

function grunnlag(innhold = [a, b]) {
  const s = sak();
  const rad = s.send('TE', {
    type: 'registrert_brev',
    ...SOM_BREV,
    sendt: dato,
    dokumentasjon: [randomUUID()],
    innhold,
  });
  const valg = (i: number) => ({
    dokument: rad.event_id,
    varsel: (rad.data.innhold as Dokumentpunkt[])[i]!.varsel_id!,
    dato,
  });
  const paaberop = (i: number) => ({ ...PAABEROPELSE, varsler: [valg(i)] });
  return { s, rad, valg, paaberop };
}

it.each([
  [0, 0],
  [1, 1],
  [0, 1],
])(
  'punkt med indeks %i i påberopelsen og %i i fristkravet har hver sin dato og innsigelse',
  (i, j) => {
    const { s, valg, paaberop } = grunnlag();
    expect(s.avvist('TE', { ...PAABEROPELSE, varsler: undefined })).toBe('VARSELVALGET_MANGLER');
    const p = s.send('TE', paaberop(i));
    const f = s.send('TE', {
      ...FRISTKRAV,
      innhold: { ...FRISTKRAV.innhold, viser_til: [valg(j)] },
    });
    const les = () => {
      const u = s.u();
      expect(u.begrensninger).toEqual([]);
      return [
        varsleneEtterDato(u, u.spor.forhold.gjeldendeKrav)[0]!,
        varsleneForFristkravet(u, u.spor.frist.gjeldendeKrav!)[0]!,
      ] as const;
    };
    const [x, y] = les();
    expect(x.id).not.toBe(y.id);
    expect(x.henvisning.element ?? x.id).toBe(valg(i).varsel);
    expect(y.henvisning.element ?? y.id).toBe(valg(j).varsel);
    const datoer = () => les().map((v) => v.henvisning.dato);
    expect(datoer()).toEqual([dato, dato]);
    const rett = (varsel: string, til: string) =>
      s.send('TE', { type: 'retting_av_varseldato', varsel, til });
    rett(x.id, '2026-09-21');
    expect(datoer()).toEqual(['2026-09-21', dato]);
    rett(y.id, '2026-09-22');
    expect(datoer()).toEqual(['2026-09-21', '2026-09-22']);
    const bareFrist = i !== 0 || j !== 0;
    const svarPaaForhold = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'avslaatt',
          grunnlag_varslet_i_tide: bareFrist,
        }),
      ],
    });
    const svarPaaFrist = s.send('BH', {
      type: 'brev',
      svar: [
        bareFrist
          ? svar(
              'frist',
              s.krav('frist'),
              { ...FRIST_FULLT[0], frist_varsel_ok: false },
              { resultat: 'avslaatt', godkjent_dager: 0 }
            )
          : svar('frist', s.krav('frist'), ...FRIST_FULLT),
      ],
    });
    const foer = structuredClone(s.journal);
    rett(x.id, dato);
    expect(datoer()).toEqual([dato, '2026-09-22']);
    rett(y.id, dato);
    expect(datoer()).toEqual([dato, dato]);
    expect(s.journal.slice(0, foer.length)).toEqual(foer);
    expect(tekst(p)).toContain('20. september 2026');
    expect(tekst(f)).toContain('20. september 2026');
    if (bareFrist) {
      expect(tekst(svarPaaFrist)).toContain('22. september 2026');
      expect(tekst(svarPaaForhold)).not.toContain('kom for sent');
    } else {
      expect(tekst(svarPaaForhold)).toContain('21. september 2026');
      expect(tekst(svarPaaFrist)).toMatch(/Godkjent fristforlengelse.*20 dager/);
    }
  }
);

it('to varselpunkter i samme dokument kan skilles i påberopelsen', () => {
  const { s, paaberop } = grunnlag([b, b]);
  const ett = s.visRad('TE', paaberop(0))!;
  const to = s.visRad('TE', paaberop(1))!;
  expect(tekst(ett)).not.toBe(tekst(to));
});

it('påberopelsen legger ved dokumentet den viser til', () => {
  const { s, paaberop, rad } = grunnlag();
  const brev = s.send('TE', paaberop(0));
  expect(brev.data.dokumentasjon).toEqual(rad.data.dokumentasjon);
});

it('varsel etter punkt 33.4 brukt etter punkt 32.2 må ha en egen ID også ved gjenlesing', () => {
  const { s, paaberop, valg } = grunnlag();
  s.send('TE', paaberop(1));
  expect(s.u().forstaatt).toBe(true);
  const journal = structuredClone(s.journal);
  const krav = journal.at(-1)!.data.krav as { varsler: VarselIPaaberopelsen[] }[];
  const v = krav[0]!.varsler[0]!;
  v.id = valg(1).varsel;
  v.henvisning = { dokument: valg(1).dokument, dato };
  expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
});

it('to ulike varsler i ett dokument er ikke det samme varselet to ganger', () => {
  const { s, valg } = grunnlag([a, a]);
  const begge = (i: number) => ({ ...PAABEROPELSE, varsler: [valg(0), valg(i)] });
  expect(s.avvist('TE', begge(0))).toBe('SAMME_VARSEL');
  expect(s.avvist('TE', begge(1))).toBeNull();
});

it('retting og innsigelse skiller de to varslene etter punkt 32.2 i samme dokument', () => {
  function brevene(i: number) {
    const { s, valg, paaberop } = grunnlag([a, a]);
    s.send('TE', paaberop(i));
    const retting = s.send('TE', {
      type: 'retting_av_varseldato',
      varsel: valg(i).varsel,
      til: '2026-09-21',
    });
    const innsigelse = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'avslaatt',
          grunnlag_varslet_i_tide: false,
        }),
      ],
    });
    return { retting: tekst(retting), innsigelse: tekst(innsigelse) };
  }
  const ett = brevene(0);
  const to = brevene(1);
  expect.soft(ett.retting).not.toBe(to.retting);
  expect.soft(ett.innsigelse).not.toBe(to.innsigelse);
});

it('binder samme kildefil én gang for to punkter og beholder egne vedlegg', () => {
  const { s, rad, valg } = grunnlag([a, a]);
  const [fil] = rad.data.dokumentasjon as Vedlegg[];
  const eget = randomUUID();
  const brev = s.send('TE', {
    ...PAABEROPELSE,
    varsler: [valg(1), valg(0)],
    dokumentasjon: [eget, fil!.vedlegg_id.toUpperCase()],
  });
  expect(brev.data.dokumentasjon).toEqual([expect.objectContaining({ vedlegg_id: eget }), fil]);
  expect(tekst(brev)).toMatch(/punkt 2 i .*punkt 1 i /s);
  expect(s.u().begrensninger).toEqual([]);
});

it.each(['mangler', 'feil filnavn', 'feil sum', 'dobbelt'])(
  'gjenlesing kontrollerer vedlegget fra dokumentet (%s)',
  (feil) => {
    const { s, rad, paaberop } = grunnlag();
    const brev = s.send('TE', paaberop(1));
    const journal = structuredClone(s.journal);
    const data = journal.at(-1)!.data;
    const [fil] = structuredClone(rad.data.dokumentasjon) as Vedlegg[];
    if (feil === 'mangler') delete data.dokumentasjon;
    else if (feil === 'feil filnavn') data.dokumentasjon = [{ ...fil, filnavn: 'annen.pdf' }];
    else if (feil === 'feil sum') data.dokumentasjon = [{ ...fil, innhold_sha256: '0'.repeat(64) }];
    else data.dokumentasjon = [fil, fil];
    expect(utledJournal(journal, KJERNE).begrensninger).toContainEqual(
      expect.objectContaining({ hendelse: brev.event_id })
    );
  }
);

it('gjenlesing krever valget og punktet som står i påberopelsen', () => {
  const { s, valg, paaberop } = grunnlag([a, a]);
  s.send('TE', paaberop(0));
  for (const feil of ['uten valg', 'annet punkt', 'etter påberopelsen']) {
    const journal = structuredClone(s.journal);
    const [k] = journal.at(-1)!.data.krav as { varsler?: VarselIPaaberopelsen[] }[];
    const v = k!.varsler![0]!;
    if (feil === 'uten valg') delete k!.varsler;
    else if (feil === 'annet punkt') v.id = valg(1).varsel;
    else v.henvisning.dato = '2026-10-04';
    expect.soft(utledJournal(journal, KJERNE).forstaatt, feil).toBe(false);
  }
});

it('et punkt etter en annen bestemmelse beholder egen ID, kilde og rettet dato', () => {
  const { s, valg, paaberop } = grunnlag([b, b]);
  expect(s.avvist('TE', { ...PAABEROPELSE, varsler: [valg(0), valg(0)] })).toBe('SAMME_VARSEL');
  s.send('TE', paaberop(0));
  const id = s.u().spor.forhold.gjeldendeKrav!.varsler![0]!.id;
  const ny = '2026-09-21';
  s.send('TE', { type: 'retting_av_varseldato', varsel: id, til: ny });
  s.send('TE', { ...PAABEROPELSE, varsler: [{ ...valg(0), dato: ny }] });
  expect(s.u().begrensninger).toEqual([]);
  for (const endring of [
    { id: randomUUID() },
    { id: valg(1).varsel },
    { henvisning: { dokument: valg(0).dokument, element: valg(1).varsel, dato: ny } },
    { henvisning: { dokument: valg(0).dokument, element: valg(0).varsel, dato } },
  ]) {
    const journal = structuredClone(s.journal);
    const [k] = journal.at(-1)!.data.krav as { varsler: VarselIPaaberopelsen[] }[];
    Object.assign(k!.varsler[0]!, endring);
    expect.soft(utledJournal(journal, KJERNE).forstaatt, JSON.stringify(endring)).toBe(false);
  }
});

it('en ny versjon kan vise til samme varsel, men ikke bytte dokument eller spor', () => {
  const { s, paaberop, valg } = grunnlag();
  s.send('TE', paaberop(1));
  const id = s.u().spor.forhold.gjeldendeKrav!.varsler![0]!.id;
  const kilde = valg(1);
  const ny = (dokument: string) => ({
    ...PAABEROPELSE,
    varsler: [{ ...kilde, dokument, varsel: id }],
  });
  const foer = structuredClone(s.journal);
  expect(s.avvist('TE', ny(randomUUID()))).toBe('UKJENT_VARSEL');
  expect(s.journal).toEqual(foer);
  s.send('TE', ny(kilde.dokument));
  expect(s.u().spor.forhold.gjeldendeKrav!.varsler).toEqual([
    {
      id,
      hjemmel: '32.2',
      henvisning: { dokument: kilde.dokument, element: kilde.varsel, dato: kilde.dato },
    },
  ]);
  const journal = structuredClone(s.journal);
  (journal.find((r) => r.event_id === kilde.dokument)!.data.innhold as Dokumentpunkt[])[1]!.spor =
    'forhold';
  expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
});

it('gjenlesing avviser retting til samme dato eller etter påberopelsen', () => {
  const { s, valg, paaberop } = grunnlag();
  s.send('TE', paaberop(0));
  s.send('TE', { type: 'retting_av_varseldato', varsel: valg(0).varsel, til: '2026-09-21' });
  for (const til of [dato, '2026-10-04']) {
    const journal = structuredClone(s.journal);
    (journal.at(-1)!.data.utsagn as { til: string }[])[0]!.til = til;
    expect.soft(utledJournal(journal, KJERNE).forstaatt, til).toBe(false);
  }
});

it('gjenlesing avviser at dokumentvalget forsvinner når brevet også er varsel', () => {
  const { s, valg } = grunnlag();
  s.send('TE', { ...PAABEROPELSE, varsler: [valg(0), 'paaberopelsen'] });
  expect(s.u().begrensninger).toEqual([]);
  const journal = structuredClone(s.journal);
  const [k] = journal.at(-1)!.data.krav as { varsler: VarselIPaaberopelsen[] }[];
  k!.varsler.shift();
  expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
});

it('en senere varslingsplikt endrer ikke en frivillig påberopelse uten valg (VS-U167, MM-U60)', () => {
  const { s } = grunnlag();
  s.send('TE', {
    ...PAABEROPELSE,
    innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    varsler: undefined,
  });
  expect(s.u().spor.forhold.gjeldendeKrav!.varsler).toBeUndefined();
  const regler = {
    ...KJERNE.regler,
    versjon: KJERNE.regler.versjon + 1,
    gjelderVarslingsplikten: () => true,
  };
  expect(utledJournal(s.journal, { ...KJERNE, regler }).begrensninger).toEqual([]);
});

it('avviser et punkt med feil spor før brevet skrives', () => {
  const { s, rad, paaberop } = grunnlag();
  (rad.data.innhold as Dokumentpunkt[])[1]!.spor = 'forhold';
  expect(s.avvist('TE', paaberop(1))).toBe('UKJENT_VARSEL');
});
