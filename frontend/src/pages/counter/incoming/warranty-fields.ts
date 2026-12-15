import type { WarrantyDetails } from '../../../api/counter';

export type WarrantyField = Exclude<keyof WarrantyDetails, 'stockUnit'>;

export const warrantyFields = {
  productionDate: { label: 'Production date', type: 'date' },
  purchaseDate: { label: 'Purchase date', type: 'date' },
  warrantyEnd: { label: 'Warranty end', type: 'date' },
  receiptNo: { label: 'O.R. no.', maxLength: 64 },
  warrantyType: { label: 'Warranty type', maxLength: 80 },
  warrantyKind: { label: 'Kind of warranty', maxLength: 120 },
  warrantyControlNo: { label: 'Control no.', maxLength: 64 },
  warrantyDealerCode: { label: 'Dealer code', maxLength: 40 },
  warrantyDealer: { label: 'Dealer name', maxLength: 120 },
  warrantyDistributor: { label: 'Distributor', maxLength: 120 },
} satisfies Record<WarrantyField, { label: string; type?: string; maxLength?: number }>;

export function isWarrantyField(name: string) {
  return Object.hasOwn(warrantyFields, name);
}
