import { useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { blankIntakeItem } from '../../../api/counter';
import type { IntakeItem } from '../../../api/counter';

type Props = {
  kind: 'complaints' | 'accessories';
  items: IntakeItem[];
  error?: string;
  onChange: (items: IntakeItem[]) => void;
};

export function ServiceItemEditor({ kind, items, error, onChange }: Props) {
  const [active, setActive] = useState(0);
  const codeInput = useRef<HTMLInputElement>(null);
  const descriptionInput = useRef<HTMLInputElement>(null);
  const item = items[active] ?? blankIntakeItem;
  const title = kind === 'complaints' ? 'Complaints' : 'Accessories';
  const singular = kind === 'complaints' ? 'complaint' : 'accessory';
  const id = 'intake-' + kind;

  function update(key: keyof IntakeItem, value: string) {
    onChange(items.map((item, index) => index === active ? { ...item, [key]: value } : item));
  }

  function add() {
    onChange([...items, blankIntakeItem]);
    setActive(items.length);
    requestAnimationFrame(() => codeInput.current?.focus());
  }

  function remove() {
    const remaining = items.filter((_, index) => index !== active);
    onChange(remaining);
    setActive(Math.min(active, remaining.length - 1));
    codeInput.current?.focus();
  }

  return (
    <div className="intake-item-editor" role="group" aria-labelledby={id + '-heading'}>
      <div className="intake-item-heading">
        <h3 id={id + '-heading'}>{title}</h3>
        <div className="intake-item-actions">
          {items.length > 1 && (
            <select aria-label={'Select ' + singular} value={active} onChange={(event) => setActive(Number(event.target.value))}>
              {items.map((_, index) => <option key={index} value={index}>{index + 1} / {items.length}</option>)}
            </select>
          )}
          <button type="button" className="secondary-button" disabled={items.length >= 20} aria-label={'Add ' + singular} onClick={add}>
            <Plus size={16} aria-hidden="true" />
          </button>
          {items.length > 1 && (
            <button type="button" className="secondary-button" aria-label={'Remove ' + singular} onClick={remove}>
              <Trash2 size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <div className="intake-item-fields">
        <div className="field">
          <label htmlFor={id + '-code'}>Code</label>
          <input ref={codeInput} id={id + '-code'} maxLength={24} value={item.code}
            aria-describedby={error ? id + '-error' : undefined}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              descriptionInput.current?.focus();
            }}
            onChange={(event) => update('code', event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor={id}>Description</label>
          <input ref={descriptionInput} id={id} maxLength={180} value={item.description} aria-invalid={Boolean(error)}
            aria-describedby={error ? id + '-error' : undefined}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              if (item.description.trim() && items.length < 20) add();
            }}
            onChange={(event) => update('description', event.target.value)} />
        </div>
      </div>
      {error && <p className="field-error" id={id + '-error'}>{error}</p>}
    </div>
  );
}
