/**
 * Valgene fra Catenda når drift registrerer en entreprisekontrakt: prosjektene, bibliotekene,
 * mappene, boardene og teamene, og standardverdiene som finnes (U-10, U-11 og G-8 i BF-54).
 *
 * Listene er bare for drift. Ingen inngang i appen for partene når denne fila
 * (`tester/arkitektur.test.ts`), og den som kaller, kontrollerer tilgangen. ID-ene er i formen
 * registreringen lagrer dem i.
 */
import { catendaId, uuidMedBindestreker } from './autorisasjon.ts';
import type { Navngitt } from './catenda.ts';
import { lesKontraktsoversikt } from './kontraktsoversikt.ts';
import {
  catendaTeam,
  STANDARDVALG,
  tilgangTilCatenda,
  uuid,
  type Avhengigheter,
  type Registrering,
} from './registrering.ts';

export interface Catendaprosjekt extends Navngitt {
  /** Kontrakten som har Catenda-prosjektet, som da ikke kan velges (DL-U17 punkt 3). */
  iBrukAv: { prosjekt: string; navn: string } | null;
}

/** En standardverdi som ikke kan forhåndsvelges, fordi ingen eller flere har navnet. */
export interface Manglendevalg {
  valg: keyof typeof STANDARDVALG;
  navn: string;
  grunn: 'finnes_ikke' | 'flere_med_navnet';
}

export interface Catendavalg {
  biblioteker: Navngitt[];
  /** Mappene i roten av biblioteket i `forslag`. */
  mapper: Navngitt[];
  boards: Navngitt[];
  team: Navngitt[];
  forslag: {
    bibliotek: string | null;
    mappe: string | null;
    /** Boardet som finnes, eller et nytt med standardnavnet. */
    board: Registrering['board'];
    bh: string[];
    te: string[];
  };
  mangler: Manglendevalg[];
}

const sortert = <T extends Navngitt>(rader: T[]): T[] =>
  rader.sort((a, b) => a.navn.localeCompare(b.navn, 'nb'));

const medUuid = (rader: Navngitt[]): Navngitt[] =>
  sortert(rader.map(({ id, navn }) => ({ id: uuidMedBindestreker(id)!, navn })));

/** Catenda gir navnet på et team med eller uten «@» foran (U-11 i BF-54). */
const utenAlfakroell = (navn: string) => navn.replace(/^@/, '');

/** Prosjektene integrasjonen har tilgang til, de ledige først (U-10). */
export async function hentCatendaprosjekter(a: Avhengigheter): Promise<Catendaprosjekt[]> {
  const { oauth, token } = await tilgangTilCatenda(a);
  const [prosjekter, kontrakter] = await Promise.all([
    oauth.prosjektene(token),
    a.pool().then(lesKontraktsoversikt),
  ]);
  const iBruk = new Map(
    kontrakter.map((k) => [
      k.catendaProsjekt,
      { prosjekt: k.prosjekt, navn: k.kontraktsnavn ?? k.navn },
    ])
  );
  const alle = medUuid(prosjekter).map((p) => ({ ...p, iBrukAv: iBruk.get(p.id) ?? null }));
  return [...alle.filter((p) => !p.iBrukAv), ...alle.filter((p) => p.iBrukAv)];
}

/** Valgene i Catenda-prosjektet, med standardverdiene som finnes, og det som mangler. */
export async function hentCatendavalg(
  a: Avhengigheter,
  catendaProsjekt: string
): Promise<Catendavalg> {
  const prosjekt = uuid(catendaProsjekt, 'Catenda-prosjektet');
  const { oauth, token } = await tilgangTilCatenda(a);
  const mangler: Manglendevalg[] = [];
  const standard = (valg: keyof typeof STANDARDVALG, rader: Navngitt[]): string | null => {
    const navn: string = STANDARDVALG[valg];
    const erTeam = valg === 'bh' || valg === 'te';
    const treff = rader.filter((rad) =>
      erTeam ? utenAlfakroell(rad.navn) === utenAlfakroell(navn) : rad.navn === navn
    );
    if (treff.length === 1) return treff[0].id;
    mangler.push({ valg, navn, grunn: treff.length ? 'flere_med_navnet' : 'finnes_ikke' });
    return null;
  };
  const [biblioteker, boards, team] = await Promise.all([
    oauth.dokumentbibliotekene(prosjekt, token).then(medUuid),
    oauth.boardeneIProsjektet(prosjekt, token).then(medUuid),
    catendaTeam(oauth, token, catendaId(prosjekt)!).then((t) =>
      sortert([...t].map(([id, navn]) => ({ id, navn })))
    ),
  ]);
  const bibliotek = standard('bibliotek', biblioteker);
  const mapper = bibliotek
    ? medUuid(
        await oauth.mappene(
          { catenda_project_id: prosjekt, library_id: bibliotek, folder_id: null },
          token
        )
      )
    : [];
  const mappe = standard('mappe', mapper);
  const board = standard('board', boards);
  const [bh, te] = [standard('bh', team), standard('te', team)];
  const nyttBoard = !boards.some((b) => b.navn === STANDARDVALG.board);
  return {
    biblioteker,
    mapper,
    boards,
    team,
    forslag: {
      bibliotek,
      mappe,
      board: board ? { id: board } : nyttBoard ? { opprett: STANDARDVALG.board } : null,
      bh: bh ? [bh] : [],
      te: te ? [te] : [],
    },
    mangler,
  };
}

/** Mappene rett under `forelder`, eller i roten av biblioteket, når drift velger en annen (U-10). */
export async function hentMapper(
  a: Avhengigheter,
  catendaProsjekt: string,
  bibliotek: string,
  forelder: string | null = null
): Promise<Navngitt[]> {
  const maal = {
    catenda_project_id: uuid(catendaProsjekt, 'Catenda-prosjektet'),
    library_id: uuid(bibliotek, 'Biblioteket'),
    folder_id: forelder === null ? null : uuid(forelder, 'Mappen'),
  };
  const { oauth, token } = await tilgangTilCatenda(a);
  return medUuid(await oauth.mappene(maal, token));
}
