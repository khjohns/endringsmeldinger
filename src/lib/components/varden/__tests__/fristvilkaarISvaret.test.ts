/** #3629, LV-U107, LV-U108 og #2156. Fra valgene i Varden til kjernens svarskjema og brev. */
import { expect, it } from 'vitest';
import { KJERNE } from '#kjerne/versjon.ts';
import { fristskjema } from '#kjerne/spor/frist/kommando.ts';
import { innholdIFristen } from '#kjerne/spor/frist/format.ts';
import { forhold, svikt, tekst } from '#kjerne/tester/omleggingsforloep.ts';
import {
  fristsvaret,
  tomFrist,
  tomtFristsvar,
  valgFraFristsvaret,
  type Fristsvarvalg,
} from '../fristsvar';
import { innsigelseneISkjemaet, varsleneSomVelgesPaaNytt, varselsvalget } from '../innsigelser';

function saken(flere = false) {
  const s = svikt();
  forhold(s, { resultat: 'godkjent' });
  s.send('TE', {
    type: 'krav',
    spor: 'frist',
    innhold: {
      frister: [
        { navn: 'Overtakelse', dager: 14 },
        ...(flere ? [{ navn: 'Fasade', dager: 5 }] : []),
      ],
    },
    utdypning: 'Forsinket grunnarbeid.',
  });
  const u = s.u();
  const krav = u.spor.frist.gjeldendeKrav!;
  const [a, b] = innholdIFristen(krav).frister.map((f) => f.id);
  const valg: Fristsvarvalg = {
    ...tomtFristsvar(),
    varselITide: false,
    spesifisertITide: false,
    hindret: true,
    frister: { [a]: { ...tomFrist(), dager: 'alle', maatteForstaa: '8', hvisTapt: '4' } },
  };
  const brev = () => fristsvaret(valg, u, KJERNE.regler)!;
  const skjema = () => fristskjema(brev().svar[0], u);
  return { s, a, b, valg, brev, skjema };
}

it('LV-U107 og LV-U108. Uten hindring er begge avslått. Bare fasaden begrenses etter 33.6.1', () => {
  const { s, a, b, valg, brev, skjema } = saken(true);
  valg.varselITide = true;
  valg.hindret = false;
  valg.frister[a].gjelderIkke = ['33.6.1'];
  valg.frister[b] = { ...tomFrist(), dager: 'alle', maatteForstaa: '2' };
  expect(skjema().ugyldig).toEqual([]);
  expect(skjema().ubesvart).toEqual([]);
  expect(brev().svar[0].vurderinger.frister).toEqual([
    { dager: 14, gjelder_ikke: ['33.6.1'] },
    { dager: 5, dager_maatte_forstaa: 2 },
  ]);
  const sendt = s.send('BH', brev());
  const lest = s.u().spor.frist.gjeldendeSvar!;
  expect(lest.utregning.frister).toMatchObject([
    { gjelder: a, godkjent_dager: 0, subsidiaert_godkjent_dager: 14 },
    { gjelder: b, godkjent_dager: 0, subsidiaert_godkjent_dager: 5 },
  ]);
  const ord = tekst(sendt);
  expect(ord).toContain('Kravet om antall dager punkt 33.6.1');
  expect(ord).toContain('Byggherren avslår derfor kravet om fristforlengelse.');
  const [overtakelse, fasade] = ord.slice(ord.indexOf('Overtakelse\tKrevd')).split('Fasade\tKrevd');
  expect(overtakelse).toContain('hvis forholdet har hindret fremdriften 14 dager');
  expect(overtakelse).not.toContain('33.6.1');
  expect(fasade).toContain('hvis forholdet har hindret fremdriften 2 dager');
  expect(fasade).toContain(
    'hvis forholdet har hindret fremdriften og innsigelsen etter punkt 33.6.1 ikke fører frem 5 dager'
  );
  expect(ord).toContain('Innsigelsen gjelder ikke fristen «Overtakelse».');
  expect(ord).toContain(
    'For fristen «Fasade» gjelder standpunktet under «Kravet om antall dager» bare dersom'
  );
});

// #2156: prøv hvert ugyldig tall når grensen det avhenger av er avklart.
// Listen trenger ikke inneholde alle avvisningsgrunner samtidig (SpoersmaalISvaret).
it.each(['20', '-1', ''])(
  '#2156. Tapstallet kan fortsatt ikke sendes etter retting av godkjente dager «%s»',
  (dager) => {
    const { s, a, valg, skjema, brev } = saken();
    valg.spesifisertITide = true;
    valg.frister[a].dager = 'deler';
    valg.frister[a].deldager = dager;
    valg.frister[a].hvisTapt = '15';
    const tap = { spoersmaal: 'hvis_tapt', gjelder: a };
    const godkjent = { spoersmaal: 'dager', gjelder: a };
    const felt = skjema();
    expect(felt.ubesvart).toEqual(dager ? [] : [godkjent]);
    expect(felt.stilt).toContainEqual(tap);
    if (dager) expect(felt.ugyldig).toContainEqual(godkjent);
    else expect(felt.ugyldig).toEqual([tap]);
    expect(s.avvisning('BH', brev())?.regel).toBe('UGYLDIG_VURDERING');
    valg.frister[a].deldager = '14';
    expect(skjema().ugyldig).toEqual([tap]);
    expect(s.avvisning('BH', brev())).toMatchObject({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('hvis_tapt'),
    });
    valg.frister[a].hvisTapt = '14';
    expect(skjema().ugyldig).toEqual([]);
    expect(s.avvisning('BH', brev())).toBeNull();
  }
);

it('#2156. 15 dager ved tap og 15 etter 33.6.1 mot 14 krevde, dagene ubesvart', () => {
  const { a, valg, skjema } = saken();
  valg.frister[a].dager = null;
  valg.frister[a].maatteForstaa = '15';
  valg.frister[a].hvisTapt = '15';
  const tap = { spoersmaal: 'hvis_tapt', gjelder: a };
  const begrenset = { spoersmaal: 'dager_maatte_forstaa', gjelder: a };
  const felt = skjema();
  expect(felt.ubesvart).toEqual([{ spoersmaal: 'dager', gjelder: a }]);
  expect(felt.ugyldig).toContainEqual(begrenset);
  expect(felt.ugyldig).not.toContainEqual({ spoersmaal: 'dager', gjelder: a });
  valg.frister[a].maatteForstaa = '8';
  expect(skjema().ugyldig).toEqual([tap]);
  valg.frister[a].hvisTapt = '8';
  expect(skjema().ugyldig).toEqual([]);
});

it('Revisjon med to stående innsigelser sender begge standpunktene, og utelater et skjult tall ved frafall', () => {
  const { s, a, brev } = saken();
  const rad = s.send('BH', brev());
  const u = s.u();
  const { gjeldendeKrav, gjeldendeSvar } = u.spor.frist;
  const valg = valgFraFristsvaret(
    gjeldendeSvar!,
    gjeldendeKrav!,
    varsleneSomVelgesPaaNytt(u, 'frist', rad.event_id)
  );
  const tidligere = innsigelseneISkjemaet(u, 'frist');
  valg.frister[a].hvisTapt = '9';
  const utkast = () =>
    fristsvaret(
      {
        ...valg,
        varselITide: varselsvalget(tidligere, '33.4', valg.varselITide).iTide,
        spesifisertITide: varselsvalget(tidligere, '33.6.1', valg.spesifisertITide).iTide,
      },
      u,
      KJERNE.regler
    )!.svar[0];
  expect(utkast().vurderinger).toMatchObject({
    frist_varsel_ok: false,
    spesifisert_krav_ok: false,
    frister: [{ dager: 14, hvis_tapt: 9, dager_maatte_forstaa: 8 }],
  });
  expect(fristskjema(utkast(), u).ugyldig).toEqual([{ spoersmaal: 'hvis_tapt', gjelder: a }]);
  valg.spesifisertITide = true;
  expect(utkast().vurderinger.frister).toEqual([{ dager: 14, hvis_tapt: 9 }]);
  expect(fristskjema(utkast(), u).ugyldig).toEqual([]);
});
