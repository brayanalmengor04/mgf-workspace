import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { getUser, signOut } from '../../lib/auth';
import { getAppRole, roleLabel } from '../../lib/session';
import { isStaffRole } from '../../lib/roles';
import PwaPrompt from './PwaPrompt';
import AppProviders from './AppProviders';
import ChatbotWidget from './ChatbotWidget';
import ThemeToggle from './ThemeToggle';
import { NavIcons, type NavIconKey } from './NavIcons';

type NavItem = { href: string; label: string; icon: NavIconKey; staffOnly?: boolean };

type NavGroup = {
  label: string;
  items: NavItem[];
  defaultOpen?: boolean;
};

const navGroups: NavGroup[] = [
  {
    label: 'Inicio',
    defaultOpen: true,
    items: [
      { href: '/app/dashboard', label: 'Escritorio', icon: 'dashboard' },
      { href: '/app/calendar', label: 'Calendario Financiero', icon: 'calendar' },
    ],
  },
  {
    label: 'Módulo Presupuesto',
    defaultOpen: true,
    items: [
      { href: '/app/budgets', label: 'Presupuestos', icon: 'budgets' },
      { href: '/app/templates', label: 'Conceptos frecuentes', icon: 'templates' },
    ],
  },
  {
    label: 'Módulo Ahorros',
    defaultOpen: true,
    items: [{ href: '/app/savings', label: 'Ahorros', icon: 'savings' }],
  },
  {
    label: 'Módulo Cotizaciones',
    defaultOpen: true,
    items: [
      { href: '/app/quotes', label: 'Cotizaciones', icon: 'quotes' },
      { href: '/app/quote-templates', label: 'Plantillas', icon: 'quoteTemplates' },
    ],
  },
  {
    label: 'Configuración',
    defaultOpen: false,
    items: [
      { href: '/app/settings', label: 'Ajustes', icon: 'settings' },
      { href: '/app/users', label: 'Usuarios', icon: 'users', staffOnly: true },
    ],
  },
];


function pathMatches(href: string, currentPath: string) {
  if (href === currentPath) return true;
  if (href === '/app/dashboard') return false;
  return currentPath.startsWith(`${href}/`);
}

function Sidebar({
  currentPath,
  email,
  roleLabelText,
  onNavigate,
  showStaffNav,
}: {
  currentPath: string;
  email: string;
  roleLabelText: string;
  onNavigate?: () => void;
  showStaffNav: boolean;
}) {
  const initialOpen = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const g of navGroups) {
      const childActive = g.items.some((i) => pathMatches(i.href, currentPath));
      map[g.label] = g.defaultOpen !== false || childActive;
    }
    return map;
  }, [currentPath]);

  const [openGroups, setOpenGroups] = useState(initialOpen);

  useEffect(() => {
    setOpenGroups((prev) => {
      const next = { ...prev };
      for (const g of navGroups) {
        if (g.items.some((i) => pathMatches(i.href, currentPath))) {
          next[g.label] = true;
        }
      }
      return next;
    });
  }, [currentPath]);

  return (
    <>
      <div className="shrink-0 border-b border-[var(--crm-border)] px-5 py-4">
        <a href="/app/dashboard" className="inline-flex items-center" onClick={onNavigate}>
          <img src="/images/brand/quotix-logo.svg" alt="QUOTIX" className="h-9 w-auto" width={180} height={40} />
        </a>
      </div>
      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto overflow-x-hidden p-3">
        {navGroups.map((group) => {
          const expanded = openGroups[group.label];
          return (
            <div key={group.label} className="mb-2">
              <button
                type="button"
                className="crm-nav-group-btn flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-semibold text-[var(--crm-text)]"
                onClick={() => setOpenGroups((s) => ({ ...s, [group.label]: !s[group.label] }))}
                aria-expanded={expanded}
              >
                {group.label}
                <span className="text-[var(--crm-text-dim)]" aria-hidden>
                  {expanded ? '▾' : '▸'}
                </span>
              </button>
              {expanded ? (
                <ul className="mt-0.5 space-y-0.5">
                  {group.items.map((item) => {
                    if (item.staffOnly && !showStaffNav) return null;
                    const active = pathMatches(item.href, currentPath);
                    const Icon = NavIcons[item.icon];
                    return (
                      <li key={item.href}>
                        <a
                          href={item.href}
                          onClick={onNavigate}
                          className={`crm-nav-item flex items-center gap-3 ${active ? 'crm-nav-item--active' : ''}`}
                        >
                          <span className={active ? 'text-[var(--color-mgf-primary)]' : 'text-[var(--crm-text-dim)]'}>
                            <Icon />
                          </span>
                          {item.label}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
          );
        })}
      </nav>
      <div className="shrink-0 border-t border-[var(--crm-border)] p-4">
        <p className="truncate px-2 text-xs text-[var(--crm-text-dim)]">{email}</p>
        <p className="px-2 text-[10px] font-bold uppercase tracking-wide text-[var(--color-mgf-primary)]">{roleLabelText}</p>
        <button
          type="button"
          className="mt-3 w-full rounded-lg px-2 py-2 text-left text-sm text-[var(--crm-text-muted)] hover:bg-slate-100 hover:text-[var(--crm-text)] dark:hover:bg-white/5 dark:hover:text-white"
          onClick={async () => {
            await signOut();
            window.location.href = '/app/login';
          }}
        >
          Cerrar sesión
        </button>
      </div>
    </>
  );
}

export default function AppShell({ children, currentPath }: { children: ReactNode; currentPath: string }) {
  const [email, setEmail] = useState<string>('');
  const [roleLabelText, setRoleLabelText] = useState<string>('Usuario');
  const [menuOpen, setMenuOpen] = useState(false);
  const [showStaffNav, setShowStaffNav] = useState(false);

  useEffect(() => {
    getUser().then((u) => {
      setEmail(u?.email ?? '');
      setRoleLabelText(roleLabel(getAppRole(u)));
      setShowStaffNav(isStaffRole(getAppRole(u)));
    });
  }, []);

  return (
    <AppProviders>
      <div className="min-h-dvh bg-[var(--crm-bg)] font-sans text-[var(--crm-text)]">
        <aside className="crm-sidebar fixed inset-y-0 left-0 z-40 hidden w-[17.5rem] flex-col border-r border-[var(--crm-border)] bg-[var(--crm-sidebar)] lg:flex">
          <Sidebar currentPath={currentPath} email={email} roleLabelText={roleLabelText} showStaffNav={showStaffNav} />
        </aside>

        {menuOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button
              type="button"
              className="absolute inset-0 bg-black/50"
              aria-label="Cerrar menú"
              onClick={() => setMenuOpen(false)}
            />
            <aside className="crm-sidebar absolute left-0 top-0 flex h-full w-72 flex-col border-r border-[var(--crm-border)] bg-[var(--crm-sidebar)] shadow-2xl">
              <Sidebar
                currentPath={currentPath}
                email={email}
                roleLabelText={roleLabelText}
                onNavigate={() => setMenuOpen(false)}
                showStaffNav={showStaffNav}
              />
            </aside>
          </div>
        ) : null}

        <div className="flex min-h-dvh min-w-0 flex-col lg:pl-[17.5rem]">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[var(--crm-border)] bg-[var(--crm-header)] px-4 backdrop-blur-md lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                className="rounded-lg border border-[var(--crm-border)] px-3 py-1.5 text-xs font-semibold text-[var(--crm-text-muted)] lg:hidden"
                onClick={() => setMenuOpen(true)}
              >
                Menú
              </button>
              <a href="/app/dashboard" className="hidden items-center gap-2 lg:flex">
                <img src="/images/brand/quotix-mark.svg" alt="" className="h-8 w-8" width={32} height={32} />
                <span className="text-sm font-bold tracking-tight text-[var(--crm-text)]">QUOTIX</span>
              </a>
              {email ? (
                <span className="hidden truncate text-xs text-[var(--crm-text-dim)] md:block" title={email}>
                  {email}
                </span>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <ThemeToggle />
              <span className="hidden rounded-md bg-[var(--color-mgf-primary)]/12 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[var(--color-mgf-primary)] sm:inline">
                {roleLabelText}
              </span>
            </div>
          </header>
          <main className="flex-1 p-4 lg:p-8">{children}</main>
        </div>
        <ChatbotWidget />
        <PwaPrompt />
      </div>
    </AppProviders>
  );
}