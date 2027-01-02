/**
 * Linjene om det tidligere svaret når byggherren har sendt, eller skal sende, et nytt svar på
 * kravet: senkningen etter HF-U29 punkt 8 og HF-U33, og enighetene om eldre svar etter OV-U110
 * (S-1 og S-2 i #2014). Kjernen gir dataene (`Visning.spor[spor].senkning` og
 * `.enigheterOmEldreSvar`). Modulen setter navn på postene, fristene og vilkårene og avgjør ingenting.
 */
import { betegnelsen, utregningIFristen, innholdIFristen } from '#kjerne/spor/frist/format.ts';
import { VEDERLAGET_I_BLANKETTEN } from '#kjerne/innganger/blankett.ts';
import { posteneIOversikten } from '#kjerne/spor/vederlag/tekst.ts';
import type { Krav, Spor } from '#kjerne/typer.ts';
import { bortfalletISporet, enighetenOm, slikDenVises } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import type { EnighetOmEldreSvar, Senkning } from '#kjerne/utledning/visning.ts';
import { brevet, brevMedElement, avslagene, type Brevet } from './lesing';
import { FRISTEN, TIDLIGERE_SVAR } from './tekster';

/** Navnet på hver post eller frist i kravet, når kravet har flere enn én. */
function navnene(spor: Spor, krav: Krav): Map<string, string> {
  const navn: [string, string][] =
    spor === 'frist'
      ? innholdIFristen(krav).frister.map((f) => [f.id, betegnelsen(f)])
      : posteneIOversikten(krav).map((p) => [p.kravpost?.id ?? p.post, p.navn]);
  return navn.length > 1 ? new Map(navn) : new Map();
}

/**
 * Senkningen i byggherrens gjeldende svar i `u`, som linjer. `svaret` begynner setningene: «Svaret»
 * før sendingen, og brevet med svaret etter.
 */
export function senkningslinjer(
  u: Utledning,
  spor: Spor,
  s: Senkning | null,
  svaret: string
): string[] {
  const ny = slikDenVises(u).spor[spor].gjeldendeSvar;
  const tidligere = brevMedElement(u, s?.tidligereSvar ?? '');
  const krav = slikDenVises(u).spor[spor].krav.find((k) => k.id === ny?.gjelder);
  if (!s || !ny || !tidligere || !krav) return [];
  const navn = navnene(spor, krav);
  const frister = spor === 'frist' ? utregningIFristen(ny.utregning).frister : [];
  const vilkaar = (x: Senkning['senket'][number]) => {
    if ('foererFram' in x) return VEDERLAGET_I_BLANKETTEN.vilkaaret(x.foererIkkeFram, x.foererFram);
    const rad = frister.find((f) => f.gjelder === x.gjelder);
    return rad?.innsigelser.length ? FRISTEN.alternativ(x.ved, rad.innsigelser) : null;
  };
  return [
    ...s.senket.map((x) =>
      TIDLIGERE_SVAR.senket(
        spor === 'frist',
        svaret,
        {
          navn: navn.get(x.gjelder) ?? null,
          vilkaar: vilkaar(x),
          foer: x.foer ?? 0,
          naa: x.naa,
        },
        tidligere
      )
    ),
    ...s.justeringIkkeGodtatt.map((p) =>
      TIDLIGERE_SVAR.justering(svaret, navn.get(p) ?? null, tidligere)
    ),
    ...(s.bestemmelse ? [TIDLIGERE_SVAR.bestemmelse(s.bestemmelse)] : []),
  ];
}

/** Brevet med aksepten, ut fra hendelsen som holder enigheten (`Enighet.holder` i kjernen). */
function akseptbrevet(u: Utledning, hendelse: string): Brevet | null {
  const h = u.journal.find((x) => x.id === hendelse);
  return h?.art === 'dokument' ? brevet(u, h.dokument.id) : null;
}

/**
 * Enighetene om eldre svar, hver med det det nye svaret gjør med den når `svaret` er gitt og
 * kjernen sammenlikner dem (`gjeldendeSvar`). `bare` velger enighetene som tas med.
 */
export function enighetslinjer(
  u: Utledning,
  spor: Spor,
  enigheter: readonly EnighetOmEldreSvar[],
  svaret: string | null,
  bare: (e: EnighetOmEldreSvar) => boolean = () => true
): string[][] {
  return medBrevene(u, enigheter.filter(bare)).map(({ e, svarbrev, aksepten }) => [
    setningen({ e, svarbrev, aksepten }, u, spor),
    ...(svaret && e.gjeldendeSvar
      ? [
          e.gjeldendeSvar === 'avviker'
            ? TIDLIGERE_SVAR.avviker(svaret, svarbrev)
            : TIDLIGERE_SVAR.stemmer(svaret, svarbrev),
        ]
      : []),
  ]);
}

/** Enighetene med brevet med svaret og med aksepten, uten dem brevene ikke finnes for. */
const medBrevene = (u: Utledning, enigheter: readonly EnighetOmEldreSvar[]) =>
  enigheter.flatMap((e) => {
    const svarbrev = brevMedElement(u, e.svar);
    const aksepten = e.kilde === 'aksept' ? akseptbrevet(u, e.holder) : null;
    return svarbrev && (aksepten || e.kilde !== 'aksept') ? [{ e, svarbrev, aksepten }] : [];
  });

/** Det brevene sa om det eldre svaret. */
const setningen = (
  { e, svarbrev, aksepten }: ReturnType<typeof medBrevene>[number],
  u: Utledning,
  spor: Spor
): string =>
  TIDLIGERE_SVAR.sagtFoer(svarbrev, aksepten, {
    avslag: avslagene(u).some((s) => s.id === e.svar),
    etterFristen: e.akseptertEtterFristen,
    forholdet: spor === 'forhold',
  });

/** Setningen om avslaget på forholdet som er godtatt, eller `null`. */
export function avslagetSomErGodtatt(u: Utledning): string | null {
  const { forhold } = u.spor;
  if (!u.forholdAvvist || !forhold.sisteSvar) return null;
  const svarbrev = brevMedElement(u, forhold.sisteSvar.id);
  const holder = enighetenOm(forhold, forhold.sisteSvar)?.holder;
  const aksepten = holder ? akseptbrevet(u, holder) : null;
  return svarbrev && aksepten && TIDLIGERE_SVAR.avslagetGodtatt(svarbrev, aksepten);
}

/**
 * Linjene om de eldre svarene partene var enige om, etter sendingen. Er avslaget på forholdet godtatt, eller
 * er kravet trukket eller falt bort, sier de bare det brevene sa (KA-U88 punkt 13).
 */
export function linjeneOmEldreSvar(
  u: Utledning,
  spor: Spor,
  enigheter: readonly EnighetOmEldreSvar[],
  svaret: string | null
): string[][] {
  const forholdet = spor === 'forhold';
  if (forholdet ? !u.forholdAvvist : !bortfalletISporet(u, spor))
    return enighetslinjer(u, spor, enigheter, svaret);
  const sisteSvar = forholdet ? u.spor.forhold.sisteSvar?.id : null;
  const linjer = medBrevene(
    u,
    enigheter.filter((e) => e.svar !== sisteSvar)
  ).map((x) => [setningen(x, u, spor)]);
  const avslaget = forholdet ? avslagetSomErGodtatt(u) : null;
  return avslaget && linjer.length ? [...linjer, [avslaget]] : linjer;
}
