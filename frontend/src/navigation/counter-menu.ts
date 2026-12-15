import { CircleHelp, ClipboardList, FileText, Inbox, PackagePlus, PanelsTopLeft, Settings } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { counterRoutes } from './counter-navigation';
import type { CounterPage } from './counter-navigation';

export type NavigationItem = {
  id: string;
  name: string;
  Icon?: LucideIcon;
  target?: { href: string; page: CounterPage };
  children?: readonly NavigationItem[];
  initiallyOpen?: boolean;
};

export function containsPage(item: NavigationItem, page: CounterPage): boolean {
  return item.target?.page === page || (item.children?.some((child) => containsPage(child, page)) ?? false);
}

function pending(entries: Record<string, string>): NavigationItem[] {
  return Object.entries(entries).map(([id, name]) => ({ id, name }));
}

export const transactionLabel = 'Transaction';
export const incomingLabel = 'Incoming Process';

// SOIS3's standard CounterMenu. The outlet menu is a separate variant.
export const counterMenu: NavigationItem = {
  id: 'counter',
  name: 'Counter',
  Icon: PanelsTopLeft,
  initiallyOpen: true,
  children: [
    {
      id: 'transaction', name: transactionLabel, Icon: ClipboardList,
      children: [
        {
          id: 'incoming', name: incomingLabel, Icon: Inbox,
          children: [
            { id: 'new-unit', name: counterRoutes.newUnit.name, Icon: PackagePlus, target: counterRoutes.newUnit },
            ...pending({
              deposit: 'Deposit',
              'clinic-unit': 'Clinic Unit',
              'additional-model': 'Additional Model',
              'site-unit': 'Site Unit',
              'pull-out-from-field': 'Pull-Out from Field',
            }),
            {
              id: 'dealer-stock', name: 'Dealer Stock Unit',
              children: pending({ good: 'Good', defective: 'Defective' }),
            },
            ...pending({
              'dealer-stock-myp-rma': 'Dealer Stock Unit (MYP-RMA)',
              'blistering-units': 'Blistering Units',
            }),
          ],
        },
        ...pending({
          information: 'Information Process',
          'outbound-call': 'For Outbound Call',
          'rpu-call-list': "Call List for RPU's",
          'parts-sales': 'Parts Sales Request',
          'unit-replacement': 'Trade In/Unit Replacement',
          'aircon-sales': 'Aircon Sales',
          'gma-sales': 'GMA Sales',
          'abs-sales': 'ABS Sales',
          'abs-antenna': 'ABS Outdoor Antenna Replacement',
          'g-sat-sales': 'G-Sat Sales Request',
          'media-transfer': 'Media Transfer',
          'pinoy-content': 'Pinoy Content Installation',
          'release-part-sales': 'Release Part Sales (BA)',
          'clear-for-release': 'Clear For Release',
          'counter-reject': 'Counter Reject',
        }),
        {
          id: 'counter-checkup', name: 'Counter Check-Up',
          children: pending({
            'handycam-trade-in': 'Handycam Trade-In',
            'minor-adjustment': 'Minor Adjustment',
            'abs-cbn-unit': 'ABS-CBN Unit',
            'myp-dongle': 'MYP Dongle',
            'abs-dongle': 'ABS Dongle',
            jbl: 'JBL',
            others: 'Others',
          }),
        },
        ...pending({
          'sparkling-warranty': 'Sparkling Service Warranty (+) Plus',
          'defective-parts-turnover': 'Defective Parts Turnover',
        }),
        {
          id: 'myp-zero-downtime', name: 'MYP Zero Downtime',
          children: pending({ request: 'Request', deposit: 'Deposit', return: 'Return' }),
        },
      ],
    },
    {
      id: 'inquiry', name: 'Inquiry', Icon: CircleHelp,
      children: pending({ parts: 'Parts Inquiry', accessories: 'Accessories Inquiry' }),
    },
    {
      id: 'reports', name: 'Reports', Icon: FileText,
      children: [
        {
          id: 'reprint', name: 'Re-Print Documents',
          children: [
            ...pending({ 'claim-slip': 'Claim Slip' }),
            {
              id: 'billing-advice', name: 'Billing Advice',
              children: pending({ deposit: 'Deposit', 'for-release': 'For Release', 'aircon-sales': 'Aircon Unit Sales' }),
            },
            ...pending({
              'gate-pass': 'Gate Pass',
              'deposit-slip': 'Deposit Acknowledgement Slip',
              'counter-checkup-abs': 'Counter Check Up (ABS)',
              'gate-pass-lo': 'GatePass LO',
            }),
          ],
        },
        { id: 'disclaimer', name: 'Disclaimer', children: pending({ xperia: 'Xperia' }) },
        {
          id: 'video-transfer', name: 'Video Transfer',
          children: pending({ 'terms-printout': 'Terms And Condition PrintOut' }),
        },
      ],
    },
    {
      id: 'utility', name: 'Utility', Icon: Settings,
      children: [
        ...pending({ 'send-text': 'Send text message' }),
        {
          id: 'accessory-inquiry', name: 'Accessory Inquiry',
          children: pending({ 'new-inquiry': 'New Inquiry', 'current-inquiry': 'Current Inquiry' }),
        },
        ...pending({
          'abs-incident': 'Incident Report (ABS)',
          'abs-serial': 'ABS Serial Number',
          'incoming-rma': 'Upload Incoming RMA UNIT',
        }),
      ],
    },
  ],
};
