import type { Brand } from './auth';

export type FieldErrors = Record<string, string>;
export type IncomingReport = {
  reportNo: string;
  brand: Brand;
  modelNo: string;
  serialNo: string;
  warrantyCode: 'CH' | 'UW';
  status: string;
  location: string;
  receivedAt: string;
};

export type IntakeDay = { date: string; chargeable: number; underWarranty: number };
type IntakeAnalytics = { brand: Brand; days: IntakeDay[] };

export type CatalogModel = { modelNo: string; category: string };
export type ModelSearch = { models: CatalogModel[]; hasMore: boolean };

type AdditionalUnit = { modelNo: string; serialNo: string };
export type IntakeItem = { code: string; description: string };
export const blankIntakeItem: IntakeItem = { code: '', description: '' };

export type WarrantyDetails = {
  stockUnit: boolean;
  productionDate: string;
  purchaseDate: string;
  warrantyEnd: string;
  receiptNo: string;
  warrantyType: string;
  warrantyKind: string;
  warrantyControlNo: string;
  warrantyDealerCode: string;
  warrantyDealer: string;
  warrantyDistributor: string;
};

export type WarrantyLookup = {
  brand: Brand;
  saved: WarrantyDetails | null;
  types: string[];
  kinds: string[];
  distributors: string[];
  dealers: { code: string; name: string; distributor: string }[];
};

export class CounterError extends Error {
  constructor(message: string, readonly status: number, readonly fields: FieldErrors = {}) {
    super(message);
  }
}

async function counterRequest<T extends object>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch('/api/counter' + path, {
    cache: 'no-store',
    signal: AbortSignal.timeout(12_000),
    ...options,
  });
  const body: (T & { error?: string; fields?: FieldErrors }) | null = await response.json().catch(() => null);

  if (!response.ok || !body) {
    throw new CounterError(
      response.status < 500 && body?.error ? body.error : 'Counter is temporarily unavailable. Try again.',
      response.status,
      body?.fields,
    );
  }
  return body;
}

export function checkUnit(modelNo: string, serialNo: string) {
  const query = new URLSearchParams({ modelNo, serialNo });
  return counterRequest<{ category: string | null }>('/unit?' + query);
}

export function searchModels(prefix: string, signal: AbortSignal) {
  return counterRequest<ModelSearch>('/models?' + new URLSearchParams({ prefix }), {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8_000)]),
  });
}

export function getIntakeAnalytics(signal: AbortSignal) {
  return counterRequest<IntakeAnalytics>('/analytics', {
    signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
  });
}

export function findWarranty(modelNo: string, serialNo: string, signal: AbortSignal) {
  const query = new URLSearchParams({ modelNo, serialNo });
  return counterRequest<WarrantyLookup>('/warranty?' + query, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8_000)]),
  });
}

export async function saveIncoming(
  values: Record<string, FormDataEntryValue>,
  serialNo: string,
  additionalUnits: AdditionalUnit[],
  submissionKey: string,
  extras: { complaintItems: IntakeItem[]; accessoryItems: IntakeItem[]; warranty: WarrantyDetails | null },
) {
  const { report } = await counterRequest<{ report: IncomingReport }>('/incoming', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...values, ...extras.warranty, serialNo, additionalUnits, submissionKey,
      complaintItems: extras.complaintItems, accessoryItems: extras.accessoryItems,
    }),
  });
  return report;
}
