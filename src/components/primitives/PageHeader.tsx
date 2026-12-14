import React from 'react';
import { Breadcrumb, type BreadcrumbItem } from './Breadcrumb';

interface PageHeaderProps {
  breadcrumb?: BreadcrumbItem[];
  title: string;
  titleTestId?: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  breadcrumb,
  title,
  titleTestId,
  subtitle,
  actions,
}) => {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
      <div>
        {breadcrumb && breadcrumb.length > 0 && <Breadcrumb items={breadcrumb} />}
        <h1
          data-testid={titleTestId}
          className="text-[26px] leading-[1.2] font-normal tracking-[-0.01em] text-[#22292f]"
        >
          {title}
        </h1>
        {subtitle && <div className="mt-1 text-[13px] text-[#5c6873]">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
};
