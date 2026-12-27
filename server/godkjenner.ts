/**
 * Inngangene for godkjenningen av byggherrens svar (GFK-U34, del A av #818). Saksbehandleren legger
 * fram et svar for én godkjenner, godkjenneren godkjenner eller returnerer det, og teamet kan trekke
 * det. Alle er saksinnganger med kontraktsrolle, så godkjenneren har den samme tilgangen som andre på
 * byggherrens side (E3 i GFK-U34). Radsikkerheten avgjør hvem som ser pakken, og prosedyrene hvem som
 * kan handle i den.
 *
 * Godkjenningen sender svaret med det samme (GFK-U7) gjennom den samme skrivingen og kontrollen i
 * kjernen som andre brev. Godkjenneren er avsenderen, og brevet får datoen det sendes.
 */

import { loggFeil } from './logg.ts';
import { maaGodkjennes } from '../kjerne/kommandoer/godkjenning.ts';
import { BREVFELTENE, type ForhaandsvistBrev } from '../kjerne/kommandoer/kommando.ts';
import type { Svarutkast } from '../kjerne/kommandoer/kommando.ts';
import { tegnSomIkkeKanVises } from '../kjerne/format/skjema.ts';
import { forhaandsvis, forhaandsvistBrev, utledJournal } from '../kjerne/kommandoer/skriving.ts';
import type { Journalrad, Spor, Vedlegg } from '../kjerne/typer.ts';
import { UgyldigBeloep } from '../kjerne/regler/beloep.ts';
import { UgyldigVurdering } from '../kjerne/regler/feil.ts';
import { varsleneEtterDato } from '../kjerne/spor/forhold/utledning.ts';
import type { VarselMedSted } from '../kjerne/format/varselendringer.ts';
import { kravposterI } from '../kjerne/spor/vederlag/format.ts';
import { varsleneEtter3412 } from '../kjerne/utledning/varslene.ts';
import { alleKravene } from '../kjerne/utledning/bortfallet.ts';
import { dokumenterI } from '../kjerne/format/leser.ts';
import type { Utledning } from '../kjerne/utledning/typer.ts';
import type { Kjerne } from '../kjerne/versjon.ts';
import { lesJournal } from './lager.ts';
import { sidenTilMedlemmet, sesjonskontekst, utilgjengelig } from './autorisasjon.ts';
import { Tilbakerulling, transaksjon, UsikkertUtfall, UUID, type Foresp } from './datalag.ts';
import {
  fullmaktsverdi,
  lesFristgrunnlaget,
  lesFristgrunnlagene,
  type Fristgrunnlaget,
  type Fullmaktsverdi,
} from './fullmakt.ts';
import {
  GodkjennereUkjent,
  IkkeLengerGodkjenner,
  lagPakke,
  lesKoen,
  lesMuligeGodkjennere,
  lesNavnene,
  lesPakke,
  lesPakkene,
  lesSisteStilling,
  lesVentendePakker,
  PakkeAvsluttet,
  PakkeNektet,
  registrerHandling,
  UgyldigPakke,
  type Fullmakt,
  type Koerad,
  type LagretHandling,
  type LagretPakke,
  type NyHandling,
} from './godkjenning.ts';
import { fast, feilsvar, kontraktInaktiv, lagret, ugyldig } from './inngang.ts';
import {
  kommandosum,
  medSkrivegrunnlag,
  skrivHendelse,
  type Skrivegrunnlag,
} from './kommandoer.ts';
import {
  erHeltall,
  kjernekontekst,
  kommandoId,
  regelavvisning,
  saksavvisning,
  skriveutfall,
  utfallUsikkert,
  vekk,
} from './saker.ts';
import { TeamtilhoerighetUkjent } from './teamliste.ts';
import {
  medSide,
  type Avhengigheter,
  type Forespoersel,
  type Innlogget,
  type Saksrute,
  type Sesjonsrute,
  type Svar,
} from './rutetyper.ts';

type Avh = Required<Avhengigheter>;

const BARE_BYGGHERREN = () =>
  feilsvar(403, 'FORBIDDEN', 'Bare byggherren har godkjenning av svar i løsningen.');
const ingenPakke = () =>
  feilsvar(
    404,
    'PAKKE_FINNES_IKKE',
    'Svaret er ikke til godkjenning, eller du har ikke tilgang til det.'
  );
const lukket = () => feilsvar(409, 'PAKKE_LUKKET', 'Svaret venter ikke lenger på godkjenning.');

/** Konteksten på byggherrens side, eller `null` for totalentreprenøren. */
const bhKontekst = ({ bruker, prosjekt, side }: Forespoersel) => {
  const s = medSide(side);
  return s.rolle === 'BH' ? sesjonskontekst(bruker.id, prosjekt.prosjektId, s) : null;
};
type BhKontekst = NonNullable<ReturnType<typeof bhKontekst>>;

/** En inngang bare byggherren har. Totalentreprenøren får samme svar enten noe venter eller ikke. */
const forByggherren =
  (behandle: (f: Forespoersel, avh: Avh, kontekst: BhKontekst) => Promise<Svar>) =>
  async (f: Forespoersel, avh: Avh): Promise<Svar> => {
    const kontekst = bhKontekst(f);
    return kontekst ? behandle(f, avh, kontekst) : BARE_BYGGHERREN();
  };

/**
 * En handling krever at kontrakten er aktiv (DL-U17 punkt 10). Kalles etter at det lagrede utfallet er
 * lest, for svaret sier at ingenting er sendt.
 */
const erInaktiv = ({ prosjekt }: Forespoersel) => !prosjekt.oppsett.kontraktAktiv;

/** Svaret på en feil fra godkjenningen. Meldingene fra basen er ikke med i svaret (#831, 20.10). */
function godkjenningsavvisning(feil: unknown): Svar {
  if (feil instanceof PakkeNektet)
    return feilsvar(403, 'PAKKE_NEKTET', 'Du kan ikke gjøre dette med svaret.');
  if (feil instanceof PakkeAvsluttet) return lukket();
  if (feil instanceof UgyldigPakke) return ugyldig('Basen avviste opplysningene.');
  if (feil instanceof GodkjennereUkjent)
    return feilsvar(
      503,
      'CONTRACT_ACCESS_UNAVAILABLE',
      'Catenda svarer ikke, og løsningen kan derfor ikke kontrollere hvem som kan godkjenne. Prøv igjen om noen minutter.'
    );
  if (feil instanceof IkkeLengerGodkjenner)
    return feilsvar(
      409,
      'IKKE_LENGER_GODKJENNER',
      'Du er ikke lenger med i et av byggherrens team i prosjektet, så svaret må legges fram for en annen.'
    );
  return saksavvisning(feil);
}

const LENGSTE_KOMMENTAR = 4000;
const LENGSTE_STILLING = 100;

/** Teksten uten mellomrom rundt, `null` når den er tom, eller en avvisning. */
function valgfriTekst(v: unknown, navn: string, lengst: number): { tekst: string | null } | Svar {
  if (v === undefined || v === null) return { tekst: null };
  if (typeof v !== 'string') return ugyldig(`${navn} må være tekst.`);
  const tekst = v.trim();
  if (tekst.length > lengst) return ugyldig(`${navn} kan ha høyst ${lengst} tegn.`);
  return { tekst: tekst || null };
}

/** Stillingen til underskriften, med bare tegn brevet kan vise. */
function lesStilling(v: unknown): { tekst: string | null } | Svar {
  const lest = valgfriTekst(v, 'Stillingen', LENGSTE_STILLING);
  if (Array.isArray(lest) || lest.tekst === null) return lest;
  const tegn = tegnSomIkkeKanVises(lest.tekst, 'Stillingen');
  return tegn ? ugyldig(tegn.melding) : lest;
}

const erObjekt = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Kommandoen uten brevet, og brevet slik den som sendte den, så det (LV-U2). */
function delKommandoen(kommando: Record<string, unknown>) {
  const erBrevfelt = ([felt]: [string, unknown]) =>
    (BREVFELTENE as readonly string[]).includes(felt);
  const felt = Object.entries(kommando);
  return {
    kommando: Object.fromEntries(felt.filter((f) => !erBrevfelt(f))),
    vist: Object.fromEntries(felt.filter(erBrevfelt)) as Partial<ForhaandsvistBrev>,
  };
}

/** Svarene i en kommando kjernen har godtatt, så de har formen (`Kommando`). */
const svarene = (kommando: Record<string, unknown>) => [kommando.svar].flat() as Svarutkast[];

/** Verdien fullmakten regnes av, lest i samme transaksjon som saken (GFK-U29). */
async function verdien(
  foresp: Foresp,
  sakId: string,
  journal: Journalrad[],
  kommando: Record<string, unknown>,
  { kjerne }: Avh
): Promise<Fullmaktsverdi> {
  const { frister } = await lesFristgrunnlaget(foresp, sakId, kjerne);
  return fullmaktsverdi(svarene(kommando), utledJournal(journal, kjerne), frister, kjerne.regler);
}

/** Kravet, påberopelsen eller varselet svaret gjelder, står ikke lenger i saken som da det ble lagt fram. */
interface Kravendring {
  spor: Spor;
  /** Svaret gjelder et varsel og ikke et krav eller påberopelsen. */
  varsel: boolean;
  hva: 'endret' | 'ny_dato' | 'trukket' | 'falt_bort';
}

/** ID-ene til varslene kravet i sporet bygger på nå. Det som er falt bort, teller ikke (VS-U164). */
const varsleneKravetByggerPaa = (u: Utledning, spor: Spor): Set<string> => {
  const krav = u.spor[spor].gjeldendeKrav;
  const varslene =
    spor === 'forhold'
      ? varsleneEtterDato(u, krav)
      : spor === 'vederlag' && krav
        ? [
            ...kravposterI(krav).flatMap((p) => p.varsler ?? []),
            ...varsleneEtter3412([...dokumenterI(u.journal)], (id) => !u.bortfall[id]),
          ]
        : [];
  return new Set(varslene.map((v) => v.id));
};

/**
 * Hva totalentreprenøren sist har endret i et kort brev etter `saksversjon` for svaret i `spor` på `gjelder`,
 * uten en ny versjon av kravet, eller `null`. Svaret som venter, er skrevet til datoen og varslene som sto da
 * (GFK-U49, VS-U146 punkt 11). Et svar på et varsel for seg er endret bare når brevet gjelder det varselet.
 */
function endretIKortBrev(
  u: Utledning,
  saksversjon: number,
  { spor, gjelder }: Pick<Svarutkast, 'spor' | 'gjelder'>
): 'endret' | 'ny_dato' | null {
  const gjelderKravet = u.spor[spor].gjeldendeKrav?.id === gjelder;
  const iKravet = gjelderKravet ? varsleneKravetByggerPaa(u, spor) : new Set<string>();
  const nyDato = (varsel: string) =>
    varsel === gjelder || iKravet.has(varsel) ? ('ny_dato' as const) : null;
  const nyeVarsler = (til: readonly VarselMedSted[]) => {
    const sporet = til.some((v) => v.hjemmel !== '32.2') ? 'vederlag' : 'forhold';
    const roererSvaret =
      gjelderKravet || til.some((v) => v.id === gjelder || v.henvisning.element === gjelder);
    return sporet === spor && roererSvaret ? ('endret' as const) : null;
  };
  const endringene = u.journal
    .flatMap((h) => (h.art === 'dokument' && h.versjon > saksversjon ? h.dokument.utsagn : []))
    .flatMap((x) => {
      switch (x.art) {
        case 'korrigering':
          return spor === 'forhold' ? ('ny_dato' as const) : [];
        case 'retting_av_varseldato':
          return nyDato(x.varsel) ?? [];
        case 'kunnskapsdato':
          return nyDato(x.gjelder) ?? [];
        case 'bytte_av_varsel':
        case 'viser_til_varsel':
          return nyeVarsler(x.til) ?? [];
        default:
          return [];
      }
    });
  return endringene.at(-1) ?? null;
}

/**
 * GFK-U7 og GFK-U49: det første svaret som gjelder noe som er endret, eller `null`. Et krav i et annet
 * spor teller ikke. En ny dato beholder ID-en til kravet, så den leses for seg. Et varsel i et trukket krav
 * kan besvares for seg (VS-U146 punkt 16), så bare det som falt bort etter `saksversjon`, stopper svaret.
 */
function kravendringen(
  { brev, saksversjon }: Pick<LagretPakke, 'brev' | 'saksversjon'>,
  u: Utledning
): Kravendring | null {
  for (const { spor, gjelder } of svarene(brev.kommando)) {
    const sporet = u.spor[spor];
    const varsel = !alleKravene(u, spor).some((k) => k.id === gjelder);
    const bortfall = u.bortfall[gjelder];
    // Et trekk av påberopelsen tar med seg kravene i de andre sporene (KA-U51 punkt 4).
    if (bortfall && bortfall.versjon > saksversjon) {
      const trukket = bortfall.art === 'trekk' && bortfall.spor === spor;
      return { spor, varsel, hva: trukket ? 'trukket' : 'falt_bort' };
    }
    const hva = endretIKortBrev(u, saksversjon, { spor, gjelder });
    if (hva) return { spor, varsel, hva };
    if (sporet.gjeldendeKrav?.id !== gjelder && sporet.krav.some((k) => k.id === gjelder))
      return { spor, varsel, hva: 'endret' };
  }
  return null;
}

/** Svaret mot saken slik den er nå. `verdi` er `null` når løsningen ikke kan regne den. */
interface Naa {
  verdi: Fullmaktsverdi | null;
  kravendring: Kravendring | null;
}

/** Saken kan ha kommet lenger enn da kjernen godtok svaret, så utregningen kan avvise det. */
function svaretNaa(
  pakke: Pick<LagretPakke, 'brev' | 'saksversjon'>,
  u: Utledning,
  frister: Fristgrunnlaget['frister'],
  { regler }: Kjerne
): Naa {
  if (!u.forstaatt) return { verdi: null, kravendring: null };
  const kravendring = kravendringen(pakke, u);
  if (kravendring) return { verdi: null, kravendring };
  try {
    return {
      verdi: fullmaktsverdi(svarene(pakke.brev.kommando), u, frister, regler),
      kravendring: null,
    };
  } catch (feil) {
    if (feil instanceof UgyldigVurdering || feil instanceof UgyldigBeloep)
      return { verdi: null, kravendring: null };
    throw feil;
  }
}

/** `verdi` er den fra da svaret ble lagt fram, og `verdiNaa` den godkjenneren må ha fullmakt til. */
type MedVerdienNaa<T extends LagretPakke = LagretPakke> = T & {
  verdiNaa: Fullmaktsverdi;
  kravendring: Kravendring | null;
};

/**
 * Pakkene med verdien slik den er nå, også når saken selv er endret (GFK-U43). Det gjelder de åpne, og de
 * godkjenneren returnerte uten fullmakt, som legges fram for en med fullmakt til verdien nå. Sakene i
 * prosjektet leses én gang. Kan svaret ikke sendes, er verdien den fra da det ble lagt fram.
 */
async function medVerdienNaa<T extends LagretPakke>(
  foresp: Foresp,
  pakker: T[],
  { kjerne }: Avh
): Promise<MedVerdienNaa<T>[]> {
  const somLagtFram = (p: T) => ({ ...p, verdiNaa: p.verdi, kravendring: null });
  const erFerdig = ({ handling: h }: T) =>
    !!h && !(h.handling === 'returnert' && h.grunn === 'fullmakt');
  if (pakker.every(erFerdig)) return pakker.map(somLagtFram);
  const { sakene, fristgrunnlagetFor } = await lesFristgrunnlagene(foresp, kjerne);
  return pakker.map((p) => {
    const sak = sakene.get(p.sakId);
    if (erFerdig(p) || !sak) return somLagtFram(p);
    const { frister } = fristgrunnlagetFor(p.sakId);
    const { verdi, kravendring } = svaretNaa(p, sak.u, frister, kjerne);
    return { ...p, verdiNaa: verdi ?? p.verdi, kravendring };
  });
}

const vedleggIRaden = (rad: Journalrad) =>
  ((rad.data.dokumentasjon ?? []) as Vedlegg[]).map((v) => v.vedlegg_id);

/** Svaret i `kommando` lagd av kjernen nå, eller en avvisning. */
function lagSvaret(
  g: Skrivegrunnlag,
  kommando: Record<string, unknown>,
  kontekst: BhKontekst,
  sakId: string,
  avh: Avh
): { rad: Journalrad } | { avvist: Svar } {
  const utfall = skriveutfall(kjernekontekst(g, kontekst, sakId, avh.nyId), g, kommando, avh);
  if (!utfall.skriv) return { avvist: regelavvisning(utfall.avvisning) };
  if (!maaGodkjennes(utfall.rad))
    return { avvist: ugyldig('Bare byggherrens svar går gjennom godkjenningen.') };
  return { rad: utfall.rad };
}

/** Brevet saksbehandleren så da det ble lagt fram: med begge underskriverne, og godkjenneren som avsender. */
async function brevetTilGodkjenneren(
  foresp: Foresp,
  g: Skrivegrunnlag,
  kommando: Record<string, unknown>,
  kontekst: BhKontekst,
  sakId: string,
  { godkjennerId, stilling }: Pick<LagretPakke, 'godkjennerId' | 'stilling'>,
  { nyId, kjerne }: Avh
): Promise<ForhaandsvistBrev> {
  const navn = (await lesMuligeGodkjennere(foresp)).find((x) => x.id === godkjennerId)?.navn;
  const godkjenner = navn || godkjennerId;
  const { avsender } = g.brevhode;
  const vist = forhaandsvis(
    kommando,
    {
      ...kjernekontekst(g, kontekst, sakId, nyId),
      brevhode: { ...g.brevhode, avsender: { ...avsender, navn: godkjenner } },
      godkjenning: {
        utarbeidetAv: { navn: avsender.navn, stilling },
        godkjentAv: { navn: godkjenner, stilling: null },
      },
    },
    g.journal,
    kjerne,
    g.vedlegg
  );
  const brev = vist.godtatt ? forhaandsvistBrev(vist.hendelser.at(-1)!) : null;
  if (!brev) throw new Error('Kjernen lager ikke brevet den har godtatt.');
  return brev;
}

/** Det saksbehandleren ser før svaret legges fram: fullmakten som kreves, og hvem som kan velges. */
async function visGrunnlaget(f: Forespoersel, avh: Avh, kontekst: BhKontekst): Promise<Svar> {
  const { sakId, kropp } = f;
  if (erInaktiv(f)) return kontraktInaktiv();
  const { expected_version: forventet, kommando } = kropp;
  if (!erHeltall(forventet)) return ugyldig('expected_version må være et heltall ≥ 0.');
  if (!erObjekt(kommando)) return ugyldig('kommando er påkrevd.');
  try {
    return await medSkrivegrunnlag<Svar>(
      avh.datalag,
      kontekst,
      sakId,
      forventet,
      vedleggIKommandoen(kommando),
      async (foresp, g) => {
        const laget = lagSvaret(g, kommando, kontekst, sakId, avh);
        if ('avvist' in laget) return new Tilbakerulling(laget.avvist);
        const verdi = await verdien(foresp, sakId, g.journal, kommando, avh);
        const godkjennere = (await lesMuligeGodkjennere(foresp)).map(({ id, navn }) => ({
          id,
          navn: navn || id,
        }));
        const stilling = await lesSisteStilling(foresp);
        return new Tilbakerulling<Svar>([200, { success: true, verdi, godkjennere, stilling }]);
      }
    );
  } catch (feil) {
    return godkjenningsavvisning(feil);
  }
}

const vedleggIKommandoen = ({ dokumentasjon }: Record<string, unknown>): string[] =>
  Array.isArray(dokumentasjon) ? dokumentasjon.filter((v) => typeof v === 'string') : [];

async function leggFram(f: Forespoersel, avh: Avh, kontekst: BhKontekst): Promise<Svar> {
  const { sakId, kropp } = f;
  const { expected_version: forventet, kommando, godkjenner_id: godkjennerId } = kropp;
  if (!erHeltall(forventet)) return ugyldig('expected_version må være et heltall ≥ 0.');
  if (!erObjekt(kommando)) return ugyldig('kommando er påkrevd.');
  // Kommando-ID-en er pakkens ID, så et nytt forsøk finner pakken fra det forrige.
  const pakkeId = kommandoId(kropp);
  if (pakkeId === null)
    return ugyldig('kommando_id mangler eller er ikke en UUID med små bokstaver.');
  if (typeof godkjennerId !== 'string' || !UUID.test(godkjennerId))
    return ugyldig('godkjenner_id mangler eller er ikke en UUID.');
  if (godkjennerId === f.bruker.id)
    return ugyldig('Godkjenneren må være en annen enn den som legger fram svaret.');
  const kommentar = valgfriTekst(kropp.kommentar, 'Kommentaren', LENGSTE_KOMMENTAR);
  if (Array.isArray(kommentar)) return kommentar;
  const stilling = lesStilling(kropp.stilling);
  if (Array.isArray(stilling)) return stilling;
  const { kommando: utenBrevet } = delKommandoen(kommando);
  const innholdet = (p: Pick<LagretPakke, 'brev' | 'godkjennerId' | 'kommentar' | 'stilling'>) =>
    kommandosum({ b: p.brev.kommando, g: p.godkjennerId, k: p.kommentar, s: p.stilling });
  const lagt = { godkjennerId, kommentar: kommentar.tekst, stilling: stilling.tekst };
  const svaret = (): Svar => lagret([201, { success: true, pakke_id: pakkeId }], utfallUsikkert);
  /** Svaret når pakken med ID-en er lagret, eller `null`. */
  const gjort = async () => {
    const fra = await transaksjon(avh.datalag, kontekst, (foresp) =>
      lesPakke(foresp, sakId, pakkeId)
    );
    if (!fra) return null;
    return innholdet(fra) === innholdet({ ...lagt, brev: { kommando: utenBrevet, vist: {} } })
      ? svaret()
      : feilsvar(422, 'KOMMANDO_ID_BRUKT', 'Kommando-ID-en er brukt for et annet svar.');
  };
  try {
    const foer = await gjort();
    if (foer) return foer;
  } catch (feil) {
    return godkjenningsavvisning(feil);
  }
  if (erInaktiv(f)) return kontraktInaktiv();
  let side;
  try {
    side = await sidenTilMedlemmet(avh.datalag, avh.catenda, f.prosjekt.prosjektId, godkjennerId);
  } catch (feil) {
    utilgjengelig('Siden til godkjenneren kunne ikke avgjøres', feil);
  }
  if (side?.rolle !== 'BH')
    return feilsvar(
      422,
      'GODKJENNER_IKKE_I_TEAM',
      'Godkjenneren er ikke med i et av byggherrens team i prosjektet. Velg en annen.'
    );
  try {
    return await medSkrivegrunnlag<Svar>(
      avh.datalag,
      kontekst,
      sakId,
      forventet,
      vedleggIKommandoen(kommando),
      async (foresp, g) => {
        const laget = lagSvaret(g, kommando, kontekst, sakId, avh);
        if ('avvist' in laget) return new Tilbakerulling(laget.avvist);
        const vist = await brevetTilGodkjenneren(foresp, g, utenBrevet, kontekst, sakId, lagt, avh);
        await lagPakke(foresp, {
          brev: { kommando: utenBrevet, vist },
          pakkeId,
          sakId,
          saksversjon: forventet,
          vedlegg: vedleggIRaden(laget.rad),
          verdi: await verdien(foresp, sakId, g.journal, kommando, avh),
          ...lagt,
        });
        return svaret();
      }
    );
  } catch (feil) {
    // Det samme forsøket kan ha blitt lagret mens dette ventet på låsen.
    if (feil instanceof PakkeAvsluttet)
      return (
        (await gjort()) ??
        feilsvar(
          409,
          'SVAR_VENTER_ALT',
          'Byggherren har alt et svar til godkjenning i saken. Ta det tilbake før du legger fram et nytt.'
        )
      );
    return godkjenningsavvisning(feil);
  }
}

const handlingssvar = (h: LagretHandling, navn: ReadonlyMap<string, string>) => ({
  handling: h.handling,
  av: navn.get(h.aktorId) ?? h.aktorId,
  tidspunkt: h.tidspunkt,
  grunn: h.grunn,
  kommentar: h.kommentar,
  fullmakt: h.fullmakt,
  event_id: h.eventId,
});

const pakkesvar = (p: MedVerdienNaa, navn: ReadonlyMap<string, string>, { aktor }: BhKontekst) => ({
  pakke_id: p.pakkeId,
  sak_id: p.sakId,
  brevtittel: p.brev.vist.brevtittel ?? null,
  saksbehandler: navn.get(p.aktorId) ?? p.aktorId,
  godkjenner: navn.get(p.godkjennerId) ?? p.godkjennerId,
  lagt_fram: p.opprettet,
  kommentar: p.kommentar,
  verdi: p.verdiNaa,
  beloep_lagt_fram: p.verdi.beloep,
  kommando: p.brev.kommando,
  /** Brevet som ble lagt fram, mens det venter (GFK-U48). */
  brev: p.handling ? null : p.brev.vist,
  handling: p.handling && handlingssvar(p.handling, navn),
  venter_paa_deg: p.handling === null && p.godkjennerId === aktor.toLowerCase(),
  kan_trekkes: p.handling === null,
  kravendring: p.kravendring,
});

async function visPakkene({ sakId }: Forespoersel, avh: Avh, kontekst: BhKontekst): Promise<Svar> {
  return transaksjon<Svar>(avh.datalag, kontekst, async (foresp) => {
    const pakker = await medVerdienNaa(foresp, await lesPakkene(foresp, sakId), avh);
    if (!pakker.length) return [200, { success: true, godkjenninger: [] }];
    const navn = await lesNavnene(foresp, sakId);
    return [200, { success: true, godkjenninger: pakker.map((p) => pakkesvar(p, navn, kontekst)) }];
  });
}

/**
 * Svaret slik alle på byggherrens side ser det: brevet som ble lagt fram, kommandoen klienten lager
 * brevet som sendes av, og verdien slik den er nå (GFK-U48).
 */
async function visPakken(
  { sakId, ressurs }: Forespoersel,
  avh: Avh,
  kontekst: BhKontekst
): Promise<Svar> {
  if (!ressurs || !UUID.test(ressurs)) return ingenPakke();
  const pakkeId = ressurs;
  return transaksjon<Svar>(avh.datalag, kontekst, async (foresp) => {
    const p = await lesPakke(foresp, sakId, pakkeId);
    if (!p) return ingenPakke();
    const navn = await lesNavnene(foresp, sakId);
    const [medVerdien] = await medVerdienNaa(foresp, [p], avh);
    const svar = pakkesvar(medVerdien!, navn, kontekst);
    return [
      200,
      {
        success: true,
        status: p.handling === null ? 'aapen' : 'lukket',
        godkjenning: {
          ...svar,
          utarbeidet_av: { navn: navn.get(p.aktorId) ?? p.aktorId, stilling: p.stilling },
          stilling: svar.venter_paa_deg ? await lesSisteStilling(foresp) : null,
        },
      },
    ];
  });
}

function lesFullmakten(v: unknown): Fullmakt | null {
  if (!erObjekt(v)) return null;
  if (v.art === 'ubegrenset' && Object.keys(v).length === 1) return { art: 'ubegrenset' };
  if (v.art !== 'beloep' || Object.keys(v).length !== 2) return null;
  return typeof v.beloep === 'number' && Number.isFinite(v.beloep) && v.beloep >= 0
    ? { art: 'beloep', beloep: v.beloep }
    : null;
}

/** Om den bekreftede fullmakten er den verdien krever (GFK-U34 punkt 1 og 4). */
const dekker = (f: Fullmakt, { beloep }: Fullmaktsverdi) =>
  f.art === 'ubegrenset' ? beloep === null : f.beloep === beloep;

/** Avbryter skrivingen med svaret, så ingenting er lagret. */
class Stoppet extends Error {
  readonly svar: Svar;
  constructor(svar: Svar) {
    super('Svaret ble ikke sendt.');
    this.svar = svar;
  }
}

/** Svaret når brevet er sendt, med fullmakten som er lagret, også når den ble bekreftet i en annen fane. */
const sendt = (eventId: string | null, fullmakt: Fullmakt | null) => ({
  success: true,
  event_id: eventId,
  fullmakt,
});

async function godkjenn(f: Forespoersel, avh: Avh, kontekst: BhKontekst): Promise<Svar> {
  const { sakId, ressurs, kropp } = f;
  if (!ressurs || !UUID.test(ressurs)) return ingenPakke();
  const pakkeId = ressurs;
  const id = kommandoId(kropp);
  if (id === null) return ugyldig('kommando_id mangler eller er ikke en UUID med små bokstaver.');
  const { brev } = kropp;
  if (!erObjekt(brev)) return ugyldig('brev er påkrevd.');
  if (Object.keys(delKommandoen(brev).kommando).length)
    return ugyldig('brev har bare feltene i brevet godkjenneren har sett.');
  const fullmakt = lesFullmakten(kropp.fullmakt);
  if (!fullmakt)
    return feilsvar(400, 'FULLMAKT_IKKE_BEKREFTET', 'Bekreft at du har fullmakten som kreves.');
  const stilling = lesStilling(kropp.stilling);
  if (Array.isArray(stilling)) return stilling;
  const kommando = {
    id,
    sha256: kommandosum({
      rute: 'godkjenn',
      sak_id: sakId,
      pakke_id: pakkeId,
      brev,
      fullmakt,
      stilling: stilling.tekst,
    }),
  };
  /** Pakken når den er åpen, eller svaret når den er lukket: brevet er da sendt eller ikke. */
  const lesDen = () =>
    transaksjon<Svar | { pakke: LagretPakke; navn: Map<string, string> }>(
      avh.datalag,
      kontekst,
      async (foresp) => {
        const pakke = await lesPakke(foresp, sakId, pakkeId);
        if (!pakke) return ingenPakke();
        if (pakke.godkjennerId !== f.bruker.id || pakke.aktorId === f.bruker.id)
          return feilsvar(403, 'PAKKE_NEKTET', 'Svaret venter ikke på din godkjenning.');
        const h = pakke.handling;
        if (h)
          return h.handling === 'godkjent'
            ? lagret([201, sendt(h.eventId, h.fullmakt)], utfallUsikkert)
            : lukket();
        if (erInaktiv(f)) return kontraktInaktiv();
        return { pakke, navn: await lesNavnene(foresp, sakId) };
      }
    );
  /** Svaret når pakken er lukket mens denne forespørselen ventet på låsen, eller `null`. */
  const lukketImens = async () => {
    const naa = await lesDen();
    return 'pakke' in naa ? null : naa;
  };
  try {
    // Pakken er uforanderlig. At den er åpen, prøver basen når godkjenningen registreres.
    const lest = await lesDen();
    if (!('pakke' in lest)) return lest;
    const { pakke, navn } = lest;
    const foerste = await skrivHendelse(
      avh.datalag,
      kontekst,
      sakId,
      pakke.saksversjon,
      kommando,
      (g) => {
        const utfall = skriveutfall(
          {
            ...kjernekontekst(g, kontekst, sakId, avh.nyId),
            godkjenning: {
              utarbeidetAv: {
                navn: navn.get(pakke.aktorId) ?? pakke.aktorId,
                stilling: pakke.stilling,
              },
              godkjentAv: { navn: g.brevhode.avsender.navn, stilling: stilling.tekst },
            },
          },
          g,
          { ...pakke.brev.kommando, ...brev },
          avh
        );
        if (utfall.skriv && !maaGodkjennes(utfall.rad)) throw new Error('Pakken har ikke et svar.');
        return utfall;
      },
      {
        vedlegg: pakke.vedlegg,
        godkjenning: {
          pakkeId,
          foer: async (foresp) => {
            const u = utledJournal(await lesJournal(foresp, sakId, false), avh.kjerne);
            const { frister } = await lesFristgrunnlaget(foresp, sakId, avh.kjerne);
            const naa = svaretNaa(pakke, u, frister, avh.kjerne);
            if (naa.kravendring) throw new Stoppet(KRAVET_ER_ENDRET);
            if (!naa.verdi) throw new Stoppet(UKJENT_FULLMAKT);
            if (!dekker(fullmakt, naa.verdi)) throw new Stoppet(FULLMAKTEN_ER_ENDRET);
          },
          etter: (foresp, { event_id: eventId }) =>
            registrerHandling(foresp, pakkeId, {
              handling: 'godkjent',
              fullmakt,
              stilling: stilling.tekst,
              eventId,
            }),
        },
      }
    );
    if (!foerste.skriv) return (await lukketImens()) ?? regelavvisning(foerste.avvisning);
    vekk(avh);
    const { event_id, versjon } = foerste.rad;
    return lagret([201, { ...sendt(event_id, fullmakt), versjon }], utfallUsikkert);
  } catch (feil) {
    if (feil instanceof Stoppet || feil instanceof PakkeAvsluttet || feil instanceof PakkeNektet) {
      const imens = await lukketImens();
      if (imens) return imens;
    }
    if (feil instanceof Stoppet) return feil.svar;
    return godkjenningsavvisning(feil);
  }
}

const stoppet = (kode: string, grunn: string) =>
  feilsvar(409, kode, `Svaret ble ikke sendt. ${grunn}`);
const KRAVET_ER_ENDRET = stoppet(
  'KRAVET_ER_ENDRET',
  'Det svaret gjelder, er endret eller trukket etter at svaret ble lagt fram.'
);
const UKJENT_FULLMAKT = stoppet(
  'UKJENT_FULLMAKT',
  'Saken er endret, og løsningen kan ikke lenger regne ut fullmakten som kreves.'
);
const FULLMAKTEN_ER_ENDRET = stoppet(
  'FULLMAKTEN_ER_ENDRET',
  'Fullmakten som kreves, er en annen enn den du bekreftet.'
);

/** En handling som ikke sender noe. Et nytt likt forsøk finner handlingen fra det forrige (#3389). */
async function handle(
  avh: Avh,
  kontekst: BhKontekst,
  f: Forespoersel,
  handling: Extract<NyHandling, { handling: 'returnert' | 'trukket' }>
): Promise<Svar> {
  const { sakId, ressurs } = f;
  if (!ressurs || !UUID.test(ressurs)) return ingenPakke();
  const pakkeId = ressurs;
  const svaret = (): Svar =>
    lagret([200, { success: true, handling: handling.handling }], utfallUsikkert);
  const erGjort = (h: LagretHandling) =>
    h.handling === handling.handling &&
    h.aktorId === kontekst.aktor.toLowerCase() &&
    (handling.handling === 'trukket' ||
      (h.grunn === handling.grunn && h.kommentar === handling.kommentar));
  const gjort = () =>
    transaksjon(avh.datalag, kontekst, async (foresp) => {
      const pakke = await lesPakke(foresp, sakId, pakkeId);
      if (!pakke) return ingenPakke();
      if (pakke.handling) return erGjort(pakke.handling) ? svaret() : lukket();
      return erInaktiv(f) ? kontraktInaktiv() : null;
    });
  try {
    const foer = await gjort();
    if (foer) return foer;
    return await transaksjon<Svar>(avh.datalag, kontekst, async (foresp) => {
      await registrerHandling(foresp, pakkeId, handling);
      return svaret();
    });
  } catch (feil) {
    if (feil instanceof UsikkertUtfall)
      return feilsvar(
        503,
        'UTFALL_USIKKERT',
        `Det er usikkert om ${handling.handling === 'returnert' ? 'returen' : 'tilbaketrekkingen'} ble lagret. Prøv igjen.`
      );
    // Mens denne ventet på låsen, kan pakken være lukket eller kontrakten gjort inaktiv.
    if (feil instanceof PakkeAvsluttet || feil instanceof PakkeNektet) {
      const imens = await gjort();
      if (imens) return imens;
    }
    return godkjenningsavvisning(feil);
  }
}

async function returner(f: Forespoersel, avh: Avh, kontekst: BhKontekst): Promise<Svar> {
  const { grunn } = f.kropp;
  if (grunn !== 'endres' && grunn !== 'fullmakt')
    return ugyldig('grunn må være «endres» eller «fullmakt».');
  const kommentar = valgfriTekst(f.kropp.kommentar, 'Kommentaren', LENGSTE_KOMMENTAR);
  if (Array.isArray(kommentar)) return kommentar;
  if (grunn === 'endres' && kommentar.tekst === null)
    return ugyldig('Skriv hva som må endres i brevet.');
  return handle(avh, kontekst, f, { handling: 'returnert', grunn, kommentar: kommentar.tekst });
}

const SAK = '/api/kjerne/saker/([^/]+)/godkjenninger';
const PAKKE = '([0-9a-f-]{36})';
const EKSEMPEL = '00000000-0000-4000-8000-000000000000';

const rute = (
  metode: 'GET' | 'POST',
  sti: string,
  eksempel: string,
  behandle: (f: Forespoersel, avh: Avh, kontekst: BhKontekst) => Promise<Svar>,
  kroppsfelt?: readonly string[]
): Saksrute => ({
  metode,
  sti: new RegExp(`^${SAK}${sti}$`),
  eksempel: (s) => `/api/kjerne/saker/${s}/godkjenninger${eksempel}`,
  tilgang: { prosjektrolle: 'member', kontraktsrolle: 'kreves' },
  ...(kroppsfelt ? { kroppsfelt: new Set(kroppsfelt) } : {}),
  behandle: forByggherren(behandle),
});

export const GODKJENNINGSRUTER: readonly Saksrute[] = [
  rute('GET', '', '', visPakkene),
  rute('POST', '', '', leggFram, [
    'expected_version',
    'kommando_id',
    'kommando',
    'godkjenner_id',
    'kommentar',
    'stilling',
  ]),
  rute('POST', '/grunnlag', '/grunnlag', visGrunnlaget, ['expected_version', 'kommando']),
  rute('GET', `/${PAKKE}`, `/${EKSEMPEL}`, visPakken),
  rute('POST', `/${PAKKE}/godkjenn`, `/${EKSEMPEL}/godkjenn`, godkjenn, [
    'kommando_id',
    'brev',
    'fullmakt',
    'stilling',
  ]),
  rute('POST', `/${PAKKE}/returner`, `/${EKSEMPEL}/returner`, returner, ['grunn', 'kommentar']),
  rute('POST', `/${PAKKE}/trekk`, `/${EKSEMPEL}/trekk`, (f, avh, kontekst) =>
    handle(avh, kontekst, f, { handling: 'trukket' })
  ),
];

const koesvar = (prosjektId: string, prosjektnavn: string) => (p: MedVerdienNaa<Koerad>) => ({
  pakke_id: p.pakkeId,
  prosjekt_id: prosjektId,
  prosjektnavn,
  sak_id: p.sakId,
  sakskode: p.sakskode,
  sakstittel: p.sakstittel,
  brevtittel: p.brev.vist.brevtittel ?? null,
  saksbehandler: p.saksbehandler ?? p.aktorId,
  lagt_fram: p.opprettet,
  beloep: p.verdiNaa.beloep,
  beloep_lagt_fram: p.verdi.beloep,
});

/**
 * Svarene som venter på aktøren i alle prosjektene, det eldste først (U-4 i BF-56). Bare et prosjekt
 * der aktøren er på byggherrens side nå, leses. Er lista over teamene i ett prosjekt ukjent, står de
 * andre, og `ufullstendig` sier det (DL-U21).
 */
async function visVentendePakker({ sesjon }: Innlogget, avh: Avh): Promise<Svar> {
  const { id } = sesjon.bruker;
  const alle = await lesVentendePakker(avh.datalag, id);
  const prosjekter = new Map(alle.map((p) => [p.prosjektId, p.prosjektnavn]));
  let ufullstendig = false;
  try {
    const iProsjektene = await Promise.all(
      [...prosjekter].map(async ([prosjektId, prosjektnavn]) => {
        try {
          const side = await sidenTilMedlemmet(avh.datalag, avh.catenda, prosjektId, id);
          if (side?.rolle !== 'BH') return [];
          const kontekst = sesjonskontekst(id, prosjektId, side);
          const koen = await transaksjon(avh.datalag, kontekst, async (foresp) =>
            medVerdienNaa(foresp, await lesKoen(foresp), avh)
          );
          return koen.map(koesvar(prosjektId, prosjektnavn));
        } catch (feil) {
          if (!(feil instanceof TeamtilhoerighetUkjent)) throw feil;
          ufullstendig = true;
          loggFeil('Svarene som venter i et prosjekt, kan ikke vises', feil, 'warn');
          return [];
        }
      })
    );
    const godkjenninger = iProsjektene
      .flat()
      .sort((a, b) => a.lagt_fram.getTime() - b.lagt_fram.getTime());
    return [200, { success: true, ufullstendig, godkjenninger }];
  } catch (feil) {
    utilgjengelig('Svarene som venter på godkjenning, kunne ikke leses', feil);
  }
}

export const VENTENDE_PAKKER: Sesjonsrute = {
  metode: 'GET',
  ...fast('/api/godkjenninger'),
  tilgang: {
    utenProsjekt:
      'Svarene som venter på aktøren, på tvers av prosjektene (G2 i #831), så ingen har ett prosjekt å prøve medlemskapet mot. `koe_api.ventende_pakker` filtrerer på aktøren fra sesjonen, og innholdet leses under radsikkerheten bare i prosjektene der aktøren er på byggherrens side.',
  },
  behandle: visVentendePakker,
};
