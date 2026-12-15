import { useEffect, useRef, useState } from 'react';
import type { FormEvent, InputHTMLAttributes, KeyboardEvent, ReactNode } from 'react';
import { Check, CircleAlert, Package, Plus, Printer, Search, Trash2, UserRound } from 'lucide-react';
import type { Brand } from '../../../api/auth';
import { blankIntakeItem, checkUnit, CounterError, saveIncoming } from '../../../api/counter';
import type { CatalogModel, FieldErrors, IncomingReport, IntakeItem, WarrantyDetails } from '../../../api/counter';
import { dashboardHref } from '../../../navigation/counter-navigation';
import { ModelPicker } from './ModelPicker';
import { ServiceItemEditor } from './ServiceItemEditor';
import { WarrantyDialog } from './WarrantyDialog';
import { isWarrantyField } from './warranty-fields';

const labels: Record<string, string> = {
  modelNo: 'Model number', serialNo: 'Serial number', category: 'Category', color: 'Unit color', returnCode: 'Return code',
  warrantyCode: 'Warranty code', ownerType: 'Owner type', firstName: 'First name', lastName: 'Last name',
  middleInitial: 'Middle initial', city: 'Town or city', province: 'Province or NCR', mobile: 'Mobile',
  noMobileReason: 'Reason for no mobile', telephone: 'Telephone', customerEmail: 'Email',
  dealerCode: 'Dealer code', dealerName: 'Dealer or company', employeeAttention: 'Attention',
  street: 'Street address', barangay: 'Barangay', postalCode: 'ZIP code',
  holderFirstName: 'Holder first name', holderLastName: 'Holder last name',
  holderMiddleInitial: 'Middle initial', holderRegistration: 'Registration no.',
  costLimit: 'Cost limit', wrrfReference: 'Reference no.', wrrfApprovedOn: 'Date approved',
  additionalUnits: 'Additional units', notes: 'Remarks',
};

type FieldProps = {
  name: string;
  errors: FieldErrors;
  children: (attributes: { id: string; name: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode;
};

function Field({ name, errors, children }: FieldProps) {
  const id = 'intake-' + name;
  const error = errors[name];
  return (
    <div className="field">
      <label htmlFor={id}>{labels[name] ?? name}</label>
      {children({ id, name, 'aria-invalid': Boolean(error), 'aria-describedby': error ? id + '-error' : undefined })}
      {error && <p className="field-error" id={id + '-error'}>{error}</p>}
    </div>
  );
}

type TextFieldProps = Omit<FieldProps, 'children'> & InputHTMLAttributes<HTMLInputElement>;

function TextField({ name, errors, ...input }: TextFieldProps) {
  return <Field name={name} errors={errors}>{(attributes) => <input {...attributes} {...input} />}</Field>;
}

function formatReceived(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

function Report({ report, onNewUnit }: { report: IncomingReport; onNewUnit: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);

  return (
    <section className="intake-panel intake-report" aria-labelledby="incoming-report-heading">
      <h2 ref={heading} tabIndex={-1} id="incoming-report-heading">Incoming report saved</h2>
      <dl>
        <div><dt>Service report</dt><dd><strong>{report.reportNo}</strong></dd></div>
        <div><dt>Brand</dt><dd>{report.brand}</dd></div>
        <div><dt>Model number</dt><dd>{report.modelNo}</dd></div>
        <div><dt>Serial number</dt><dd>{report.serialNo}</dd></div>
        <div><dt>Warranty code</dt><dd>{report.warrantyCode}</dd></div>
        <div><dt>Status</dt><dd>Incoming at Counter ({report.status} / {report.location})</dd></div>
        <div><dt>Received</dt><dd>{formatReceived(report.receivedAt)}</dd></div>
      </dl>
      <div className="intake-actions">
        <button type="button" className="secondary-button" onClick={onNewUnit}>Receive another unit</button>
        <button type="button" className="primary-button intake-primary" onClick={() => window.print()}>
          <Printer size={17} aria-hidden="true" /> Print service report
        </button>
      </div>
    </section>
  );
}

type Props = { brand: Brand; onSessionExpired: () => void };

function Entry({ brand, onSessionExpired, onSaved }: Props & { onSaved: (value: IncomingReport) => void }) {
  const [servicePanel, setServicePanel] = useState<'service' | 'additional'>('service');
  const [submissionKey] = useState(() => crypto.randomUUID());
  const [dateIn] = useState(() => new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10));
  const [modelNo, setModelNo] = useState('');
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [serialNo, setSerialNo] = useState('');
  const [category, setCategory] = useState('');
  const [generated, setGenerated] = useState(false);
  const [warranty, setWarranty] = useState('');
  const [warrantyOpen, setWarrantyOpen] = useState(false);
  const [warrantyDraft, setWarrantyDraft] = useState<{ unitKey: string; values: WarrantyDetails }>();
  const [ownerDealer, setOwnerDealer] = useState<{ code: string; name: string } | null>(null);
  const [owner, setOwner] = useState('Individual');
  const [noMobile, setNoMobile] = useState(false);
  const [wrrf, setWrrf] = useState(false);
  const [complaintItems, setComplaintItems] = useState<IntakeItem[]>([blankIntakeItem]);
  const [accessoryItems, setAccessoryItems] = useState<IntakeItem[]>([blankIntakeItem]);
  const [rows, setRows] = useState<string[]>([]);
  const [activeRow, setActiveRow] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState('');
  const [unitStatus, setUnitStatus] = useState('');
  const [pending, setPending] = useState<'check' | 'save' | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const summary = useRef<HTMLDivElement>(null);
  const focusSerialAfterPick = useRef(false);
  const absUnit = modelNo.trim().toUpperCase().startsWith('ABS');
  const mypDealer = owner === 'Dealer' && modelNo.trim().toUpperCase().startsWith('MYP');
  const approvalEditable = mypDealer && wrrf;
  const busy = pending !== null;
  const unitKey = [modelNo.trim().toUpperCase(), serialNo.trim().toUpperCase()].join('\n');
  const savedWarranty = warranty === 'UW' && warrantyDraft?.unitKey === unitKey ? warrantyDraft.values : null;
  const dealer = ownerDealer ?? { code: savedWarranty?.warrantyDealerCode ?? '', name: savedWarranty?.warrantyDealer ?? '' };

  useEffect(() => {
    if (notice) summary.current?.focus();
  }, [notice]);

  useEffect(() => {
    if (modelPickerOpen || !focusSerialAfterPick.current) return;
    focusSerialAfterPick.current = false;
    const serial = form.current?.elements.namedItem('serialNo');
    if (serial instanceof HTMLInputElement) {
      serial.focus();
      serial.setSelectionRange(serial.value.length, serial.value.length);
    }
  }, [modelPickerOpen]);

  function reportError(error: unknown, fallback: string) {
    if (error instanceof CounterError && error.status === 401) {
      onSessionExpired();
      return;
    }

    const fields = error instanceof CounterError ? error.fields : {};
    const invalidFields = Object.keys(fields);
    setErrors(fields);
    if (fields.complaints || fields.accessories) setServicePanel('service');
    else if (fields.additionalUnits) setServicePanel('additional');

    if (warranty === 'UW' && invalidFields.length > 0 && invalidFields.every(isWarrantyField)) {
      setWarrantyOpen(true);
      return;
    }
    setNotice(fields.submissionKey ?? (error instanceof CounterError ? error.message : fallback));
  }

  async function handleCheck() {
    if (busy) return;
    setPending('check');
    setNotice('');
    setErrors({});
    setUnitStatus('');
    try {
      const result = await checkUnit(modelNo, generated ? 'SYSGEN' : serialNo);
      if (result.category) setCategory(result.category);
      setUnitStatus(result.category ? 'Category filled in.' : 'No match. Enter the category.');
    } catch (error) {
      reportError(error, 'Could not check the unit. Try again.');
    } finally {
      setPending(null);
    }
  }

  function handleIdentityKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;

    event.preventDefault();
    if (event.currentTarget.name === 'modelNo') setModelPickerOpen(true);
    else void handleCheck();
  }

  function selectModel(model: CatalogModel) {
    const nextModel = model.modelNo.trim().toUpperCase();
    setModelNo(nextModel);
    setCategory(model.category);
    setGenerated(false);
    setSerialNo(nextModel.startsWith('ABS') ? 'VI' : '');
    setWarranty('');
    setWarrantyDraft(undefined);
    setUnitStatus('');
    setNotice('');
    setErrors({});
    focusSerialAfterPick.current = true;
    setModelPickerOpen(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setPending('save');
    setNotice('');
    setErrors({});

    const data = new FormData(event.currentTarget);
    const additionalUnits = rows.map((row) => ({
      modelNo: String(data.get('additional-model-' + row) ?? ''),
      serialNo: String(data.get('additional-serial-' + row) ?? ''),
    }));
    const values = {
      ...Object.fromEntries(Array.from(data).filter(([key]) => !key.startsWith('additional-'))),
      dealerCode: dealer.code,
      dealerName: dealer.name,
    };

    try {
      const report = await saveIncoming(values, generated ? 'SYSGEN' : serialNo, additionalUnits, submissionKey,
        { complaintItems, accessoryItems, warranty: savedWarranty });
      onSaved(report);
    } catch (error) {
      reportError(error, 'Could not save the incoming report. Try again.');
    } finally {
      setPending(null);
    }
  }

  function addUnit() {
    const row = crypto.randomUUID();
    setRows([...rows, row]);
    setActiveRow(row);
  }

  function removeUnit(row: string) {
    const nextRows = rows.filter((item) => item !== row);
    setRows(nextRows);
    setActiveRow(nextRows[Math.min(rows.indexOf(row), nextRows.length - 1)] ?? '');
  }

  return (
    <>
    <form className="intake-form" ref={form} onSubmit={handleSubmit} noValidate aria-busy={busy}>
      {notice && (
        <div className="notice intake-notice" role="alert" ref={summary} tabIndex={-1}>
          <CircleAlert size={17} aria-hidden="true" /><span>{notice}</span>
        </div>
      )}

      <div className="intake-panels">
        <fieldset className="intake-panel intake-unit-panel" disabled={busy}>
          <legend><span className="intake-section-title"><Package size={15} aria-hidden="true" />Unit information</span></legend>
          <div className="intake-grid intake-unit-identity">
            <Field name="modelNo" errors={errors}>{(attributes) => (
              <div className="intake-model-field">
                <input {...attributes} value={modelNo} maxLength={64} required onKeyDown={handleIdentityKey} onChange={(event) => {
                  setModelNo(event.currentTarget.value);
                  setCategory('');
                  setUnitStatus('');
                }} />
                <button type="button" className="secondary-button" aria-haspopup="dialog" aria-label="Find model"
                  onClick={() => setModelPickerOpen(true)}>
                  <Search size={16} aria-hidden="true" />
                </button>
              </div>
            )}</Field>
            <TextField name="serialNo" errors={errors} disabled={generated} required={!generated}
              value={generated ? 'Assigned on save' : serialNo} maxLength={absUnit ? 18 : 64} onKeyDown={handleIdentityKey}
              onChange={(event) => { setSerialNo(event.currentTarget.value); setUnitStatus(''); }} />
            <div className="field">
              <label htmlFor="intake-date-in">Date in</label>
              <input id="intake-date-in" value={new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeZone: 'UTC' })
                .format(new Date(dateIn))} readOnly />
            </div>
            <Field name="warrantyCode" errors={errors}>{(attributes) => (
              <select {...attributes} required value={warranty} onChange={(event) => setWarranty(event.currentTarget.value)}>
                <option value="">Select code</option>
                <option value="CH">CH · Chargeable</option>
                <option value="UW" disabled={generated}>UW · Under warranty</option>
              </select>
            )}</Field>
            <div className="intake-unit-actions intake-warranty-action">
              <button type="button" className="secondary-button" aria-haspopup="dialog" disabled={warranty !== 'UW'}
                onClick={() => setWarrantyOpen(true)}>Warranty</button>
            </div>
          </div>
          <div className="intake-grid intake-unit-details">
            <div className="intake-grid intake-unit-spec">
              <TextField name="category" errors={errors} value={category} maxLength={80} required
                onChange={(event) => setCategory(event.currentTarget.value)} />
              <TextField name="returnCode" errors={errors} maxLength={24} />
              <TextField name="color" errors={errors} maxLength={80} required={brand === 'JBL'} />
              <TextField name="costLimit" errors={errors} inputMode="decimal" defaultValue="0" maxLength={12} />
              <div className="intake-full intake-unit-actions">
                <label className="intake-check">
                  <input type="checkbox" checked={generated} onChange={(event) => {
                    setGenerated(event.currentTarget.checked);
                    if (event.currentTarget.checked) setWarranty('CH');
                    setUnitStatus('');
                  }} />
                  Generate serial
                </label>
                <button type="button" className="secondary-button" onClick={handleCheck}>
                  {pending === 'check' ? 'Checking…' : 'Check unit'}
                </button>
                {unitStatus && <p className="intake-hint" role="status">{unitStatus}</p>}
              </div>
            </div>
            <div className="intake-unit-notes">
              <Field name="notes" errors={errors}>{(attributes) => <textarea {...attributes} rows={2} maxLength={1500} />}</Field>
              <div className="field intake-warranty-kind">
                <label htmlFor="intake-warranty-kind">Kind of warranty</label>
                <input id="intake-warranty-kind" value={savedWarranty?.warrantyKind ?? ''} placeholder="From Warranty" readOnly />
              </div>
            </div>
          </div>
        </fieldset>

        <fieldset className="intake-panel intake-customer-panel" disabled={busy}>
          <legend><span className="intake-section-title"><UserRound size={15} aria-hidden="true" />Customer information</span></legend>
          <div className="intake-grid intake-customer-name">
            <TextField name="lastName" errors={errors} autoComplete="family-name" maxLength={100} required />
            <TextField name="firstName" errors={errors} autoComplete="given-name" maxLength={100} required />
            <TextField name="middleInitial" errors={errors} maxLength={20} />
          </div>
          <div className="intake-grid intake-address-row">
            <div className="intake-full">
              <TextField name="street" errors={errors} autoComplete="street-address" maxLength={180} />
            </div>
            <TextField name="barangay" errors={errors} maxLength={100} />
            <TextField name="city" errors={errors} autoComplete="address-level2" maxLength={100} required />
            <TextField name="province" errors={errors} autoComplete="address-level1" maxLength={100} required />
            <TextField name="postalCode" errors={errors} autoComplete="postal-code" maxLength={20} />
          </div>
          <div className="intake-grid intake-contact-row">
            <div className="intake-mobile-field">
              {noMobile
                ? <TextField name="noMobileReason" errors={errors} maxLength={240} required />
                : <TextField name="mobile" errors={errors} inputMode="numeric" autoComplete="tel" maxLength={11} type="tel" required />}
              <label className="intake-check">
                <input type="checkbox" name="noMobile" value="true" checked={noMobile} onChange={(event) => setNoMobile(event.currentTarget.checked)} />
                No mobile
              </label>
            </div>
            <TextField name="telephone" errors={errors} type="tel" maxLength={40} />
            <TextField name="customerEmail" errors={errors} type="email" maxLength={254} />
          </div>
          <div className="intake-grid">
            <Field name="ownerType" errors={errors}>{(attributes) => (
              <select {...attributes} required value={owner} onChange={(event) => setOwner(event.currentTarget.value)}>
                <option value="Individual">Individual</option><option value="Dealer">Dealer</option><option value="Corporate">Corporate</option>
              </select>
            )}</Field>
            {owner !== 'Individual' && <>
              <TextField name="dealerCode" errors={errors} maxLength={40} value={dealer.code}
                onChange={(event) => setOwnerDealer({ ...dealer, code: event.target.value })} />
              <TextField name="dealerName" errors={errors} maxLength={120} required value={dealer.name}
                onChange={(event) => setOwnerDealer({ ...dealer, name: event.target.value })} />
            </>}
            <TextField name="employeeAttention" errors={errors} maxLength={100} />
          </div>
          <section className="intake-customer-section" aria-labelledby="intake-holder-heading">
            <div className="intake-customer-section-heading">
              <h3 id="intake-holder-heading">Warranty holder</h3>
            </div>
            <div className="intake-grid intake-holder-grid" key={absUnit ? 'holder-eligible' : 'holder-unavailable'}>
              <TextField name="holderLastName" errors={errors} maxLength={100} disabled={!absUnit} required={absUnit} />
              <TextField name="holderFirstName" errors={errors} maxLength={100} disabled={!absUnit} required={absUnit} />
              <TextField name="holderMiddleInitial" errors={errors} maxLength={20} disabled={!absUnit} />
              <TextField name="holderRegistration" errors={errors} maxLength={64} disabled={!absUnit} />
            </div>
          </section>
          <section className="intake-customer-section" aria-labelledby="intake-approval-heading">
            <div className="intake-customer-section-heading">
              <h3 id="intake-approval-heading">Reference &amp; approval</h3>
              {mypDealer && (
                <label className="intake-check">
                  <input type="checkbox" name="wrrf" value="true" checked={wrrf} onChange={(event) => setWrrf(event.currentTarget.checked)} />
                  Has WRRF
                </label>
              )}
            </div>
            <div className="intake-grid" key={approvalEditable ? 'approval-editable' : 'approval-unavailable'}>
              <TextField name="wrrfReference" errors={errors} maxLength={64} disabled={!approvalEditable} required={approvalEditable} />
              <TextField name="wrrfApprovedOn" errors={errors} type="date" disabled={!approvalEditable} required={approvalEditable} />
            </div>
          </section>
        </fieldset>

        <nav className="intake-bottom-tabs" aria-label="Service report details">
          <button type="button" className="intake-tab" aria-current={servicePanel === 'service' || undefined}
            disabled={busy} onClick={() => setServicePanel('service')}>Complaints / Accessories</button>
          <button type="button" className="intake-tab" aria-current={servicePanel === 'additional' || undefined}
            disabled={busy} onClick={() => setServicePanel('additional')}>Additional models</button>
        </nav>

        <fieldset className="intake-panel" hidden={servicePanel !== 'service'} disabled={busy}>
          <legend className="visually-hidden">Complaints and accessories</legend>
          <div className="intake-grid intake-service-items">
            <ServiceItemEditor kind="complaints" items={complaintItems} error={errors.complaints} onChange={setComplaintItems} />
            <ServiceItemEditor kind="accessories" items={accessoryItems} error={errors.accessories} onChange={setAccessoryItems} />
          </div>
        </fieldset>

        <fieldset className="intake-panel" hidden={servicePanel !== 'additional'} disabled={busy}>
          <legend className="visually-hidden">Additional models</legend>
          <div className="intake-unit-actions intake-unit-selector">
            {rows.length > 0 && (
              <select aria-label="Additional unit" value={activeRow} onChange={(event) => setActiveRow(event.currentTarget.value)}>
                {rows.map((row, index) => <option key={row} value={row}>Unit {index + 1} of {rows.length}</option>)}
              </select>
            )}
            <button type="button" className="secondary-button" disabled={rows.length >= 12} onClick={addUnit}>
              <Plus size={17} aria-hidden="true" /> Add model
            </button>
          </div>
          {errors.additionalUnits && <p className="field-error">{errors.additionalUnits}</p>}
          {rows.map((row, index) => (
            <div className="intake-grid intake-extra-unit" key={row} hidden={row !== activeRow}>
              <div className="field">
                <label htmlFor={'additional-model-' + row}>Model number</label>
                <input id={'additional-model-' + row} name={'additional-model-' + row} maxLength={64} />
              </div>
              <div className="field">
                <label htmlFor={'additional-serial-' + row}>Serial number</label>
                <input id={'additional-serial-' + row} name={'additional-serial-' + row} maxLength={64} />
              </div>
              <button type="button" className="secondary-button intake-detail-link" aria-label={'Remove additional unit ' + (index + 1)}
                onClick={() => removeUnit(row)}>
                <Trash2 size={17} aria-hidden="true" /> Remove
              </button>
            </div>
          ))}
        </fieldset>
      </div>

      <div className="intake-actions">
        <a className="secondary-button" href={dashboardHref}>Discard</a>
        <button className="primary-button intake-primary" disabled={busy} type="submit">
          <Check size={16} aria-hidden="true" />
          {pending === 'save' ? 'Saving…' : 'Save report'}
        </button>
      </div>
    </form>
    {modelPickerOpen && (
      <ModelPicker initialModel={modelNo} onSelect={selectModel} onCancel={() => setModelPickerOpen(false)}
        onSessionExpired={onSessionExpired} />
    )}
    {warrantyOpen && (
      <WarrantyDialog brand={brand} modelNo={modelNo} serialNo={serialNo} dateIn={dateIn} initial={savedWarranty}
        dealer={dealer} initialErrors={errors} onSessionExpired={onSessionExpired}
        onDiscard={() => setWarrantyOpen(false)}
        onSave={(values) => {
          setWarrantyDraft({ unitKey, values });
          setOwnerDealer(null);
          setErrors((previous) => Object.fromEntries(Object.entries(previous).filter(([name]) => !isWarrantyField(name))));
          setWarrantyOpen(false);
        }} />
    )}
    </>
  );
}

export function NewUnitPage(props: Props) {
  const [report, setReport] = useState<IncomingReport>();
  return report
    ? <Report report={report} onNewUnit={() => setReport(undefined)} />
    : <Entry {...props} onSaved={setReport} />;
}
