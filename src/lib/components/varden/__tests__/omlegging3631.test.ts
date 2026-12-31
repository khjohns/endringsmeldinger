import Godkjenningskort from '../../godkjenning/Godkjenningskort.svelte';
import { svaretNaa } from '../../godkjenning/svaretnaa';
import { brevfeltene, brevTilGodkjenning, harTekst } from '#lib/kjernesak/brevtekst.ts';
import { krevd } from '../saksliste';
import { lagSakslinje } from './sakslinje';
import { sakslinjen } from '#kjerne/utledning/visning.ts';

import { afterEach, describe, expect, it } from 'vitest';
import {
  forhold,
  betongMedToInnsigelser,
  svarMedForhold,
  uavklartOppgjoer,
  varselbytte,
  svarVederlag,
  svikt,
  FAST,
  DELVIS,
  REGNING,
  paaberopt,
  dokumentvarslet,
  flereInnsigelser,
  rettingEtterSvar,
  toEnhetsprisvarsler,
  tilbudsforloep,
  TILBUDSTILFELLER,
  godta,
} from '#kjerne/tester/omleggingsforloep.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { rapportsvaret } from '#lib/kontroll/rapportsvaret.ts';
import { rapportvisning } from '../rapporten';
import { varselsdatoene } from '../varselsdatoene';
import { brevene } from '../lesing';
import { kravetOgSvaret } from '../vederlagsoversikt';
import { vederlagetIAksepten } from '../akseptvirkning';

import { varsleneSomVelgesPaaNytt } from '../innsigelser';
import Vederlagsoversikt from '../Vederlagsoversikt.svelte';
import { valgFraSvaret, vederlagssvaret, type Svarvalg } from '../kommandoer';

import { FRISTKRAV, vederlagskrav, vederlagssvar } from '#kjerne/tester/brevsak.ts';
import { cleanup, screen, fireEvent } from '@testing-library/svelte';
import { render } from '@testing-library/svelte';
import Vederlagssvar from '../Vederlagssvar.svelte';
import { tomtSvar, tomPost } from '../kommandoer';
import type { Sak } from '#kjerne/tester/omleggingsforloep.ts';
import type { Part } from '#kjerne/typer.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING, SAK } from '#lib/kjernesak/__tests__/provejournal.ts';
import Kravvarselbytte from '../Kravvarselbytte.svelte';
import { reaktiv } from './reaktiv.svelte.ts';
afterEach(cleanup);

describe('Samme tilbudsforløp som kjernen (OV-U115 punkt 5a og 25, OV-U154)', () => {
  it.each(TILBUDSTILFELLER)('$navn: Når du sender', (tilfelle) => {
    const { s } = tilbudsforloep(tilfelle);
    godta(s);
    const u = s.u();
    const v = u.spor.vederlag;
    const brev = brevene(u).find((b) => b.id === v.gjeldendeSvar!.dokument)!;
    expect(v.enighet).not.toBeNull();
    const linjene = vederlagetIAksepten(u, v.enighet, v.krav, brev)
      .join(' ')
      .replaceAll('\u00a0', ' ');
    expect(linjene).toContain('100 000 kr');
    expect(linjene.includes('P1 venter på tilbud')).toBe(tilfelle.venter);
    expect(linjene.includes('Arbeidet med taket')).toBe(tilfelle.navn === 'taket står igjen');
  });
  it.each(TILBUDSTILFELLER)('$navn: svar og enighet i rapporten', (tilfelle) => {
    const { s } = tilbudsforloep(tilfelle);
    godta(s);
    const v = lagRapport(s);
    const rad = v.grupper[0]!.rader[0]!;
    for (const kolonne of ['svarVederlag', 'enighetVederlag'] as const) {
      const celle = v
        .celle(rad, kolonne, 'alle')
        .flatMap((x) => [x.tekst, ...x.linjer.map((l) => l.tekst)])
        .join(' ');
      expect(celle.includes('P1 venter på tilbud')).toBe(tilfelle.venter);
    }
  });
  it.each(TILBUDSTILFELLER)(
    '$navn i skjemaet og sakslisten etter ny lesing av journalen (OV-U154)',
    async (tilfelle) => {
      const { s } = tilbudsforloep(tilfelle);
      const u = (await skjemaKontekst(s, 'BH')).utledning!;
      const v = u.spor.vederlag;
      const valg = valgFraSvaret(v.gjeldendeSvar!, v.gjeldendeKrav!, new Set());
      expect(valg.poster.P1?.kreverTilbud).toBe(true);
      expect(valg.poster.P1?.staarIgjen).toBe(tilfelle.post.staar_igjen ?? '');
      expect(valg.poster.P2?.delbeloep.replace(/\s/g, '')).toBe('100000');
      const celle = krevd(lagSakslinje(sakslinjen(u)), 'vederlag', false)!;
      expect(celle.venterPaaTilbud?.includes('P1') ?? false).toBe(tilfelle.venter);
    }
  );
  it('oversikten viser det byggherren skriver at står igjen (VS-U164)', () => {
    const { s } = tilbudsforloep(TILBUDSTILFELLER[1]!);
    const u = s.u();
    expect(kravetOgSvaret(u, brevene(u))!.poster.find((p) => p.post === 'P1')).toMatchObject({
      staarIgjen: 'Arbeidet med taket',
    });
  });
});
it.each([false, true])(
  'datoen i svarskjemaet ved dokumentvarsel, rettet=%s (VS-U146 punkt 10 og 11)',
  (rettet) => {
    const { s } = dokumentvarslet(rettet);
    expect(varselsdatoene(s.u(), '34.1.2', s.krav('vederlag')).varselet?.dato).toBe(
      rettet ? '2026-10-02' : '2026-10-01'
    );
  }
);

it('ingen innsigelse fylles ikke inn i nytt svar etter retting av datoen (VS-U146 punkt 11 og 12)', async () => {
  const { s, svarbrev } = rettingEtterSvar();
  const u = s.u();
  const svar = u.spor.vederlag.gjeldendeSvar!;
  const krav = u.spor.vederlag.gjeldendeKrav!;
  const valg = valgFraSvaret(
    svar,
    krav,
    varsleneSomVelgesPaaNytt(u, 'vederlag', svarbrev.event_id)
  );
  await visSvar(s, valg);
  for (const navn of knappene) {
    const knapp = screen.getByText(navn).closest('button,label,[role=radio]')!;
    expect(knapp).toBeTruthy();
    expect(knapp.matches('[aria-pressed=true],[aria-checked=true],:has(input:checked)')).toBe(
      false
    );
  }
});

async function skjemaKontekst(s: Sak, part: Part) {
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part,
    hent: async () => ({
      versjon: s.journal.at(-1)!.versjon,
      part,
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
it('begge tidligere varsler kan velges i samme korte brev (VS-U146 punkt 9–12)', async () => {
  const { s, fra } = toEnhetsprisvarsler(true);
  const kjernesak = await skjemaKontekst(s, 'TE');
  render(Kravvarselbytte, {
    kjernesak,
    u: kjernesak.utledning!,
    tittel: 'Bytt varsel',
    gjelder: fra,
    valg: reaktiv({ varsler: [], forklaring: '' }),
    onbrevkontroll: () => {},
    onforkast: () => {},
  });
  expect(screen.getByText('Transport', { exact: false })).toBeDefined();
  expect(screen.getByText('Bergkvalitet', { exact: false })).toBeDefined();
  expect(
    screen
      .queryAllByRole('checkbox')
      .filter((e) => /Transport|Bergkvalitet/.test(e.parentElement?.textContent ?? ''))
  ).toHaveLength(2);
});

it('avkrysningsvalget for dokumentvarselet har rettet dato (VS-U146 punkt 10, 11 og 15)', async () => {
  const { s, a } = toEnhetsprisvarsler(false);
  s.send('TE', { type: 'retting_av_varseldato', varsel: a.varsel, til: '2026-10-03' });
  const kjernesak = await skjemaKontekst(s, 'BH');
  render(Vederlagssvar, {
    kjernesak,
    u: kjernesak.utledning!,
    valg: reaktiv({
      ...tomtSvar(),
      poster: { P1: { ...tomPost(), form: 'godtar' as const, godtarJustering: true } },
    }),
    onbrevkontroll: () => {},
    onforkast: () => {},
  });
  await fireEvent.click(screen.getByText('Kom for sent'));
  const transport = screen.getByRole('checkbox', { name: /Transport/ });
  expect(transport).toBeDefined();
  expect(transport.parentElement?.textContent).toMatch(/3\. okt/);
});

it.each(['Betong', 'Armering'] as const)(
  'Når du sender knytter innsigelsen til varselet om %s etter byttet (VS-U146)',
  (mot) => {
    const { s } = varselbytte(mot);
    const u = s.u();
    godta(s);
    const v = s.u().spor.vederlag;
    const brev = brevene(u).find((b) => b.id === v.gjeldendeSvar!.dokument)!;
    const tekst = vederlagetIAksepten(u, v.enighet, v.krav, brev).join(' ');
    expect(tekst).toContain(mot);
    expect(tekst).not.toContain(mot === 'Betong' ? 'Armering' : 'Betong');
  }
);

it('Når du sender viser avslag på regningsarbeid uten å oppgi et beløp (VS-U146 punkt 15)', () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([REGNING]));
  svarVederlag(s, { P1: { aksepterer: false, varslet_i_tide: true } });
  const u = s.u();
  godta(s);
  const v = s.u().spor.vederlag;
  const brev = brevene(u).find((b) => b.id === v.gjeldendeSvar!.dokument)!;
  const tekst = vederlagetIAksepten(u, v.enighet, v.krav, brev).join(' ');
  expect(tekst).toMatch(/P1.*avslått/);
  expect(tekst).not.toMatch(/0\s*kr|tapt/);
});

it.each([undefined, 0, 30000])(
  'Når du sender skiller tap fra et oppgitt beløp på %s kr (#3631)',
  (tall) => {
    const s = svikt();
    s.send('TE', vederlagskrav([FAST]));
    svarVederlag(
      s,
      { P1: { ...DELVIS, ...(tall === undefined ? {} : { hvis_for_sent: tall }) } },
      { hovedkrav_varslet_i_tide: false }
    );
    const foer = s.u();
    godta(s);
    const v = s.u().spor.vederlag;
    const brev = brevene(foer).find((b) => b.id === v.gjeldendeSvar!.dokument)!;
    const tekst = vederlagetIAksepten(foer, v.enighet, v.krav, brev)
      .join(' ')
      .replaceAll('\u00a0', ' ');
    expect(tekst).toContain(
      tall === undefined ? 'Kravet i P1 er tapt' : tall === 0 ? '0 kr' : '30 000 kr'
    );
    expect(tekst.includes('tapt')).toBe(tall === undefined);
    if (tall === undefined) expect(tekst).not.toContain('0 kr');
  }
);

it('Når du sender sier at eneste kravpost venter på tilbud (OV-U115 punkt 5a og 25, OV-U154)', () => {
  const { s } = tilbudsforloep(TILBUDSTILFELLER[3]!, false);
  godta(s);
  const u = s.u();
  const v = u.spor.vederlag;
  const brev = brevene(u).find((b) => b.id === v.gjeldendeSvar!.dokument)!;
  expect(v.enighet).not.toBeNull();
  const linjene = vederlagetIAksepten(u, v.enighet, v.krav, brev)
    .join(' ')
    .replaceAll('\u00a0', ' ');
  expect(linjene).not.toContain('0 kr');
  expect(linjene).toContain('P1 venter på tilbud');
});
it('rapporten omtaler kravposten som venter på tilbud også når den er eneste post (OV-U115 punkt 5a og 25)', () => {
  const { s } = tilbudsforloep(TILBUDSTILFELLER[3]!, false);
  godta(s);
  const v = lagRapport(s);
  const celle = v
    .celle(v.grupper[0]!.rader[0]!, 'svarVederlag', 'alle')
    .flatMap((x) => [x.tekst, ...x.linjer.map((l) => l.tekst)])
    .join(' ');
  expect(celle).toContain('P1 venter på tilbud');
});

it('oversikten gir P1 alle vilkårene og P2 sitt eget beløp (VS-U165, LV-U107)', () => {
  const { s } = flereInnsigelser();
  const vis = visOversikt(s);
  expect(vis).toMatch(/P1.*?40 000 kr\s*\*/);
  expect(vis).toMatch(/P2.*?80 000 kr/);
  expect(vis).toMatch(/Sum.*?120 000 kr/);
});

function visOversikt(s: Sak) {
  const { container } = render(Vederlagsoversikt, {
    u: s.u(),
    betegnelser: { forhold: null, vederlag: null, frist: null },
    onles: () => {},
    onspor: () => {},
    vist: null,
  });
  return container.textContent.replaceAll('\u00a0', ' ').replace(/\s+/g, ' ');
}

const knappene = ['Ingen innsigelse', 'Kom for sent', 'Mangler', 'Begge'];
async function visSvar(s: Sak, valg: Svarvalg) {
  const kjernesak = await skjemaKontekst(s, 'BH');
  const tilstand = reaktiv(valg);
  render(Vederlagssvar, {
    kjernesak,
    u: kjernesak.utledning!,
    valg: tilstand,
    onbrevkontroll: () => {},
    onforkast: () => {},
  });
  return tilstand;
}
it('innsigelsen om tap har fire valg og tomt felt etter Endre (#3631)', async () => {
  const s = svikt();
  s.send('TE', vederlagskrav([FAST]));
  const valg = await visSvar(s, {
    ...tomtSvar(),
    poster: { P1: { ...tomPost(), form: 'godtar', beloep: 'deler', delbeloep: '100000' } },
  });
  for (const navn of knappene) expect.soft(screen.queryByText(navn)).toBeTruthy();
  await fireEvent.click(screen.getByText('Kom for sent'));
  expect(document.body.textContent).not.toMatch(/subsidiært/i);
  const felt = () => screen.queryByLabelText(/beløp.*(?:tapt|for sent|fører frem)/i);
  expect(felt()).toBeNull();
  await fireEvent.click(screen.getByText('Endre'));
  expect(felt()).toHaveProperty('value', '');
  const svar = vederlagssvaret(valg, s.u(), KJERNE.regler)!.svar[0]!;
  expect(svar.vurderinger).toMatchObject({ hovedkrav_varslet_i_tide: false });
  expect(JSON.stringify(svar.vurderinger)).not.toContain('hvis_for_sent');
});
it('regningsarbeid kan avslås uten en annen oppgjørsform eller et tilbud (VS-U146 punkt 15)', async () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([REGNING]));
  const valg = await visSvar(s, { ...tomtSvar(), poster: { P1: tomPost() } });
  await fireEvent.click(screen.getByText(/^Avslår$/));
  const svar = vederlagssvaret(valg, s.u(), KJERNE.regler)!.svar[0]!;
  expect(svar.vurderinger).toMatchObject({ kravposter: [{ aksepterer: false }] });
  expect(JSON.stringify(svar.vurderinger)).not.toMatch(
    /oensket_oppgjoersform|"krever_tilbud":true/
  );
});

it.each(['Falt bort', 'Trukket'])(
  'vederlagskravet står som %s på siden, i sakslisten og i rapporten (VS-U146 punkt 20, MM-U78)',
  (stilling) => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([FAST]));
    if (stilling === 'Trukket') s.send('TE', { type: 'trekk', spor: 'vederlag' });
    else {
      forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
      godta(s, 'forhold');
    }
    const side = visOversikt(s);
    const celle = krevd(lagSakslinje(sakslinjen(s.u())), 'vederlag', false)!;
    const v = lagRapport(s);
    const rapport = v
      .celle(v.grupper[0]!.rader[0]!, 'krevdVederlag', 'alle')
      .flatMap((x) => [x.tekst, ...x.linjer.map((l) => l.tekst)])
      .join(' ');
    for (const [navn, flate] of Object.entries({
      side,
      saksliste: [celle.tekst, celle.merknad].join(' '),
      rapport,
    })) {
      expect.soft(flate, navn).toMatch(new RegExp(stilling, 'i'));
      expect.soft(flate).not.toMatch(/ikke sendt/i);
    }
  }
);

it.each(['godtatt avslag', 'trukket påberopelse'])(
  'fristkravet merkes i sakslisten og dempes i rapporten etter %s (MM-U78, BF-53 U-8)',
  (avslutning) => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([FAST]));
    s.send('TE', FRISTKRAV);
    forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
    const celler = () => {
      const liste = krevd(lagSakslinje(sakslinjen(s.u())), 'frist', false)!;
      const v = lagRapport(s);
      const rad = v.grupper[0]!.rader[0]!;
      const rapport = v.celle(rad, 'krevdFrist', 'alle')[0]!;
      return { liste, rapport, merker: rad.merker };
    };
    const foer = celler();
    expect(foer.liste).toMatchObject({ dempet: false, merknad: null });
    expect(foer.rapport.dempet).toBe(false);
    expect(foer.merker).toEqual([]);
    if (avslutning === 'godtatt avslag') godta(s, 'forhold');
    else s.send('TE', { type: 'trekk', spor: 'forhold' });
    const etter = celler();
    expect.soft(etter.liste).toMatchObject({
      tekst: foer.liste.tekst,
      dempet: true,
      merknad: 'falt bort',
    });
    expect(etter.rapport).toMatchObject({ tekst: foer.rapport.tekst, dempet: true });
    expect(etter.merker).toContain(
      avslutning === 'godtatt avslag'
        ? 'Avslaget godtatt av totalentreprenøren'
        : 'Påberopelsen trukket'
    );
  }
);

function lagRapport(s: Sak) {
  return rapportvisning(
    rapportsvaret(
      [
        {
          sakId: s.journal[0]!.sak_id,
          opprettet: '2026-10-01T08:00:00Z',
          sakskode: { kode: 'koe', loepenummer: 17 },
          journal: s.journal,
        },
      ],
      new Date('2026-10-31'),
      KJERNE
    )
  );
}
it('rapporten skiller uavklart oppgjørsform fra godkjent (VS-U158)', () => {
  const { s } = uavklartOppgjoer();
  expect(rapporttekst(s)).toContain('Oppgjørsformen for P1 er uavklart');
  expect(rapporttekst(s)).not.toMatch(/godkjent|uten beløp/i);
});

it.each(TILBUDSTILFELLER)('rapporten skiller tap fra venting når $navn (OV-U154)', (tilfelle) => {
  const { s } = tilbudsforloep(tilfelle);
  const svar = rapporttekst(s);
  expect(svar).toContain('100 000 kr');
  if (tilfelle.navn === 'taket står igjen') expect(svar).toContain('Arbeidet med taket');
  if (!tilfelle.venter) {
    expect(svar).not.toContain('Oppgjørsformen for P1 er avslått');
    expect(svar).toMatch(/tilbud for P1 hvis innsigelsen etter punkt 34\.1\.2 ikke fører frem/);
  }
  expect(svar.includes('Kravet i P1 er tapt')).toBe(!tilfelle.venter);
  expect(svar.match(/P1 venter på tilbud/g) ?? []).toHaveLength(tilfelle.venter ? 1 : 0);
});

it.each([false, true])(
  'rapporten viser vilkårene for justerte enhetspriser, med resttekst %s (VS-U164, VS-U165)',
  (medRest) => {
    const { s, hoved, resten } = betongMedToInnsigelser(medRest);
    expect(s.u().forstaatt).toBe(true);
    expect(rapporttekst(s)).toBe([hoved, ...resten].join(' '));
  }
);

it.each([true, false])(
  'rapporten viser resten når oppgjørsformen er godtatt %s (VS-U164)',
  (aksepterer) => {
    const s = svikt();
    forhold(s, { resultat: 'godkjent' });
    s.send('TE', vederlagskrav([REGNING]));
    svarVederlag(
      s,
      { P1: { aksepterer, varslet_i_tide: true, staar_igjen: 'Graving' } },
      { hovedkrav_varslet_i_tide: false }
    );
    const tekst = rapporttekst(s);
    expect(tekst).toContain('Hvis innsigelsen etter punkt 34.1.2 fører frem:');
    expect(tekst.match(/Følgende står igjen: Graving/g)).toHaveLength(1);
    expect(tekst.includes('Oppgjørsformen for P1 er avslått')).toBe(!aksepterer);
  }
);

it('rapporten viser alle beløp med vilkår per post (VS-U165)', () => {
  const { s } = flereInnsigelser();
  const svar = rapporttekst(s);
  expect(svar).toMatch(/P1.*0 kr.*34\.1\.2/);
  expect(svar).toMatch(/P1.*40 000 kr.*34\.1\.3/);
  expect(svar).toMatch(/P1.*100 000 kr/);
  expect(svar).toContain('P2 80 000 kr');
  expect(svar).not.toMatch(/tapt/i);
});

function rapporttekst(s: Sak, kolonne: 'svarVederlag' | 'enighetVederlag' = 'svarVederlag') {
  const v = lagRapport(s);
  return v
    .celle(v.grupper[0]!.rader[0]!, kolonne, 'alle')
    .flatMap((x) => [x.tekst, ...x.linjer.map((l) => l.tekst)])
    .join(' ')
    .replaceAll('\u00a0', ' ');
}
for (const resultat of ['godkjent', 'ubesvart', 'avslaatt', 'for_sent']) {
  it.each([true, false])('visning av ' + resultat + ', i tide %s (#3496, #3631)', (iTide) => {
    const { s } = svarMedForhold(resultat, iTide);
    const rad = lagSakslinje(sakslinjen(s.u()));

    const betinget = resultat !== 'godkjent';
    expect.soft(rad.vederlag.svar?.subsidiaert).toBe(betinget || !iTide);
    expect
      .soft(krevd(rad, 'vederlag', false)?.tekst.replaceAll('\u00a0', ' '))
      .toContain('125 000');
    const side = visOversikt(s);
    const svar = rapporttekst(s);
    if (resultat === 'ubesvart' && iTide)
      expect(svar).toBe('100 000 kr Svaret gjelder bare dersom forholdet gir grunnlag for kravet.');
    for (const visning of [side, svar]) {
      expect.soft(visning).toContain('100 000 kr');
      expect
        .soft(
          visning.match(
            /forholdet gir grunnlag for kravet|hvis avslaget av forholdet|hvis innsigelsen mot varselet etter punkt 32\.2/gi
          ) ?? []
        )
        .toHaveLength(betinget ? 1 : 0);
    }
    expect.soft(svar.trim() === '100 000 kr').toBe(!betinget && iTide);
    godta(s);
    const u = s.u();
    const v = u.spor.vederlag;
    const brev = brevene(u).find((b) => b.id === v.gjeldendeSvar!.dokument)!;
    const aksept = vederlagetIAksepten(u, v.enighet, v.krav, brev)
      .join(' ')
      .replaceAll('\u00a0', ' ');
    expect
      .soft(aksept.match(/forholdet gir grunnlag for kravet/gi) ?? [])
      .toHaveLength(betinget ? 1 : 0);
    if (iTide) expect(aksept).toContain('100 000 kr');
    else {
      expect.soft(aksept).toMatch(/tapt/i);
      expect(aksept).not.toMatch(/\b0 kr|avslått|avslag/i);
    }
  });
}
it('rapporten viser ingen venting på tilbud etter trekk av påberopelsen (OV-U115 punkt 25, VS-U146 punkt 20)', () => {
  const { s } = tilbudsforloep(TILBUDSTILFELLER[3]!);
  godta(s);
  s.send('TE', { type: 'trekk', spor: 'forhold' });
  expect(rapporttekst(s)).toContain('100 000 kr');
  expect(rapporttekst(s)).not.toMatch(/venter på tilbud|Oppgjørsformen for P1 er avslått/);
  expect(rapporttekst(s, 'enighetVederlag')).toBe('100 000 kr Uten virkning');
});

it('rapporten bevarer det betingede svaret etter godtatt avslag (GR-U34 punkt 12, BF-53 U-6)', () => {
  const { s } = svarMedForhold('avslaatt', true);
  godta(s);
  godta(s, 'forhold');
  expect(rapporttekst(s, 'enighetVederlag')).toBe('100 000 kr Uten virkning');
  expect(rapporttekst(s)).toBe(
    'Avslått Subsidiært 100 000 kr Svaret gjelder bare dersom forholdet gir grunnlag for kravet.'
  );
  expect(sakslinjen(s.u()).vederlag.kravet_staar).toBe(false);
});

it('saksbehandleren og godkjenneren ser at forbeholdet faller bort når forholdet godkjennes (GFK-U49, GR-U43)', () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([{ ...FAST, beloep: 100000 }]));
  const kommando = {
    type: 'brev',
    svar: [vederlagssvar(s, { P1: { ...DELVIS, godkjent_beloep: 60000 } })],
  };
  const vis = () =>
    brevTilGodkjenning(kommando, s.journal[0]!.sak_id, MERKING, s.journal, KJERNE, {
      utarbeidetAv: { navn: 'Kari Lund', stilling: null },
      stilling: null,
      godkjenner: 'Ola Berg',
    });
  const foer = vis();
  if (!harTekst(foer)) throw new Error(JSON.stringify(foer));
  const pakke = {
    handling: null,
    kravendring: null,
    saksbehandler: 'Kari Lund',
    brev: brevfeltene(foer),
  };
  expect(svaretNaa(pakke, foer).tekstendring).toBeNull();
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
  const naa = vis();
  if (!harTekst(naa)) throw new Error(JSON.stringify(naa));
  const svaret = svaretNaa(pakke, naa);
  const { hindring, tekstendring } = svaret;
  expect(hindring).toBeNull();
  expect(tekstendring?.foer.map((d) => d.tekst).join(' ')).toContain(
    'forholdet gir grunnlag for kravet'
  );
  expect(tekstendring?.naa.map((d) => d.tekst).join(' ')).not.toContain(
    'forholdet gir grunnlag for kravet'
  );
  for (const brev of [foer, naa])
    expect(brevfeltene(brev).brevtekst.join(' ').replaceAll('\u00a0', ' ')).toContain('60 000 kr');
  const sak_id = s.journal[0]!.sak_id;
  render(Godkjenningskort, {
    u: s.u(),
    svaret,
    kontraktAktiv: true,
    lenken: { prosjekt_id: 'prosjekt', sak_id, pakke_id: 'pakke' },
    ontatilbake: () => {},
    onnygodkjenner: () => {},
    pakke: {
      ...pakke,
      kommando,
      pakke_id: 'pakke',
      sak_id,
      brevtittel: pakke.brev.brevtittel ?? null,
      godkjenner: 'Ola Berg',
      lagt_fram: '2026-10-04T08:00:00Z',
      kommentar: null,
      verdi: {
        beloep: 60000,
        frister: [],
        deler: [{ spor: 'vederlag', kilde: 'svaret', beloep: 60000, ukjent: null }],
      },
      beloep_lagt_fram: 60000,
      venter_paa_deg: false,
      kan_trekkes: true,
    },
  });
  expect(screen.getByText(/Teksten i brevet er derfor en annen nå/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Ta brevet tilbake' })).toBeEnabled();
});
