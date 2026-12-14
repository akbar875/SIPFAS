import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { useState } from 'react';

/** Renders providers for the application. */
export function Providers(
  { children }: Readonly<{ children: React.ReactNode }>,
) {
  const [queryClient] = useState(() => new QueryClient());
  return <QueryClientProvider
    client={queryClient}
  >{children}</QueryClientProvider>;
}
