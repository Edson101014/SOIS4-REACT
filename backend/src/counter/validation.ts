import type { Brand } from '../auth/session.ts';

export type FieldErrors = Record<string, string>;

const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const unitCode = /^[A-Z0-9][A-Z0-9 ._/-]{0,63}$/;
const optionalTextFields = {
  color: 80, middleInitial: 20, employeeAttention: 100, street: 180, barangay: 100,
  postalCode: 20, telephone: 40, mobile: 30, customerEmail: 254,
  dealerCode: 40, dealerName: 120, noMobileReason: 240,
  holderFirstName: 100, holderLastName: 100, holderMiddleInitial: 20, holderRegistration: 64, notes: 1500,
};

export function asObject(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function readUnitCode(value: unknown) {
  return typeof value === 'string' ? value.trim().toUpperCase() : '';
}

export function isUnitCode(value: string) {
  return unitCode.test(value);
}

function isDate(value: string) {
  const date = new Date(value + 'T00:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(date.valueOf()) &&
    date.toISOString().startsWith(value + 'T');
}

export function validateIdentity(brand: Brand, modelNo: string, serialNo: string) {
  const errors: FieldErrors = {};
  if (!isUnitCode(modelNo)) errors.modelNo = 'Enter a model number of up to 64 letters, digits, or standard separators.';
  if (!isUnitCode(serialNo)) errors.serialNo = 'Enter a serial number of up to 64 letters, digits, or standard separators.';

  if (serialNo !== 'SYSGEN' && !errors.serialNo) {
    if (modelNo.startsWith('ABS')) {
      if (serialNo === 'VI' || serialNo.length > 18) errors.serialNo = 'Enter the complete ABS serial number, up to 18 characters.';
    } else if (modelNo.startsWith('GMA') && serialNo.length !== 16) {
      errors.serialNo = 'GMA models require a 16-character serial number.';
    } else if ((brand === 'JBL' || modelNo.startsWith('JBL')) && serialNo.length !== 15) {
      errors.serialNo = 'JBL units require a 15-character serial number.';
    }
  }
  return errors;
}

function readList(value: unknown, key: string, errors: FieldErrors) {
  if (value === undefined) return [];
  if (typeof value !== 'string') {
    errors[key] = 'Enter one item per line.';
    return [];
  }

  const items = value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (items.length > 20 || items.some((item) => item.length > 180)) {
    errors[key] = 'Enter up to 20 items, with up to 180 characters per item.';
  } else if (new Set(items.map((item) => item.toUpperCase())).size !== items.length) {
    errors[key] = 'Remove duplicate entries.';
  }
  return items;
}

function readServiceItems(value: unknown, legacy: unknown, key: string, errors: FieldErrors) {
  if (value === undefined) return readList(legacy, key, errors).map((description) => ({ code: '', description }));
  if (!Array.isArray(value) || value.length > 20) {
    errors[key] = 'Enter up to 20 items.';
    return [];
  }

  const items = value.map((value) => {
    const { code, description } = asObject(value);
    if (typeof code !== 'string' || typeof description !== 'string') {
      errors[key] = 'Enter a description and, if available, a code for each item.';
      return { code: '', description: '' };
    }
    return { code: code.trim().toUpperCase(), description: description.trim() };
  }).filter((item) => item.code || item.description);

  if (items.some(({ code, description }) => !description || description.length > 180 || code.length > 24)) {
    errors[key] = 'Enter a description of up to 180 characters and an optional code of up to 24 characters.';
  } else if (new Set(items.map(({ code, description }) =>
    code ? 'code:' + code : 'description:' + description.toUpperCase())).size !== items.length) {
    errors[key] = 'Remove duplicate codes or descriptions.';
  }
  return items;
}

function readAdditionalUnits(value: unknown, errors: FieldErrors) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 12) {
    errors.additionalUnits = 'Enter no more than 12 additional units.';
    return [];
  }

  const units = value.map((unit) => {
    const row = asObject(unit);
    return { modelNo: readUnitCode(row.modelNo), serialNo: readUnitCode(row.serialNo) };
  }).filter((unit) => unit.modelNo || unit.serialNo);

  if (units.some((unit) => !unitCode.test(unit.modelNo) || !unitCode.test(unit.serialNo))) {
    errors.additionalUnits = 'Enter both a valid model and serial number for each additional unit.';
  } else if (new Set(units.map((unit) => unit.modelNo)).size !== units.length) {
    errors.additionalUnits = 'Remove duplicate additional models.';
  }
  return units;
}

export function validateIncoming(brand: Brand, input: unknown) {
  const raw = asObject(input);
  const modelNo = readUnitCode(raw.modelNo);
  const serialNo = readUnitCode(raw.serialNo);
  const errors = validateIdentity(brand, modelNo, serialNo);

  function text(name: string, limit: number, required = false) {
    const value = raw[name];
    const result = typeof value === 'string' ? value.trim() : '';
    if (required && !result) errors[name] = 'This field is required.';
    if ((value !== undefined && typeof value !== 'string') || result.length > limit) {
      errors[name] = 'Enter no more than ' + limit + ' characters.';
    }
    return result;
  }

  const submissionKey = text('submissionKey', 36, true);
  if (!uuidV4.test(submissionKey)) errors.submissionKey = 'Reload the form and try again.';

  const category = text('category', 80);
  const warrantyCode = text('warrantyCode', 2, true);
  if (warrantyCode !== 'CH' && warrantyCode !== 'UW') errors.warrantyCode = 'Select a warranty code.';
  if (serialNo === 'SYSGEN' && warrantyCode !== 'CH') errors.warrantyCode = 'A generated serial uses the CH warranty code.';
  if (modelNo.startsWith('SXP') && warrantyCode === 'UW' && serialNo !== 'SYSGEN' && serialNo.length !== 15) {
    errors.serialNo = 'An SXP model under warranty requires a 15-character serial number.';
  }

  const ownerType = text('ownerType', 16, true);
  if (!['Individual', 'Dealer', 'Corporate'].includes(ownerType)) errors.ownerType = 'Select an owner type.';
  const firstName = text('firstName', 100, true);
  const lastName = text('lastName', 100, true);
  const city = text('city', 100, true);
  const province = text('province', 100, true);
  const extra = Object.fromEntries(Object.entries(optionalTextFields).map(([key, max]) => [key, text(key, max)]));
  const returnCode = text('returnCode', 24).toUpperCase();
  const underWarranty = warrantyCode === 'UW';
  const stockUnit = underWarranty && raw.stockUnit === true;
  const warrantyText = (name: string, limit: number) => underWarranty ? text(name, limit) : '';
  const warranty = {
    stockUnit,
    productionDate: warrantyText('productionDate', 10),
    purchaseDate: stockUnit ? '' : warrantyText('purchaseDate', 10),
    warrantyEnd: stockUnit ? '' : warrantyText('warrantyEnd', 10),
    receiptNo: warrantyText('receiptNo', 64),
    warrantyType: warrantyText('warrantyType', 80),
    warrantyKind: warrantyText('warrantyKind', 120),
    warrantyControlNo: warrantyText('warrantyControlNo', 64),
    warrantyDealerCode: warrantyText('warrantyDealerCode', 40),
    warrantyDealer: warrantyText('warrantyDealer', 120),
    warrantyDistributor: warrantyText('warrantyDistributor', 120),
  };
  const costLimit = text('costLimit', 12);
  if (costLimit && !/^\d{1,9}(?:\.\d{1,2})?$/.test(costLimit)) {
    errors.costLimit = 'Enter a cost limit of zero or more, with up to two decimal places.';
  }

  const wrrf = ownerType === 'Dealer' && modelNo.startsWith('MYP') && raw.wrrf === 'true';
  const wrrfReference = wrrf ? text('wrrfReference', 64, true).toUpperCase() : '';
  const wrrfApprovedOn = wrrf ? text('wrrfApprovedOn', 10) : '';
  if (wrrf && !isDate(wrrfApprovedOn)) errors.wrrfApprovedOn = 'Enter a valid approval date.';

  if (brand === 'JBL' && !extra.color) errors.color = 'Enter the unit color.';
  if (ownerType !== 'Individual' && !extra.dealerName) errors.dealerName = 'Enter the dealer or company name.';
  if (extra.mobile) {
    if (!/^\d{11}$/.test(extra.mobile)) errors.mobile = 'Enter an 11-digit mobile number without spaces.';
  } else if (!extra.noMobileReason) {
    if (raw.noMobile === 'true') errors.noMobileReason = 'Enter the reason no mobile number is available.';
    else errors.mobile = 'Enter a mobile number or select No mobile number available.';
  }
  if (extra.customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(extra.customerEmail)) {
    errors.customerEmail = 'Enter a valid customer email address.';
  }

  if (modelNo.startsWith('ABS')) {
    for (const name of ['holderFirstName', 'holderLastName']) {
      if (!extra[name]) errors[name] = 'This field is required for ABS units.';
    }
  }
  if (underWarranty) {
    const today = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
    for (const name of ['warrantyDealer', 'warrantyType'] as const) {
      if (!warranty[name]) errors[name] = 'This field is required for units under warranty.';
    }
    if (warranty.productionDate && !isDate(warranty.productionDate)) errors.productionDate = 'Enter a valid production date.';
    if (stockUnit) {
      const end = new Date(today);
      const month = end.getUTCMonth();
      end.setUTCFullYear(end.getUTCFullYear() + 1);
      if (end.getUTCMonth() !== month) end.setUTCDate(0);
      warranty.purchaseDate = today;
      warranty.warrantyEnd = end.toISOString().slice(0, 10);
    } else {
      if (!warranty.receiptNo) errors.receiptNo = 'Enter the official receipt number.';
      if (!isDate(warranty.purchaseDate)) errors.purchaseDate = 'Enter a valid purchase date.';
      else if (warranty.purchaseDate > today) errors.purchaseDate = 'Purchase date cannot be after the intake date.';
      if (!isDate(warranty.warrantyEnd)) errors.warrantyEnd = 'Enter a valid warranty end date.';
      else if (!errors.purchaseDate && warranty.warrantyEnd < warranty.purchaseDate) {
        errors.warrantyEnd = 'Warranty end date cannot be before the purchase date.';
      }
    }
    const type = warranty.warrantyType.toUpperCase();
    if (type.startsWith('INTER') && !type.includes('MEE') && !warranty.warrantyControlNo) {
      errors.warrantyControlNo = 'Enter the control number for this international warranty.';
    }
  }

  const complaintItems = readServiceItems(raw.complaintItems, raw.complaints, 'complaints', errors);
  if (!complaintItems.length && !errors.complaints) errors.complaints = 'Enter at least one complaint.';
  const accessoryItems = readServiceItems(raw.accessoryItems, raw.accessories, 'accessories', errors);
  const additionalUnits = readAdditionalUnits(raw.additionalUnits, errors);

  return {
    errors,
    submissionKey, modelNo, serialNo, warrantyCode,
    details: {
      category, ownerType, firstName, lastName, city, province, ...extra, ...warranty, returnCode,
      costLimit: Number(costLimit || '0').toFixed(2),
      wrrf, wrrfReference, wrrfApprovedOn,
      complaints: complaintItems.map(({ description }) => description),
      accessories: accessoryItems.map(({ description }) => description),
      complaintItems, accessoryItems, additionalUnits,
    },
  };
}
