import { useEffect, useState, type ReactNode } from 'react';
import { getSession, onAuthChange } from '../../lib/auth';
import type { Session } from '@supabase/supabase-js';

export default function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    getSession().then(setSession);
    return onAuthChange(setSession);
  }, []);

  if (session === undefined) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-slate-400">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#465fff] border-t-transparent" />
      </div>
    );
  }

  if (!session) {
    if (typeof window !== 'undefined') {
      window.location.replace('/app/login');
    }
    return null;
  }

  return <>{children}</>;
}