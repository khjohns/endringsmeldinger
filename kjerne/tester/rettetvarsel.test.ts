/** De korte brevene når dokumentet med varselet er rettet (VS-U182, VS-U146 punkt 11, MM-U50). */

import { describe, expect, it } from 'vitest';
import type { Varselhjemmel } from '../typer.ts';
import { tekst } from './omleggingsforloep.ts';
import { DOKUMENTET, medVarselet, varselIDokument } from './rettetvarsel.ts';

const KAN_RETTES = ['32.2', '33.4', '34.1.2', '34.1.3', '34.3.3', '34.4'] as const;
const KAN_BYTTES = ['32.2', '34.1.3', '34.3.3', '34.4'] as const;
const om = (hjemmel: Varselhjemmel) =>
  ['34.1.3', '34.3.3', '34.4'].includes(hjemmel) ? ' om «Graving»' : '';

describe.each(KAN_RETTES)('brevet om rettet dato for varselet etter punkt %s', (hjemmel) => {
  const retting = (varsel: string, til = '2026-09-19') => ({
    type: 'retting_av_varseldato',
    varsel,
    til,
  });
  const setningen = (stedet: string) =>
    `varselet etter punkt ${hjemmel}${om(hjemmel)} i ${stedet} ble sendt 20. september 2026. Datoen er feil.`;

  it('viser til dokumentet med ett punkt før det er rettet', () => {
    const { s, varsel } = medVarselet(hjemmel);
    expect(tekst(s.send('TE', retting(varsel.valg.varsel)))).toContain(setningen(DOKUMENTET));
  });

  it('viser til punkt 2 i det rettede dokumentet', () => {
    const { s, varsel } = medVarselet(hjemmel);
    varselIDokument(s, hjemmel, { retter: varsel });
    expect(tekst(s.send('TE', retting(varsel.valg.varsel)))).toContain(
      setningen(`punkt 2 i ${DOKUMENTET}`)
    );
    expect(s.u().begrensninger).toEqual([]);
  });

  it('er uendret når dokumentet rettes etterpå, og bare det neste brevet viser til punkt 2', () => {
    const { s, varsel } = medVarselet(hjemmel);
    const sendt = s.send('TE', retting(varsel.valg.varsel));
    const foer = structuredClone(sendt.data);
    varselIDokument(s, hjemmel, { retter: varsel });
    expect(s.u().begrensninger).toEqual([]);
    expect(sendt.data).toEqual(foer);
    expect(tekst(s.send('TE', retting(varsel.valg.varsel, '2026-09-18')))).toContain(
      `punkt 2 i totalentreprenørens brev av 19. september 2026 ble sendt 19. september 2026.`
    );
    expect(s.u().begrensninger).toEqual([]);
  });
});

describe.each(KAN_BYTTES)('brevet om bytte av varselet etter punkt %s', (hjemmel) => {
  const saken = () => {
    const { s, varsel } = medVarselet(hjemmel);
    const nytt = varselIDokument(s, hjemmel, { sendt: '2026-09-17' });
    const bytt = () =>
      s.send('TE', { type: 'bytte_av_varsel', fra: varsel.valg.varsel, til: [nytt.valg] });
    return { s, varsel, nytt, bytt };
  };
  const tidligere = (stedet: string) =>
    `Tidligere viste totalentreprenøren til ${hjemmel === '32.2' ? '' : 'varselet om «Graving» i '}${stedet}.`;

  it('viser til dokumentet med ett punkt før det er rettet', () => {
    expect(tekst(saken().bytt())).toContain(tidligere(DOKUMENTET));
  });

  it('viser til punkt 2 i det rettede dokumentet', () => {
    const { s, varsel, bytt } = saken();
    varselIDokument(s, hjemmel, { retter: varsel });
    expect(tekst(bytt())).toContain(tidligere(`punkt 2 i ${DOKUMENTET}`));
    expect(s.u().begrensninger).toEqual([]);
  });

  it('viser til punkt 2 også for det nye varselet når dokumentet det står i, er rettet', () => {
    const { s, nytt, varsel } = saken();
    const rettet = varselIDokument(s, hjemmel, { retter: nytt, sendt: '2026-09-17' });
    const brev = s.send('TE', {
      type: 'bytte_av_varsel',
      fra: varsel.valg.varsel,
      til: [rettet.valg],
    });
    expect(tekst(brev)).toContain(
      'punkt 2 i totalentreprenørens brev av 17. september 2026 som varsel etter punkt'
    );
  });

  it('er uendret når dokumentet rettes etterpå', () => {
    const { s, varsel, bytt } = saken();
    const sendt = bytt();
    const foer = structuredClone(sendt.data);
    varselIDokument(s, hjemmel, { retter: varsel });
    expect(s.u().begrensninger).toEqual([]);
    expect(sendt.data).toEqual(foer);
  });
});
