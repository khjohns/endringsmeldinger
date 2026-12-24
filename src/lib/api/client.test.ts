import { afterEach, expect, it, vi } from 'vitest';
import { merkInnlogget } from '#lib/components/varden/lagredeutkast.ts';
import {
  ApiError,
  apiFetch,
  clearCsrfToken,
  LESEFEIL,
  NETTFEIL,
  setActiveProjectId,
  skalPrøveIgjen,
} from './client';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  clearCsrfToken();
  setActiveProjectId('oslobygg');
});

it('reports the actual retry error instead of the obsolete CSRF error', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(json({ csrfToken: 'old' }))
    .mockResolvedValueOnce(json({ error: 'CSRF validation failed' }, 403))
    .mockResolvedValueOnce(json({ csrfToken: 'new' }))
    .mockResolvedValueOnce(json({ message: 'Kravet er endret' }, 409));
  vi.stubGlobal('fetch', fetch);
  await expect(apiFetch('/api/events', { method: 'POST' })).rejects.toMatchObject({
    status: 409,
    message: 'Kravet er endret',
  });
  expect(fetch).toHaveBeenCalledTimes(4);
});

it('redirects when the session expires during the CSRF retry', async () => {
  const replace = vi.fn();
  vi.stubGlobal('window', { location: { pathname: '/p/c', search: '?view=read', replace } });
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(json({ csrfToken: 'old' }))
      .mockResolvedValueOnce(json({ error: 'CSRF validation failed' }, 403))
      .mockResolvedValueOnce(json({ csrfToken: 'new' }))
      .mockResolvedValueOnce(json({ message: 'Sesjonen er utløpt' }, 401))
  );
  await expect(apiFetch('/api/events', { method: 'POST' })).rejects.toMatchObject({ status: 401 });
  expect(replace).toHaveBeenCalledWith('/login?return_to=%2Fp%2Fc%3Fview%3Dread');
});

it.each([
  new Headers({ 'X-Project-ID': 'explicit' }),
  [['X-Project-ID', 'explicit']] as [string, string][],
])('preserves explicit project headers in every RequestInit form', async (headers) => {
  const fetch = vi.fn().mockResolvedValue(json({}));
  vi.stubGlobal('fetch', fetch);
  setActiveProjectId('other');
  await apiFetch('/api/cases/c/state', { headers });
  expect(new Headers(fetch.mock.calls[0][1].headers).get('X-Project-ID')).toBe('explicit');
});

it('keeps the original project while waiting for CSRF and never retries a network failure', async () => {
  let resolve!: (response: Response) => void;
  const fetch = vi
    .fn()
    .mockReturnValueOnce(
      new Promise<Response>((r) => {
        resolve = r;
      })
    )
    .mockRejectedValueOnce(new TypeError('offline'));
  vi.stubGlobal('fetch', fetch);
  setActiveProjectId('original');
  const request = apiFetch('/api/events', { method: 'POST' });
  setActiveProjectId('next');
  resolve(json({ csrfToken: 'token' }));
  await expect(request).rejects.toMatchObject({ status: 0 });
  expect(new Headers(fetch.mock.calls[1][1].headers).get('X-Project-ID')).toBe('original');
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('uses a fresh CSRF token without letting caller headers override it', async () => {
  const tokens: (string | null)[] = [];
  let requests = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, options: RequestInit) => {
      if (url.endsWith('/api/csrf-token'))
        return json({ csrfToken: requests ? 'fresh' : 'initial' });
      tokens.push(new Headers(options.headers).get('X-CSRF-Token'));
      requests++;
      return requests === 1
        ? json({ error: 'CSRF validation failed' }, 403)
        : json({ success: true });
    })
  );
  await expect(
    apiFetch('/api/events', { method: 'POST', headers: { 'X-CSRF-Token': 'stale' } })
  ).resolves.toEqual({ success: true });
  expect(tokens).toEqual(['initial', 'fresh']);
});

it('does not keep retrying repeated CSRF rejections', async () => {
  const fetch = vi.fn(async (url: string) =>
    url.endsWith('/api/csrf-token')
      ? json({ csrfToken: 'token' })
      : json({ error: 'CSRF validation failed' }, 403)
  );
  vi.stubGlobal('fetch', fetch);
  await expect(apiFetch('/api/events', { method: 'POST' })).rejects.toMatchObject({ status: 403 });
  expect(fetch).toHaveBeenCalledTimes(4);
});

it('redirects if fetching the CSRF token reveals an expired session', async () => {
  const replace = vi.fn();
  vi.stubGlobal('window', { location: { pathname: '/p/c', search: '', replace } });
  const fetch = vi.fn().mockResolvedValue(json({}, 401));
  vi.stubGlobal('fetch', fetch);
  await expect(apiFetch('/api/events', { method: 'POST' })).rejects.toMatchObject({ status: 401 });
  expect(replace).toHaveBeenCalledWith('/login?return_to=%2Fp%2Fc');
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('does not let a delayed token response repopulate the cache after it was cleared', async () => {
  let resolveOld!: (response: Response) => void;
  const tokens: (string | null)[] = [];
  let tokenRequests = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, options: RequestInit) => {
      if (url.endsWith('/api/csrf-token')) {
        tokenRequests++;
        if (tokenRequests === 1)
          return new Promise<Response>((resolve) => {
            resolveOld = resolve;
          });
        return json({ csrfToken: 'current-session' });
      }
      tokens.push(new Headers(options.headers).get('X-CSRF-Token'));
      return json({ success: true });
    })
  );
  const oldRequest = apiFetch('/api/events', { method: 'POST' });
  clearCsrfToken();
  await apiFetch('/api/events', { method: 'POST' });
  resolveOld(json({ csrfToken: 'expired-session' }));
  await oldRequest;
  await apiFetch('/api/events', { method: 'POST' });
  expect(tokens.at(-1)).toBe('current-session');
  expect(tokenRequests).toBe(2);
});

// Kilde: CLAUDE.md, «Språk»: grensesnittet er på bokmål, og en feilmelding sier hva som hindrer (#1151).
it('et brutt nett gir meldingen på bokmål, ikke den engelske «Network error» (#1151)', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
  await expect(apiFetch('/api/saker')).rejects.toMatchObject({ status: 0, message: NETTFEIL });
});

it('et brutt nett under hentingen av CSRF-tokenet gir samme melding (#1151)', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
  await expect(apiFetch('/api/events', { method: 'POST' })).rejects.toMatchObject({
    status: 0,
    message: NETTFEIL,
  });
});

// Kilde: CLAUDE.md, «Språk»: grensesnittet er på bokmål, og en feilmelding sier hva som hindrer (#1158).
it('et svar merket JSON med ugyldig kropp gir meldingen på bokmål, ikke nettleserens SyntaxError (#1158)', async () => {
  const ugyldig = new Response('<html>Bad Gateway</html>', {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ugyldig));
  await expect(apiFetch('/api/saker')).rejects.toMatchObject({ status: 500, message: LESEFEIL });
});

it('en kastet verdi som ikke er en Error, gir samme melding, ikke «Unknown error» (#1158)', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue('avbrutt'));
  await expect(apiFetch('/api/saker')).rejects.toMatchObject({ status: 500, message: LESEFEIL });
});

it('et feilsvar uten melding gir statuskoden på bokmål, ikke «HTTP 502: Bad Gateway» (#1158)', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response('{}', {
        status: 502,
        statusText: 'Bad Gateway',
        headers: { 'Content-Type': 'application/json' },
      })
    )
  );
  await expect(apiFetch('/api/saker')).rejects.toMatchObject({
    status: 502,
    message: 'Serveren svarte med feilkode 502 uten forklaring.',
  });
});

it('et feilsvar med tom tekstkropp gir også statuskoden, ikke en tom melding (#1158)', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 503 })));
  await expect(apiFetch('/api/saker')).rejects.toMatchObject({
    status: 503,
    message: 'Serveren svarte med feilkode 503 uten forklaring.',
  });
});

it('et feilsvar med en HTML-side fra nginx gir statuskoden, ikke HTML-en (#1158)', async () => {
  const side = '<html><head><title>502 Bad Gateway</title></head><body>nginx</body></html>';
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(
        new Response(side, { status: 502, headers: { 'Content-Type': 'text/html' } })
      )
  );
  await expect(apiFetch('/api/saker')).rejects.toMatchObject({
    status: 502,
    message: 'Serveren svarte med feilkode 502 uten forklaring.',
    data: side,
  });
});

it.each([401, 403, 404, 422])('viser en %i med en gang uten nytt forsøk', (status) => {
  expect(skalPrøveIgjen(0, new ApiError(status, 'Feil'))).toBe(false);
});

it.each([408, 429, 500, 503])('prøver %i på nytt til tre mislykkede forsøk', (status) => {
  const feil = new ApiError(status, 'Feil');
  expect(skalPrøveIgjen(0, feil)).toBe(true);
  expect(skalPrøveIgjen(2, feil)).toBe(true);
  expect(skalPrøveIgjen(3, feil)).toBe(false);
});

it('prøver nettfeil på nytt, også etter at apiFetch har pakket den som status 0', () => {
  expect(skalPrøveIgjen(0, new ApiError(0, NETTFEIL))).toBe(true);
  expect(skalPrøveIgjen(3, new ApiError(0, NETTFEIL))).toBe(false);
});

it('viser ukjente feil med en gang', () => {
  expect(skalPrøveIgjen(0, new Error('ukjent'))).toBe(false);
});

it('sender ikke for den forrige brukeren når en annen har logget inn i en annen fane (#3465)', async () => {
  let innlogget: string | null = null;
  vi.stubGlobal('localStorage', {
    getItem: () => innlogget,
    setItem: (_noekkel: string, verdi: string) => (innlogget = verdi),
  });
  merkInnlogget('bruker-a');
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(json({ csrfToken: 'a' }))
    .mockImplementationOnce(async () => {
      innlogget = 'bruker-b';
      return json({ error: 'CSRF validation failed' }, 403);
    });
  vi.stubGlobal('fetch', fetch);
  await expect(apiFetch('/api/events', { method: 'POST' })).rejects.toMatchObject({ status: 403 });
  await expect(apiFetch('/api/events', { method: 'POST' })).rejects.toMatchObject({ status: 403 });
  expect(fetch).toHaveBeenCalledTimes(2);
});
