import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Toaster } from 'sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthProvider } from '@/features/auth/auth-context';
import { PwaProvider } from '@/features/pwa/pwa-context';

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
          mutations: {
            retry: 0,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        <PwaProvider>
          <AuthProvider>{children}</AuthProvider>
        </PwaProvider>
        <Toaster
          position="top-right"
          closeButton
          expand
          gap={10}
          offset={16}
          visibleToasts={4}
          toastOptions={{ duration: 4200 }}
        />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
