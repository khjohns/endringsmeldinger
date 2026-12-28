/** #3631 steg 4A. MM-U79 og VS-U146 punkt 8–15. Prøv det sendte svaret før og etter lesing. */
import { expect, it } from 'vitest';
import { utledJournal } from '../kommandoer/skriving.ts';
import { avvikFraFormatet } from './formatprove.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, PAABEROPELSE, sak, svar, vederlagskrav } from './brevsak.ts';
import {
  DELVIS,
  FAST,
  REGNING,
  SAERSKILT,
  dokument,
  forhold,
  paaberopt,
  postene,
  samletForholdsvarsel,
  svarVederlag,
  svikt,
  toEnhetsprisvarsler,
  varselbytte,
  varsle,
  type Sak,
} from './omleggingsforloep.ts';
import type { Journalrad } from '../typer.ts';

function lagret(journal: Journalrad[], hjemmel: string) {
  const svaret = (journal.at(-1)!.data.svar as Data[])[0]!;
  return ((svaret.innsigelser ?? svaret.standpunkter) as Data[]).find((p) =>
    hjemmel === '34.4' ? p.art === 'merknad' : p.hjemmel === hjemmel
  )!;
}

function kontroller(s: Sak, hjemmel: string, mener: string, mot: string[], utpekt = false) {
  const journal = structuredClone(s.journal);
  expect(avvikFraFormatet(journal.at(-1)!)).toEqual([]);
  const spor = hjemmel === '32.2' ? 'forhold' : 'vederlag';
  const u = utledJournal(journal, KJERNE);
  expect(u.begrensninger).toEqual([]);
  expect(lagret(journal, hjemmel)).toMatchObject({ mener, mot_varslene: mot });
  expect(u.spor[spor].gjeldendeSvar!.standpunkter).toContainEqual(
    expect.objectContaining({
      art: 'rettidighet',
      hjemmel,
      iTide: false,
      mener,
      ...(utpekt ? { motVarslene: mot } : { alleVarslene: mot }),
    })
  );
  for (const felt of ['mener', 'mot_varslene']) {
    const ugyldig = structuredClone(journal);
    delete lagret(ugyldig, hjemmel)[felt];
    expect(utledJournal(ugyldig, KJERNE).forstaatt, felt).toBe(false);
  }
  for (const feil of [
    ['ukjent'],
    [mot[0], mot[0]],
    [],
    'uten_varsel',
    ...(mot.length > 1 ? [[mot[0]]] : []),
  ]) {
    const ugyldig = structuredClone(journal);
    lagret(ugyldig, hjemmel).mot_varslene = feil;
    expect(utledJournal(ugyldig, KJERNE).forstaatt, String(feil)).toBe(false);
  }
}

it('samlet innsigelse etter punkt 32.2 gjelder begge varslene (VS-U166)', () => {
  const { s } = samletForholdsvarsel();
  const mot = s.u().spor.forhold.gjeldendeKrav!.varsler!.map((v) => v.id);
  expect(mot).toHaveLength(2);
  kontroller(s, '32.2', 'for_sent', mot);
});

it('punkt 34.1.2 omfatter dokumentet og kravet selv, uten senere eget varsel (VS-U163 punkt 2–3 og VS-U164)', () => {
  const s = svikt();
  const d = dokument(s, '34.1.2', '2026-09-25');
  s.send('TE', vederlagskrav([FAST], { viser_til: [d, { kravet: true }] }));
  const henvisninger = s.u().spor.vederlag.gjeldendeKrav!.innhold.viser_til as { id: string }[];
  const krav = henvisninger[1]!.id;
  expect(krav).not.toBe(s.krav('vederlag'));
  s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
  svarVederlag(
    s,
    { P1: DELVIS },
    { hovedkrav_varslet_i_tide: false, mener_om_varselet: 'mangler' }
  );
  kontroller(s, '34.1.2', 'mangler', [d.varsel, krav]);
});

it('etter byttet gjelder innsigelsen bare Armering (VS-U146 punkt 11)', () => {
  const { s } = varselbytte('Armering');
  kontroller(s, '34.1.3', 'for_sent', [postene(s)[0]!.varsler![1]!.id], true);
});

it.each(['for_sent', 'mangler', 'for_sent_og_mangler'])(
  'punkt 34.3.3 med to dokumenter og «%s» gjelder begge når svaret ikke avgrenser innsigelsen',
  (mener) => {
    const { s } = toEnhetsprisvarsler(false);
    const mot = postene(s)[0]!.varsler!.map((v) => v.id);
    svarVederlag(s, {
      P1: {
        aksepterer: true,
        godtar_justering: false,
        varslet_i_tide: false,
        mener_om_varselet: mener,
      },
    });
    kontroller(s, '34.3.3', mener, mot);
  }
);

it('svaret på eget varsel lagrer innsigelsen med varselets ID (VS-U146 punkt 16)', () => {
  const s = paaberopt();
  const [a] = varsle(s, '34.1.3', 'Betong');
  s.send('BH', {
    type: 'brev',
    svar: [svar('vederlag', a!.varsel, { varslet_i_tide: false }, {}, null)],
  });
  const p = lagret(s.journal, '34.1.3');
  expect(s.u().begrensninger).toEqual([]);
  expect(p).toMatchObject({ gjelder: a!.varsel, mener: 'for_sent' });
  delete p.mener;
  expect(s.u().forstaatt).toBe(false);
});

it('samme dokument etter to bestemmelser gir to ulike innsigelser (VS-U146 punkt 8)', () => {
  const s = sak();
  const d = dokument(s, '32.2', '2026-10-01');
  s.send('TE', { ...PAABEROPELSE, varsler: [d] });
  s.send('TE', vederlagskrav([FAST], { viser_til: [d] }));
  forhold(s, {
    resultat: 'godkjent',
    grunnlag_varslet_i_tide: false,
    mener_om_varselet: 'for_sent_og_mangler',
  });
  kontroller(s, '32.2', 'for_sent_og_mangler', [d.varsel]);
  const [v] = s.u().spor.vederlag.gjeldendeKrav!.innhold.viser_til as { id: string }[];
  expect(v!.id).not.toBe(d.varsel);
  svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: false });
  kontroller(s, '34.1.2', 'for_sent', [v!.id]);
  const feil = structuredClone(s.journal);
  lagret(feil, '34.1.2').mot_varslene = [d.varsel];
  expect(utledJournal(feil, KJERNE).forstaatt).toBe(false);
});

it('merknaden etter punkt 34.4 gjelder bare det utpekte dokumentet på P1 (VS-U146 punkt 15)', () => {
  const s = paaberopt();
  const d = dokument(s, '34.4', '2026-09-25', 'Graving');
  const [b] = varsle(s, '34.4', 'Pigging');
  s.send(
    'TE',
    vederlagskrav([{ ...REGNING, varsler: [d, b].map((v) => ({ hjemmel: '34.4', ...v })) }, FAST])
  );
  svarVederlag(s, {
    P1: {
      aksepterer: true,
      varslet_i_tide: false,
      mener_om_varselet: 'mangler',
      mot_varslene: [d.varsel],
    },
    P2: DELVIS,
  });
  kontroller(s, '34.4', 'mangler', [d.varsel], true);
  expect(lagret(s.journal, '34.4')).toMatchObject({ gjelder: postene(s)[0]!.id, utpekt: true });
  const feil = structuredClone(s.journal);
  delete lagret(feil, '34.4').utpekt;
  expect(utledJournal(feil, KJERNE).forstaatt).toBe(false);
});

it('uten varselvalg ved svikt lagres ingen oppdiktet varsel-ID (VS-U167)', () => {
  const s = svikt();
  forhold(s, {
    resultat: 'godkjent',
    grunnlag_varslet_i_tide: false,
    mener_om_varselet: 'mangler',
  });
  expect(avvikFraFormatet(s.journal.at(-1)!)).toEqual([]);
  expect(lagret(s.journal, '32.2')).toMatchObject({
    mener: 'mangler',
    mot_varslene: 'uten_varsel',
  });
  expect(s.u().spor.forhold.gjeldendeSvar!.standpunkter[0]).toMatchObject({ alleVarslene: [] });
  delete lagret(s.journal, '32.2').mot_varslene;
  expect(s.u().forstaatt).toBe(false);
});

it('et senere bytte kan ikke flytte innsigelsen til det nye varselet (VS-U146 punkt 11 og MM-U79)', () => {
  const s = paaberopt();
  const [a, b] = varsle(s, '34.1.3', 'Betong', 'Armering');
  s.send('TE', vederlagskrav([{ ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', ...a }] }]));
  svarVederlag(s, {
    P1: {
      ...DELVIS,
      saerskilt_varslet_i_tide: false,
      saerskilt_mener_om_varselet: 'for_sent_og_mangler',
      begrenset_beloep: 40000,
    },
  });
  kontroller(s, '34.1.3', 'for_sent_og_mangler', [a!.varsel]);
  const rad = lagret(s.journal, '34.1.3');
  s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b] });
  expect(postene(s)[0]!.varsler).toMatchObject([{ id: b!.varsel }]);
  expect(s.u().spor.vederlag.gjeldendeSvar!.standpunkter[0]).toMatchObject({
    alleVarslene: [a!.varsel],
  });
  rad.mot_varslene = [b!.varsel];
  expect(s.u().forstaatt).toBe(false);
});

it('et eget varsel kan ikke erstattes med et annet etter samme bestemmelse i standpunktet', () => {
  const s = paaberopt();
  const [a, b] = varsle(s, '34.1.3', 'Betong', 'Armering');
  s.send('BH', {
    type: 'brev',
    svar: [
      svar(
        'vederlag',
        a!.varsel,
        { varslet_i_tide: false, mener_om_varselet: 'mangler' },
        {},
        null
      ),
    ],
  });
  const p = lagret(s.journal, '34.1.3');
  expect(s.u().spor.vederlag.svarPaaVarsler[0]!.standpunkter[0]).toMatchObject({
    gjelder: a!.varsel,
    mener: 'mangler',
  });
  p.gjelder = b!.varsel;
  expect(s.u().begrensninger).toContainEqual(
    expect.objectContaining({ grunn: expect.stringContaining('gjelder ikke varselet') })
  );
});
