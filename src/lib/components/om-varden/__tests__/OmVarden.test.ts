/**
 * Siden «Om Solfar» (#1452, #2688). Forklaringene av hvordan løsningen virker, står her og ikke ved
 * feltene (OV-U81, regelen fra #1443 i `.interface-design/system.md`). Siden nås fra innloggingen
 * og leses uten sesjon.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/svelte';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import OmVarden from '#lib/components/om-varden/OmVarden.svelte';
import Login from '../../../../routes/login/+page.svelte';
import { load } from '../../../../routes/+layout';
import { OM_SOLFAR_STI } from '#lib/components/om-varden/sti.ts';

const getSession = vi.hoisted(() => vi.fn());
vi.mock('#lib/api/auth.ts', () => ({ getSession, loginUrl: (r: string) => r }));
vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/login') } }));

afterEach(() => {
  cleanup();
  getSession.mockReset();
});

describe('siden «Om Solfar»', () => {
  it('#2688: innloggingen lenker til siden på /om-solfar', () => {
    render(Login);
    expect(OM_SOLFAR_STI).toBe('/om-solfar');
    expect(screen.getByRole('link', { name: 'Om Solfar' })).toHaveAttribute('href', '/om-solfar');
    expect(existsSync(join(process.cwd(), 'src/routes/om-solfar/+page.svelte'))).toBe(true);
  });

  it('#2688: toppen har kombinasjonsmerket, med symbolet skjult og lenken til forsiden med navnet «Solfar»', () => {
    render(OmVarden);
    const merket = screen.getByRole('link', { name: 'Solfar' });
    expect(merket).toHaveAttribute('href', '/');
    expect(merket.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('link', { name: 'Til Solfar' })).toHaveAttribute('href', '/');
  });

  it('siden lastes uten sesjon og uten kall til serveren', async () => {
    const data = await load({ url: new URL(`http://localhost${OM_SOLFAR_STI}`) } as never);
    expect(data).toEqual({ user: null });
    expect(getSession).not.toHaveBeenCalled();
  });

  it('OV-U81: siden sier at innholdet ikke vurderes og hva løsningen viser ved korrespondansen', () => {
    render(OmVarden);
    expect(screen.getByRole('heading', { level: 1, name: 'Om Solfar' })).toBeInTheDocument();
    const tekst = (document.body.textContent ?? '').replace(/\s+/g, ' ');
    expect(tekst).toMatch(/vurderer ikke innholdet i dokumentene som legges til/);
    expect(tekst).toMatch(
      /typen, avsenderen, datoen, sendemåten, hvem som la den til og når, og kategorien/
    );
    expect(tekst).toMatch(
      /Begrunnelsen står i brevet slik parten skrev den, og løsningen tolker den ikke/
    );
  });

  it('#2187: datoene, virkningen av valgene og nøkkeltallene forklares på siden uten påstander om hva løsningen ikke avgjør', () => {
    render(OmVarden);
    const tekst = document.body.textContent!.replace(/\s+/g, ' ');
    expect(tekst).toContain(
      'Dagene mellom datoene regnes ut fra datoene partene har oppgitt i brevene.'
    );
    expect(tekst).toContain('regnes virkningen av svaret ut fra valgene parten gjør i skjemaet.');
    expect(screen.getByRole('heading', { name: 'Tallene i sakslisten' })).toBeInTheDocument();
    expect(tekst).toContain('Dagene summeres ikke');
    expect(tekst).not.toMatch(/avgjør ikke|avgjøres ikke/);
  });

  it('#1443: ingen fil i Varden forklarer ved feltene at innholdet ikke vurderes eller teksten ikke tolkes', () => {
    const mappe = join(process.cwd(), 'src/lib/components/varden');
    const filer = readdirSync(mappe).filter((f) => /\.(svelte|ts)$/.test(f));
    const treff = filer.filter((f) =>
      /(vurderes|tolkes) ikke|(vurderer|tolker) ikke (innholdet|teksten|begrunnelsen)/i.test(
        readFileSync(join(mappe, f), 'utf8')
      )
    );
    expect(treff).toEqual([]);
  });
});
