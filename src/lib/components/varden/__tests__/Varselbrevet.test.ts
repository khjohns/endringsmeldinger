/**
 * Det korte brevet der totalentreprenøren bytter varselet påberopelsen bygger på, eller retter datoen for et
 * varsel i et dokument, og merket ved svaret etterpå (VS-U146 punkt 11, 17 og 20; resultat 5 i #3561).
 * Kjernen skriver journalen og avgjør utfallet. Ordlyden i skjemaet er et designvalg.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { opprettet, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { varsleneSomKanVelges } from '#lib/kjernesak/kontekst.svelte.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import { varselendringen } from '../varselbrevet';
import { sakenErAapen } from '#kjerne/utledning/predikater.ts';
import { ikkeSendtSomBrev } from '../dokumentlista';
import { brevene } from '../lesing';
import { medEposten, saken, tekst, visSaken } from './dokumentsak';
import Varselbytte from '../Varselbytte.svelte';
import { reaktiv } from './reaktiv.svelte.ts';

afterEach(cleanup);

const E_POSTEN = 'totalentreprenørens e-post av 5. oktober 2026';
const VARSEL = [{ avsender: 'TE', art: 'varsel', spor: 'forhold', hjemmel: '32.2' }] as Parameters<
  typeof medEposten
>[2];
const utledet = (j: Journalrad[]) => utledJournal(j, KJERNE);
const paaberopt = (j: Journalrad[], varsler: unknown[] = ['paaberopelsen']) =>
  skrevet(j, 'TE', {
    type: 'krav',
    spor: 'forhold',
    innhold: {
      hovedkategori: 'endring',
      underkategori: 'irregulaer_endring',
      paalegg_mottatt: '2026-10-01',
    },
    varsler,
    utdypning: 'Byggherren påla ny peling.',
  });
const valgene = (j: Journalrad[]) => varsleneSomKanVelges(utledet(j));
/** Varselet påberopelsen bygger på nå. */
const varselet = (j: Journalrad[]) => valgene(j).find((v) => v.brukt)!.brukt!.id;
const iEposten = (j: Journalrad[]) => valgene(j).find((v) => 'dokument' in v.valg)!.valg;

function besvart(j: Journalrad[]): Journalrad[] {
  const { gjeldendeKrav, gjeldendeSvar } = utledet(j).spor.forhold;
  const svar = {
    spor: 'forhold',
    gjelder: gjeldendeKrav!.id,
    regelversjon: KJERNE.regler.versjon,
    vurderinger: { resultat: 'avslaatt', grunnlag_varslet_i_tide: true },
    resultat: {},
    utdypning: 'Pelingen er en del av kontrakten.',
  };
  return skrevet(
    j,
    'BH',
    gjeldendeSvar
      ? { type: 'revisjon', erstatter: gjeldendeSvar.id, svar }
      : { type: 'brev', svar: [svar] }
  );
}
const byttetTil = (j: Journalrad[], til: unknown) =>
  skrevet(j, 'TE', { type: 'bytte_av_varsel', fra: varselet(j), til: [til] });
const rettetTil = (j: Journalrad[], til: string) =>
  skrevet(j, 'TE', { type: 'retting_av_varseldato', varsel: varselet(j), til });

/** Påberopelsen er varselet selv, og e-posten er lagt til. */
const medBegge = medEposten(paaberopt([opprettet]), 'TE', VARSEL);
/** Påberopelsen bygger på varselet i e-posten. */
const paaEposten = (() => {
  const j = medEposten([opprettet], 'TE', VARSEL);
  return paaberopt(j, [iEposten(j)]);
})();

const knappen = (navn: RegExp | string) => screen.findByRole('button', { name: navn });
const aapne = async (navn: RegExp) => fireEvent.click(await knappen(navn));
const seBrevet = async () => fireEvent.click(await knappen('Se brevet før sending'));
async function send(tekst: string) {
  await fireEvent.click(
    await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
  );
  await fireEvent.click(await knappen(tekst));
}
const merkene = () =>
  [...document.querySelectorAll('[data-varselendring]')].map((e) =>
    [...e.querySelectorAll('p')].map(tekst).join(' ')
  );
const kortet = async () =>
  tekst(
    (await screen.findByRole('heading', { name: 'Påberopelsen og svaret' })).closest('section')
  );

describe('totalentreprenøren bytter varselet (VS-U146 punkt 11)', () => {
  it('bytter til to varsler i ett brev og beholder retten til å godta svaret (FM-28, #3562 funn 4.2)', async () => {
    const journal = besvart(
      medEposten(
        medEposten(paaberopt([opprettet]), 'TE', VARSEL, {
          sendt: '2026-09-18',
        }),
        'TE',
        VARSEL,
        { sendt: '2026-09-19' }
      )
    );
    const s = await visSaken(journal, 'TE', 'forhold');
    await aapne(/^Bytt varselet om irregulær endring/);
    for (const dag of [19, 18]) {
      await fireEvent.click(
        await screen.findByLabelText(new RegExp(`e-post av ${dag}\\. september`))
      );
    }
    const begge =
      'totalentreprenørens e-post av 18. september 2026 og totalentreprenørens e-post av 19. september 2026';
    expect(tekst(document.body)).toContain(
      'Kontroller datoene Varselet ble sendt 18. september 2026'
    );
    expect(screen.getAllByText(/^Nytt varsel:/)).toHaveLength(2);
    expect(tekst(document.body)).toContain('Totalentreprenøren kan fortsatt godta svaret.');
    await seBrevet();
    const brev = await screen.findByRole('article', {
      name: /^Bytte av varselet etter punkt\s32\.2/,
    });
    expect(tekst(brev)).toContain(`Totalentreprenøren viser nå til ${begge} som varsel`);
    await send('Send byttet til byggherren');
    await waitFor(() => expect(s.tilServeren).toHaveLength(1));
    expect(s.tilServeren[0]).toMatchObject({
      type: 'bytte_av_varsel',
      fra: varselet(journal),
      til: valgene(journal)
        .filter((v) => 'dokument' in v.valg)
        .map((v) => v.valg),
    });
    await waitFor(() => expect(tekst(document.body)).toContain(`De nye varslene står i ${begge}.`));
    cleanup();
    const byttet = skrevet(journal, 'TE', s.tilServeren[0]!);
    const etter = await visSaken(byttet, 'TE', 'forhold');
    expect(await kortet()).toContain(`til ${begge}.`);
    await aapne(/^Godta (svaret|avslaget)/);
    await send('Send til byggherren');
    await waitFor(() => expect(etter.tilServeren).toHaveLength(1));
    expect(etter.tilServeren[0]).toMatchObject({
      type: 'aksept',
      svar: utledet(journal).spor.forhold.sisteSvar!.id,
    });
    expect(sakenErAapen(utledet(skrevet(byttet, 'TE', etter.tilServeren[0]!)))).toBe(false);
  });

  const byttetTilTo = () => {
    const j = besvart(medEposten(medBegge, 'TE', VARSEL, { sendt: '2026-10-04' }));
    return skrevet(j, 'TE', {
      type: 'bytte_av_varsel',
      fra: varselet(j),
      til: valgene(j)
        .filter((v) => !v.brukt)
        .map((v) => v.valg),
    });
  };

  it('viser varselet som kom i tillegg når det opprinnelige er valgt tilbake (FM-28)', async () => {
    const j = byttetTilTo();
    const tilbake = byttetTil(j, valgene(j).find((v) => !v.brukt)!.valg);
    expect(
      valgene(tilbake)
        .filter((v) => v.brukt)
        .map((v) => v.dato)
    ).toEqual(['2026-10-05', '2026-10-16']);
    await visSaken(tilbake, 'TE', 'forhold');
    expect(await kortet()).toContain(
      `Etter svaret har totalentreprenøren også vist til ${E_POSTEN} som varsel.`
    );
  });

  it('stopper byttet når et annet bytte har tatt i bruk ett av to valgte varsler (FM-28)', async () => {
    const j = medEposten(byttetTilTo(), 'TE', VARSEL, { sendt: '2026-10-06' });
    const [fra, annet, nytt, opprinnelig] = valgene(j);
    const valg = reaktiv({
      varsler: [nytt!.valg.varsel, opprinnelig!.valg.varsel],
      forklaring: '',
    });
    const etter = skrevet(j, 'TE', {
      type: 'bytte_av_varsel',
      fra: annet!.brukt!.id,
      til: [nytt!.valg],
    });
    const { kjernesak } = await saken(etter, 'TE');
    const gjelder = fra!.brukt!.id;
    expect(kjernesak.handlinger).toContain(`bytte_varsel:${gjelder}`);
    const kontroll = vi.fn();
    render(Varselbytte, {
      kjernesak,
      u: kjernesak.utledning!,
      gjelder,
      valg,
      tittel: 'Bytt varsel',
      onbrevkontroll: kontroll,
      onforkast: () => {},
    });
    await seBrevet();
    expect(kontroll).not.toHaveBeenCalled();
    expect(tekst(document.body)).toContain(
      'Ett eller flere av varslene du valgte, kan ikke lenger brukes'
    );
    await aapne(/^Velg varslene på nytt/);
    const felt = await screen.findByRole('checkbox', { name: /^Brev 1: / });
    expect(felt).not.toBeChecked();
    await fireEvent.click(felt);
    await seBrevet();
    expect(kontroll).toHaveBeenCalledWith(
      expect.objectContaining({
        kommando: { type: 'bytte_av_varsel', fra: gjelder, til: [opprinnelig!.valg] },
      })
    );
  });

  it('heter handlingen etter forholdet når påberopelsen ikke gjelder en irregulær endring', async () => {
    const j = medEposten([opprettet], 'TE', VARSEL);
    const svikt = skrevet(j, 'TE', {
      type: 'krav',
      spor: 'forhold',
      innhold: {
        hovedkategori: 'svikt',
        underkategori: 'grunnforhold',
        klar_over_forholdet: '2026-10-01',
      },
      varsler: [iEposten(j)],
      utdypning: 'Fjell høyere enn antatt.',
    });
    await visSaken(medEposten(svikt, 'TE', VARSEL, { sendt: '2026-10-06' }), 'TE', 'forhold');
    expect(
      await screen.findByRole('button', { name: /^Bytt varselet om forholdet/ })
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: /irregulær endring/ })).toBeNull();
  });

  it('fjerner datokontrollen når bare det senere varselet står igjen (punkt 17)', async () => {
    await visSaken(medEposten(medBegge, 'TE', VARSEL, { sendt: '2026-09-18' }), 'TE', 'forhold');
    await aapne(/^Bytt varselet om irregulær endring/);
    const tidlig = await screen.findByLabelText(/e-post av 18\. september/);
    await fireEvent.click(await screen.findByLabelText(/e-post av 5\. oktober/));
    await fireEvent.click(tidlig);
    expect(tekst(document.body)).toContain('Kontroller datoene');
    await fireEvent.click(tidlig);
    expect(tekst(document.body)).not.toContain('Kontroller datoene');
    await seBrevet();
    const brev = await screen.findByRole('article', {
      name: /^Bytte av varselet etter punkt\s32\.2/,
    });
    expect(tekst(brev)).toContain(`Totalentreprenøren viser nå til ${E_POSTEN} som varsel`);
    expect(tekst(brev)).not.toContain('18. september');
  });

  it('sender byttet til varselet i e-posten, og skjemaet sier hva svaret gjelder', async () => {
    const journal = besvart(medBegge);
    const s = await visSaken(journal, 'TE', 'forhold');
    await aapne(/^Bytt varselet om irregulær endring/);
    const siden = () => tekst(document.body);
    expect(siden()).toContain('Byttet endrer ikke utfallet');
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: /e-post av 5\. oktober 2026/ })
    );
    expect(siden()).toContain(
      'gjelder det gamle varselet til byggherren har svart på nytt. Totalentreprenøren kan fortsatt godta svaret.'
    );
    await seBrevet();
    const brev = await screen.findByRole('article', {
      name: /^Bytte av varselet etter punkt\s32\.2/,
    });
    expect(tekst(brev)).toContain(`Totalentreprenøren viser nå til ${E_POSTEN}`);
    await send('Send byttet til byggherren');
    await waitFor(() => expect(s.tilServeren).toHaveLength(1));
    expect(s.tilServeren[0]).toMatchObject({
      type: 'bytte_av_varsel',
      fra: varselet(journal),
      til: [iEposten(journal)],
    });
  });

  it('sier ikke at svaret gjelder det gamle varselet når totalentreprenøren bytter tilbake til det', async () => {
    await visSaken(byttetTil(besvart(medBegge), iEposten(medBegge)), 'TE', 'forhold');
    await aapne(/^Bytt varselet om irregulær endring/);
    const gammelt = () => screen.queryAllByText(/gjelder det gamle varselet/).length;
    await fireEvent.click(await screen.findByRole('checkbox', { name: /^Brev 1: / }));
    expect(gammelt()).toBe(0);
  });

  it.each([
    ['før pålegget ble mottatt', '2026-09-20', true],
    ['etter at pålegget ble mottatt', '2026-10-05', false],
  ])(
    'ber om en kontroll av datoene bare når varselet er sendt %s (punkt 17)',
    async (_, sendt, ber) => {
      await visSaken(medEposten(paaberopt([opprettet]), 'TE', VARSEL, { sendt }), 'TE', 'forhold');
      await aapne(/^Bytt varselet om irregulær endring/);
      const paaminnelsen = () => /Kontroller datoene/.test(tekst(document.body));
      const valget = await screen.findByRole('checkbox', { name: /e-post av/ });
      expect(paaminnelsen()).toBe(false);
      await fireEvent.click(valget);
      expect(paaminnelsen()).toBe(ber);
      await seBrevet();
      expect(
        await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
      ).toBeTruthy();
    }
  );

  it('sier hva som mangler når totalentreprenøren ikke har valgt, og sender ikke noe', async () => {
    await visSaken(medBegge, 'TE', 'forhold');
    await aapne(/^Bytt varselet om irregulær endring/);
    expect(screen.queryByText('Velg hvor det er varslet.')).toBeNull();
    await seBrevet();
    expect(await screen.findByText('Velg hvor det er varslet.')).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
  });

  it('viser ikke varselet påberopelsen alt bygger på, eller et som er sendt etter den (punkt 17)', async () => {
    const senere = skrevet(
      medBegge,
      'TE',
      { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] },
      new Map(),
      [],
      '2026-10-17'
    );
    await visSaken(senere, 'TE', 'forhold');
    await aapne(/^Bytt varselet om irregulær endring/);
    const avkrysningene = await screen.findAllByRole('checkbox');
    expect(avkrysningene).toHaveLength(1);
    expect(tekst(avkrysningene[0]!.closest('label'))).toContain('e-post av 5. oktober 2026');
  });

  it('sier at dokumentet må legges til når saken ikke har et annet varsel', async () => {
    await visSaken(paaberopt([opprettet]), 'TE', 'forhold');
    await aapne(/^Bytt varselet om irregulær endring/);
    expect(await screen.findByText(/må du legge til dokumentet i saken først/)).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
  });
});

describe('totalentreprenøren retter datoen for varselet (VS-U146 punkt 11 og 17)', () => {
  const skriv = async (dato: string) =>
    fireEvent.input(await screen.findByLabelText('Ny dato for når varselet ble sendt'), {
      target: { value: dato },
    });

  it('tilbys bare for et varsel i et dokument', async () => {
    await visSaken(medBegge, 'TE', 'forhold');
    await knappen(/^Bytt varselet om irregulær endring/);
    expect(screen.queryByRole('button', { name: /^Rett datoen for varselet/ })).toBeNull();
  });

  it('sender den nye datoen', async () => {
    const s = await visSaken(paaEposten, 'TE', 'forhold');
    await aapne(/^Rett datoen for varselet/);
    await skriv('2026-10-03');
    await seBrevet();
    await screen.findByRole('article', {
      name: /^Retting av datoen for varselet etter punkt\s32\.2/,
    });
    await send('Send rettingen til byggherren');
    await waitFor(() => expect(s.tilServeren).toHaveLength(1));
    expect(s.tilServeren[0]).toMatchObject({
      type: 'retting_av_varseldato',
      varsel: varselet(paaEposten),
      til: '2026-10-03',
    });
  });

  it.each([
    ['før pålegget ble mottatt', '2026-09-30', true],
    ['etter at pålegget ble mottatt', '2026-10-03', false],
  ])(
    'ber om en kontroll av datoene bare når varselet er sendt %s (punkt 17)',
    async (_, dato, ber) => {
      await visSaken(paaEposten, 'TE', 'forhold');
      await aapne(/^Rett datoen for varselet/);
      await skriv(dato);
      expect(/Kontroller datoene/.test(tekst(document.body))).toBe(ber);
      await seBrevet();
      expect(
        await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
      ).toBeTruthy();
    }
  );

  const gammelDato = /gjelder den gamle datoen til byggherren har svart på nytt/;

  it('sier at svaret gjelder den gamle datoen når svaret bygger på varselet', async () => {
    await visSaken(besvart(paaEposten), 'TE', 'forhold');
    await aapne(/^Rett datoen for varselet/);
    await skriv('2026-10-03');
    expect(tekst(document.body)).toMatch(gammelDato);
  });

  it('sier det ikke når totalentreprenøren retter tilbake til datoen svaret gjelder', async () => {
    await visSaken(rettetTil(besvart(paaEposten), '2026-10-03'), 'TE', 'forhold');
    await aapne(/^Rett datoen for varselet/);
    await skriv('2026-10-04');
    expect(tekst(document.body), 'kontrollsak: en annen dato').toMatch(gammelDato);
    await skriv('2026-10-05');
    expect(tekst(document.body)).not.toMatch(gammelDato);
  });

  it('sier ikke at byggherren svarer på nytt i en sak som inngår i en endringsordre (punkt 20)', () => {
    const u = utledet(besvart(paaEposten));
    expect(sakenErAapen(u)).toBe(true);
    expect(sakenErAapen({ ...u, inngaarIEndringsordre: { sak: 'EO-1' } as never })).toBe(false);
  });

  it('sier det ikke når totalentreprenøren byttet til varselet etter svaret', async () => {
    await visSaken(byttetTil(besvart(medBegge), iEposten(medBegge)), 'TE', 'forhold');
    await aapne(/^Rett datoen for varselet/);
    await skriv('2026-10-03');
    expect(tekst(document.body)).not.toMatch(gammelDato);
  });

  it.each([
    ['den samme datoen', '2026-10-05', /har alt oppgitt 5\. oktober 2026/],
    ['en dato etter påberopelsen', '2026-10-17', /Datoen er etter påberopelsen/],
    ['ingen dato', '', /^Skriv datoen varselet ble sendt\.$/],
  ])('stopper %s ved feltet', async (_, dato, feil) => {
    await visSaken(paaEposten, 'TE', 'forhold');
    await aapne(/^Rett datoen for varselet/);
    await skriv(dato);
    await seBrevet();
    expect(await screen.findByText(feil)).toBeTruthy();
  });
});

describe('listen «Ikke sendt som brev» etter byttet (OV-U150 punkt 4)', () => {
  const lista = (j: Journalrad[]) =>
    ikkeSendtSomBrev(utledet(j), brevene(utledet(j)), 'forhold').length;

  it('har varselet i dokumentet bare til påberopelsen bygger på det', () => {
    expect(lista(medBegge)).toBe(1);
    expect(lista(byttetTil(medBegge, iEposten(medBegge)))).toBe(0);
  });
});

describe('merket ved svaret (VS-U146 punkt 11)', () => {
  const byttet = byttetTil(besvart(medBegge), iEposten(medBegge));
  const rettet = rettetTil(besvart(paaEposten), '2026-10-03');

  it.each(['TE', 'BH'] as const)(
    '%s ser at varselet er byttet etter svaret, og hva svaret gjelder',
    async (part) => {
      await visSaken(byttet, part, 'forhold');
      const merket = await kortet();
      expect(merket).toContain('Etter svaret har totalentreprenøren byttet varselet fra brev 1');
      expect(merket).toContain(`til ${E_POSTEN}.`);
      expect(merket).toContain(
        'Svaret gjelder det gamle varselet til byggherren har svart på nytt.'
      );
      const traaden = screen.getByRole('list', { name: 'Brevene i saken, nyeste først' });
      expect(tekst(traaden)).toMatch(/varselet byttet i brev 3/);
      expect(
        within(document.body).getByRole('button', {
          name: part === 'TE' ? /^Godta (svaret|avslaget)/ : /^Send nytt svar/,
        })
      ).toBeTruthy();
    }
  );

  it.each(['TE', 'BH'] as const)('%s ser den gamle og den nye datoen', async (part) => {
    await visSaken(rettet, part, 'forhold');
    const merket = await kortet();
    expect(merket).toContain(
      'Etter svaret har totalentreprenøren rettet datoen for varselet fra 5. oktober 2026 til 3. oktober 2026.'
    );
    expect(merket).toContain('Svaret gjelder den gamle datoen til byggherren har svart på nytt.');
  });

  it('viser til brevet med rettingen av varselet svaret gjelder, ikke av et varsel som er byttet ut', async () => {
    const [foerste] = [varselet(paaEposten)];
    const med2 = medEposten(paaEposten, 'TE', VARSEL, { sendt: '2026-10-04' });
    const til = valgene(med2).find((v) => 'dokument' in v.valg && !v.brukt)!.valg;
    const rettetBegge = skrevet(rettetTil(besvart(byttetTil(med2, til)), '2026-10-03'), 'TE', {
      type: 'retting_av_varseldato',
      varsel: foerste,
      til: '2026-10-02',
    });
    const endringen = varselendringen(utledet(rettetBegge))!;
    expect(endringen.rettet?.datoer).toEqual([{ fra: '2026-10-04', til: '2026-10-03' }]);
    expect(endringen.rettet?.i.nummer).toBe(4);
  });

  it('står ikke når endringen kom før svaret, og er borte når byggherren har svart på nytt', async () => {
    await visSaken(besvart(byttetTil(medBegge, iEposten(medBegge))), 'BH', 'forhold');
    await kortet();
    expect(merkene()).toEqual([]);
    cleanup();
    await visSaken(besvart(byttet), 'TE', 'forhold');
    await kortet();
    expect(merkene()).toEqual([]);
  });

  it('sier ikke at byggherren kan svare på nytt når saken er avsluttet (punkt 20)', async () => {
    const j = besvart(paaEposten);
    const godtatt = skrevet(j, 'TE', {
      type: 'aksept',
      spor: 'forhold',
      svar: utledet(j).spor.forhold.sisteSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });
    await visSaken(rettetTil(godtatt, '2026-10-03'), 'BH', 'forhold');
    const merket = await kortet();
    expect(merket).toContain('Svaret gjelder den gamle datoen.');
  });
});
