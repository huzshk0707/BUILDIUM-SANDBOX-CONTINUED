import React from 'react';
import { Link } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
  testId?: string;
}

export const Breadcrumb: React.FC<BreadcrumbProps> = ({ items, testId }) => {
  return (
    <nav aria-label="Breadcrumb" data-testid={testId} className="mb-1 flex items-center gap-1.5 text-[16px] font-semibold text-[#22292f]">
      {items.map((item, idx) => (
        <React.Fragment key={`${item.label}-${idx}`}>
          {idx > 0 && <span className="text-[#5c6873]">&gt;</span>}
          {item.to ? (
            <Link to={item.to} className="hover:underline">
              {item.label}
            </Link>
          ) : (
            <span>{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
};
