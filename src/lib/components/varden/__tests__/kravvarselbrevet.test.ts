/**
 * De korte brevene om varslene i vederlaget, gjennom skjemaet, brevkontrollen og kjernen: byttet og rettingen for en
 * kravpost (VS-U146 punkt 11), henvisningen etter punkt 34.1.2 (VS-U163 punkt 2, VS-U164), og svaret på et varsel for
 * seg (VS-U146 punkt 14 og 16).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { opprettet, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { innsigelseneISkjemaet } from '../innsigelser';
import { toEnhetsprisvarsler, postene } from '#kjerne/tester/omleggingsforloep.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import {
  svaretGjelderVarselet,
  svaretGjelderEtAnnetVarsel,
  varsleneSomKanVelgesEtter,
} from '#lib/kjernesak/vederlagskrav.ts';
import { kravetOgSvaret } from '../vederlagsoversikt';
import { ikkeSendtSomBrev } from '../dokumentlista';
import { brevene, brevITraaden, kunnskapsdatovarslene } from '../lesing';
import { leselinjene, SKJEMA, standpunkttekst, TIDSLINJE, TRAADEN, VARSELBREVET } from '../tekster';
import Kravvarselbytte from '../Kravvarselbytte.svelte';
import { reaktiv } from './reaktiv.svelte.ts';
import { medEposten, saken, tekst, visSaken } from './dokumentsak';

afterEach(cleanup);

const svikt = skrevet([opprettet], 'TE', {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'svikt',
    underkategori: 'prosjektering',
    klar_over_forholdet: '2026-10-01',
  },
  utdypning: 'Tegningen kom for sent.',
});
const varslet = (j: Journalrad[], varsel: object) =>
  skrevet(j, 'TE', { type: 'send_varsel', varsler: [varsel] });
const GRAVING = { hjemmel: '34.4', arbeid: 'Graving' };
const varselEtter = (hjemmel: string) => ({
  hjemmel,
  ...(['34.3.3', '34.4'].includes(hjemmel) ? { arbeid: 'Graving' } : {}),
  ...(hjemmel === '34.1.3' ? { utgifter: 'produktivitet', gjelder: 'Omrigging' } : {}),
});
const krevd = (j: Journalrad[], varsler?: object[]) =>
  skrevet(j, 'TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        {
          beskrivelse: 'Graving',
          oppgjoersform: 'regningsarbeid',
          ...(varsler ? { varsler } : {}),
        },
      ],
    },
  });
const kravet = (j: Journalrad[]) => utledJournal(j, KJERNE).spor.vederlag.gjeldendeKrav!;
const varselet = (j: Journalrad[]) => kravposterI(kravet(j))[0]!.varsler![0]!;
const EPOST = (hjemmel: string) =>
  [{ avsender: 'TE', art: 'varsel', spor: 'vederlag', hjemmel }] as Parameters<
    typeof medEposten
  >[2];

/** Varselet etter punkt 34.4 i et brev eller et dokument, slik kravet viser til det. */
const valgbart = (j: Journalrad[], sted: 'hendelse' | 'dokument') =>
  varsleneSomKanVelgesEtter(utledJournal(j, KJERNE), '34.4').find(
    (v) => sted in v.sted && v.art === 'varsel'
  )!.valg;
function besvart(j: Journalrad[], iTide = true) {
  const krav = kravet(j);
  return skrevet(j, 'BH', {
    type: 'brev',
    svar: [
      {
        spor: 'vederlag',
        gjelder: krav.id,
        regelversjon: KJERNE.regler.versjon,
        vurderinger: {
          hovedkrav_varslet_i_tide: true,
          kravposter: kravposterI(krav).map((p) => ({
            gjelder: p.id,
            aksepterer: true,
            varslet_i_tide: iTide,
          })),
        },
        resultat: { resultat: 'godkjent', godkjent_beloep: 0 },
      },
    ],
  });
}
const skriv = async (dato: string) =>
  fireEvent.input(document.querySelector('input[type="date"], input[placeholder^="dd"]')!, {
    target: { value: dato },
  });

const klikk = async (rolle: string, name: string | RegExp) =>
  fireEvent.click(await screen.findByRole(rolle, { name }));
/** Kommandoen skjemaet sender, som kjernen har tatt imot i brevkontrollen. */
async function sendt(s: { tilServeren: Record<string, unknown>[] }, knapp: string) {
  await klikk('button', 'Se brevet før sending');
  await klikk('checkbox', 'Jeg har kontrollert brevet');
  await klikk('button', knapp);
  await waitFor(() => expect(s.tilServeren).toHaveLength(1));
  return s.tilServeren[0]!;
}

describe('varslene vederlagskravet bygger på', () => {
  it('gjenåpner begge valgene og kvitterer for begge varslene', async () => {
    const { s, a, b, fra } = toEnhetsprisvarsler(true);
    const { kjernesak } = await saken(s.journal, 'TE');
    let kvittering = '';
    const aapne = (valg: { varsler: string[]; forklaring: string }) =>
      render(Kravvarselbytte, {
        kjernesak,
        u: kjernesak.utledning!,
        gjelder: fra,
        tittel: 'Bytt varsel',
        valg,
        onbrevkontroll: (k) => {
          kvittering = k.kvittering;
        },
        onforkast: () => {},
      });
    const valg = reaktiv({ varsler: [] as string[], forklaring: '' });
    const skjema = aapne(valg);
    expect(screen.queryAllByRole('checkbox', { checked: true })).toHaveLength(0);
    await klikk('checkbox', /Transport/);
    await klikk('checkbox', /Bergkvalitet/);
    expect(valg.varsler).toEqual([a.varsel, b.varsel]);
    const lagret = JSON.stringify(valg);
    await skjema.unmount();
    aapne(reaktiv(JSON.parse(lagret)));
    expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(2);
    await klikk('button', 'Se brevet før sending');
    await waitFor(() =>
      expect(kvittering.replaceAll('\u00a0', ' ')).toMatch(
        /De nye varslene står i .*1\. oktober 2026.*2\. oktober 2026/
      )
    );
  });

  it('krever nytt valg når bare ett av de lagrede varslene kan velges', async () => {
    const { s, a, b, fra } = toEnhetsprisvarsler(true);
    const valg = reaktiv({ varsler: [a.varsel, b.varsel], forklaring: '' });
    const bytte = { type: 'bytte_av_varsel', fra, til: [a, b] };
    expect(s.avvist('TE', bytte)).toBeNull();
    s.send('TE', { ...bytte, til: [{ varsel: fra }, b] });
    expect(s.avvist('TE', bytte)).toBe('SAMME_VARSEL');
    const { kjernesak } = await saken(s.journal, 'TE');
    let sendtTilKontroll = false;
    render(Kravvarselbytte, {
      kjernesak,
      u: kjernesak.utledning!,
      gjelder: fra,
      tittel: 'Bytt varsel',
      valg,
      onbrevkontroll: () => {
        sendtTilKontroll = true;
      },
      onforkast: () => {},
    });
    await klikk('button', 'Se brevet før sending');
    await klikk('button', 'Velg varslene på nytt');
    expect(sendtTilKontroll).toBe(false);
    expect(valg.varsler).toEqual([]);
    await klikk('checkbox', /Transport/);
    await klikk('button', 'Se brevet før sending');
    await waitFor(() => expect(sendtTilKontroll).toBe(true));
  });

  it.each([1, 2])(
    'sender ett kort brev etter punkt 34.3.3 med %i av de to varslene',
    async (antall) => {
      const { s, a, b, fra } = toEnhetsprisvarsler(true);
      const poster = [postene(s)[0]!.id];
      const bytte = { type: 'bytte_av_varsel', fra, poster };
      expect(s.avvist('TE', { ...bytte, til: [a, b] })).toBeNull();
      expect(s.avvist('TE', { ...bytte, til: [a, a] })).toBe('SAMME_VARSEL');
      const vist = await visSaken(s.journal, 'TE', 'vederlag');
      await klikk('button', /^Bytt varselet etter punkt\s34\.3\.3 for\sP1/);
      await klikk('checkbox', /Bergkvalitet/);
      await klikk('checkbox', /Transport/);
      if (antall === 1) await klikk('checkbox', /Bergkvalitet/);
      const til = antall === 1 ? [a] : [a, b];
      const k = await sendt(vist, 'Send byttet til byggherren');
      expect(k).toMatchObject({ ...bytte, brevhode: expect.any(Object) });
      expect(k.til).toEqual(til);
      s.send('TE', k);
      expect(postene(s)[0]!.varsler!.map((v) => v.id)).toEqual(til.map((v) => v.varsel));
    }
  );

  it('sender dokumentets varsel-ID og rettede dato når det velges på nytt', async () => {
    const { s, a, b, fra } = toEnhetsprisvarsler(true);
    const dato = '2026-10-03';
    s.send('TE', { type: 'bytte_av_varsel', fra, til: [a] });
    s.send('TE', { type: 'retting_av_varseldato', varsel: a.varsel, til: dato });
    s.send('TE', { type: 'bytte_av_varsel', fra: a.varsel, til: [b] });
    const vist = await visSaken(s.journal, 'TE', 'vederlag');
    await klikk('button', /^Bytt varselet etter punkt\s34\.3\.3 for\sP1/);
    await klikk('checkbox', /Transport/);
    const k = await sendt(vist, 'Send byttet til byggherren');
    expect(k).toMatchObject({ fra: b.varsel, til: [{ ...a, dato }] });
    s.send('TE', k);
    expect(postene(s)[0]!.varsler![0]).toMatchObject({ id: a.varsel, henvisning: { dato } });
  });

  it('totalentreprenøren bytter varselet en kravpost bygger på', async () => {
    const j = medEposten(krevd(svikt), 'TE', EPOST('34.4'));
    const s = await visSaken(j, 'TE', 'vederlag');
    await klikk('button', /^Bytt varselet etter punkt\s34\.4 for\sP1/);
    expect(tekst(document.body)).toContain('kravet sendes ikke på nytt');
    await klikk('checkbox', /e-post av 5\. oktober 2026/);
    const k = await sendt(s, 'Send byttet til byggherren');
    expect(k).toMatchObject({ type: 'bytte_av_varsel', fra: varselet(j).id });
    expect(varselet(skrevet(j, 'TE', k)).henvisning).toHaveProperty('dokument');
  });

  it('totalentreprenøren viser til et varsel etter punkt 34.1.2 uten en ny versjon av kravet', async () => {
    const j = medEposten(krevd(svikt), 'TE', EPOST('34.1.2'));
    const s = await visSaken(j, 'TE', 'vederlag');
    await klikk('button', /^Vis til et varsel etter punkt\s34\.1\.2/);
    await klikk('checkbox', /e-post av 5\. oktober 2026/);
    const k = await sendt(s, 'Send henvisningen til byggherren');
    expect(k).toMatchObject({ type: 'viser_til_varsel' });
    expect(kravet(skrevet(j, 'TE', k)).id).toBe(kravet(j).id);
  });

  it('to kravposter bygger på varselet: totalentreprenøren bytter bare for den de velger', async () => {
    const e = medEposten(varslet(svikt, GRAVING), 'TE', EPOST('34.4'));
    const felles = [{ hjemmel: '34.4', ...valgbart(e, 'hendelse') }];
    const j = skrevet(e, 'TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: ['Graving', 'Spunt'].map((beskrivelse) => ({
          beskrivelse,
          oppgjoersform: 'regningsarbeid',
          varsler: felles,
        })),
      },
    });
    const s = await visSaken(j, 'TE', 'vederlag');
    await klikk('button', /^Bytt varselet etter punkt\s34\.4 for\sP1 og\sP2/);
    await klikk('checkbox', 'P1 Graving');
    await klikk('checkbox', 'P2 Spunt');
    await klikk('button', 'Se brevet før sending');
    expect((await screen.findAllByText('Velg minst én kravpost.')).length).toBeGreaterThan(0);
    await klikk('checkbox', 'P2 Spunt');
    await klikk('checkbox', /e-post av 5\. oktober 2026/);
    const k = await sendt(s, 'Send byttet til byggherren');
    const [p1, p2] = kravposterI(kravet(j));
    expect(k).toMatchObject({ type: 'bytte_av_varsel', poster: [p2!.id] });
    const etter = kravposterI(kravet(skrevet(j, 'TE', k)));
    expect(etter[0]!.varsler).toEqual(p1!.varsler);
    expect(etter[1]!.varsler![0]!.henvisning).toHaveProperty('dokument');
  });

  describe('datoen for et varsel i et dokument', () => {
    const e = medEposten(svikt, 'TE', EPOST('34.4'));
    const paaEposten = krevd(e, [{ hjemmel: '34.4', ...valgbart(e, 'dokument') }]);

    it('totalentreprenøren retter datoen, og kravet og utfallet er det samme', async () => {
      const s = await visSaken(paaEposten, 'TE', 'vederlag');
      await klikk('button', /^Rett datoen for varselet/);
      expect(tekst(document.body)).toContain('kravet sendes ikke på nytt');
      expect(tekst(document.body)).not.toMatch(/gjelder den gamle datoen/);
      await skriv('2026-10-03');
      const k = await sendt(s, 'Send rettingen til byggherren');
      expect(k).toMatchObject({
        type: 'retting_av_varseldato',
        varsel: varselet(paaEposten).id,
        til: '2026-10-03',
      });
      const etter = skrevet(paaEposten, 'TE', k);
      expect(kravet(etter).id).toBe(kravet(paaEposten).id);
      expect(varselet(etter).henvisning.dato).toBe('2026-10-03');
    });

    it('er kravet besvart, sier skjemaet at svaret gjelder den gamle datoen', async () => {
      await visSaken(besvart(paaEposten), 'TE', 'vederlag');
      await klikk('button', /^Rett datoen for varselet/);
      expect(tekst(document.body)).toMatch(
        /Svaret i brev \d+ gjelder den gamle datoen til byggherren har svart på nytt/
      );
    });
  });
});

describe('varslene etter punkt 34.1.3', () => {
  const utgiftene = (gjelder: string, klar_over_utgiftene?: string) => ({
    hjemmel: '34.1.3',
    utgifter: 'produktivitet',
    gjelder,
    ...(klar_over_utgiftene ? { klar_over_utgiftene } : {}),
  });

  it('hvert varsel har sin egen dato, og totalentreprenøren endrer den for det ene (punkt 17)', async () => {
    const j = varslet(
      varslet(svikt, utgiftene('Omrigging', '2026-10-01')),
      utgiftene('Venting på kran')
    );
    const s = await visSaken(j, 'TE', 'vederlag');
    await klikk('button', 'Oppgi når utgiftene for «Venting på kran» ble kjent');
    await skriv('2026-10-02');
    const k = await sendt(s, 'Send brevet til byggherren');
    const datoene = kunnskapsdatovarslene(utledJournal(skrevet(j, 'TE', k), KJERNE)).map((v) => [
      v.navn,
      v.opplysningene.find((o) => o.siste)?.dato,
    ]);
    expect(datoene).toEqual([
      ['«Omrigging»', '2026-10-01'],
      ['«Venting på kran»', '2026-10-02'],
    ]);
  });

  it('handlingen ved brevet med det andre varselet gjelder det varselet', async () => {
    const j = varslet(
      varslet(svikt, utgiftene('Omrigging', '2026-10-01')),
      utgiftene('Venting på kran')
    );
    await visSaken(j, 'TE', 'vederlag');
    await klikk('button', 'brev 2');
    await screen.findByRole('button', { name: 'Endre når utgiftene for «Omrigging» ble kjent' });
  });

  it.each([
    [
      'produktivitet',
      'Klar over utgiftene ved produktivitetstap',
      'når utgiftene ved nedsatt produktivitet eller forstyrrelser på annet arbeid ble kjent',
    ],
    [
      'rigg_og_drift',
      'Klar over utgiftene til rigg og drift',
      'når utgiftene til rigg og drift i forlenget byggetid ble kjent',
    ],
  ])(
    'datoen har navn etter utgiftene varselet gjelder: %s (U-2 i BF-48, U-7 i BF-52)',
    async (utgifter, navnet, kjent) => {
      await visSaken(varslet(svikt, { ...utgiftene('Omrigging'), utgifter }), 'TE', 'vederlag');
      await screen.findByRole('button', { name: 'Oppgi når utgiftene ble kjent' });
      expect(tekst(document.body)).toContain(`Totalentreprenøren har ikke oppgitt ${kjent}.`);
      cleanup();
      await visSaken(
        varslet(svikt, { ...utgiftene('Omrigging', '2026-10-01'), utgifter }),
        'TE',
        'vederlag'
      );
      await klikk('button', 'Endre når utgiftene ble kjent');
      await skriv('2026-10-02');
      const linjen = `${navnet}: 2. oktober 2026`;
      await waitFor(() => expect(tekst(document.body)).toContain(linjen));
      cleanup();
      await visSaken(
        varslet(svikt, { ...utgiftene('Omrigging', '2026-10-01'), utgifter }),
        'BH',
        'vederlag'
      );
      await waitFor(() => expect(tekst(document.body)).toContain(navnet));
    }
  );

  it('har saken bare ett, står varselet ikke i teksten', async () => {
    await visSaken(varslet(svikt, utgiftene('Omrigging')), 'TE', 'vederlag');
    await screen.findByRole('button', { name: 'Oppgi når utgiftene ble kjent' });
  });

  it('skjemaet krever typen utgifter og hva de gjelder, og sender begge (punkt 8)', async () => {
    const s = await visSaken(svikt, 'TE', 'vederlag');
    await klikk('button', /^Send varsel om særskilt vederlagsjustering/);
    await klikk('button', 'Se brevet før sending');
    for (const mangel of [/Velg hvilke utgifter varselet gjelder/, /Mangler hva utgiftene gjelder/])
      await screen.findByRole('link', { name: mangel });
    await klikk('button', /^Endre varsel om særskilt vederlagsjustering/i);
    await klikk('radio', 'Rigg, drift og kapitalytelser');
    await fireEvent.input(screen.getByLabelText(/^Hva gjelder utgiftene\?/), {
      target: { value: 'Forlenget rigg' },
    });
    const k = await sendt(s, 'Send til byggherren');
    expect(k).toMatchObject({
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.1.3', utgifter: 'rigg_og_drift', gjelder: 'Forlenget rigg' }],
    });
    expect(() => skrevet(svikt, 'TE', k)).not.toThrow();
  });
});

describe('byggherrens svar på et varsel for seg', () => {
  it('har de fire svarene, og «Varselet kom for sent» sendes', async () => {
    const s = await visSaken(varslet(svikt, GRAVING), 'BH', 'vederlag');
    await klikk('button', /^Svar på varselet/);
    expect((await screen.findAllByRole('radio')).map((r) => tekst(r.closest('label')))).toEqual([
      'Ingen innsigelse',
      'Varselet kom for sent',
      'Varselet mangler',
      'Varselet mangler, og kom uansett for sent',
    ]);
    await klikk('radio', 'Varselet kom for sent');
    await klikk('button', 'Se brevet før sending');
    await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
    expect(s.tilServeren).toHaveLength(0);
  });

  describe.each(['34.1.2', '34.1.3', '34.3.3', '34.4'])('varselet etter punkt %s', (hjemmel) => {
    it.each([
      ['Varselet kom for sent', 'for_sent'],
      ['Varselet mangler', 'mangler'],
      ['Varselet mangler, og kom uansett for sent', 'for_sent_og_mangler'],
    ])('«%s» sendes, og kjernen leser det samme (punkt 14)', async (svar, mener) => {
      const j = varslet(svikt, varselEtter(hjemmel));
      const s = await visSaken(j, 'BH', 'vederlag');
      await klikk('button', /^Svar på varselet/);
      await klikk('radio', svar);
      if (hjemmel === '34.3.3') await klikk('radio', 'Godtar justeringen');
      const k = await sendt(s, 'Send til totalentreprenøren');
      const etter = utledJournal(skrevet(j, 'BH', k), KJERNE);
      const lest = etter.spor.vederlag.svarPaaVarsler
        .at(-1)!
        .standpunkter.find((x) => x.art === 'rettidighet')!;
      expect(lest).toMatchObject({ hjemmel, iTide: false });
      expect(lest.mener ?? 'for_sent').toBe(mener);
    });

    it('«Ingen innsigelse» frafaller innsigelsen byggherren har hatt (punkt 12)', async () => {
      const v = varslet(svikt, varselEtter(hjemmel));
      const id = utledJournal(v, KJERNE).journal.flatMap((d) =>
        d.art === 'dokument' ? d.dokument.utsagn.filter((x) => x.art === 'varsel') : []
      )[0]!.id;
      const j = skrevet(v, 'BH', {
        type: 'brev',
        svar: [
          {
            spor: 'vederlag',
            gjelder: id,
            regelversjon: KJERNE.regler.versjon,
            vurderinger: {
              varslet_i_tide: false,
              ...(hjemmel === '34.3.3' ? { godtar_justering: true } : {}),
            },
            resultat: {},
          },
        ],
      });
      const s = await visSaken(j, 'BH', 'vederlag');
      await klikk('button', /^Nytt svar på varselet/);
      await klikk('radio', 'Ingen innsigelse');
      if (hjemmel === '34.3.3') await klikk('radio', 'Godtar justeringen');
      const k = await sendt(s, 'Send til totalentreprenøren');
      const etter = utledJournal(skrevet(j, 'BH', k), KJERNE);
      expect(etter.spor.vederlag.svarPaaVarsler.at(-1)!.standpunkter).toContainEqual(
        expect.objectContaining({ hjemmel, iTide: true })
      );
    });
  });

  it('«Ingen innsigelse» kan ikke sendes når byggherren ikke har hatt en', async () => {
    await visSaken(varslet(svikt, GRAVING), 'BH', 'vederlag');
    await klikk('button', /^Svar på varselet/);
    await klikk('radio', 'Ingen innsigelse');
    await klikk('button', 'Se brevet før sending');
    expect((await screen.findAllByText(/Ingenting å sende/)).length).toBeGreaterThan(0);
  });

  it.each(['vederlag', 'frist'] as const)(
    'tilbys ikke i sporet %s når kravet bygger på varselet, bare svaret på kravet',
    async (spor) => {
      const hjemmel = spor === 'vederlag' ? '34.4' : '33.4';
      const varsel = varslet(svikt, spor === 'vederlag' ? GRAVING : { hjemmel });
      const iSaken = () => screen.queryByRole('button', { name: /^Svar på varselet/ });
      await visSaken(varsel, 'BH', spor);
      await waitFor(() => expect(iSaken()).not.toBeNull());
      cleanup();
      const krav =
        spor === 'vederlag'
          ? krevd(varsel, [{ hjemmel, ...valgbart(varsel, 'hendelse') }])
          : skrevet(varsel, 'TE', {
              type: 'krav',
              spor,
              innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
              utdypning: 'Pelingen tar fire uker lenger.',
            });
      await visSaken(krav, 'BH', spor);
      await screen.findByRole('button', { name: 'Svar på kravet' });
      expect(iSaken()).toBeNull();
    }
  );

  it.each([false, true])(
    'tidslinjen viser alle varslene i vederlagssvaret, to varsler %s (#3628 nr. 16)',
    (to) => {
      const j = skrevet(svikt, 'TE', {
        type: 'send_varsel',
        varsler: [GRAVING, ...(to ? [varselEtter('34.3.3')] : [])],
      });
      const varsler = utledJournal(j, KJERNE).journal.flatMap((d) =>
        d.art === 'dokument' ? d.dokument.utsagn.filter((x) => x.art === 'varsel') : []
      );
      expect(varsler).toHaveLength(to ? 2 : 1);
      const besvart = skrevet(j, 'BH', {
        type: 'brev',
        svar: varsler.map((v) => ({
          spor: 'vederlag',
          gjelder: v.id,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: {
            varslet_i_tide: false,
            ...(v.art === 'varsel' && v.hjemmel === '34.3.3' ? { godtar_justering: true } : {}),
          },
          resultat: {},
        })),
      });
      const brevet = brevene(utledJournal(besvart, KJERNE)).at(-1)!;
      expect(TIDSLINJE.hva(brevet)).toBe(
        'Svar på varselet om regningsarbeid' +
          (to ? ' og varselet om justering av enhetsprisene' : '')
      );
    }
  );
  it('brevtråden og tidslinja nevner begge varslene når brevet svarer på ett i vederlaget og ett i fristen (#2481)', () => {
    const j = varslet(varslet(svikt, GRAVING), { hjemmel: '33.4' });
    const id = (hjemmel: string) =>
      utledJournal(j, KJERNE).journal.flatMap((d) =>
        d.art === 'dokument'
          ? d.dokument.utsagn.filter((x) => x.art === 'varsel' && x.hjemmel === hjemmel)
          : []
      )[0]!.id;
    const svar = (spor: string, gjelder: string) => ({
      spor,
      gjelder,
      regelversjon: KJERNE.regler.versjon,
      vurderinger: { varslet_i_tide: false },
      resultat: {},
    });
    const besvart = skrevet(j, 'BH', {
      type: 'brev',
      svar: [svar('vederlag', id('34.4')), svar('frist', id('33.4'))],
    });
    const brevet = brevene(utledJournal(besvart, KJERNE)).at(-1)!;
    expect(TRAADEN.hva(brevet)).toMatch(/^Svar på varsel .* og varsel om fristforlengelse$/);
    expect(TIDSLINJE.hva(brevet)).toMatch(/^Svar på varselet .* og varselet om fristforlengelse$/);
  });
});

describe('det korte brevet i visningen (VS-U146 punkt 11)', () => {
  const medEpost = (j: Journalrad[]) => medEposten(j, 'TE', EPOST('34.4'));
  const start = medEpost(varslet(svikt, GRAVING));
  const foer = krevd(start, [{ hjemmel: '34.4', ...valgbart(start, 'hendelse') }]);
  const byttet = skrevet(foer, 'TE', {
    type: 'bytte_av_varsel',
    fra: varselet(foer).id,
    til: [valgbart(foer, 'dokument')],
  });
  const lista = (j: Journalrad[]) => {
    const u = utledJournal(j, KJERNE);
    return ikkeSendtSomBrev(u, brevene(u), 'vederlag');
  };

  it('kravoppsummeringen viser varselet da byggherren svarte (#3628 nr. 12)', () => {
    for (const j of [foer, byttet]) {
      const u = utledJournal(besvart(j), KJERNE);
      const k = kravetOgSvaret(u, brevene(u))!;
      const svar = u.spor.vederlag.gjeldendeSvar!;
      expect(svaretGjelderVarselet(u, svar, varselet(foer).id)).toBe(j === foer);
      expect(svaretGjelderVarselet(u, svar, varselet(byttet).id)).toBe(j === byttet);
      expect(
        svaretGjelderEtAnnetVarsel(u, svar, varselet(byttet).id, [k.poster[0]!.kravpost.id])
      ).toBe(j === foer);
      expect(k.poster[0]!.kravpost.varsler![0]!.id).toBe(varselet(j).id);
      expect(k.poster[0]!.besvart?.post.varsler![0]!.id).toBe(varselet(j).id);
    }
  });

  it('byttet og rettingen av datoen står i brevtråden for vederlaget', () => {
    const rettet = skrevet(byttet, 'TE', {
      type: 'retting_av_varseldato',
      varsel: varselet(byttet).id,
      til: '2026-10-01',
    });
    const i = (j: Journalrad[]) =>
      brevITraaden(brevene(utledJournal(j, KJERNE)), 'vederlag').length;
    expect(i(byttet)).toBe(i(foer) + 1);
    expect(i(rettet)).toBe(i(foer) + 2);
  });

  it('varselet i dokumentet er ikke lenger «Ikke sendt som brev» når kravposten bygger på det (OV-U150 punkt 4)', () => {
    expect(lista(foer)).toHaveLength(1);
    expect(lista(byttet)).toHaveLength(0);
  });

  it('handlingen for byttet sier hvilken bestemmelse varselet gjelder', () => {
    expect(VARSELBREVET.bytt('34.1.3', ['P4'])).not.toBe(VARSELBREVET.bytt('34.4', ['P4']));
  });
});

describe('byggherrens standpunkt til varselet etter punkt 34.4 (VS-U146 punkt 12 og 14)', () => {
  const journal = krevd(svikt);
  const post = kravposterI(kravet(journal))[0]!;
  const s = (iTide: boolean, mener?: 'mangler') =>
    ({
      id: 's',
      art: 'rettidighet',
      hjemmel: '34.4',
      gjelder: post.id,
      iTide,
      ...(mener ? { mener } : {}),
    }) as const;
  const linjene = (x: ReturnType<typeof s>, haddeInnsigelse = false) => {
    const ved = haddeInnsigelse
      ? innsigelseneISkjemaet(utledJournal(besvart(journal, false), KJERNE), 'vederlag')
      : [];
    return leselinjene([{ standpunkt: x }], post, () => '', ved);
  };

  it('«Ingen innsigelse» sier ikke at en innsigelse er gitt opp når byggherren ikke har hatt en', () => {
    expect(standpunkttekst(s(true), true).replace(/\s+/g, ' ')).toBe(
      'Du har ingen innsigelse mot varselet etter punkt 34.4'
    );
    expect(linjene(s(true)).join()).not.toContain('Gir opp');
    expect(linjene(s(true), true).join()).toContain('Gir opp');
  });

  it('«Varselet mangler» står som at varselet mangler', () => {
    expect(standpunkttekst(s(false, 'mangler'), true)).toContain('mangler');
    expect(linjene(s(false, 'mangler')).join()).toContain('mangler');
    expect(SKJEMA.linjeInnsigelsen('34.4', 'mangler')).toContain('mangler');
  });
});
