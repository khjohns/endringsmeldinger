import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import type { Project } from './types/project.ts';

/**
 * Skjemaene for en ny sak åpnes ikke i en inaktiv kontrakt (DL-U17 punkt 10). Sakslisten sier hvorfor.
 * Serveren avviser sendingen uansett.
 */
export function tilSakslistenNaarInaktiv(project: Project | null, prosjektId: string): void {
  if (project?.is_active === false) redirect(307, resolve('/[prosjektId]', { prosjektId }));
}
