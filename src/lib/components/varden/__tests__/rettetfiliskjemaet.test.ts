/**
 * Den rettede fila i en ny versjon når totalentreprenøren ikke rører varselet i skjemaet (VS-U174, OV-U150 punkt 2,
 * VS-U125). Kommandoen er den skjemaet lager.
 */
import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { SOM_BREV } from '#kjerne/tester/brevet.ts';
import { type Data, FRISTKRAV, PAABEROPELSE, sak, vederlagskrav } from '#kjerne/tester/brevsak.ts';
import { SVIKT } from '#kjerne/tester/innsigelsessak.ts';
import { tekst } from '#kjerne/tester/omleggingsforloep.ts';
import { reaktiv } from './reaktiv.svelte.ts';
import { saken } from './dokumentsak';
import Fristkrav from '../Fristkrav.svelte';
import Paaberopelsesversjon from '../Paaberopelsesversjon.svelte';
import Vederlagskrav from '../Vederlagskrav.svelte';
import { utkastgrensen } from './utkastgrensen.ts';
import * as frist from '../fristkrav';
import * as vederlag from '../vederlagskrav';

afterEach(cleanup);

const SENDT = '2026-09-20';
const POST: Record<string, Data> = {
  '34.1.2': { beskrivelse: 'Rydding', oppgjoersform: 'tilbud', beloep: 50000 },
  '34.1.3': {
    beskrivelse: 'Forstyrrelser',
    saerskilt: 'produktivitet',
    oppgjoersform: 'tilbud',
    beloep: 80000,
  },
  '34.3.3': {
    beskrivelse: 'Graving',
    oppgjoersform: 'enhetspriser',
    justert: true,
    enhetspris: '450 kr per m3',
    anslag: 70000,
  },
  '34.4': { beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid', kostnadsoverslag: 90000 },
};
const HJEMLER = ['34.1.2', '34.1.3', '34.3.3', '34.4', '33.4', '32.2'];
type Sak = ReturnType<typeof sak>;

function dokument(
  s: Sak,
  hjemmel: string,
  filnavn: string,
  rettet?: { id: string; punkt: string }
) {
  const spor = hjemmel === '32.2' ? 'forhold' : hjemmel === '33.4' ? 'frist' : 'vederlag';
  const rad = s.send('TE', {
    type: 'registrert_brev',
    innhold: [
      {
        avsender: 'TE',
        art: 'varsel',
        spor,
        hjemmel,
        ...(spor === 'vederlag' ? { gjelder: 'Graving' } : {}),
        ...(rettet ? { id: rettet.punkt } : {}),
      },
    ],
    sendt: SENDT,
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
    ...(rettet ? { retter: rettet.id } : {}),
  });
  (rad.data.dokumentasjon as { filnavn: string }[])[0]!.filnavn = filnavn;
  const punkt = (rad.data.innhold as { id: string; varsel_id: string }[])[0]!;
  return {
    id: rad.event_id,
    punkt: punkt.id,
    valg: { dokument: rad.event_id, varsel: punkt.varsel_id, dato: SENDT },
  };
}

function foersteKrav(hjemmel: string, valg: Data): Data {
  if (hjemmel === '32.2') return { ...PAABEROPELSE, varsler: [valg] };
  if (hjemmel === '33.4')
    return { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [valg] } };
  if (hjemmel === '34.1.2') return vederlagskrav([POST[hjemmel]!], { viser_til: [valg] });
  return vederlagskrav([{ ...POST[hjemmel]!, varsler: [{ hjemmel, ...valg }] }]);
}

/** Kommandoen skjemaet lager når totalentreprenøren bare endrer noe annet enn varselet. */
async function fraSkjemaet(s: Sak, hjemmel: string): Promise<Data> {
  const { kjernesak } = await saken(s.journal, 'TE');
  const u = kjernesak.utledning!;
  const onbrevkontroll = vi.fn();
  const felles = { kjernesak, u, onbrevkontroll, onforkast: () => {} };
  if (hjemmel === '32.2')
    render(Paaberopelsesversjon, {
      ...felles,
      grense: utkastgrensen(kjernesak),
      valg: reaktiv({
        tekst: 'Mer om forholdet.',
        vedlegg: [],
        opplasting: { venter: [], feil: [] },
      }) as never,
    });
  else if (hjemmel === '33.4') {
    const valg = frist.startvalg(u);
    valg.begrunnelse = 'Mer om fristen.';
    valg.frister[0]!.dager = '3';
    render(Fristkrav, { ...felles, valg: reaktiv(valg) });
  } else {
    const valg = vederlag.startvalg(u);
    valg.poster[0]!.beskrivelse = 'Ny beskrivelse';
    render(Vederlagskrav, { ...felles, valg: reaktiv(valg) });
  }
  await fireEvent.click(await screen.findByRole('button', { name: 'Se brevet før sending' }));
  await waitFor(() => expect(onbrevkontroll, document.body.textContent!).toHaveBeenCalled());
  return JSON.parse(JSON.stringify(onbrevkontroll.mock.calls[0][0].kommando)) as Data;
}

describe.each([
  ['med retting', true],
  ['uten retting', false],
] as const)('%s', (_, retter) => {
  it.each(HJEMLER)(
    'punkt %s: fila med varselet følger med i den nye versjonen',
    async (hjemmel) => {
      const s = sak();
      if (hjemmel !== '32.2') s.send('TE', hjemmel === '34.1.2' ? SVIKT : PAABEROPELSE);
      const feil = dokument(s, hjemmel, 'feil-fil.pdf');
      const krav1 = s.send('TE', foersteKrav(hjemmel, feil.valg));
      const filene = (rad: { data: Data }) =>
        ((rad.data.dokumentasjon ?? []) as { filnavn: string }[]).map((v) => v.filnavn);
      expect(filene(krav1), 'forutsetning').toEqual(['feil-fil.pdf']);
      if (retter) dokument(s, hjemmel, 'riktig-fil.pdf', feil);
      const kommando = await fraSkjemaet(s, hjemmel);
      const krav2 = s.send('TE', kommando);
      expect(tekst(krav2)).toContain('20. september 2026');
      expect(filene(krav2)).toEqual([retter ? 'riktig-fil.pdf' : 'feil-fil.pdf']);
    }
  );
});
