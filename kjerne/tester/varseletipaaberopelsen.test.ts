/**
 * Varselet etter punkt 32.2 påberopelsen bygger på: påberopelsen selv, et tidligere brev eller et dokument
 * (VS-U146 punkt 9, 10 og 17 og V1). Kilden er hva påberopelsen kan vise til og hva brevet skal si.
 * Ordlyden er et arbeidsvalg, og testene fastholder den.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { datoeneVedVarselet } from '../utledning/varselsdatoene.ts';
import type { Journalrad, VarselIPaaberopelsen } from '../typer.ts';
import { SOM_BREV } from './brevet.ts';
import {
  type Data,
  FRISTKRAV,
  KLAR_OVER,
  laast,
  MOTTATT,
  PAABEROPELSE,
  sak,
  svar,
  utenFelt,
} from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

const PAALEGG = { hovedkategori: 'endring', underkategori: 'irregulaer_endring', ...MOTTATT };
const SVIKT = { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER };
const VARSEL = { avsender: 'TE', art: 'varsel', spor: 'forhold', hjemmel: '32.2' };

const KRAVET_OM_FRIST = FRISTKRAV;

const paaberop = (varsler?: unknown[], innhold: Data = PAALEGG): Data => ({
  ...PAABEROPELSE,
  innhold,
  ...(varsler ? { varsler } : {}),
});
const tekst = (rad: Journalrad) => laast(rad).join('\n').replaceAll('\u00a0', ' ');

interface Lagt {
  dokument: string;
  varsel: string;
}
function leggTil(s: Sak, punkt: Data = VARSEL, sendt = '2026-09-20', rest: Data = {}): Lagt {
  const rad = s.send('TE', {
    type: 'registrert_brev',
    innhold: [punkt],
    sendt,
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
    ...rest,
  });
  const [p] = rad.data.innhold as { id: string; varsel_id?: string }[];
  return { dokument: rad.event_id, varsel: p!.varsel_id ?? p!.id };
}
const den = (d: Lagt, dato = '2026-09-20') => ({ ...d, dato });

/** Varslene den gjeldende påberopelsen bygger på. */
const varslene = (s: Sak): readonly VarselIPaaberopelsen[] =>
  s.u().spor.forhold.gjeldendeKrav!.varsler!;

const besvar = (s: Sak, iTide: boolean): Journalrad => {
  const { gjeldendeKrav, gjeldendeSvar } = s.u().spor.forhold;
  const svaret = svar('forhold', gjeldendeKrav!.id, {
    resultat: 'avslaatt',
    grunnlag_varslet_i_tide: iTide,
  });
  return s.send(
    'BH',
    gjeldendeSvar
      ? { type: 'revisjon', erstatter: gjeldendeSvar.id, svar: svaret }
      : { type: 'brev', svar: [svaret] }
  );
};

describe('varselet i et dokument (VS-U146 punkt 10)', () => {
  it('gir påberopelsen ID-en til varselet, dokumentet og datoen, og brevet nevner det', () => {
    const s = sak();
    const d = leggTil(s);
    const brevet = tekst(s.send('TE', paaberop([den(d)])));
    expect(varslene(s)).toEqual([
      { id: d.varsel, hjemmel: '32.2', henvisning: { dokument: d.dokument, dato: '2026-09-20' } },
    ]);
    expect(brevet).toContain(
      'Påberopelsen bygger på varselet etter punkt 32.2 i totalentreprenørens brev av 20. september 2026.'
    );
    expect(brevet).not.toContain('Brevet er varsel');
  });

  it('står foran innsigelsen, som gjelder det, og ikke påberopelsen', () => {
    const s = sak();
    s.send('TE', paaberop([den(leggTil(s))]));
    expect(tekst(besvar(s, false))).toContain(
      'Byggherren gjør gjeldende at varselet i totalentreprenørens brev av 20. september 2026 kom for sent.'
    );
    const nytt = tekst(besvar(s, true));
    expect(nytt).toContain('Byggherren har ingen innsigelse mot varselet.');
    expect(nytt).not.toMatch(/kom (for sent|i tide)|gir opp|frafalt/);
  });

  it('kan være sendt før pålegget ble mottatt, og samme dag som påberopelsen, men ikke etter', () => {
    const s = sak();
    const d = leggTil(s);
    expect(s.avvist('TE', paaberop([den(d, '2026-09-01')]))).toBeNull();
    expect(s.avvist('TE', paaberop([den(d, '2026-10-03')]))).toBeNull();
    expect(s.avvisning('TE', paaberop([den(d, '2026-10-04')]))).toEqual({
      regel: 'DATO_ETTER_BREVET',
      melding:
        'Totalentreprenøren har oppgitt at varselet i dokumentet ble sendt 4. oktober 2026, etter brevets dato 3. oktober 2026.',
    });
    expect(s.avvist('TE', paaberop([den(d, '2026-02-30')]))).toBe('UGYLDIG_FORM');
  });

  it.each([
    ['et krav', { avsender: 'TE', art: 'krav', spor: 'forhold' }],
    ['et varsel fra byggherren', { ...VARSEL, avsender: 'BH' }],
  ])('avviser %s, og godtar varselet fra totalentreprenøren', (_, punkt) => {
    const s = sak();
    const feil = leggTil(s, punkt);
    const riktig = leggTil(s);
    expect(s.avvist('TE', paaberop([den(feil)]))).toBe('UKJENT_VARSEL');
    expect(s.avvist('TE', paaberop([den(riktig)]))).toBeNull();
  });

  it('avviser et varsel som ikke står i dokumentet, og et dokument som ikke finnes', () => {
    const s = sak();
    const [a, b] = [leggTil(s), leggTil(s)];
    expect(s.avvist('TE', paaberop([den({ ...a, varsel: b.varsel })]))).toBe('UKJENT_VARSEL');
    expect(s.avvist('TE', paaberop([den({ ...a, dokument: 'ingen' })]))).toBe('UKJENT_VARSEL');
    expect(s.avvist('TE', paaberop([{ varsel: a.varsel }]))).toBe('UKJENT_VARSEL');
    expect(s.avvist('TE', paaberop([den(a), den(b)]))).toBeNull();
    expect(s.avvist('TE', paaberop([den(a), den(a)]))).toBe('SAMME_VARSEL');
  });

  it('får sin egen ID når det ble gitt etter en annen bestemmelse (punkt 9)', () => {
    const s = sak();
    const d = leggTil(s, { ...VARSEL, spor: 'frist', hjemmel: '33.4' });
    const brevet = tekst(s.send('TE', paaberop([den(d)])));
    const [v] = varslene(s);
    expect(v!.id).not.toBe(d.varsel);
    expect(v!.henvisning).toEqual({ ...utenFelt(den(d), 'varsel'), element: d.varsel });
    expect(brevet).toContain(
      'Totalentreprenøren viser til totalentreprenørens brev av 20. september 2026 som varsel etter punkt 32.2.'
    );
    // ID-en følger varselet til den neste versjonen, enten den ene eller den andre brukes.
    s.send('TE', paaberop([den(d)]));
    expect(varslene(s)).toEqual([v]);
    s.send('TE', paaberop([{ varsel: v!.id }]));
    expect(varslene(s)).toEqual([v]);
  });

  it('gir saken som ikke forstått når raden viser til et varsel som ikke finnes', () => {
    const s = sak();
    s.send('TE', paaberop([den(leggTil(s))]));
    expect(s.u().begrensninger).toEqual([]);
    const [krav] = s.journal.at(-1)!.data.krav as { varsler: VarselIPaaberopelsen[] }[];
    krav!.varsler[0]!.id = randomUUID();
    expect(s.u().begrensninger.map((b) => b.grunn)).toEqual([
      expect.stringContaining('som ikke står i et dokument før den'),
    ]);
  });
});

describe('dokumentet rettes etter at påberopelsen viser til det (OV-U150 punkt 2)', () => {
  const rettelsene: [string, (s: Sak, d: Lagt) => void][] = [
    [
      'rettes til en annen dato',
      (s, d) => leggTil(s, VARSEL, '2026-09-25', { retter: d.dokument }),
    ],
    [
      'hører ikke til saken',
      (s, d) => void s.send('TE', { type: 'ikke_i_saken', retter: d.dokument }),
    ],
  ];

  it.each(rettelsene)('datoen i påberopelsen står når dokumentet %s', (_, rett) => {
    const s = sak();
    const d = leggTil(s);
    s.send('TE', paaberop([den(d)]));
    rett(s, d);
    const foer = varslene(s);
    expect(s.u().begrensninger).toEqual([]);
    expect(foer[0]!.henvisning.dato).toBe('2026-09-20');
    // Også i svaret og i en ny versjon som bygger på det samme varselet.
    expect(tekst(besvar(s, false))).toContain('brev av 20. september 2026 kom for sent');
    s.send('TE', paaberop([{ varsel: d.varsel }]));
    expect(varslene(s)).toEqual(foer);
    expect(s.avvisning('TE', paaberop([den(d, '2026-09-25')]))).toEqual({
      regel: 'VARSELDATOEN_KAN_IKKE_ENDRES',
      melding:
        'Påberopelsen bygger alt på varselet med datoen 20. september 2026, og en ny versjon kan ikke endre den.',
    });
  });

  it('avviser et rettet dokument ingen påberopelse viser til, og godtar det siste', () => {
    const s = sak();
    const d = leggTil(s);
    s.send('TE', paaberop(['paaberopelsen']));
    const rad = s.send('TE', {
      type: 'registrert_brev',
      innhold: [VARSEL],
      sendt: '2026-09-25',
      ...SOM_BREV,
      dokumentasjon: [randomUUID()],
      retter: d.dokument,
    });
    const [p] = rad.data.innhold as { varsel_id: string }[];
    expect(s.avvist('TE', paaberop([den(d)]))).toBe('REGISTRERINGEN_ER_RETTET');
    expect(
      s.avvist(
        'TE',
        paaberop([{ dokument: rad.event_id, varsel: p!.varsel_id, dato: '2026-09-25' }])
      )
    ).toBeNull();
  });
});

describe('varselet i et brev, og valget i en ny versjon (VS-U146 punkt 9)', () => {
  it('må velges i en ny versjon, og ikke i den første', () => {
    const s = sak();
    expect(s.avvist('TE', paaberop())).toBeNull();
    s.send('TE', paaberop());
    expect(s.avvist('TE', { ...paaberop(), varsler: undefined })).toBe('VARSELVALGET_MANGLER');
    expect(s.avvist('TE', paaberop(['paaberopelsen']))).toBeNull();
    expect(s.avvist('TE', paaberop([{ varsel: s.krav('forhold') }]))).toBeNull();
    expect(s.avvist('TE', paaberop([]))).toBe('UGYLDIG_FORM');
  });

  it('kan være den nye versjonen selv, og den neste bygger på det som sist ble valgt', () => {
    const s = sak();
    s.send('TE', paaberop());
    const [foerste] = varslene(s);
    const brevet = tekst(s.send('TE', paaberop(['paaberopelsen'])));
    expect(brevet).toContain('Brevet er varsel etter NS 8407 punkt 32.2.');
    expect(brevet).not.toContain('Påberopelsen bygger på');
    const [andre] = varslene(s);
    expect(andre!.id).not.toBe(foerste!.id);
    expect(tekst(besvar(s, false))).toContain('varselet i brev 2 av 3. oktober 2026 kom for sent');
    expect(tekst(s.send('TE', paaberop([{ varsel: andre!.id }])))).toContain(
      'Påberopelsen bygger på varselet etter punkt 32.2 i brev 2 av 3. oktober 2026.'
    );
  });

  it('kan være begge deler, og svaret nevner begge (VS-U166)', () => {
    const s = sak();
    s.send('TE', paaberop());
    const brevet = tekst(s.send('TE', paaberop([{ varsel: s.krav('forhold') }, 'paaberopelsen'])));
    expect(brevet).toContain('Brevet er varsel etter NS 8407 punkt 32.2.');
    expect(brevet).toContain('bygger på varselet etter punkt 32.2 i brev 1 av 2. oktober 2026.');
    expect(tekst(besvar(s, false))).toContain(
      'varslene i brev 1 av 2. oktober 2026 og brev 2 av 3. oktober 2026 kom for sent'
    );
  });

  it('kan være et krav eller et varsel etter en annen bestemmelse i et tidligere brev', () => {
    const s = sak();
    s.send('TE', paaberop());
    const varselet = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    const [u] = varselet.data.utsagn as { id: string }[];
    s.send('TE', KRAVET_OM_FRIST);
    const fristkravet = s.krav('frist');
    expect(s.avvist('TE', paaberop([{ varsel: fristkravet }]))).toBeNull();
    expect(tekst(s.send('TE', paaberop([{ varsel: u!.id }])))).toContain(
      'Totalentreprenøren viser til brev 2 av 3. oktober 2026 som varsel etter punkt 32.2.'
    );
    expect(tekst(besvar(s, false))).toContain('varselet i brev 2 av 3. oktober 2026 kom for sent');
    expect(s.u().begrensninger).toEqual([]);
  });

  it('er ikke et svar fra byggherren eller en ID som ikke finnes', () => {
    const s = sak();
    s.send('TE', paaberop());
    besvar(s, false);
    const svaret = s.u().spor.forhold.gjeldendeSvar!.id;
    expect(s.avvist('TE', paaberop([{ varsel: svaret }]))).toBe('UKJENT_VARSEL');
    expect(s.avvist('TE', paaberop([{ varsel: 'ingen' }]))).toBe('UKJENT_VARSEL');
    expect(s.avvist('TE', paaberop([{ varsel: s.krav('forhold') }]))).toBeNull();
  });

  it('er frivillig når forholdet ikke krever et varsel (VS-U167), og avvises i kravene om vederlag og frist', () => {
    const varslene = (varsler?: unknown[]) => {
      const s = sak();
      s.send('TE', paaberop(varsler, SVIKT));
      return s.u().spor.forhold.gjeldendeKrav!.varsler?.map((v) => v.hjemmel);
    };
    expect(varslene(['paaberopelsen'])).toEqual(['32.2']);
    expect(varslene()).toBeUndefined();
    const s = sak();
    s.send('TE', paaberop());
    expect(s.avvist('TE', { ...KRAVET_OM_FRIST, varsler: ['paaberopelsen'] })).toBe('UGYLDIG_FORM');
    expect(s.avvist('TE', KRAVET_OM_FRIST)).toBeNull();
  });
});

it('visningen får datoen for varselet påberopelsen bygger på, også fra et dokument', () => {
  const s = sak();
  const d = leggTil(s);
  s.send('TE', paaberop([den(d)]));
  expect(datoeneVedVarselet(s.u(), '32.2').varselet).toEqual({
    id: d.varsel,
    dokument: d.dokument,
    dato: '2026-09-20',
  });
  s.send('TE', paaberop(['paaberopelsen']));
  expect(datoeneVedVarselet(s.u(), '32.2').varselet).toMatchObject({ dato: '2026-10-04' });
});
