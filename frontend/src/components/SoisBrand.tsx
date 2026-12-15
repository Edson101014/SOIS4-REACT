import { Workflow } from 'lucide-react';

export function SoisBrand({ showFullName = false }: { showFullName?: boolean }) {
  return (
    <div className="brand">
      <span className="brand-mark"><Workflow aria-hidden="true" size={21} strokeWidth={1.9} /></span>
      <span className="brand-text">
        <span>SOIS4</span>
        {showFullName && <span className="product-name">Service Operation Information System</span>}
      </span>
    </div>
  );
}
