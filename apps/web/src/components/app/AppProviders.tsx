import type { ReactNode } from 'react';
import { ThemeProvider } from '../../lib/theme';

export default function AppProviders({ children }: { children: ReactNode }) {
  return <ThemeProvider>{children}</ThemeProvider>;
}