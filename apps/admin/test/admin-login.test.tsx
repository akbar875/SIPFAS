// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import AdminLoginPage from '../src/app/(auth)/login/page';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it.each([
  {
    status: 503,
    body: 'Service unavailable',
    message: 'Layanan masuk SIPFAS sedang tidak tersedia.',
  },
  {
    status: 401,
    body: JSON.stringify({ error: { message: 'Kredensial tidak valid.' } }),
    message: 'Kredensial tidak valid.',
  },
])('shows the appropriate login error for HTTP $status', async (result) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
    new Response(result.body, { status: result.status }),
  ));
  render(<AdminLoginPage />);

  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'admin@example.test' },
  });
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'sample-login-value' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

  expect((await screen.findByRole('alert')).textContent)
    .toContain(result.message);
});
