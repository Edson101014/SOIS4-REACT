import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Brand } from '../../../api/auth';
import { CounterError, findWarranty } from '../../../api/counter';
import type { FieldErrors, WarrantyDetails, WarrantyLookup } from '../../../api/counter';
import { warrantyFields } from './warranty-fields';
import type { WarrantyField } from './warranty-fields';

type Props = {
  brand: Brand;
  modelNo: string;
  serialNo: string;
  dateIn: string;
  initial: WarrantyDetails | null;
  dealer: { code: string; name: string };
  initialErrors: FieldErrors;
  onSave: (values: WarrantyDetails) => void;
  onDiscard: () => void;
  onSessionExpired: () => void;
};

function nextYear(date: string) {
  const end = new Date(date);
  const month = end.getUTCMonth();
  end.setUTCFullYear(end.getUTCFullYear() + 1);
  if (end.getUTCMonth() !== month) end.setUTCDate(0);
  return end.toISOString().slice(0, 10);
}

export function WarrantyDialog({ brand, modelNo, serialNo, dateIn, initial, dealer, initialErrors, onSave, onDiscard, onSessionExpired }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [draft, setDraft] = useState<WarrantyDetails>(() => initial ?? {
    stockUnit: false, productionDate: '', purchaseDate: '', warrantyEnd: '', receiptNo: '',
    warrantyType: '', warrantyKind: '', warrantyControlNo: '', warrantyDealerCode: dealer.code,
    warrantyDealer: dealer.name, warrantyDistributor: '',
  });
  const [errors, setErrors] = useState(initialErrors);
  const canLookUp = Boolean(modelNo.trim() && serialNo.trim());
  const [loading, setLoading] = useState(canLookUp);
  const [lookup, setLookup] = useState<WarrantyLookup>();
  const [lookupMessage, setLookupMessage] = useState('');
  const [distributorFilter, setDistributorFilter] = useState('');
  const isJbl = modelNo.trim().toUpperCase().startsWith('JBL');

  useEffect(() => {
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      heading.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!canLookUp) return;
    const request = new AbortController();
    findWarranty(modelNo, serialNo, request.signal).then((result) => {
      if (request.signal.aborted) return;
      if (result.brand !== brand) {
        setLookupMessage('The selected brand changed. Reopen Warranty after choosing your brand.');
        return;
      }
      setLookup(result);
      if (!initial && result.saved) {
        setDraft(result.saved);
        setLookupMessage('Prefilled from the latest SOIS4 incoming report.');
      }
    }).catch((error: unknown) => {
      if (request.signal.aborted) return;
      if (error instanceof CounterError && error.status === 401) onSessionExpired();
      else if (!(error instanceof CounterError && error.status === 422)) {
        setLookupMessage('Warranty lookup unavailable. You can enter the details manually.');
      }
    }).finally(() => {
      if (!request.signal.aborted) setLoading(false);
    });
    return () => request.abort();
  }, [brand, canLookUp, initial, modelNo, serialNo, onSessionExpired]);

  const values = draft.stockUnit ? { ...draft, purchaseDate: dateIn, warrantyEnd: nextYear(dateIn) } : draft;
  const warrantyType = draft.warrantyType.trim().toUpperCase();
  const needsControl = warrantyType.startsWith('INTER') && !warrantyType.includes('MEE');
  const dealers = lookup?.dealers.filter(({ distributor }) => !distributorFilter || distributor === distributorFilter) ?? [];

  function discard() {
    dialog.current?.close();
    onDiscard();
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    const nextErrors: FieldErrors = {};
    if (values.purchaseDate > dateIn) nextErrors.purchaseDate = 'Purchase date cannot be after the intake date.';
    if (values.warrantyEnd < values.purchaseDate) nextErrors.warrantyEnd = 'Warranty end date cannot be before the purchase date.';
    const firstError = Object.keys(nextErrors)[0];
    if (firstError) {
      setErrors(nextErrors);
      const field = event.currentTarget.elements.namedItem(firstError);
      if (field instanceof HTMLInputElement) field.focus();
      return;
    }
    dialog.current?.close();
    onSave(values);
  }

  function update(name: WarrantyField, value: string) {
    const matchedDealer = name === 'warrantyDealerCode'
      ? dealers.find(({ code }) => code.toUpperCase() === value.trim().toUpperCase())
      : undefined;
    setDraft((previous) => ({
      ...previous, [name]: value,
      ...(matchedDealer && { warrantyDealer: matchedDealer.name, warrantyDistributor: matchedDealer.distributor }),
    }));
    setErrors((previous) => ({ ...previous, [name]: '' }));
  }

  function field(name: WarrantyField, options: { required?: boolean; list?: string; readOnly?: boolean } = {}) {
    const { label, ...attributes } = warrantyFields[name];
    const id = 'warranty-' + name;
    return (
      <div className="field">
        <label htmlFor={id}>{label}</label>
        <input id={id} name={name} value={values[name]} {...attributes} {...options}
          max={name === 'purchaseDate' ? dateIn : undefined}
          aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? id + '-error' : undefined}
          onChange={(event) => update(name, event.target.value)} />
        {errors[name] && <p className="field-error" id={id + '-error'}>{errors[name]}</p>}
      </div>
    );
  }

  return (
    <dialog className="warranty-dialog" ref={dialog} aria-labelledby="warranty-heading"
      onCancel={(event) => { event.preventDefault(); discard(); }}>
      <form className="warranty-form" onSubmit={save}>
        <header className="warranty-heading">
          <h2 ref={heading} id="warranty-heading" tabIndex={-1}>Warranty details</h2>
          {modelNo && <p>{[modelNo.trim().toUpperCase(), serialNo.trim().toUpperCase()].filter(Boolean).join(' · ')}</p>}
        </header>
        <div className="warranty-body">
          {(loading || lookupMessage) && <p className="warranty-status" role="status">{loading ? 'Looking up warranty…' : lookupMessage}</p>}
          <fieldset className="warranty-fields" disabled={loading} aria-label="Warranty details">
            <label className="intake-check">
              <input type="checkbox" name="stockUnit" checked={draft.stockUnit}
                onChange={(event) => {
                  const stockUnit = event.target.checked;
                  setDraft((previous) => ({ ...previous, stockUnit }));
                  setErrors((previous) => ({ ...previous, purchaseDate: '', warrantyEnd: '', receiptNo: '' }));
                }} />
              Stock Unit
            </label>
            <div className="warranty-grid">
              {field('productionDate')}
              {field('purchaseDate', { required: !draft.stockUnit, readOnly: draft.stockUnit })}
              {field('warrantyEnd', { required: !draft.stockUnit, readOnly: draft.stockUnit })}
              {field('receiptNo', { required: !draft.stockUnit })}
            </div>
            <div className="warranty-grid">
              {field('warrantyType', { required: true, list: lookup?.types.length ? 'warranty-type-options' : undefined })}
              {field('warrantyKind', { list: lookup?.kinds.length ? 'warranty-kind-options' : undefined })}
            </div>
            <div className="warranty-grid">
              {field('warrantyControlNo', { required: needsControl })}
              {isJbl && Boolean(lookup?.distributors.length && lookup.dealers.length) && (
                <div className="field">
                  <label htmlFor="warranty-distributor-filter">Distributor filter</label>
                  <select id="warranty-distributor-filter" value={distributorFilter}
                    onChange={(event) => setDistributorFilter(event.target.value)}>
                    <option value="">All distributors</option>
                    {lookup?.distributors.map((name) => <option key={name}>{name}</option>)}
                  </select>
                </div>
              )}
            </div>
            <div className="warranty-grid">
              {field('warrantyDealerCode', { list: dealers.length ? 'warranty-dealer-options' : undefined })}
              {field('warrantyDealer', { required: true })}
            </div>
            {field('warrantyDistributor', { list: lookup?.distributors.length ? 'warranty-distributor-options' : undefined })}
            <datalist id="warranty-type-options">{lookup?.types.map((type) => <option key={type} value={type} />)}</datalist>
            <datalist id="warranty-kind-options">{lookup?.kinds.map((kind) => <option key={kind} value={kind} />)}</datalist>
            <datalist id="warranty-dealer-options">{dealers.map(({ code, name }) => <option key={code} value={code} label={name} />)}</datalist>
            <datalist id="warranty-distributor-options">{lookup?.distributors.map((name) => <option key={name} value={name} />)}</datalist>
          </fieldset>
        </div>
        <footer className="warranty-actions">
          <button type="button" className="secondary-button" onClick={discard}>Discard</button>
          <button type="submit" className="primary-button intake-primary" disabled={loading}>Save</button>
        </footer>
      </form>
    </dialog>
  );
}
