import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import {
  forhaandsvis,
  forhaandsvistBrev,
  type Kontekst,
} from '../../kjerne/kommandoer/skriving.ts';
import { partensTekster } from '../../kjerne/format/blanketten.ts';
import { opprettelse } from '../../kjerne/kommandoer/opprettelse.ts';
import type { ForhaandsvistBrev } from '../../kjerne/kommandoer/kommando.ts';
import type { Journalrad } from '../../kjerne/typer.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { opprettSakMedPaaberopelse, skrivHendelse } from '../kommandoer.ts';
import type { Avhengigheter, Opprettelsesforespoersel } from '../rutetyper.ts';
import { KJERNERUTER, OPPRETTELSE } from '../saker.ts';

vi.mock(import('../kommandoer.ts'), async (original) => ({
  ...(await original()),
  opprettSakMedPaaberopelse: vi.fn(),
  skrivHendelse: vi.fn(),
}));

const PAABEROPELSE = {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'endring',
    underkategori: 'irregulaer_endring',
    paalegg_mottatt: '2026-10-01',
  },
  utdypning: 'Byggherren har pålagt en annen fundamentering.',
};

it.each<[string, string, string, (brev: ForhaandsvistBrev) => void]>([
  [
    'merkingen når skriveren leser en ny kontraktsforkortelse (MM-U58)',
    'K305',
    'merkingen',
    () => {},
  ],
  [
    'oppbygningen når begrunnelsen hører til noe annet enn i forhåndsvisningen (#3164)',
    'K201',
    'Oppbygningen av brevet',
    ({ inndeling }) => {
      const med = inndeling.find((a) => partensTekster({ ...a, laast: '' }).length > 0);
      if (!med) expect.fail('Forutsetning: påberopelsen har en begrunnelse');
      med.gjelder = 'brevet';
    },
  ],
  [
    'et brev der klienten bare sender ordene (#3164)',
    'K201',
    'Oppbygningen av brevet',
    (brev) => delete (brev as Partial<ForhaandsvistBrev>).inndeling,
  ],
  [
    'en annen sakstittel i hodet på blanketten (#3164, BL-14)',
    'K201',
    'Ordene rundt blanketten',
    ({ blankettramme }) => (blankettramme!.sak.verdier = ['KOE-17 Endret fasade']),
  ],
  [
    'en annen underskrift på blanketten (#3164, BL-15)',
    'K201',
    'Ordene rundt blanketten',
    ({ blankettramme }) => (blankettramme!.underskrift.overskrift = 'For byggherren'),
  ],
  [
    'et brev der klienten ikke sender ordene rundt blanketten (#3164)',
    'K201',
    'Ordene rundt blanketten',
    (brev) => delete brev.blankettramme,
  ],
])('begge senderutene avviser %s', async (_hva, hosSkriveren, melding, endre) => {
  const sakId = randomUUID();
  const tittel = 'Endret fundamentering';
  const opprett = opprettelse({ type: 'opprett_sak', sakstittel: tittel }, 'TE');
  if (!opprett.godtatt) expect.fail('Forutsetning: opprettelsen kan forhåndsvises');
  const journal: Journalrad[] = [
    {
      event_id: randomUUID(),
      sak_id: sakId,
      event_type: 'sak_opprettet',
      versjon: 1,
      tidsstempel: '2026-10-01T10:00:00Z',
      aktor_id: 'te',
      aktor_rolle: 'TE',
      aktor_team_id: null,
      refererer_til_event_id: null,
      format: opprett.format,
      data: opprett.data,
    },
  ];
  const tidspunkt = new Date('2026-10-02T10:00:00Z');
  const kontekst: Kontekst = {
    sakId,
    aktoerId: 'te',
    part: 'TE',
    teamId: null,
    sakskode: { kode: 'koe', loepenummer: 17 },
    kontraktsforkortelse: 'K201',
    kontraktsfrister: [],
    endringsordren: undefined,
    tidspunkt: () => tidspunkt,
    nyId: randomUUID,
  };
  const vist = forhaandsvis(PAABEROPELSE, kontekst, journal, KJERNE);
  if (!vist.godtatt) expect.fail('Forutsetning: påberopelsen kan forhåndsvises');
  const brev = forhaandsvistBrev(vist.hendelser[0]);
  if (!brev?.brevhode) expect.fail('Forutsetning: påberopelsen har brevhode');
  expect(brev?.merking).toBe('K201-KOE-017-01');
  const { brevhode } = brev;
  endre(brev);

  const vedlegg = new Map();
  const grunnlag = {
    tidspunkt,
    vedlegg,
    sakskode: { ...kontekst.sakskode, tildelt: false },
    kontraktsforkortelse: hosSkriveren,
    brevhode,
    kontraktsfrister: [],
    endringsordren: undefined,
    berorte: new Map(),
  };
  // Bare SQL-grensen erstattes. Rutene bruker den virkelige kjernen med skriverens kontekst.
  vi.mocked(skrivHendelse).mockImplementation(
    async (_pool, _kontekst, _sak, versjon, _kommando, lag) => {
      expect(versjon).toBe(journal.at(-1)!.versjon);
      return lag({
        ...grunnlag,
        journal,
        maal: {
          catenda_project_id: 'prosjekt',
          library_id: 'bibliotek',
          folder_id: null,
          board_id: null,
          topic_id: null,
        },
      });
    }
  );
  vi.mocked(opprettSakMedPaaberopelse).mockImplementation(
    async (_pool, _kontekst, _sak, _kommando, _vedlegg, lag) => {
      const resultat = lag({ ...grunnlag, fraJournalen: null });
      return resultat.skriv ? { skriv: true, rad: resultat.rad } : resultat;
    }
  );

  const f: Omit<Opprettelsesforespoersel, 'kropp'> = {
    bruker: { id: 'te', name: 'Totalentreprenør' },
    side: { rolle: 'TE', teamId: null, kontraktsteam: { TE: new Set(), BH: new Set() } },
    prosjekt: {
      prosjektId: 'prosjekt',
      aktor: 'te',
      rolle: 'member',
      oppsett: { catendaProsjekt: 'prosjekt', kontraktAktiv: true },
      medlemskap: { rolle: 'member', leserolle: false, subjekt: 'te' },
    },
    ressurs: null,
    fil: null,
  };
  const avh = { kjerne: KJERNE, nyId: randomUUID } as Required<Avhengigheter>;
  const rute = KJERNERUTER.find((r) => r.eksempel(sakId).endsWith('/kommandoer'))!;
  const sendt = await rute.behandle(
    {
      ...f,
      sakId,
      kropp: {
        kommando_id: randomUUID(),
        expected_version: 1,
        kommando: { ...PAABEROPELSE, ...brev },
      },
    },
    avh
  );
  const opprettet = await OPPRETTELSE.behandle(
    {
      ...f,
      kropp: {
        kommando_id: randomUUID(),
        ny_sak_id: sakId,
        tittel,
        paaberopelse: PAABEROPELSE,
        ...brev,
      },
    },
    avh
  );
  for (const svar of [sendt, opprettet]) {
    expect(svar).toEqual([
      400,
      {
        success: false,
        error: 'REGELBRUDD',
        rule: 'ANNEN_BREVTEKST',
        message: expect.stringContaining(melding),
      },
    ]);
  }
});
