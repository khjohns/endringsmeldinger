import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { projectStore } from '#lib/stores/project.svelte.ts';
import { registrerOppsett, BF, START, aapne, vindusbredde } from './vardenOppsett.ts';
import Vardenskall from '#lib/components/varden/Vardenskall.svelte';

registrerOppsett();

describe('Varden med brukerforløpet BF-01', () => {
  it('panelet til venstre har forholdet under «Kontraktsforhold» og kravene under «Krav», uten linje under navnene, og sakens kode over tittelen (oppdragsgiver 06.11, #1631)', async () => {
    aapne('bh-har-mottatt-vederlagskravet');
    const panelet = within(
      await screen.findByRole('navigation', { name: 'Forholdet og kravene i saken' })
    );
    const forholdet = panelet.getByRole('list', { name: 'Kontraktsforhold' });
    const kravene = panelet.getByRole('list', { name: 'Krav' });
    const navn = (b: HTMLElement) => b.querySelector('.navn')?.textContent?.trim();
    expect(within(forholdet).getAllByRole('button').map(navn)).toEqual([
      'Manglende medvirkning eller leveranser fra byggherren',
    ]);
    expect(within(kravene).getAllByRole('button').map(navn)).toEqual([
      'Vederlagsjustering',
      'Fristforlengelse',
    ]);
    const tittel = screen.getByRole('heading', { level: 1, name: BF.tittel });
    expect(tittel.previousElementSibling?.textContent).toMatch(/^KOE-\d+$/);
  });

  it('under hvert spor i panelet står betegnelsen og siste brev, aldri hvem som skal handle (#1899 punkt 2, MM-U30, system.md «Visningen sier det løsningen vet»)', async () => {
    aapne('bh-har-mottatt-vederlagskravet');
    const panelet = within(
      await screen.findByRole('navigation', { name: 'Forholdet og kravene i saken' })
    );
    const vederlag = within(panelet.getByRole('list', { name: 'Krav' })).getAllByRole('button')[0];
    expect(vederlag.querySelector('.betegnelse')?.textContent).toBe('Svar ikke registrert');
    // Brevet står uten parten: «Svar ikke registrert · brev 2» (system.md, «Skallet»).
    expect(vederlag.querySelector('.brevet')?.textContent).toMatch(/^brev \d+$/);
    for (const b of panelet.getAllByRole('button'))
      expect(b.textContent).not.toMatch(/venter på|neste steg|skal svare|må svare/i);
  });

  it('ved «Sammenfall» står de to brevene enigheten bygger på: påberopelsen og svaret ved sammenfall, svaret og aksepten ved aksept (KA-U1, system.md «Skallet»)', async () => {
    aapne('te-har-godtatt-svaret');
    const panelet = within(
      await screen.findByRole('navigation', { name: 'Forholdet og kravene i saken' })
    );
    const vederlag = within(panelet.getByRole('list', { name: 'Krav' })).getAllByRole('button')[0];
    expect(vederlag.querySelector('.betegnelse')?.textContent).toBe('Sammenfall');
    // BF-01: byggherren godtar påberopelsen i brev 2 og svarer på vederlagskravet i brev 4, og
    // totalentreprenøren godtar svaret i brev 5.
    expect(vederlag.querySelector('.brevet')?.textContent).toBe('brev 4 og 5');
    const forholdet = within(panelet.getByRole('list', { name: 'Kontraktsforhold' })).getAllByRole(
      'button'
    )[0];
    expect(forholdet.querySelector('.betegnelse')?.textContent).toBe('Sammenfall');
    expect(forholdet.querySelector('.brevet')?.textContent).toBe('brev 1 og 2');
  });

  it('nederst i omslaget står kontraktens forkortelse fra brevmerkingen foran kontraktsformen (LV-U44)', async () => {
    aapne('bh-har-mottatt-vederlagskravet');
    await screen.findByRole('navigation', { name: 'Forholdet og kravene i saken' });
    expect(document.querySelector('.bunn .kontraktsform')?.textContent).toBe(
      'K201·, Totalentreprise NS 8407'
    );
  });

  it('panelet til venstre står når brevet leses ved siden av skjemaet, og oversikten og skjemaet har den samme rammen med to ark (system.md, «Panelet står fra 1900 px» og «Sidene i saken har én ramme», U-16 i BF-44)', async () => {
    aapne('bh-har-mottatt-vederlagskravet');
    const skallet = () => document.querySelector('.varden');
    // Gruppene i panelet står bare når panelet står.
    const omslaget = () => screen.queryByRole('list', { name: 'Krav' });
    expect(await screen.findByRole('button', { name: 'Svar på kravet' })).toBeInTheDocument();
    expect(skallet()).toHaveClass('toArk');

    await fireEvent.click(screen.getByRole('button', { name: 'Svar på kravet' }));
    expect(skallet()).toHaveClass('toArk');
    expect(omslaget()).toBeInTheDocument();

    // #3020: brevnummeret i linja under tittelen åpner brevet ved siden av.
    await fireEvent.click(
      within(document.querySelector('.gjelder') as HTMLElement).getByRole('button')
    );
    expect(screen.getByRole('button', { name: 'Lukk brevet' })).toBeInTheDocument();
    expect(omslaget()).toBeInTheDocument();
    // Funn fra Codex i #3064: brevet står i stedet for panelet, så stempelet står over arket.
    expect(screen.getByText('Utkast · ikke sendt')).toBeInTheDocument();
    // #3020 punkt 9, WCAG 2.4.3: «Lukk brevet» forsvinner med brevet, og fokus går tilbake til
    // brevnummeret som åpnet det.
    const brevnummeret = within(document.querySelector('.gjelder') as HTMLElement).getByRole(
      'button'
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Lukk brevet' }));
    await waitFor(() => expect(brevnummeret).toHaveFocus());
    await fireEvent.click(brevnummeret);
    expect(skallet()).not.toHaveClass('innfelt');
    // Sporene står ett sted om gangen, i panelet (system.md, «Panelet står fra 1900 px»).
    expect(
      screen.getAllByRole('navigation', { name: 'Forholdet og kravene i saken' })
    ).toHaveLength(1);
  });

  it('brevet ved siden av skjemaet har verktøylinja fra sporsiden, med pilene i brevene i sporet og «Lukk brevet» i verktøylinja (oppdragsgiver 18.12 i #3066)', async () => {
    aapne('bh-har-mottatt-vederlagskravet');
    await fireEvent.click(await screen.findByRole('button', { name: 'Svar på kravet' }));
    const lenken = within(document.querySelector('.gjelder') as HTMLElement).getByRole('button');
    await fireEvent.click(lenken);
    const brevet = within(screen.getByRole('region', { name: 'Brevet' }));
    const nummer = lenken.textContent!.replace(/^b/, 'B');
    expect(brevet.getByRole('heading', { name: new RegExp(`^${nummer}`) })).toBeTruthy();
    expect(brevet.getByRole('button', { name: 'Forrige oppføring' })).toBeTruthy();
    expect(brevet.getByRole('button', { name: 'Neste oppføring' })).toBeTruthy();
    expect(brevet.getByRole('button', { name: 'Lukk brevet' })).toBeTruthy();
    // Panelet med punktene og tidslinja står ikke der mens brevet er åpent.
    expect(screen.queryByRole('region', { name: /Tidslinje/ })).toBeNull();
    await fireEvent.click(brevet.getByRole('button', { name: 'Lukk brevet' }));
    expect(screen.queryByRole('region', { name: 'Brevet' })).toBeNull();
    expect(screen.getByRole('region', { name: /Tidslinje/ })).toBeTruthy();
  });

  it('#2994: omslaget har saken øverst, så sporene, så partene og avsenderen nederst, og prosjektet står ikke i avsenderen når topplinja har det', async () => {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent: demosak.hent,
      send: demosak.send,
    });
    await kjernesak.last();
    const { container } = render(Vardensak, {
      kjernesak,
      kontrakt: { prosjekt: 'Prosjekt A', byggherre: 'Byggherre AS' },
      saksliste: '/demo',
    });

    const tittel = await screen.findByRole('heading', { level: 1, name: BF.tittel });
    const omslaget = screen.getByRole('complementary', { name: /^Saksoversikt KOE-/ });
    const rekkefoelge = [
      within(omslaget).getByRole('link', { name: /^Saker/ }),
      tittel,
      within(omslaget).getByRole('navigation', { name: 'Forholdet og kravene i saken' }),
      within(omslaget).getByRole('region', { name: 'Partene' }),
      omslaget.querySelector('.avsender')!,
    ];
    for (let i = 1; i < rekkefoelge.length; i++)
      expect(
        rekkefoelge[i - 1].compareDocumentPosition(rekkefoelge[i]) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    // Et navn som mangler, står ikke der (#1398).
    const parter = container.querySelector('.parter')!;
    expect([...parter.querySelectorAll('dt')].map((e) => e.textContent)).toEqual(['Byggherre']);
    expect(within(parter as HTMLElement).getByText('Byggherre AS')).toBeTruthy();
    expect(
      within(screen.getByRole('navigation', { name: 'Termino' })).getByText('Prosjekt A')
    ).toBeTruthy();
    expect(container.querySelector('.avsender')?.textContent).not.toContain('Prosjekt A');
    expect(screen.queryByRole('region', { name: 'Kontrakten' })).toBeNull();
  });

  it('uten kontrakt fra demoruta leser omslaget navnene på partene fra prosjektet, og kontraktsformen, som serveren ikke gir, står ikke der (#1398, arbeidsvalget «Prosjektruta»)', async () => {
    projectStore.set({
      id: 'p1',
      organisasjon_id: 'o1',
      name: 'Prosjekt B',
      settings: {
        contract: { byggherre_navn: 'Byggherre BH', totalentreprenor_navn: 'Entreprenør TE' },
      },
      created_at: '2026-10-30T00:00:00Z',
      is_active: true,
    });
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent: demosak.hent,
      send: demosak.send,
    });
    await kjernesak.last();
    const { container } = render(Vardensak, { kjernesak });

    await screen.findByRole('heading', { level: 1, name: BF.tittel });
    expect(
      [...container.querySelectorAll('.parter .partnavn')].map((e) => e.textContent?.trim())
    ).toEqual(['Entreprenør TE', 'Byggherre BH']);
    const avsender = container.querySelector('.avsender')!.textContent!;
    expect(avsender).not.toContain('Prosjekt B');
    expect(avsender).not.toContain('·');
    projectStore.set(null);
  });

  it.each(['TE', 'BH'] as const)(
    '%s ser ikke «Nytt krav om endringsordre» i saken, og uten lenken til Catenda står ingen lenke til Catenda (#2992, #2994)',
    async (part) => {
      const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', part);
      const kjernesak = lagKjernesak({
        sakId: demosak.sakId,
        prosjektId: 'demo',
        part,
        hent: demosak.hent,
        send: demosak.send,
      });
      await kjernesak.last();
      render(Vardensak, { kjernesak, nySakLenke: '/demo/ny', saksliste: '/demo' });
      await screen.findByRole('heading', { level: 1, name: BF.tittel });
      expect(screen.queryByRole('link', { name: 'Nytt krav om endringsordre' })).toBeNull();
      expect(screen.queryByRole('link', { name: /Catenda/ })).toBeNull();
      expect(document.querySelector('.catenda')).toBeNull();
    }
  );

  it('#2994: lenken til saken i Catenda står én gang, på raden med «Saker» i omslaget, ikke i topplinja, med navnet «Åpne saken i Catenda», og ikke i «Ny sak»', async () => {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'TE');
    const medLenke: typeof demosak.hent = async (...a) => ({
      ...(await demosak.hent(...a)),
      catenda_lenke: 'https://catenda.example/saken',
    });
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'TE',
      hent: medLenke,
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, saksliste: '/demo' });
    await screen.findByRole('heading', { level: 1, name: BF.tittel });
    const lenker = screen.getAllByRole('link', { name: /Catenda/ });
    expect(lenker).toHaveLength(1);
    const [lenke] = lenker;
    expect(lenke).toHaveAccessibleName('Åpne saken i Catenda (åpnes i ny fane)');
    expect(lenke.textContent).toBe('Catenda');
    expect(lenke).toHaveAttribute('href', 'https://catenda.example/saken');
    expect(lenke).toHaveAttribute('target', '_blank');
    expect(lenke).toHaveAttribute('rel', 'noopener');
    const raden = lenke.closest('.navrad')!;
    expect(within(raden as HTMLElement).getByRole('link', { name: /^Saker/ })).toBeTruthy();
    expect(
      within(screen.getByRole('navigation', { name: 'Termino' })).queryByRole('link', {
        name: /Catenda/,
      })
    ).toBeNull();
    cleanup();

    render(Vardensak, {
      kjernesak,
      nySak: createRawSnippet(() => ({ render: () => '<h1>Nytt krav om endringsordre</h1>' })),
    });
    expect(screen.queryByRole('link', { name: /Catenda/ })).toBeNull();
  });

  it('#2994: der panelet er felt inn (861–1899 px), står Catenda én gang, til høyre i raden med sakens nummer og tittel, og ikke i topplinja', async () => {
    vindusbredde(1280);
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'TE');
    const medLenke: typeof demosak.hent = async (...a) => ({
      ...(await demosak.hent(...a)),
      catenda_lenke: 'https://catenda.example/saken',
    });
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'TE',
      hent: medLenke,
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, saksliste: '/demo' });
    const tittel = await screen.findByRole('heading', { level: 1, name: BF.tittel });
    const lenker = screen.getAllByRole('link', { name: /Catenda/ });
    expect(lenker).toHaveLength(1);
    expect(lenker[0].closest('.sakslinje')).toBe(tittel.closest('.sakslinje'));
    expect(
      tittel.compareDocumentPosition(lenker[0]) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      within(screen.getByRole('navigation', { name: 'Termino' })).queryByRole('link', {
        name: /Catenda/,
      })
    ).toBeNull();
    vi.unstubAllGlobals();
  });

  it('#2994: i de vannrette fanene under 861 px heter den første fanen «Forholdet», og navnet, prikken og pennen står på én linje fra 375 px', async () => {
    aapne('bh-har-mottatt-vederlagskravet');
    const panelet = within(
      await screen.findByRole('navigation', { name: 'Forholdet og kravene i saken' })
    );
    const forholdet = within(panelet.getByRole('list', { name: 'Kontraktsforhold' })).getByRole(
      'button'
    );
    expect(forholdet).toHaveClass('forholdet');
    expect(forholdet.querySelector('.navn')?.textContent).toBe(
      'Manglende medvirkning eller leveranser fra byggherren'
    );
    expect(forholdet.querySelector('.kortnavn')?.textContent).toBe('Forholdet');
    // Media-spørringene leses av stilen, fordi jsdom ikke regner ut dem.
    const stil = readFileSync('src/lib/components/varden/Saksomslag.svelte', 'utf8');
    const blokk = (start: string) => {
      const fra = stil.indexOf(start);
      return stil.slice(fra, stil.indexOf('\n  }\n', fra));
    };
    expect(blokk('@media (max-width: 860px) {\n    /* «Saker»')).toMatch(
      /\.forholdet \.navn \{\s*display: none;\s*\}\s*\.forholdet \.kortnavn \{\s*display: block;/
    );
    expect(blokk('@media (min-width: 375px) and (max-width: 860px) {')).toMatch(
      /\.sporene \.valg \{\s*flex-wrap: nowrap;/
    );
  });

  const aapneSaken = async (prosjekter: string | null) => {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent: demosak.hent,
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, {
      kjernesak,
      kontrakt: { prosjekt: 'Skolebygg Nord' },
      prosjekter,
      saksliste: '/demo',
      bruker: { name: 'Kari Nordmann' },
    });
    return within(await screen.findByRole('navigation', { name: 'Termino' }));
  };

  it('#2987: topplinja i saken er den fra sakslisten, med merket, prosjektet til prosjektvelgeren og brukermenyen, uten stien med «/» (issuet, resultat 1 og 2)', async () => {
    const topplinja = await aapneSaken('/');
    expect(topplinja.getByRole('link', { name: 'Termino' }).getAttribute('href')).toBe('/');
    expect(
      topplinja.getByRole('link', { name: 'Skolebygg Nord, bytt prosjekt' }).getAttribute('href')
    ).toBe('/');
    expect(topplinja.getByRole('button', { name: /Brukermeny for Kari Nordmann/ })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Du er her' })).toBeNull();
    expect(document.body.textContent).not.toMatch(/ \/ /);
    expect(screen.queryByText(/^Du er /)).toBeNull();
  });

  it('#2987: med ett prosjekt står prosjektnavnet i saken uten lenke og uten pil (issuet, valg 2)', async () => {
    const topplinja = await aapneSaken(null);
    expect(topplinja.getByText('Skolebygg Nord').closest('a')).toBeNull();
    expect(topplinja.queryByRole('link', { name: /bytt prosjekt/ })).toBeNull();
    expect(topplinja.getAllByRole('link')).toEqual([
      topplinja.getByRole('link', { name: 'Termino' }),
    ]);
  });

  it('#2987: «Ny sak» har lenken «Saker» til sakslisten, som saken (oppdragsgiver 15.12 i issuet)', async () => {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'TE');
    const kjernesak = lagKjernesak({
      sakId: 'ny',
      prosjektId: 'demo',
      part: 'TE',
      hent: demosak.hent,
      send: demosak.send,
    });
    render(Vardensak, {
      kjernesak,
      kontrakt: { prosjekt: 'Skolebygg Nord' },
      saksliste: '/demo',
      nySak: createRawSnippet(() => ({ render: () => '<h1>Nytt krav om endringsordre</h1>' })),
    });
    expect(
      screen.getByRole('link', { name: 'Saker, til sakslisten i prosjektet' })
    ).toHaveAttribute('href', '/demo');
    // #2992: forholdet har merket og pennen for fanene under 861 px, med navnet «Utkast».
    const merket = document.querySelector('.sporene .utkast')!;
    expect(merket.querySelector('.merke-utkast')?.textContent).toBe('Utkast');
    expect(merket.querySelector('.utkastikon svg')).not.toBeNull();
    expect(merket.querySelector('.utkastikon')?.textContent).toBe('Utkast');
  });

  it('#2992: i brevkontrollen går «Saker» til sakslisten og «Tilbake til saken» til saken, begge med ArrowLeft', async () => {
    const demosak = lagDemosak(START, 'te-har-mottatt-svaret', 'TE');
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'TE',
      hent: demosak.hent,
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, saksliste: '/demo' });
    await fireEvent.click(await screen.findByRole('button', { name: 'Godta svaret' }));
    await screen.findByRole('button', { name: /^Send til byggherren/ });

    const saker = screen.getByRole('link', { name: 'Saker, til sakslisten i prosjektet' });
    expect(saker).toHaveAttribute('href', '/demo');
    const tilbake = screen.getByRole('link', { name: 'Tilbake til saken' });
    for (const lenke of [saker, tilbake]) {
      expect(lenke.querySelector('svg.lucide-arrow-left')).not.toBeNull();
    }

    await fireEvent.click(tilbake);
    expect(await screen.findByRole('button', { name: 'Godta svaret' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tilbake til saken' })).toBeNull();
  });

  it('#2987: lenken «Saker» står over sakstittelen og går til sakslisten, med et navn som sier det (issuet, valg 3 og resultat 3)', async () => {
    await aapneSaken('/');
    const saker = screen.getByRole('link', { name: 'Saker, til sakslisten i prosjektet' });
    expect(saker.getAttribute('href')).toBe('/demo');
    const tittel = screen.getByRole('heading', { level: 1 });
    expect(saker.compareDocumentPosition(tittel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

// Oppdragsgiver 18.12 i #3132: panelet skal ikke dukke opp igjen ved siden av saken når vinduet
// gjøres smalere enn 1181 px. Det står fra 1900 px (U-16 i BF-44), er felt inn under det, og står
// over arbeidet under 861 px.
describe('#3132: panelet i saken etter bredden på vinduet', () => {
  const aapneSomTe = async () => {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'TE');
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'TE',
      hent: demosak.hent,
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, saksliste: '/demo' });
    await screen.findAllByRole('heading', { level: 1, name: BF.tittel });
  };
  const panelet = () => document.querySelector<HTMLElement>('.panelkolonne')!;
  const sporene = () => screen.getAllByRole('navigation', { name: 'Forholdet og kravene i saken' });

  it.each([1920, 1900])(
    'ved %i px står panelet ved siden av saken, med sporene',
    async (bredde) => {
      vindusbredde(bredde);
      await aapneSomTe();
      expect(panelet().hidden).toBe(false);
      expect(document.querySelector('.varden')).not.toHaveClass('innfelt');
      expect(document.querySelector('.saksrader')).toBeNull();
      expect(sporene()).toHaveLength(1);
      expect(panelet()).toContainElement(sporene()[0]);
    }
  );

  it.each([1899, 1280, 1181, 1180, 1000, 861])(
    'ved %i px er panelet felt inn, og sakens kode, tittel og sporene står under topplinja',
    async (bredde) => {
      vindusbredde(bredde);
      await aapneSomTe();
      expect(panelet().hidden).toBe(true);
      expect(document.querySelector('.varden')).toHaveClass('innfelt');
      const rader = document.querySelector<HTMLElement>('.saksrader')!;
      expect(within(rader).getByRole('heading', { level: 1, name: BF.tittel })).toBeInTheDocument();
      expect(within(rader).getByText(/^KOE-\d+$/)).toBeInTheDocument();
      expect(
        within(rader).getByRole('link', { name: 'Saker, til sakslisten i prosjektet' })
      ).toBeInTheDocument();
      expect(rader.querySelector('.sporrad nav')).not.toBeNull();
    }
  );

  it.each([860, 390])(
    'ved %i px står panelet med sporene, og ikke under topplinja',
    async (bredde) => {
      vindusbredde(bredde);
      await aapneSomTe();
      expect(panelet().hidden).toBe(false);
      expect(document.querySelector('.saksrader')).toBeNull();
      expect(sporene()).toHaveLength(1);
      expect(panelet()).toContainElement(sporene()[0]);
    }
  );

  it.each([1899, 1280, 1180, 1000, 861, 860])(
    'uten `bred` står panelet ved %i px, og felles ikke inn',
    async (bredde) => {
      vindusbredde(bredde);
      render(Vardenskall, {
        panelnavn: 'Panelet',
        panel: createRawSnippet(() => ({ render: () => '<p>Innholdet i panelet</p>' })),
        children: createRawSnippet(() => ({ render: () => '<main>Arbeidet</main>' })),
      });
      expect(screen.getByRole('complementary', { name: 'Panelet' }).hidden).toBe(false);
      expect(screen.getByText('Innholdet i panelet')).toBeInTheDocument();
      expect(document.querySelector('.varden')).not.toHaveClass('innfelt');
    }
  );
});
