export const brands = ['SONY/GMA', 'JBL', 'YAMAHA', 'BEKO'] as const;
export type Brand = typeof brands[number];

export type Session = {
  user: { employeeCode: string; displayName: string; canUseCounter: boolean };
  brand: Brand | null;
};

async function request(path: string, options?: RequestInit) {
  return fetch('/api/auth' + path, {
    cache: 'no-store',
    ...options,
    signal: options?.signal ?? AbortSignal.timeout(10_000),
  });
}

async function readSession(response: Response, fallback: string): Promise<Session> {
  const body: Partial<Session> & { error?: string } | null = await response.json().catch(() => null);
  if (!response.ok || !body?.user || body.brand === undefined) {
    throw new Error(response.status < 500 && body?.error ? body.error : fallback);
  }

  return { user: body.user, brand: body.brand };
}

export async function getSession(signal: AbortSignal) {
  const response = await request('/session', { signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]) });
  return response.status === 401 ? null : readSession(response, 'Could not check your session. Try again.');
}

export async function signIn(employeeCode: string, password: string) {
  const response = await request('/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employeeCode, password }),
  });
  return readSession(response, 'Sign-in is temporarily unavailable. Try again.');
}

export async function selectBrand(brand: Brand | null) {
  const response = await request('/brand', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ brand }),
  });
  return response.status === 401 ? null : readSession(response, 'Could not switch brands. Try again.');
}

export async function signOut() {
  const response = await request('/logout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!response.ok) throw new Error('Could not sign out. Try again.');
}
