/** Skjemaene for de korte brevene når dokumentet med varselet er rettet (VS-U182, VS-U146 punkt 11). */
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/svelte';
import { PAABEROPELSE } from '#kjerne/tester/brevsak.ts';
import { forhold } from '#kjerne/tester/omleggingsforloep.ts';
import { DOKUMENTET, medVarselet, varselIDokument } from '#kjerne/tester/rettetvarsel.ts';
import { VARSELSPOR } from '#kjerne/typer.ts';
import { varselendringen, varseletIBrevet } from '../varselbrevet';
import { tekst, visSaken } from './dokumentsak';

afterEach(cleanup);

const knapp = async (name: RegExp | string) =>
  fireEvent.click((await screen.findAllByRole('button', { name }))[0]!);
const utenHarde = (t: string | null) => (t ?? '').replaceAll('\u00a0', ' ');
const siden = () => utenHarde(tekst(document.body));
const NYTT = 'totalentreprenørens brev av 17. september 2026';

describe.each(['32.2', '33.4', '34.1.2', '34.1.3', '34.3.3', '34.4'] as const)(
  'varselet etter punkt %s',
  (hjemmel) => {
    it('omtales med dokumentet før det er rettet, og med punkt 2 i det rettede dokumentet etterpå', () => {
      const { s, varsel } = medVarselet(hjemmel);
      const id = varsel.valg.varsel;
      expect(varseletIBrevet(s.u(), id)!.varselet.brev).toMatchObject({
        id: varsel.hendelse,
        omtale: DOKUMENTET,
      });
      const rettet = varselIDokument(s, hjemmel, { retter: varsel });
      const etter = varseletIBrevet(s.u(), id)!.varselet.brev;
      expect(etter.id).toBe(rettet.hendelse);
      expect(utenHarde(etter.omtale)).toBe(`punkt 2 i ${DOKUMENTET}`);
    });

    it('skjemaet for rettet dato viser og lenker til punkt 2 i det rettede dokumentet, som brevet', async () => {
      const { s, varsel } = medVarselet(hjemmel);
      varselIDokument(s, hjemmel, { retter: varsel });
      await visSaken(s.journal, 'TE', VARSELSPOR[hjemmel]);
      await knapp(/^Rett datoen for varselet/);
      expect(siden()).toContain('Varselet står i Punkt 2 i');
      const lenken = screen.getByRole('button', { name: /^Punkt\s2\si\s/ });
      await fireEvent.click(lenken);
      expect(tekst(document.getElementById(lenken.getAttribute('aria-controls')!))).toContain(
        'Dokument lagt til · 2 av 2'
      );
      await fireEvent.input(screen.getByLabelText('Ny dato for når varselet ble sendt'), {
        target: { value: '2026-09-19' },
      });
      await knapp('Se brevet før sending');
      expect(tekst(await screen.findByRole('article', { name: /^Retting av datoen/ }))).toContain(
        `i punkt 2 i ${DOKUMENTET} ble sendt 20. september 2026.`
      );
    });
  }
);

it.each(['32.2', '34.4'] as const)(
  'punkt %s: skjemaet for byttet viser punkt 2 for begge varslene når begge dokumentene er rettet, som brevet',
  async (hjemmel) => {
    const { s, varsel } = medVarselet(hjemmel);
    const nytt = varselIDokument(s, hjemmel, { sendt: '2026-09-17' });
    varselIDokument(s, hjemmel, { retter: varsel });
    varselIDokument(s, hjemmel, { retter: nytt, sendt: '2026-09-17' });
    await visSaken(s.journal, 'TE', VARSELSPOR[hjemmel]);
    await knapp(/^Bytt varselet/);
    await fireEvent.click(await screen.findByRole('checkbox', { name: /17\. september 2026/ }));
    expect(siden()).toContain(`Nytt varsel: punkt 2 i ${NYTT}`);
    expect(siden()).toContain(`Tidligere varsel: punkt 2 i ${DOKUMENTET}`);
    await knapp('Se brevet før sending');
    const brev = tekst(await screen.findByRole('article', { name: /^Bytte av varselet/ }));
    expect(brev).toContain(`punkt 2 i ${NYTT} som varsel`);
    expect(brev).toContain(`punkt 2 i ${DOKUMENTET}.`);
  }
);

it('merket ved svaret omtaler det tidligere varselet som brevet om byttet, også når dokumentet rettes etterpå', () => {
  const byttet = (rettFoer: boolean) => {
    const { s, varsel } = medVarselet('32.2');
    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
    const nytt = varselIDokument(s, '32.2', { sendt: '2026-09-17' });
    const rett = () => varselIDokument(s, '32.2', { retter: varsel });
    if (rettFoer) rett();
    s.send('TE', { type: 'bytte_av_varsel', fra: varsel.valg.varsel, til: [nytt.valg] });
    if (!rettFoer) rett();
    return varselendringen(s.u())!.byttet!.fra.map((v) => utenHarde(v.brev.omtale));
  };
  expect(byttet(true)).toEqual([`punkt 2 i ${DOKUMENTET}`]);
  expect(byttet(false)).toEqual([DOKUMENTET]);
});

it('merket omtaler hvert varsel som brevet det ble byttet i, når dokumentet rettes mellom to bytter', () => {
  const { s, varsel } = medVarselet('32.2');
  const annet = varselIDokument(s, '32.2', { sendt: '2026-09-18' });
  s.send('TE', { ...PAABEROPELSE, varsler: [varsel.valg, annet.valg] });
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
  const bytt = (fra: typeof varsel, sendt: string) =>
    s.send('TE', {
      type: 'bytte_av_varsel',
      fra: fra.valg.varsel,
      til: [varselIDokument(s, '32.2', { sendt }).valg],
    });
  bytt(varsel, '2026-09-17');
  varselIDokument(s, '32.2', { retter: varsel });
  varselIDokument(s, '32.2', { retter: annet, sendt: '2026-09-18' });
  bytt(annet, '2026-09-16');
  expect(varselendringen(s.u())!.byttet!.fra.map((v) => utenHarde(v.brev.omtale))).toEqual([
    'punkt 2 i totalentreprenørens brev av 18. september 2026',
    DOKUMENTET,
  ]);
});
