/** #3629. Samme innsigelse i utkast, vurdering, sendt brev og gjenlest svar. */
import { expect, it } from 'vitest';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import { innholdIFristen } from '../spor/frist/format.ts';
import { fristskjema } from '../spor/frist/kommando.ts';
import { KJERNE } from '../versjon.ts';
import { minnebane } from './bane.ts';
import { type Data, FRISTKRAV, svar } from './brevsak.ts';
import { sakskodeFra } from './brukerforloep.ts';
import { kjoer } from './kjoerer.ts';
import { forhold, svikt, tekst } from './omleggingsforloep.ts';

function toFrister() {
  const s = svikt();
  forhold(s, { resultat: 'godkjent' });
  const rad = s.send('BH', {
    type: 'foresporsel',
    spor: 'frist',
    hjemmel: '33.6.2',
    gjelder: 'Hvor lenge er pelingen forsinket?',
  });
  const foresporsler = [
    {
      hendelse: rad.event_id,
      element: (rad.data.utsagn as { id: string }[])[0]!.id,
      dato: '2026-10-04',
    },
  ];
  s.send('TE', {
    ...FRISTKRAV,
    innhold: {
      svarer_paa: foresporsler,
      frister: [
        { navn: 'Overtakelse', dager: 14 },
        { navn: 'Fasade', dager: 5 },
      ],
    },
    utdypning: 'Forsinkelsen er to uker for overtakelsen og fem dager for fasaden.',
  });
  const krav = s.u().spor.frist.gjeldendeKrav!;
  const [a, b] = innholdIFristen(krav).frister.map((f) => f.id);
  const v = {
    frist_varsel_ok: true,
    foresporsler,
    foresporsel_svar_ok: true,
    vilkar_oppfylt: true,
    spesifisert_krav_ok: true,
    frister: [{ dager: 14 }, { dager: 5 }],
  };
  const skjema = (endring: Data) =>
    fristskjema(
      {
        spor: 'frist',
        gjelder: krav.id,
        regelversjon: KJERNE.regler.versjon,
        vurderinger: { ...v, ...endring },
        resultat: {},
      },
      s.u()
    );
  const brev = (endring: Data, foerste: Data, andre: Data) => ({
    type: 'brev',
    svar: [
      svar(
        'frist',
        krav.id,
        { ...v, ...endring },
        {
          frister: [
            { gjelder: a, ...foerste },
            { gjelder: b, ...andre },
          ],
        }
      ),
    ],
  });
  return { s, a, b, skjema, brev };
}

const nullDager = { resultat: 'avslaatt', godkjent_dager: 0 };
const alle = { resultat: 'godkjent', godkjent_dager: 14 };
const fem = { resultat: 'godkjent', godkjent_dager: 5 };

it.each([
  ['33.4', 'frist_varsel_ok'],
  ['33.6.2', 'foresporsel_svar_ok'],
] as const)(
  'VS-U146 nr. 12 og VS-U169. Et nytt svar krever et nytt valg før innsigelsen etter %s gir vilkår for dagene',
  (hjemmel, felt) => {
    const { s, skjema, brev, a } = toFrister();
    const aapent = { [felt]: undefined };
    const tap = { spoersmaal: 'hvis_tapt', gjelder: a };
    expect(skjema(aapent).stilt).not.toContainEqual(tap);
    s.send('BH', brev({ [felt]: false }, nullDager, nullDager));
    const etter = skjema(aapent);
    expect(etter.ubesvart).toEqual([{ spoersmaal: felt }]);
    expect(etter.standpunkter.find((p) => p.gjelder === a)?.forutsetninger).toEqual([]);
    expect(etter.stilt).not.toContainEqual(tap);
    expect(etter.ugyldig).toEqual([]);
    const gjentar = skjema({ [felt]: false });
    expect(gjentar.valgfri).toContainEqual(tap);
    expect(gjentar.standpunkter.find((p) => p.gjelder === a)?.forutsetninger).toEqual([
      { innsigelse: hjemmel },
    ]);
    expect(skjema({ [felt]: true }).stilt).not.toContainEqual(tap);
    expect(skjema({ ...aapent, vilkar_oppfylt: false }).stilt).not.toContainEqual(tap);
    const gammelVerdi = skjema({
      ...aapent,
      frister: [{ dager: 14, hvis_tapt: 15 }, { dager: 5 }],
    });
    expect(gammelVerdi.stilt).not.toContainEqual(tap);
    expect(gammelVerdi.ugyldig).toEqual([tap]);
  }
);

it.each([false, true])(
  '33.6.2. To frister gir én feil på det felles spørsmålet, to samtidige feil = %s',
  (begge) => {
    const { s, skjema, brev } = toFrister();
    const v = {
      foresporsel_svar_ok: false,
      mener_om_svaret: '',
      ...(begge && { begrunnelse_ikke_svar: true }),
    };
    const foer = structuredClone(s.journal);
    expect(skjema(v).ugyldig).toEqual([{ spoersmaal: 'foresporsel_svar_ok' }]);
    expect(s.avvisning('BH', brev(v, nullDager, nullDager))).toMatchObject({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('mener_om_svaret'),
    });
    expect(s.journal).toEqual(foer);
    s.send(
      'BH',
      brev({ foresporsel_svar_ok: false, mener_om_svaret: 'for_sent' }, nullDager, nullDager)
    );
  }
);

it.each(['ingen', 'Fasade', 'begge'])(
  'LV-U107 og VS-U146 nr. 15. En innsigelse som ikke rammer noen frist, gir ikke vilkår for dagene. Unntak etter 33.4 for %s',
  (unntatt) => {
    const { s, skjema, brev, a, b } = toFrister();
    const begge = unntatt === 'begge';
    const fasade = unntatt !== 'ingen';
    const unntak = { gjelder_ikke: ['33.4'] };
    const v = {
      frist_varsel_ok: false,
      frister: [
        { dager: 14, ...(begge && unntak) },
        { dager: 5, ...(fasade && unntak) },
      ],
    };
    const { standpunkter } = skjema(v);
    const vilkaar = [{ innsigelse: '33.4' }];
    expect(standpunkter.find((p) => p.gjelder === a)?.forutsetninger).toEqual(begge ? [] : vilkaar);
    expect(standpunkter.find((p) => p.gjelder === b)?.forutsetninger).toEqual(
      fasade ? [] : vilkaar
    );
    const rad = s.send('BH', brev(v, begge ? alle : nullDager, fasade ? fem : nullDager));
    const lest = s.u().spor.frist.gjeldendeSvar!;
    expect(lest.utregning.frister).toMatchObject([
      { gjelder: a, godkjent_dager: begge ? 14 : 0 },
      { gjelder: b, godkjent_dager: fasade ? 5 : 0 },
    ]);
    const innhold = tekst(rad);
    expect(innhold.includes('Innsigelsen gjelder ikke fristen «Fasade».')).toBe(fasade);
    expect(innhold.includes('Innsigelsen gjelder ikke fristen «Overtakelse».')).toBe(begge);
    expect(lest.beslutningsgrunnlag.godkjenner_hele_kravet).toBe(false);
    const forutsetning = /gjelder bare dersom innsigelsen om for sent varsel etter punkt 33\.4/;
    if (begge) {
      for (const p of standpunkter.filter(
        (p) => p.art === 'hindring' || p.hjemmel === '33.6.2' || p.art === 'spesifisering'
      ))
        expect.soft(p.forutsetninger, p.hjemmel ?? p.art).toEqual([]);
      expect.soft(innhold).not.toMatch(forutsetning);
      expect(innhold).not.toContain('Hvis innsigelsen etter punkt 33.4 ikke fører frem');
    } else if (!fasade) expect(innhold).toMatch(forutsetning);
  }
);

it('EO-U73 ledd 2. Uttrykkelig nullstilling av 20 dager kan ikke kombineres med fire godkjente dager', async () => {
  const saker = ['EO-1', 'KOE-2'].map((kode) =>
    minnebane({ sakskode: sakskodeFra(kode), tom: kode === 'EO-1' })
  );
  const steg = [
    {
      handling: 'utstede_endringsordre',
      sak: 'EO-1',
      sakstittel: 'Fristforlengelse',
      omfatter: [],
      beskrivelse: 'Flytting av fundamentet.',
      poster: [
        {
          spor: 'frist',
          navn: 'F1',
          omtale: 'Overtakelse.',
          gjelder: [],
          frister: [{ frist_id: 1, dager: 20 }],
        },
      ],
    },
    {
      handling: 'krav',
      sak: 'KOE-2',
      spor: 'forhold',
      navn: 'K2-g',
      underkategori: 'endringsordre',
      bestrider: { sak: 'EO-1', utsagn: ['F1'] },
    },
    {
      handling: 'krav',
      sak: 'KOE-2',
      spor: 'frist',
      navn: 'K2-f',
      frister: [{ frist_id: 1, dager: 40 }],
    },
  ];
  const k = await kjoer(
    { id: 'nullstilling', rader: [], start: null, steg, kontroller: [] },
    minnebane(),
    { saker }
  );
  const u = await k.iSak('KOE-2', () => k.utledning());
  const gjelder = innholdIFristen(u.spor.frist.gjeldendeKrav!).frister[0]!.id;
  const handling = {
    handling: 'brev',
    sak: 'KOE-2',
    navn: 'S2',
    svar: [
      {
        spor: 'frist',
        navn: 'S2-f',
        varsel_i_tide: true,
        spesifisering_i_tide: true,
        hindring: true,
        frister: [{ dager: 0, blir_null: true }],
      },
    ],
  };
  expect(await k.prov(handling)).toMatchObject({ godtatt: true });
  const avvist = await k.prov(handling, (kommando) => {
    const utkast = (kommando.svar as Svarutkast[])[0]!;
    expect(fristskjema(utkast, u).ugyldig).toEqual([]);
    (utkast.vurderinger.frister as Data[])[0]!.dager = 4;
    expect
      .soft(fristskjema(utkast, u).ugyldig)
      .toContainEqual(expect.objectContaining({ gjelder }));
  });
  expect(avvist).toMatchObject({
    godtatt: false,
    avvisning: { regel: 'UGYLDIG_VURDERING', melding: expect.stringMatching(/blir_null.*0 dager/) },
  });
});

// LV-U107. Standpunktet for Fasade kan bare avhenge av 33.4 der de to
// innsigelsene faktisk rammer samme frist. I kontrollparet gjelder begge Overtakelse.
it.each([
  ['33.6.2', false],
  ['33.6.2', true],
  ['33.6.1', false],
  ['33.6.1', true],
] as const)(
  'LV-U107. 33.4 gjelder bare Overtakelse. %s gjelder Fasade og også Overtakelse = %s',
  (hjemmel, overlapper) => {
    const { s, a, b, brev, skjema } = toFrister();
    const v3 = hjemmel === '33.6.1';
    const v = {
      frist_varsel_ok: false,
      ...(v3 ? { spesifisert_krav_ok: false } : { foresporsel_svar_ok: false }),
      frister: [
        {
          dager: 14,
          hvis_tapt: 4,
          ...(!overlapper && { gjelder_ikke: [hjemmel] }),
          ...(overlapper && v3 && { dager_maatte_forstaa: 7 }),
        },
        {
          dager: 5,
          gjelder_ikke: ['33.4'],
          ...(v3 ? { dager_maatte_forstaa: 2 } : { hvis_tapt: 2 }),
        },
      ],
    };
    const utkast = skjema(v);
    expect(utkast).toMatchObject({ ugyldig: [], ubesvart: [] });
    const annet = utkast.standpunkter.find((p) =>
      v3 ? p.art === 'spesifisering' : p.hjemmel === hjemmel
    )!;
    const felles = { innsigelse: '33.4' };
    const nytt = { innsigelse: hjemmel };
    expect(utkast.standpunkter.find((p) => p.gjelder === a)?.forutsetninger).toEqual(
      overlapper ? [felles, nytt] : [felles]
    );
    expect(utkast.standpunkter.find((p) => p.gjelder === b)?.forutsetninger).toEqual([nytt]);
    const rad = s.send(
      'BH',
      brev(
        v,
        { resultat: 'delvis_godkjent', godkjent_dager: 4 },
        { resultat: 'delvis_godkjent', godkjent_dager: 2 }
      )
    );
    const lest = s.u().spor.frist.gjeldendeSvar!;
    expect(lest.utregning.frister).toMatchObject([
      { gjelder: a, godkjent_dager: 4 },
      { gjelder: b, godkjent_dager: 2 },
    ]);
    const innhold = tekst(rad);
    expect(innhold).toContain('Innsigelsen gjelder ikke fristen «Fasade».');
    expect(innhold.includes('Innsigelsen gjelder ikke fristen «Overtakelse».')).toBe(!overlapper);
    expect.soft(annet.forutsetninger).toEqual(overlapper ? [felles] : []);
    const punkt = v3 ? '«Kravet om antall dager»' : '«Svaret»';
    const vilkaar =
      innhold.match(
        /For fristen «Overtakelse» gjelder [^.]*?bare dersom innsigelsen etter punkt 33\.4 ikke fører frem\./g
      ) ?? [];
    expect(
      vilkaar.some((linje) => linje.includes(punkt)),
      innhold
    ).toBe(overlapper);
  }
);

// BL-11 og LV-U108. Art og vilkår skal stemme med resten av det samlede brevet.
// Arbeidsvalg: også ved et unntak vises begge tall for Overtakelse i sammendraget.
it.each([false, true])(
  'Samlet svar. 7 eller 14 dager for Overtakelse etter 33.6.1, Fasade unntatt = %s',
  (unntatt) => {
    const s = svikt();
    s.send('TE', {
      ...FRISTKRAV,
      innhold: {
        frister: [
          { navn: 'Overtakelse', dager: 14 },
          { navn: 'Fasade', dager: 5 },
        ],
      },
      utdypning: 'Forsinkelsen er to uker for overtakelsen og fem dager for fasaden.',
    });
    const [a, b] = innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister.map((f) => f.id);
    const svarPaaFristen = svar(
      'frist',
      s.krav('frist'),
      {
        frist_varsel_ok: true,
        vilkar_oppfylt: true,
        spesifisert_krav_ok: false,
        frister: [
          { dager: 14, dager_maatte_forstaa: 7 },
          { dager: 5, ...(unntatt ? { gjelder_ikke: ['33.6.1'] } : { dager_maatte_forstaa: 2 }) },
        ],
      },
      {
        frister: [
          { gjelder: a, resultat: 'delvis_godkjent', godkjent_dager: 7 },
          { gjelder: b, ...(unntatt ? fem : { resultat: 'delvis_godkjent', godkjent_dager: 2 }) },
        ],
      }
    );
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { resultat: 'godkjent' }, {}, null),
        svarPaaFristen,
      ],
    });
    const lest = s.u().spor.frist.gjeldendeSvar!;
    expect(lest.utregning.frister).toMatchObject([
      {
        gjelder: a,
        alternativer: [
          { ved: 'begrensning', dager: 7 },
          { ved: 'ellers', dager: 14 },
        ],
      },
      {
        gjelder: b,
        alternativer: unntatt
          ? [{ ved: 'ellers', dager: 5 }]
          : [
              { ved: 'begrensning', dager: 2 },
              { ved: 'ellers', dager: 5 },
            ],
      },
    ]);
    const [oversikt, resten] = tekst(rad).split('1 Forholdet\n');
    expect(resten).toContain('33.6.1');
    expect(resten).toContain('7 dager');
    const svarcelle = oversikt!
      .split('\n')
      .find((l) => l.includes('Fristforlengelse\t'))!
      .split('\t')[2]!;
    expect(svarcelle).toContain('Overtakelse 7 dager');
    expect(svarcelle).toContain(unntatt ? 'Fasade 5 dager' : 'Fasade 2 dager');
    expect.soft(svarcelle).toContain('33.6.1');
    expect(svarcelle).toContain('14 dager');
  }
);
