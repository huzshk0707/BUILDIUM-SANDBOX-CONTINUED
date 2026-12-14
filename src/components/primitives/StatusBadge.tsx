import React from 'react';

export type StatusBadgeVariant = 'warning' | 'danger' | 'success' | 'neutral';

interface StatusBadgeProps {
  variant: StatusBadgeVariant;
  children: React.ReactNode;
  testId?: string;
}

const VARIANT_STYLES: Record<StatusBadgeVariant, string> = {
  warning: 'border-[#eed290] bg-[#fdf3d7] text-[#9b6a12]',
  danger: 'border-[#e4a6a6] bg-[#fcecec] text-[#b42c2c]',
  success: 'border-[#b7dfc0] bg-[#eef8f0] text-[#226635]',
  neutral: 'border-[#dce1e6] bg-[#f4f6f8] text-[#4a5560]',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ variant, children, testId }) => {
  return (
    <span
      data-testid={testId}
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide uppercase ${VARIANT_STYLES[variant]}`}
    >
      {children}
    </span>
  );
};
