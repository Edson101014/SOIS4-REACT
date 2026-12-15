import { useEffect, useId, useRef, useState } from 'react';
import {
  ChevronDown, ChevronRight, ChevronsUpDown, LayoutGrid, LogOut, MapPin, Menu, Package,
  PanelLeftClose, PanelLeftOpen, ShieldCheck, Wallet, Warehouse, Wrench, X,
} from 'lucide-react';
import type { Session } from '../api/auth';
import { containsPage, counterMenu } from '../navigation/counter-menu';
import type { NavigationItem } from '../navigation/counter-menu';
import { dashboardHref } from '../navigation/counter-navigation';
import type { CounterPage } from '../navigation/counter-navigation';
import { SoisBrand } from './SoisBrand';
import { WorkspaceFlyout } from './WorkspaceFlyout';

type NavigationProps = {
  brand: Session['brand'];
  canUseCounter: boolean;
  page: CounterPage;
  onNavigate?: () => void;
  desktop?: boolean;
  collapsed?: boolean;
};

const modules: readonly NavigationItem[] = [
  { id: 'cashier', name: 'CASHIER', Icon: Wallet, children: [] },
  { id: 'field', name: 'FIELD', Icon: MapPin, children: [] },
  { id: 'parts', name: 'PARTS', Icon: Package, children: [] },
  { id: 'storage', name: 'STORAGE', Icon: Warehouse, children: [] },
  { id: 'technician', name: 'TECHNICIAN', Icon: Wrench, children: [] },
  { id: 'branch-head', name: 'BRANCH HEAD', Icon: ShieldCheck, children: [] },
];

type NavigationEntryProps = Pick<NavigationProps, 'page' | 'onNavigate'> & {
  item: NavigationItem;
  accordion?: boolean;
  disclosure?: { open: boolean; toggle: () => void };
};

function NavigationEntry({ item, page, onNavigate, accordion, disclosure }: NavigationEntryProps) {
  const { name, Icon, target, children } = item;
  const [expanded, setExpanded] = useState<{ page: CounterPage; childId: string | null }>();
  const [openChoice, setOpenChoice] = useState<{ page: CounterPage; open: boolean }>();
  const childrenId = useId();
  const active = containsPage(item, page);
  const defaultOpen = Boolean(item.initiallyOpen || active);
  const open = disclosure?.open ?? (openChoice?.page === page ? openChoice.open : defaultOpen);
  const expandedChild = expanded?.page === page
    ? expanded.childId
    : children?.find((child) => child.children && containsPage(child, page))?.id;

  function toggleChildren() {
    if (disclosure) {
      disclosure.toggle();
    } else {
      setOpenChoice({ page, open: !open });
    }
  }

  return (
    <li>
      <div className="workspace-nav-row">
        {target && (
          <a href={target.href} className="workspace-nav-link" aria-label={name}
            aria-current={page === target.page ? 'page' : undefined} onClick={onNavigate}>
            {Icon && <Icon size={18} aria-hidden="true" />}<span className="workspace-nav-label">{name}</span>
          </a>
        )}
        {children && (
          <button type="button" className="workspace-nav-link" aria-label={name}
            aria-expanded={open} aria-controls={childrenId}
            data-active={active && !open ? true : undefined} onClick={toggleChildren}>
            {Icon && <Icon size={18} aria-hidden="true" />}
            <span className="workspace-nav-label">{name}</span>
            <ChevronRight className="workspace-nav-chevron" size={15} aria-hidden="true" />
          </button>
        )}
        {!children && !target && (
          <span className="workspace-nav-unavailable" role="link" aria-disabled="true" title="Workflow pending in SOIS4">{name}</span>
        )}
      </div>
      {children && (
        <ul className="workspace-nav-list workspace-nav-children" id={childrenId} hidden={!open}>
          {children.map((child) => {
            const childDisclosure = accordion && child.children ? {
              open: expandedChild === child.id,
              toggle: () => setExpanded({ page, childId: expandedChild === child.id ? null : child.id }),
            } : undefined;
            return <NavigationEntry key={child.id} item={child} page={page} onNavigate={onNavigate}
              accordion={accordion} disclosure={childDisclosure} />;
          })}
          {children.length === 0 && <li className="workspace-nav-empty">No submenus yet</li>}
        </ul>
      )}
    </li>
  );
}

function CounterDropdown({ page }: { page: CounterPage }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const Icon = counterMenu.Icon;

  return (
    <li>
      <div className="workspace-nav-row">
        <button type="button" className="workspace-nav-link" aria-expanded={open} aria-controls={listId}
          data-active={!open && containsPage(counterMenu, page) || undefined} onClick={() => setOpen(!open)}>
          {Icon && <Icon size={18} aria-hidden="true" />}
          <span className="workspace-nav-label">{counterMenu.name}</span>
          <ChevronRight className="workspace-nav-chevron" size={15} aria-hidden="true" />
        </button>
      </div>
      <ul id={listId} className="workspace-nav-list workspace-nav-children" hidden={!open}>
        {open && counterMenu.children?.map((item) => (
          <WorkspaceFlyout key={item.id} item={item} page={page} collapsed={false} />
        ))}
      </ul>
    </li>
  );
}

export function WorkspaceNavigation({ brand, canUseCounter, page, onNavigate, desktop, collapsed = false }: NavigationProps) {
  const home = brand ? 'Dashboard' : 'Brands';
  const items = brand ? (canUseCounter ? [counterMenu, ...modules] : modules) : [];

  return (
    <nav className="workspace-nav" aria-label="Main navigation">
      <ul className="workspace-nav-list">
        <li className="workspace-nav-row">
          <a className="workspace-nav-link" href={dashboardHref} aria-label={home} title={collapsed ? home : undefined}
            aria-current={page === 'workspace' ? 'page' : undefined} onClick={onNavigate}>
            <LayoutGrid size={18} aria-hidden="true" /><span className="workspace-nav-label">{home}</span>
          </a>
        </li>
        {items.map((item) => {
          if (!desktop) {
            return <NavigationEntry key={item.id} item={item} page={page} onNavigate={onNavigate} accordion={item === counterMenu} />;
          }
          if (item === counterMenu && !collapsed) return <CounterDropdown key={item.id} page={page} />;
          return <WorkspaceFlyout key={item.id} item={item} page={page} collapsed={collapsed} />;
        })}
      </ul>
    </nav>
  );
}

type ToolbarProps = {
  session: Session;
  page: CounterPage;
  busy: boolean;
  signingOut: boolean;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onSwitchBrand: (button: HTMLButtonElement) => void;
  onSignOut: (button: HTMLButtonElement) => void;
};

export function WorkspaceToolbar({ session, page, busy, signingOut, sidebarCollapsed, onToggleSidebar, onSwitchBrand, onSignOut }: ToolbarProps) {
  const drawer = useRef<HTMLDialogElement>(null);
  const drawerButton = useRef<HTMLButtonElement>(null);
  const account = useRef<HTMLDetailsElement>(null);
  const { brand, user } = session;

  useEffect(() => {
    function closeAccountOutside(event: PointerEvent) {
      if (account.current?.open && event.target instanceof Node && !account.current.contains(event.target)) {
        account.current.open = false;
      }
    }

    function closeAccountOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && account.current?.open) {
        account.current.open = false;
        account.current.querySelector('summary')?.focus();
      }
    }

    const routeBreakpoint = window.matchMedia('(min-width: 62rem)');
    function closeDrawerOnResize(event: MediaQueryListEvent) {
      if (event.matches) drawer.current?.close();
    }

    document.addEventListener('pointerdown', closeAccountOutside);
    document.addEventListener('keydown', closeAccountOnEscape);
    routeBreakpoint.addEventListener('change', closeDrawerOnResize);
    return () => {
      document.removeEventListener('pointerdown', closeAccountOutside);
      document.removeEventListener('keydown', closeAccountOnEscape);
      routeBreakpoint.removeEventListener('change', closeDrawerOnResize);
    };
  }, []);

  function closeDrawer() {
    drawer.current?.close();
    drawerButton.current?.focus();
  }

  const initials = user.displayName.trim().split(/\s+/).slice(0, 2)
    .map((word) => word.slice(0, 1).toUpperCase()).join('');
  const sidebarAction = sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar';
  const SidebarIcon = sidebarCollapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <header className="workspace-header">
      <div className="workspace-header-inner">
        <div className="workspace-toolbar-main">
          <button type="button" className="workspace-menu-button workspace-drawer-trigger" aria-label="Open navigation" ref={drawerButton}
            aria-haspopup="dialog" onClick={() => { drawerButton.current?.focus(); drawer.current?.showModal(); }}>
            <Menu size={21} aria-hidden="true" />
          </button>
          <button type="button" className="workspace-menu-button workspace-sidebar-trigger" aria-label={sidebarAction}
            title={sidebarAction} aria-expanded={!sidebarCollapsed} aria-controls="desktop-workspace-sidebar" onClick={onToggleSidebar}>
            <SidebarIcon size={20} aria-hidden="true" />
          </button>
          <a className="workspace-brand-link" href={dashboardHref} aria-label={brand ? 'SOIS4 dashboard' : 'SOIS4 brands'}><SoisBrand /></a>
          {brand && (
            <button type="button" className="workspace-brand-switch" disabled={busy} aria-label={'Switch brand, current brand ' + brand}
              onClick={(event) => onSwitchBrand(event.currentTarget)}>
              <span className="workspace-brand-context">
                <span className="workspace-context-label">BRAND:</span><span>{brand}</span>
              </span>
              <ChevronsUpDown size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="workspace-toolbar-end">
          {brand && (
            <dl className="workspace-branch">
              <dt className="workspace-context-label">BRANCH:</dt><dd>Not set</dd>
            </dl>
          )}
          <details className="workspace-profile" ref={account}>
            <summary aria-label="Account menu">
              <span className="workspace-avatar" aria-hidden="true">{initials || 'SO'}</span>
              <span className="workspace-profile-name">{user.displayName}</span>
              <ChevronDown className="workspace-profile-chevron" size={15} aria-hidden="true" />
            </summary>
            <div className="workspace-account-panel">
              <div className="workspace-account-identity">
                <strong>{user.displayName}</strong><span>{user.employeeCode}</span>
              </div>
              <button type="button" className="workspace-account-action" disabled={busy}
                onClick={(event) => onSignOut(event.currentTarget)}>
                <LogOut size={17} aria-hidden="true" />{signingOut ? 'Signing out…' : 'Sign out'}
              </button>
            </div>
          </details>
        </div>
      </div>

      <dialog className="workspace-drawer" ref={drawer} aria-labelledby="workspace-drawer-title"
        onCancel={(event) => { event.preventDefault(); closeDrawer(); }}
        onClick={(event) => { if (event.target === event.currentTarget) closeDrawer(); }}>
        <div className="workspace-drawer-panel">
          <div className="workspace-drawer-heading">
            <h2 id="workspace-drawer-title">Navigation</h2>
            <button type="button" className="workspace-menu-button" aria-label="Close navigation"
              onClick={closeDrawer}>
              <X size={21} aria-hidden="true" />
            </button>
          </div>
          <WorkspaceNavigation brand={brand} canUseCounter={user.canUseCounter} page={page}
            onNavigate={() => drawer.current?.close()} />
        </div>
      </dialog>
    </header>
  );
}
