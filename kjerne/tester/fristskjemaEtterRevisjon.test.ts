/** #3629. Svarutkast på ett fristkrav og veien til enighet etter en ny kravversjon. */
import { expect, it } from 'vitest';
import { enighetsveien } from '../kommandoer/handlinger.ts';
import { fristskjema } from '../spor/frist/kommando.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, FRISTKRAV, svar } from './brevsak.ts';
import { paaberopt, tekst } from './omleggingsforloep.ts';

function fristkrav(medForesporsel = false) {
  const s = paaberopt();
  const f = medForesporsel
    ? s.send('BH', {
        type: 'foresporsel',
        spor: 'frist',
        hjemmel: '33.6.2',
        gjelder: 'Hvor lenge blir pelingen forsinket?',
      })
    : null;
  const foresporsler = f
    ? [
        {
          hendelse: f.event_id,
          element: (f.data.utsagn as { id: string }[])[0]!.id,
          dato: '2026-10-03',
        },
      ]
    : [];
  const frist = { navn: 'Sluttfristen', dager: 14 };
  const rad = s.send('TE', {
    ...FRISTKRAV,
    innhold: { frister: [frist], ...(f && { svarer_paa: foresporsler }) },
    utdypning: 'Pelingen er forsinket i fjorten dager.',
  });
  const id = (rad.data.krav as { frister: { id: string }[] }[])[0]!.frister[0]!.id;
  const v = {
    frist_varsel_ok: true,
    vilkar_oppfylt: true,
    spesifisert_krav_ok: true,
    ...(f && { foresporsler, foresporsel_svar_ok: false }),
    frister: [{ dager: 14 }],
  };
  const skjema = (endring: Data) =>
    fristskjema(
      {
        spor: 'frist',
        gjelder: s.krav('frist'),
        regelversjon: KJERNE.regler.versjon,
        vurderinger: { ...v, ...endring },
        resultat: {},
      },
      s.u()
    );
  const brev = (endring: Data, resultat: string, dager: number, utenForbehold = false) => ({
    type: 'brev',
    svar: [
      svar(
        'frist',
        s.krav('frist'),
        { ...v, ...endring },
        {
          frister: [{ gjelder: id, resultat, godkjent_dager: dager }],
        },
        utenForbehold ? null : undefined
      ),
    ],
  });
  return { s, id, skjema, brev };
}

it('33.6.1. En ubesvart spesifisering gjør ikke et tall som ikke er etterspurt, ugyldig', () => {
  const { s, id, skjema, brev } = fristkrav();
  const v = { spesifisert_krav_ok: false, frister: [{ dager: 14, dager_maatte_forstaa: 4 }] };
  s.send('BH', brev(v, 'delvis_godkjent', 4));
  expect(innsigelseneFoer(s.u(), 'frist', s.krav('frist'))).toContainEqual(
    expect.objectContaining({ hjemmel: '33.6.1' })
  );
  const tall = { spoersmaal: 'dager_maatte_forstaa', gjelder: id };
  const aapent = skjema({ spesifisert_krav_ok: undefined });
  expect(aapent.ubesvart).toEqual([{ spoersmaal: 'spesifisert_krav_ok' }]);
  expect(aapent.stilt).not.toContainEqual(tall);
  expect.soft(aapent.ugyldig).toEqual([]);
  const gjentar = skjema({ spesifisert_krav_ok: false });
  expect(gjentar.stilt).toContainEqual(tall);
  expect(gjentar.ubesvart).toEqual([tall]);
  expect(gjentar.ugyldig).toEqual([]);
  expect(skjema(v)).toMatchObject({ ubesvart: [], ugyldig: [] });
  expect(skjema({ spesifisert_krav_ok: true })).toMatchObject({ ubesvart: [], ugyldig: [] });
});

it('Ved revisjon med begge innsigelser kan BH ikke sende uten å svare på 33.6.1', () => {
  const { s, id, skjema, brev } = fristkrav();
  const valg = (tall: number) => ({
    frist_varsel_ok: false,
    spesifisert_krav_ok: false,
    frister: [{ dager: 14, dager_maatte_forstaa: 8, hvis_tapt: tall }],
  });
  s.send('BH', brev(valg(4), 'delvis_godkjent', 4));
  const foer = structuredClone(s.journal);
  const revisjon = (v: Data, dager: number) => ({
    type: 'revisjon',
    erstatter: s.u().spor.frist.gjeldendeSvar!.id,
    svar: brev(v, 'delvis_godkjent', dager).svar[0],
  });
  const aapent = { ...valg(9), spesifisert_krav_ok: undefined };
  expect(skjema(aapent).ubesvart).toEqual([{ spoersmaal: 'spesifisert_krav_ok' }]);
  expect(s.avvisning('BH', revisjon(aapent, 9))).toMatchObject({
    regel: 'UGYLDIG_VURDERING',
    melding: expect.stringContaining('spesifisert_krav_ok'),
  });
  expect(skjema(valg(9)).ugyldig).toEqual([{ spoersmaal: 'hvis_tapt', gjelder: id }]);
  expect(s.avvisning('BH', revisjon(valg(9), 9))).toMatchObject({
    regel: 'UGYLDIG_VURDERING',
    melding: expect.stringContaining('hvis_tapt'),
  });
  expect(s.journal).toEqual(foer);
  s.send('BH', revisjon(valg(8), 8));
});

it.each([undefined, 'for_sent', 'mangler', 'for_sent_og_mangler'])(
  'VS-U163 nr. 5. Svaret på forespørselen kan bestrides med valget %s',
  (mener) => {
    const { s, skjema, brev } = fristkrav(true);
    const v = mener === undefined ? {} : { mener_om_svaret: mener };
    expect(skjema(v)).toMatchObject({ ubesvart: [], ugyldig: [] });
    const rad = s.send('BH', brev(v, 'avslaatt', 0));
    expect(tekst(rad)).toContain('33.6.2');
    expect(s.u().begrensninger).toEqual([]);
  }
);

it('33.6.2. En tom streng er et ugyldig valg i utkastet og avvises ved sending', () => {
  const { s, skjema, brev } = fristkrav(true);
  const foer = structuredClone(s.journal);
  const v = { mener_om_svaret: '' };
  expect(s.avvisning('BH', brev(v, 'avslaatt', 0))).toMatchObject({
    regel: 'UGYLDIG_VURDERING',
    melding: expect.stringContaining('mener_om_svaret'),
  });
  expect(s.journal).toEqual(foer);
  expect(skjema(v).ugyldig).toEqual([{ spoersmaal: 'foresporsel_svar_ok' }]);
});

it.each([false, true])(
  'KA-U92. Etter økning til 18 dager er det avgjørende om svaret på 14 dager nevner en innsigelse, unntak for eneste frist = %s',
  (unntatt) => {
    const { s, id, brev } = fristkrav();
    const v = unntatt
      ? { frist_varsel_ok: false, frister: [{ dager: 14, gjelder_ikke: ['33.4'] }] }
      : {};
    const rad = s.send('BH', brev(v, 'godkjent', 14, true));
    expect(tekst(rad)).not.toContain('Forbehold');
    if (unntatt) expect(tekst(rad)).toContain('kom for sent');
    else expect(tekst(rad)).not.toContain('kom for sent');
    const svaret = s.u().spor.frist.gjeldendeSvar!;
    expect(svaret.utregning.frister).toMatchObject([{ gjelder: id, godkjent_dager: 14 }]);
    s.send('TE', {
      ...FRISTKRAV,
      innhold: { frister: [{ id, navn: 'Sluttfristen', dager: 18 }] },
      utdypning: 'Pelingen ble fire dager mer forsinket enn først beregnet.',
    });
    expect(s.u().begrensninger).toEqual([]);
    expect(enighetsveien(s.u(), 'frist')).toEqual(
      unntatt
        ? { art: 'nytt_svar', grunn: 'innsigelse', svar: svaret.id }
        : {
            art: 'nytt_krav',
            innhold: { frister: [{ id, navn: 'Sluttfristen', dager: 14 }] },
            svar: svaret.id,
          }
    );
  }
);

it.each([false, true])(
  'RS-40, VS-U169. Byggherren kan endre tapstallet etter 33.6.2 bare hvis fremdriften ble hindret, hindring = %s',
  (hindret) => {
    const { s, id, skjema, brev } = fristkrav(true);
    const v = { vilkar_oppfylt: hindret };
    const felt = { spoersmaal: 'hvis_tapt', gjelder: id };
    const utkast = skjema(v);
    expect(utkast).toMatchObject({ ubesvart: [], ugyldig: [] });
    const medAatte = { ...v, frister: [{ dager: 14, hvis_tapt: 8 }] };
    if (hindret) {
      expect(utkast.stilt).toContainEqual(felt);
      expect(utkast.valgfri).toContainEqual(felt);
      s.send('BH', brev(medAatte, 'delvis_godkjent', 8));
    } else {
      expect(s.avvisning('BH', brev(medAatte, 'avslaatt', 0))).toMatchObject({
        regel: 'UGYLDIG_VURDERING',
        melding: expect.stringMatching(/hvis_tapt.*0.*hindret/),
      });
      s.send('BH', brev(v, 'avslaatt', 0));
      expect.soft(utkast.stilt).not.toContainEqual(felt);
      expect.soft(utkast.valgfri).not.toContainEqual(felt);
    }
    expect(s.u().spor.frist.gjeldendeSvar?.utregning.frister).toMatchObject([
      {
        gjelder: id,
        alternativer: hindret
          ? [
              { ved: 'tap', dager: 8 },
              { ved: 'ellers', dager: 14 },
            ]
          : [
              { ved: 'tap', dager: 0 },
              { ved: 'manglende_hindring', dager: 0 },
              { ved: 'ellers', dager: 14 },
            ],
      },
    ]);
  }
);
