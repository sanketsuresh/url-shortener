import React from 'react';
import { Link2 } from 'lucide-react';

export default function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`brand${compact ? ' brand-compact' : ''}`}>
      <span className="brand-mark" aria-hidden="true">
        <Link2 size={19} strokeWidth={2.6} />
      </span>
      <span>SnapLink</span>
    </span>
  );
}
