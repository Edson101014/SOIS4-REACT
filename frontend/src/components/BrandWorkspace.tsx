import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioLines, ChevronRight, CircleAlert, House, Monitor, PackagePlus, Piano } from 'lucide-react';
import { brands, selectBrand, signOut } from '../api/auth';
import type { Brand, Session } from '../api/auth';
import { WorkspaceNavigation, WorkspaceToolbar } from './WorkspaceNavigation';
import { CounterBreadcrumbs } from './CounterBreadcrumbs';
import { counterRoutes, resetCounterPage, useCounterPage } from '../navigation/counter-navigation';
import { DashboardPage } from '../pages/DashboardPage';
import { NewUnitPage } from '../pages/counter/incoming/NewUnitPage';

const brandStyles = {
  'SONY/GMA': { Icon: Monitor, theme: 'sony' },
  JBL: { Icon: AudioLines, theme: 'jbl' },
  YAMAHA: { Icon: Piano, theme: 'yamaha' },
  BEKO: { Icon: House, theme: 'beko' },
} satisfies Record<Brand, { Icon: typeof Monitor; theme: string }>;

type Props = { session: Session; onSessionChange: (session: Session | null) => void };

const sidebarPreference = 'sois4.sidebarCollapsed';

function restoreButtonFocus(button: HTMLButtonElement) {
  requestAnimationFrame(() => {
    if (document.activeElement === document.body) button.focus();
  });
}

export function BrandWorkspace({ session, onSessionChange }: Props) {
  const [pending, setPending] = useState<Brand | 'clear' | 'sign-out' | null>(null);
  const [error, setError] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(sidebarPreference) === 'true';
    } catch {
      return false;
    }
  });
  const heading = useRef<HTMLHeadingElement>(null);
  const busy = pending !== null;
  const counterPage = useCounterPage();
  const page = session.brand && session.user.canUseCounter ? counterPage : 'workspace';
  const title = page === 'workspace'
    ? session.brand ? 'Dashboard' : 'Select a brand'
    : counterRoutes.newUnit.name;

  useEffect(() => {
    heading.current?.focus();
    window.scrollTo({ top: 0 });
  }, [session.brand, page]);

  const handleSessionExpired = useCallback(() => {
    resetCounterPage();
    onSessionChange(null);
  }, [onSessionChange]);

  function updateSidebar(collapsed: boolean) {
    setSidebarCollapsed(collapsed);
    try {
      localStorage.setItem(sidebarPreference, String(collapsed));
    } catch {
      // The sidebar can still toggle if browser storage is unavailable.
    }
  }

  async function handleBrand(brand: Brand | null, button: HTMLButtonElement) {
    setPending(brand ?? 'clear');
    setError('');
    try {
      const updated = await selectBrand(brand);
      resetCounterPage();
      onSessionChange(updated);
    } catch {
      setError('Could not update your brand selection. Try again.');
      restoreButtonFocus(button);
    } finally {
      setPending(null);
    }
  }

  async function handleSignOut(button: HTMLButtonElement) {
    setPending('sign-out');
    setError('');
    try {
      await signOut();
      resetCounterPage();
      onSessionChange(null);
    } catch {
      setError('Could not sign out. Try again.');
      restoreButtonFocus(button);
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="workspace-layout" data-sidebar-collapsed={sidebarCollapsed || undefined}>
      <WorkspaceToolbar session={session} page={page} busy={busy} signingOut={pending === 'sign-out'}
        sidebarCollapsed={sidebarCollapsed} onToggleSidebar={() => updateSidebar(!sidebarCollapsed)}
        onSwitchBrand={(button) => handleBrand(null, button)} onSignOut={handleSignOut} />

      <div className="workspace-body">
        <aside className="workspace-sidebar" id="desktop-workspace-sidebar">
          <WorkspaceNavigation brand={session.brand} canUseCounter={session.user.canUseCounter} page={page}
            desktop collapsed={sidebarCollapsed} />
        </aside>
        <main className="workspace-main" aria-labelledby="workspace-heading">
          <div className={page === 'new-unit' ? 'intake-page-heading' : undefined}>
            <div className={page === 'new-unit' ? 'counter-heading' : session.brand ? 'dashboard-heading' : 'workspace-hero'}>
              {page === 'new-unit' && <span className="intake-heading-icon"><PackagePlus size={18} aria-hidden="true" /></span>}
              <h1 id="workspace-heading" tabIndex={-1} ref={heading}>{title}</h1>
              {page === 'workspace' && session.brand && <p className="dashboard-context">{session.brand} · Counter intake</p>}
            </div>
            {page === 'new-unit' && <CounterBreadcrumbs />}
          </div>

          {error && <p className="notice workspace-error" role="alert"><CircleAlert aria-hidden="true" size={18} />{error}</p>}

          {!session.brand ? (
            <ul className="brand-grid" aria-label="Available brands" aria-busy={busy}>
              {brands.map((brand) => {
                const { Icon, theme } = brandStyles[brand];
                return (
                  <li key={brand}>
                    <button type="button" className={'brand-choice brand-choice--' + theme} disabled={busy}
                      onClick={(event) => handleBrand(brand, event.currentTarget)}>
                      <span className="brand-choice-top">
                        <span className="brand-choice-icon"><Icon aria-hidden="true" size={25} strokeWidth={1.75} /></span>
                        <ChevronRight className="brand-choice-arrow" aria-hidden="true" size={19} />
                      </span>
                      <span className="brand-choice-label">{brand}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : page === 'new-unit' ? (
            <NewUnitPage brand={session.brand} onSessionExpired={handleSessionExpired} />
          ) : (
            <DashboardPage brand={session.brand} canUseCounter={session.user.canUseCounter} onSessionExpired={handleSessionExpired} />
          )}

          {pending && pending !== 'sign-out' && (
            <p className="visually-hidden" role="status">{pending === 'clear' ? 'Opening brand selection' : 'Opening ' + pending}</p>
          )}
        </main>
      </div>
    </div>
  );
}
