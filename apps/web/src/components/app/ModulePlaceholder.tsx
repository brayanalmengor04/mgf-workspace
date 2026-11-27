import AppShell from './AppShell';
import AuthGate from './AuthGate';

export default function ModulePlaceholder({
  title,
  path,
  hint,
}: {
  title: string;
  path: string;
  hint: string;
}) {
  return (
    <AuthGate>
      <AppShell currentPath={path}>
        <div className="animate-fade-in-up">
          <h1 className="text-2xl font-bold text-white">{title}</h1>
          <p className="mt-2 text-slate-400">{hint}</p>
        </div>
      </AppShell>
    </AuthGate>
  );
}