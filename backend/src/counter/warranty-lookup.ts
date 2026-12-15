import type { RowDataPacket } from 'mysql2';
import type { Brand } from '../auth/session.ts';
import { db } from '../db/pool.ts';
import { asObject } from './validation.ts';

interface WarrantyRow extends RowDataPacket { details: string | Record<string, unknown> }

function fromDetails(value: WarrantyRow['details']) {
  const details = asObject(typeof value === 'string' ? JSON.parse(value) : value);
  const text = (key: string) => typeof details[key] === 'string' ? details[key] : '';
  return {
    stockUnit: details.stockUnit === true,
    productionDate: text('productionDate'),
    purchaseDate: text('purchaseDate'),
    warrantyEnd: text('warrantyEnd'),
    receiptNo: text('receiptNo'),
    warrantyType: text('warrantyType'),
    warrantyKind: text('warrantyKind'),
    warrantyControlNo: text('warrantyControlNo'),
    warrantyDealerCode: text('warrantyDealerCode'),
    warrantyDealer: text('warrantyDealer'),
    warrantyDistributor: text('warrantyDistributor'),
  };
}

export async function readWarrantyLookup(brand: Brand, modelNo: string, serialNo: string) {
  const base = "SELECT details FROM incoming_units WHERE brand = ? AND warranty_code = 'UW'";
  const [[matching], [recent]] = await Promise.all([
    db.execute<WarrantyRow[]>(base + ' AND model_no = ? AND serial_no = ? ORDER BY id DESC LIMIT 1', [brand, modelNo, serialNo]),
    db.execute<WarrantyRow[]>(base + ' ORDER BY id DESC LIMIT 100', [brand]),
  ]);
  const saved = matching[0] ? fromDetails(matching[0].details) : null;
  const warranties = recent.map(({ details }) => fromDetails(details));
  if (saved) warranties.unshift(saved);

  const dealers = new Map<string, { code: string; name: string; distributor: string }>();
  for (const { warrantyDealerCode: code, warrantyDealer: name, warrantyDistributor: distributor } of warranties) {
    if (code && name && !dealers.has(code.toUpperCase())) dealers.set(code.toUpperCase(), { code, name, distributor });
  }
  const choices = (values: string[]) => [...new Set(values.filter(Boolean))].sort();
  return {
    brand,
    saved,
    dealers: [...dealers.values()],
    types: choices(warranties.map((warranty) => warranty.warrantyType)),
    kinds: choices(warranties.map((warranty) => warranty.warrantyKind)),
    distributors: choices(warranties.map((warranty) => warranty.warrantyDistributor)),
  };
}
