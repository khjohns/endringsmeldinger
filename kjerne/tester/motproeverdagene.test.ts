/** #3629. VS-U146 nr. 12 og 15, VS-U163 nr. 6, VS-U165, VS-U169, MM-U60 nr. 1–5. */
import { expect, it } from 'vitest';
import { lagIFristen } from '../spor/frist/kommando.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, FRISTKRAV, svar } from './brevsak.ts';
import { forhold, godta, svikt, tekst } from './omleggingsforloep.ts';

const nullDager = { resultat: 'avslaatt', godkjent_dager: 0 };
const fire = { resultat: 'delvis_godkjent', godkjent_dager: 4 };
const fjorten = { resultat: 'godkjent', godkjent_dager: 14 };

function krav(godkjent = true) {
  const s = svikt();
  if (godkjent) forhold(s, { resultat: 'godkjent' });
  const rad = s.send('TE', {
    ...FRISTKRAV,
    innhold: { frister: [{ navn: 'Overtakelse', dager: 14 }] },
  });
  const id = (rad.data.krav as { frister: { id: string }[] }[])[0]!.frister[0]!.id;
  const brev = (frist: Data, resultat: Data, hele: Data = {}) => ({
    type: 'brev',
    svar: [
      svar(
        'frist',
        s.krav('frist'),
        {
          frist_varsel_ok: false,
          spesifisert_krav_ok: true,
          vilkar_oppfylt: true,
          frister: [{ dager: 14, ...frist }],
          ...hele,
        },
        { frister: [{ gjelder: id, ...resultat }] }
      ),
    ],
  });
  return { s, id, brev };
}

type Lagret = { standpunkter: (Data & { id: string })[]; beslutningsgrunnlag: Data };

it('RS-29 og RS-40. Fire ved tap kan ikke stå foran null ved manglende hindring', () => {
  const { s, brev } = krav();
  const utenHindring = { vilkar_oppfylt: false };
  const foer = structuredClone(s.journal);
  expect.soft(s.avvisning('BH', brev({ hvis_tapt: 4 }, nullDager, utenHindring))).toMatchObject({
    regel: 'UGYLDIG_VURDERING',
    melding: expect.stringContaining('hvis_tapt'),
  });
  expect(s.journal).toEqual(foer);
  expect(s.avvist('BH', brev({ hvis_tapt: 4 }, fire))).toBeNull();
});

it('4 foran 0 avvises ved gjenlesing, men manglende tapstall gir 0 (RS-40)', () => {
  const { s, brev } = krav();
  s.send('BH', brev({}, nullDager, { vilkar_oppfylt: false }));
  expect(s.u().spor.frist.gjeldendeSvar?.utregning.frister).toMatchObject([{ godkjent_dager: 0 }]);
  const kopi = structuredClone(s.journal);
  const [lagret] = kopi.at(-1)!.data.svar as Lagret[];
  lagret!.standpunkter.find((p) => p.art === 'dager')!.hvis_tapt = 4;
  expect(utledJournal(kopi, KJERNE).forstaatt).toBe(false);
});

it('sammenfall med 14 dager når det ikke står noen innsigelse i svaret (SU-03)', () => {
  const { s, brev, id } = krav();
  s.send('BH', brev({}, fjorten, { frist_varsel_ok: true }));
  expect(s.u().spor.frist.enighet?.grunnlag.utfall.frister).toEqual([{ gjelder: id, dager: 14 }]);
});

it('innsigelsen i brevet krever godtakelse selv når den eneste fristen er unntatt (VS-U146 nr. 12)', () => {
  const { s, brev, id } = krav();
  const rad = s.send('BH', brev({ gjelder_ikke: ['33.4'] }, fjorten));
  const u = s.u();
  expect(u.forstaatt).toBe(true);
  expect(tekst(rad)).toContain('kom for sent');
  expect(u.spor.frist.gjeldendeSvar?.utregning.frister).toMatchObject([{ godkjent_dager: 14 }]);
  expect.soft(u.spor.frist.gjeldendeSvar?.beslutningsgrunnlag.godkjenner_hele_kravet).toBe(false);
  expect(u.spor.frist.enighet).toBeNull();
  godta(s, 'frist');
  expect(s.u().spor.frist.enighet?.grunnlag.utfall.frister).toEqual([{ gjelder: id, dager: 14 }]);
});

it.each([undefined, true])(
  'utkast med 20 dager ved tap og ellers 14, spesifisering i tide = %s',
  (spesifisertKravOk) => {
    const { s, id } = krav();
    const lag = lagIFristen(
      {
        spor: 'frist',
        gjelder: s.krav('frist'),
        regelversjon: KJERNE.regler.versjon,
        resultat: {},
        vurderinger: {
          frist_varsel_ok: false,
          vilkar_oppfylt: true,
          spesifisert_krav_ok: spesifisertKravOk,
          frister: [{ dager: 14, hvis_tapt: 20 }],
        },
      },
      s.u(),
      KJERNE.regler
    );
    expect(lag.ugyldig).toContainEqual({ spoersmaal: 'hvis_tapt', gjelder: id });
  }
);

it.each(['tap', 'unntak', 'uten innsigelse'])(
  'sammendraget ved avslag på forholdet viser at dagene er betinget, %s (VS-U169)',
  (variant) => {
    const { s, brev } = krav(false);
    const begge =
      variant === 'tap'
        ? brev({ hvis_tapt: 4 }, fire)
        : variant === 'unntak'
          ? brev({ gjelder_ikke: ['33.4'] }, fjorten)
          : brev({}, fjorten, { frist_varsel_ok: true });
    const rad = s.send('BH', {
      ...begge,
      svar: [svar('forhold', s.krav('forhold'), { resultat: 'avslaatt' }, {}, null), ...begge.svar],
    });
    const oversikt = tekst(rad).split('1 Forholdet\n')[0]!;
    const dager = variant === 'tap' ? 4 : 14;
    expect(oversikt).toContain('1 Forholdet');
    expect(oversikt).toContain(`Overtakelse 14 dager\tPå vilkårene i del 1: ${dager} dager`);
  }
);

it.each([false, true])(
  'regelendring. Innsigelsen var uten virkning ved sending, eget tapstall = %s (MM-U60)',
  (medTall) => {
    const { s, brev } = krav();
    s.send(
      'BH',
      brev({ dager: 10, ...(medTall ? { hvis_tapt: 4 } : {}) }, medTall ? fire : nullDager)
    );
    expect(s.u().begrensninger).toEqual([]);
    // Samme endring i den fryste virkningen som i regelendring.test.ts. Dagene er under kravet
    // også med den tidligere regelen. Godkjenningen av hele kravet er derfor uendret.
    const kopi = structuredClone(s.journal);
    const [lagret] = kopi.at(-1)!.data.svar as Lagret[];
    const [varsel, ...resten] = lagret!.standpunkter;
    expect(varsel).toMatchObject({ hjemmel: '33.4', i_tide: false });
    Object.assign(lagret!.beslutningsgrunnlag, {
      regelversjon: KJERNE.regler.versjon - 1,
      virkninger: resten.map(({ id }) => ({ standpunkt: id, lag: 1 })),
      uten_virkning: [varsel!.id],
    });
    const u = utledJournal(kopi, KJERNE);
    expect(u.begrensninger).toEqual([]);
    expect(u.spor.frist.gjeldendeSvar?.utregning.frister).toMatchObject([{ godkjent_dager: 10 }]);
  }
);
