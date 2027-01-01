/**
 * Svaret på varselet etter punkt 33.4, 34.1.2 og 34.1.3 annet ledd i et utkast byggherren ikke har
 * sendt. Svaret gjelder varselet kravet bygger på (VS-U146 punkt 9 og 12), så det følger ikke med når
 * kravet bygger på et annet varsel (#3352).
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import {
  datoeneVedVarselet,
  lagKjernesak,
  varsleneForFristkravet,
} from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING, SAK } from '#lib/kjernesak/__tests__/provejournal.ts';
import { FRISTKRAV, PAABEROPELSE, sak, svar } from '#kjerne/tester/brevsak.ts';
import { idene, type Sak, SVIKT } from '#kjerne/tester/innsigelsessak.ts';
import { dokument } from '#kjerne/tester/omleggingsforloep.ts';
import { merkInnlogget, utkastlager } from '../lagredeutkast';
import type { Utkast } from '../utkastene';
import { svarISkjemaet } from '../innsigelser';
import Vardensak from '../Vardensak.svelte';
import { historikkradene } from './svarhistorikken';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

/** Kravet med den særskilte kravposten, som bygger på `varselet` etter punkt 34.1.3 (VS-U146 punkt 9). */
const kravetMed = (varselet: { kravet: true } | { varsel: string }, id?: string) => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    kravposter: [
      {
        ...(id ? { id } : {}),
        beskrivelse: 'Nedsatt produktivitet',
        oppgjoersform: 'tilbud',
        beloep: 500,
        saerskilt: 'produktivitet',
        varsler: [{ hjemmel: '34.1.3', ...varselet }],
      },
    ],
  },
});
const KRAVET = kravetMed({ kravet: true });

function fristvarslene(s: Sak) {
  const u = s.u();
  return varsleneForFristkravet(u, u.spor.frist.gjeldendeKrav!);
}

async function saken(s: Sak) {
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part: 'BH',
    hent: async () => ({
      versjon: s.journal.at(-1)!.versjon,
      part: 'BH',
      visning: null as never,
      journal: s.journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
    }),
  });
  await kjernesak.last();
  return kjernesak;
}

describe.each([
  { hjemmel: '34.1.2', spor: 'vederlag', navnet: /^c\d+-itide$/ },
  { hjemmel: '34.1.3', spor: 'vederlag', navnet: /-saerskilt-P1$/ },
  { hjemmel: '33.4', spor: 'frist', navnet: /-varsel$/ },
] as const)('utkastet om varselet etter punkt $hjemmel', ({ hjemmel, spor, navnet }) => {
  const kravet = spor === 'vederlag' ? KRAVET : FRISTKRAV;
  const svarene = () =>
    screen.getAllByRole<HTMLInputElement>('radio').filter((x) => navnet.test(x.name));
  const valgt = () => svarene().findIndex((x) => x.checked);

  /** Utkastet der byggherren har svart at varselet kom for sent. */
  async function utkastet(
    medDokument = false,
    forhold: typeof SVIKT | typeof PAABEROPELSE = SVIKT
  ) {
    const s = sak();
    s.send('TE', forhold);
    if (medDokument) {
      const v = dokument(s, '33.4', '2026-09-28');
      s.send('TE', { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [v] } });
      expect(fristvarslene(s)).toMatchObject([{ id: v.varsel, henvisning: { dato: v.dato } }]);
    } else s.send('TE', kravet);
    const kjernesak = await saken(s);
    merkInnlogget('byggherren');
    const lager = utkastlager<Utkast>('byggherren', 'p-1', SAK, 'BH')!;
    render(Vardensak, { kjernesak, spor, utkastlager: () => lager });
    await fireEvent.click(await screen.findByRole('button', { name: /^Svar på kravet/ }));
    await fireEvent.click(svarene()[1]!);
    expect(valgt(), 'forutsetning: byggherren har svart at varselet kom for sent').toBe(1);
    const lagret = lager.les()[0]!;
    if (!lagret.forstaatt) throw new Error('Utkastet kan ikke leses');
    const id = lagret.utkast.id;
    async function last() {
      await kjernesak.last();
      await tick();
      expect(lager.les()).toMatchObject([{ utkast: { id, spor } }]);
    }
    return { s, last };
  }

  // VS-U173. Varselet etter punkt 34.1.2 i det trukne kravet er også varselet i det nye.
  const sammeVarsel = hjemmel === '34.1.2';
  it(`${sammeVarsel ? 'beholdes svaret etter trekk når varselet i det trukne kravet følger med (VS-U173)' : 'er svaret tomt etter trekk og nytt krav med et annet varsel'}`, async () => {
    const { s, last } = await utkastet(spor === 'frist');
    s.send('TE', { type: 'trekk', spor });
    s.send('TE', kravet);
    if (spor === 'frist') expect(fristvarslene(s)).toMatchObject([{ id: s.krav('frist') }]);
    await last();
    await vi.waitFor(() => expect(valgt()).toBe(sammeVarsel ? 1 : -1));
  });

  it('beholdes svaret i en ny kravversjon med det samme varselet', async () => {
    const { s, last } = await utkastet();
    const varsel = spor === 'vederlag' ? s.u().spor.vederlag.gjeldendeKrav!.id : '';
    s.send('TE', spor === 'frist' ? kravet : kravetMed({ varsel }, idene(s)[0]!));
    await last();
    expect(valgt()).toBe(1);
  });

  if (spor === 'frist') {
    it('beholdes svaret etter trekk når varselet i kravbrevet står (OV-U148 nr. 46)', async () => {
      const { s, last } = await utkastet();
      const id = s.krav('frist');
      const varsel = { id, henvisning: { dato: '2026-10-03' } };
      expect(fristvarslene(s)).toMatchObject([varsel]);
      s.send('TE', { type: 'trekk', spor });
      expect(s.u().bortfall[id]?.spor).toBe('frist');
      // VS-U110. Uten en tidligere innsigelse kan ikke BH svare «i tide» for seg.
      const iTide = svar('frist', id, { varslet_i_tide: true }, {}, null);
      expect(s.avvist('BH', { type: 'brev', svar: [iTide] })).toBe('INGEN_INNSIGELSE');
      s.send('TE', FRISTKRAV);
      expect(s.krav('frist')).not.toBe(id);
      expect(fristvarslene(s)).toMatchObject([varsel]);
      await last();
      expect(valgt()).toBe(1);
    });

    it('beholdes svaret når et senere varsel står for seg (VS-U163 punkt 2)', async () => {
      const { s, last } = await utkastet();
      const id = s.krav('frist');
      const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
      expect(fristvarslene(s)).toMatchObject([{ id }]);
      await last();
      expect(valgt()).toBe(1);
      const v = (rad.data.utsagn as { id: string }[])[0]!.id;
      s.send('BH', { type: 'brev', svar: [svar('frist', v, { varslet_i_tide: false }, {}, null)] });
      expect(svarISkjemaet(s.u())).toMatchObject([
        { standpunkt: { hjemmel: '33.4', gjelder: v, iTide: false } },
      ]);
      await last();
      expect(valgt()).toBe(1);
    });

    it('krever nytt valg ved rettet kunnskapsdato (GFK-U51, GFK-U53 punkt 2 og 3)', async () => {
      const { s, last } = await utkastet();
      const dato = () => datoeneVedVarselet(s.u(), '33.4', s.krav('frist')).klarOver?.dato;
      expect(dato()).toBe('2026-09-25');
      s.send('TE', {
        type: 'korrigering',
        gjelder: s.krav('forhold'),
        klar_over_forholdet: '2026-09-27',
      });
      expect(dato()).toBe('2026-09-27');
      await last();
      expect(svarene()).toHaveLength(2);
      expect(valgt()).toBe(-1);
    });

    it('beholder valget ved rettet mottaksdato for pålegget (GFK-U51)', async () => {
      const { s, last } = await utkastet(false, PAABEROPELSE);
      s.send('TE', {
        type: 'korrigering',
        gjelder: s.krav('forhold'),
        paalegg_mottatt: '2026-09-27',
      });
      expect(datoeneVedVarselet(s.u(), '33.4', s.krav('frist')).klarOver).toBeNull();
      await last();
      expect(valgt()).toBe(1);
    });

    it('krever nytt valg når en egen innsigelse er endret før nytt krav', async () => {
      const s = sak();
      s.send('TE', SVIKT);
      const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
      const v = (rad.data.utsagn as { id: string }[])[0]!.id;
      const innsigelse = (mener: string) =>
        svar('frist', v, { varslet_i_tide: false, mener_om_varselet: mener }, {}, null);
      const foerst = s.send('BH', { type: 'brev', svar: [innsigelse('for_sent')] });
      s.send('TE', FRISTKRAV);
      const kjernesak = await saken(s);
      render(Vardensak, { kjernesak, spor });
      await fireEvent.click(await screen.findByRole('button', { name: /^Svar på kravet/ }));
      expect(valgt()).toBe(-1);
      await fireEvent.click(svarene()[0]!);
      expect(valgt()).toBe(0);
      expect(screen.queryByText('Du gir opp innsigelsen.')).toBeNull();
      s.send('TE', { type: 'trekk', spor });
      const endret = s.send('BH', {
        type: 'revisjon',
        erstatter: s.u().spor.frist.svarPaaVarsler.at(-1)!.id,
        svar: innsigelse('mangler'),
      });
      s.send('TE', FRISTKRAV);
      expect(svarISkjemaet(s.u())).toMatchObject([
        { dokument: foerst.event_id, standpunkt: { iTide: false } },
        { dokument: endret.event_id, standpunkt: { mener: 'mangler', iTide: false } },
      ]);
      await kjernesak.last();
      await tick();
      expect(screen.queryByText('Du gir opp innsigelsen.')).toBeNull();
      expect(historikkradene().map((x) => x[1])).toEqual(['For sent', 'Mangler']);
      expect(svarene()).toHaveLength(2);
      expect(valgt()).toBe(-1);
    });

    it('er svaret tomt når et kort brev føyer til et varsel (VS-U163 punkt 2 og 3)', async () => {
      const { s, last } = await utkastet(true);
      const foerste = fristvarslene(s)[0]!;
      const v = dokument(s, '33.4', '2026-09-29');
      s.send('TE', { type: 'viser_til_varsel', spor, til: [v] });
      expect(fristvarslene(s)).toMatchObject([foerste, { id: v.varsel }]);
      await last();
      await vi.waitFor(() => expect(valgt()).toBe(-1));
    });

    it('er svaret tomt når datoen for samme varsel er rettet', async () => {
      const { s, last } = await utkastet(true);
      const { id } = fristvarslene(s)[0]!;
      const til = '2026-09-29';
      s.send('TE', { type: 'retting_av_varseldato', varsel: id, til });
      expect(fristvarslene(s)).toMatchObject([{ id, henvisning: { dato: til } }]);
      await last();
      await vi.waitFor(() => expect(valgt()).toBe(-1));
    });
  }
});
