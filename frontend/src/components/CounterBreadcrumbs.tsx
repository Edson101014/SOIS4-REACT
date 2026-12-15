import { ChevronRight } from 'lucide-react';
import { counterMenu, incomingLabel, transactionLabel } from '../navigation/counter-menu';
import { counterRoutes, dashboardHref } from '../navigation/counter-navigation';

export function CounterBreadcrumbs() {
  return (
    <nav className="counter-breadcrumbs" aria-label="Breadcrumb">
      <ol>
        <li><a href={dashboardHref}>Dashboard</a></li>
        <li><ChevronRight size={15} aria-hidden="true" /><span>{counterMenu.name}</span></li>
        <li><ChevronRight size={15} aria-hidden="true" /><span>{transactionLabel}</span></li>
        <li><ChevronRight size={15} aria-hidden="true" /><span>{incomingLabel}</span></li>
        <li><ChevronRight size={15} aria-hidden="true" /><span aria-current="page">{counterRoutes.newUnit.name}</span></li>
      </ol>
    </nav>
  );
}
