import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ChevronRight } from 'lucide-react';
import { CounterError, searchModels } from '../../../api/counter';
import type { CatalogModel, ModelSearch } from '../../../api/counter';

type Props = {
  initialModel: string;
  onSelect: (model: CatalogModel) => void;
  onCancel: () => void;
  onSessionExpired: () => void;
};

type SearchResult = { prefix: string; matches: ModelSearch } | { prefix: string; error: string };

export function ModelPicker({ initialModel, onSelect, onCancel, onSessionExpired }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState(initialModel.trim().toUpperCase());
  const [result, setResult] = useState<SearchResult>();
  const prefix = query.trim().toUpperCase();
  const validModel = /^[A-Z0-9][A-Z0-9 ._/-]{0,63}$/.test(prefix);
  const current = result?.prefix === prefix ? result : undefined;
  const matches = current && 'matches' in current ? current.matches : undefined;
  const exact = matches?.models.find(({ modelNo }) => modelNo === prefix);
  const manual = validModel && current && !exact;

  useEffect(() => {
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      search.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (prefix && !validModel) return;
    const request = new AbortController();
    const timer = window.setTimeout(() => {
      searchModels(prefix, request.signal).then((matches) => {
        if (!request.signal.aborted) setResult({ prefix, matches });
      }).catch((error: unknown) => {
        if (request.signal.aborted) return;
        if (error instanceof CounterError && error.status === 401) onSessionExpired();
        else setResult({ prefix, error: 'Could not load the model catalog.' });
      });
    }, 180);
    return () => {
      window.clearTimeout(timer);
      request.abort();
    };
  }, [onSessionExpired, prefix, validModel]);

  function choose(model: CatalogModel) {
    dialog.current?.close();
    onSelect(model);
  }

  function cancel() {
    dialog.current?.close();
    onCancel();
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const onlyMatch = matches?.models.length === 1 && !matches.hasMore ? matches.models[0] : undefined;
    if (exact) choose(exact);
    else if (onlyMatch) choose(onlyMatch);
    else if (manual && !matches?.models.length) choose({ modelNo: prefix, category: '' });
    else results.current?.querySelector('button')?.focus();
  }

  return (
    <dialog className="model-picker" ref={dialog} aria-labelledby="model-picker-heading"
      onCancel={(event) => { event.preventDefault(); cancel(); }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          cancel();
        }
      }}>
      <form className="model-picker-form" onSubmit={submitSearch}>
        <header className="model-picker-heading">
          <h2 id="model-picker-heading">Select model</h2>
        </header>
        <div className="field model-picker-search">
          <label htmlFor="model-picker-query">Search by model number</label>
          <input id="model-picker-query" ref={search} type="search" maxLength={64} autoComplete="off" value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' && matches?.models.length) {
                event.preventDefault();
                results.current?.querySelector('button')?.focus();
              }
            }} />
        </div>
        <div className="model-picker-body">
          <div className="model-picker-status" role="status">
            {prefix && !validModel ? 'Enter a valid model number.' :
              !current ? 'Searching models…' :
              'error' in current ? current.error :
              !current.matches.models.length ? 'No matching models in the local catalog.' :
              current.matches.hasMore ? 'Showing the first 40 models. Refine your search to see more.' : null}
          </div>
          {Boolean(matches?.models.length) && (
            <ul className="model-picker-results" ref={results} aria-label="Matching models">
              {matches?.models.map((model) => (
                <li key={model.modelNo}>
                  <button type="button" onClick={() => choose(model)}>
                    <span><strong>{model.modelNo}</strong>{model.category && <span>{model.category}</span>}</span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <footer className="model-picker-actions">
          <button type="button" className="secondary-button" onClick={cancel}>Cancel</button>
          {manual && (
            <button type="button" className="primary-button intake-primary"
              onClick={() => choose({ modelNo: prefix, category: '' })}>Use entered model</button>
          )}
        </footer>
      </form>
    </dialog>
  );
}
