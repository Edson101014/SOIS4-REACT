import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { containsPage } from '../navigation/counter-menu';
import type { NavigationItem } from '../navigation/counter-menu';
import type { CounterPage } from '../navigation/counter-navigation';

type Props = { item: NavigationItem; page: CounterPage; collapsed: boolean };
type NextFocus = { depth: number; id?: string };

const maxPanels = 3;

export function WorkspaceFlyout({ item, page, collapsed }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const nextFocus = useRef<NextFocus | null>(null);
  const [open, setOpen] = useState(false);
  const [trail, setTrail] = useState<readonly NavigationItem[]>([]);
  const panels = [item, ...trail];
  const firstVisible = Math.max(0, panels.length - maxPanels);
  const Icon = item.Icon;

  useLayoutEffect(() => {
    if (!nextFocus.current) return;
    const { depth, id } = nextFocus.current;
    nextFocus.current = null;
    const panel = popover.current?.querySelector<HTMLElement>(`[data-depth="${depth}"]`);
    const choice = Array.from(panel?.querySelectorAll<HTMLElement>('[data-choice]') ?? [])
      .find((choice) => !id || choice.dataset.choice === id);
    (choice ?? panel?.querySelector('button'))?.focus();
  }, [trail]);

  useEffect(() => {
    if (!open) return;
    const breakpoint = window.matchMedia('(min-width: 62rem)');
    const closeOnMobile = () => {
      if (!breakpoint.matches) popover.current?.hidePopover();
    };
    breakpoint.addEventListener('change', closeOnMobile);
    closeOnMobile();
    return () => breakpoint.removeEventListener('change', closeOnMobile);
  }, [open]);

  function backTo(depth: number) {
    nextFocus.current = { depth, id: trail[depth]?.id };
    setTrail(trail.slice(0, depth));
  }

  function openChild(depth: number, child: NavigationItem) {
    if (trail[depth]?.id === child.id) {
      backTo(depth);
    } else {
      nextFocus.current = { depth: depth + 1 };
      setTrail([...trail.slice(0, depth), child]);
    }
  }

  return (
    <li className="workspace-flyout-entry" onBlur={(event) => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) popover.current?.hidePopover();
    }}>
      <button type="button" className="workspace-nav-link workspace-flyout-trigger" ref={trigger}
        popoverTarget={id} aria-controls={id} aria-expanded={open} aria-label={item.name}
        title={collapsed ? item.name : undefined} data-active={containsPage(item, page) || undefined}>
        {Icon && <Icon size={18} aria-hidden="true" />}
        <span className="workspace-nav-label">{item.name}</span>
        <ChevronRight className="workspace-nav-chevron" size={15} aria-hidden="true" />
      </button>
      <div id={id} className="workspace-flyout" popover="auto" ref={popover}
        onBeforeToggle={(event) => {
          if (event.newState === 'open' && trigger.current) {
            event.currentTarget.style.setProperty('--flyout-anchor-top', trigger.current.getBoundingClientRect().top + 'px');
          }
        }}
        onToggle={(event) => {
          const showing = event.newState === 'open';
          setOpen(showing);
          if (!showing) setTrail([]);
        }}>
        <div className="workspace-flyout-panels">
          {panels.slice(firstVisible).map((branch, index) => {
            const depth = firstVisible + index;
            const parent = panels[depth - 1];
            const selected = trail[depth]?.id;
            const panelId = id + '-panel-' + depth;
            return (
              <section className="workspace-flyout-panel" data-depth={depth} key={depth + ':' + branch.id}
                id={panelId} aria-labelledby={panelId + '-title'}>
                <div className="workspace-flyout-heading">
                  {parent && (
                    <button type="button" aria-label={'Back to ' + parent.name} onClick={() => backTo(depth - 1)}>
                      <ChevronLeft size={17} aria-hidden="true" />
                    </button>
                  )}
                  <h2 id={panelId + '-title'}>{branch.name}</h2>
                </div>
                <ul className="workspace-flyout-options">
                  {branch.children?.map((child) => {
                    const ChildIcon = child.Icon;
                    return (
                      <li key={child.id}>
                        {child.children ? (
                          <button type="button" className="workspace-flyout-option" data-choice={child.id}
                            data-current={containsPage(child, page) || undefined} aria-expanded={selected === child.id}
                            aria-controls={selected === child.id ? id + '-panel-' + (depth + 1) : undefined}
                            onClick={() => openChild(depth, child)}>
                            {ChildIcon && <ChildIcon size={17} aria-hidden="true" />}
                            <span>{child.name}</span><ChevronRight className="workspace-flyout-chevron" size={15} aria-hidden="true" />
                          </button>
                        ) : child.target ? (
                          <a className="workspace-flyout-option" href={child.target.href} data-choice={child.id}
                            aria-current={child.target.page === page ? 'page' : undefined} onClick={() => popover.current?.hidePopover()}>
                            {ChildIcon && <ChildIcon size={17} aria-hidden="true" />}
                            <span>{child.name}</span>
                          </a>
                        ) : (
                          <span className="workspace-flyout-unavailable" role="link" aria-disabled="true"
                            title="Workflow pending in SOIS4">{child.name}</span>
                        )}
                      </li>
                    );
                  })}
                  {branch.children?.length === 0 && <li className="workspace-flyout-unavailable">No submenus yet</li>}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </li>
  );
}
