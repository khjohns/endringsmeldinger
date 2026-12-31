/**
 * Registreringene i høyre kolonne (U-16 i BF-49, prototypen `brevtraaden-registrert.html` versjon 5):
 * «Sendt» med det hver registrering oppga, vedleggene per registrering med leveringen ved filen, og
 * «Rett registreringen» ved egen registrering. Registreringene er satt sammen for hånd, fordi testene
 * gjelder oppstillingen og tekstene. Flyten gjennom kjernen står i `Korrespondansetraaden.test.ts`.
 */
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import Registreringene from '#lib/components/varden/Registreringene.svelte';
import type { Brevet, Registreringen } from '#lib/components/varden/lesing.ts';
import { REGISTRERT } from '#lib/components/varden/tekster/index.ts';

afterEach(cleanup);

const tekst = (e: Element) => (e.textContent ?? '').replace(/\s+/g, ' ').trim();
const reg = (
  id: string,
  lagtTilAv: 'TE' | 'BH',
  sendt: string | null,
  registrert: string,
  filer: string[] = []
): Registreringen => ({
  id,
  lagtTilAv,
  registrert,
  sendt,
  sendemaate: null,
  punkter: [{ id: `${id}-p`, avsender: 'TE', art: 'annet', spor: 'vederlag' }],
  vedlegg: filer.map((filnavn) => ({ vedlegg_id: `${id}-${filnavn}`, filnavn })),
  retter: null,
});
/** Referatet med totalentreprenørens registrering som raden, og de andre i den. */
const referatet = (egen: Registreringen, ...ogsaa: Registreringen[]) =>
  ({
    ...egen,
    nummer: null,
    art: 'registrert',
    avsender: 'TE',
    spor: ['vederlag'],
    beskrivelse: 'Referat fra byggemøte 7',
    korrespondansetype: 'moetereferat',
    avsnitt: null,
    rettetAv: null,
    ogsaaLagtTil: ogsaa,
    sammeOppgittAv: ogsaa.length ? ['TE'] : [],
    vistI: null,
  }) as unknown as Brevet;
const TE = reg('t1', 'TE', '2026-09-14', '2026-12-13T10:00:00Z', ['Referat byggemøte 7.pdf']);
const BH = reg('b1', 'BH', '2026-09-15', '2026-12-13T09:00:00Z', ['Referat signert.pdf']);
const sendtRadene = () =>
  screen.getAllByRole('term').map((dt) => `${tekst(dt)}: ${tekst(dt.nextElementSibling!)}`);

describe('registreringene i høyre kolonne (U-16 i BF-49)', () => {
  it('ulike sendedatoer står med én rad per registrering, og arket sier hvem som oppga at det er samme korrespondanse (OV-U132, OV-U134)', () => {
    render(Registreringene, { brev: referatet(TE, BH) });
    expect(screen.getByText('Sidene har oppgitt ulikt.')).toBeInTheDocument();
    expect(sendtRadene()).toEqual([
      'Totalentreprenøren: 14. september 2026',
      'Byggherren: 15. september 2026',
    ]);
    expect(
      screen.getByText(
        'Lagt til av begge sider. Totalentreprenøren har oppgitt at det er samme korrespondanse.'
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText('Dokumentasjon · møtereferat fra totalentreprenøren')
    ).toBeInTheDocument();
  });

  it('samme sendedato står én gang som oppgitt av begge sider', () => {
    render(Registreringene, { brev: referatet(TE, { ...BH, sendt: '2026-09-14' }) });
    expect(sendtRadene()).toEqual(['Oppgitt av begge sider: 14. september 2026']);
  });

  it('mangler én registrering sendedato, står «Ikke oppgitt» ved den og datoen ved den andre (G-19 i BF-49)', () => {
    render(Registreringene, { brev: referatet({ ...TE, sendt: null }, BH) });
    expect(screen.getByText('Bare én side har oppgitt datoen.')).toBeInTheDocument();
    expect(sendtRadene()).toEqual([
      'Totalentreprenøren: Ikke oppgitt',
      'Byggherren: 15. september 2026',
    ]);
  });

  // Kilde: OV-U79: sendemåten oppgis bare for et brev, så en registrering uten er ikke et avvik.
  it('en sendemåte bare én registrering har oppgitt, er ikke et avvik i raden eller i «Sendt»', () => {
    const medPost = { ...TE, sendemaate: 'post' as const };
    const uten = { ...BH, sendt: '2026-09-14' };
    expect(REGISTRERT.sendt([medPost, uten])).toEqual({
      felles: 'sendt 14. september 2026',
      avvik: '',
    });
    render(Registreringene, { brev: referatet(medPost, uten) });
    expect(screen.queryByText('Sidene har oppgitt ulikt.')).toBeNull();
    expect(sendtRadene()).toEqual([
      'Totalentreprenøren: 14. september 2026 per post',
      'Byggherren: 14. september 2026',
    ]);
  });

  it('uten sendedato fra noen står «Ikke oppgitt», ikke som oppgitt av en side', () => {
    render(Registreringene, { brev: referatet({ ...TE, sendt: null }, { ...BH, sendt: null }) });
    expect(sendtRadene()).toEqual(['Sendedato: Ikke oppgitt']);
  });

  it('to registreringer fra samme side skilles med dagen de ble lagt til, og raden i tråden får spennet og antallet', () => {
    const senere = reg('t2', 'TE', '2026-09-15', '2026-12-14T10:00:00Z', ['Deltakerliste.pdf']);
    const alle = [senere, TE, BH];
    render(Registreringene, { brev: referatet(TE, senere, BH) });
    expect(sendtRadene()).toEqual([
      'Totalentreprenøren, lagt til 14. des.: 15. september 2026',
      'Totalentreprenøren, lagt til 13. des.: 14. september 2026',
      'Byggherren: 15. september 2026',
    ]);
    expect(REGISTRERT.dagene(alle)).toBe('13.–14. des. 2026');
    expect(REGISTRERT.lagtTilAv(alle)).toBe('3 registreringer fra begge sider');
    expect(REGISTRERT.sendt(alle).avvik).toBe(
      'Sendt 14. september 2026 og 15. september 2026 ifølge totalentreprenøren, 15. september 2026 ifølge byggherren'
    );
  });

  it('vedleggene står per registrering, og leveringen ved filen den gjelder, med antallet i meldingen (U-5 i BF-44, LV-U16)', () => {
    render(Registreringene, {
      brev: referatet(TE, BH),
      vedleggslevering: new Map([[TE.vedlegg[0]!.vedlegg_id, { levert: null, stanset: true }]]),
    });
    expect(
      tekst(screen.getByRole('list', { name: 'Vedlegg lagt til av totalentreprenøren' }))
    ).toBe('Referat byggemøte 7.pdf Leveringen til Catenda er stanset.');
    expect(tekst(screen.getByRole('list', { name: 'Vedlegg lagt til av byggherren' }))).toBe(
      'Referat signert.pdf'
    );
    expect(
      screen.getByText('1 av 2 vedlegg er lagt til her, men ikke levert til Catenda.')
    ).toBeInTheDocument();
  });

  it('en registrering uten vedlegg sier «Ingen vedlegg», og seksjonen heter «Registreringene»', () => {
    render(Registreringene, { brev: referatet({ ...TE, vedlegg: [] }) });
    expect(screen.getByRole('heading', { name: 'Registreringene' })).toBeInTheDocument();
    expect(screen.getByText('Ingen vedlegg')).toBeInTheDocument();
    expect(screen.getByText('Lagt til av totalentreprenøren.')).toBeInTheDocument();
  });

  it('«Rett registreringen» står bare ved egen registrering, og rettingen ved registreringen som retter (U-12, OV-U133)', async () => {
    const onpaanytt = vi.fn();
    const rettet = {
      ...TE,
      retter: { id: 't0', registrert: '2026-12-12T10:00:00Z', beskrivelse: 'Referat' },
    };
    const brev = referatet(rettet, BH);
    render(Registreringene, { brev, egne: [brev], onpaanytt });
    const gruppene = [...document.querySelectorAll<HTMLElement>('[data-registrering]')];
    expect(gruppene.map((g) => g.dataset.registrering)).toEqual(['t1', 'b1']);
    expect(
      within(gruppene[0]!).getByText('Retter registreringen fra 12. desember 2026')
    ).toBeVisible();
    expect(within(gruppene[1]!).queryByRole('button')).toBeNull();
    await fireEvent.click(
      within(gruppene[0]!).getByRole('button', {
        name: 'Rett registreringen: Referat fra byggemøte 7',
      })
    );
    expect(onpaanytt).toHaveBeenCalledWith(brev);
  });

  it('hver egen registrering av samme korrespondanse kan rettes (OV-U150 punkt 2)', () => {
    const andre = { ...TE, id: 't2' };
    const brev = { ...referatet(TE, BH), ogsaaLagtTil: [BH, andre] };
    render(Registreringene, {
      brev,
      egne: [brev, { ...brev, id: 't2' }],
      onpaanytt: vi.fn(),
    } as never);
    const medKnapp = [...document.querySelectorAll<HTMLElement>('[data-registrering]')]
      .filter((g) => within(g).queryByRole('button'))
      .map((g) => g.dataset.registrering);
    expect(medKnapp).toEqual(['t1', 't2']);
  });
});
