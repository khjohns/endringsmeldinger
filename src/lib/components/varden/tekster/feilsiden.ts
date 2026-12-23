import { haerdet } from './format';
import { SAKEN } from './saken';

/** Sidene som står når prosjektet, innloggingen eller siden selv ikke kan åpnes (#3386). */
export const FEILSIDEN = haerdet({
  prosjektet: 'Prosjektet kunne ikke hentes',
  prosjektetFinnesIkke: 'Prosjektet finnes ikke, eller du har ikke tilgang til det',
  prosjektetFinnesIkkeForklaring:
    'Kontroller lenken. Er du med i prosjektet, finner du det blant prosjektene.',
  innloggingen: 'Innloggingen er midlertidig utilgjengelig',
  innloggingenForklaring: 'Prøv igjen senere.',
  sidenFinnesIkke: 'Siden finnes ikke',
  sidenFinnesIkkeForklaring: 'Kontroller lenken.',
  siden: 'Siden kunne ikke åpnes',
  beklager: SAKEN.lastefeilBeklager,
  beklagerNett: SAKEN.lastefeilNett,
  tilProsjektene: 'Til prosjektene',
});
