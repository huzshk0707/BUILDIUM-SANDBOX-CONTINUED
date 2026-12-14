import React from 'react';
import { AlertCircle, Info } from 'lucide-react';

interface AlertBannerProps {
  variant: 'error' | 'info';
  message: string;
  testId?: string;
}

export const AlertBanner: React.FC<AlertBannerProps> = ({ variant, message, testId }) => {
  const isError = variant === 'error';
  return (
    <div
      role="alert"
      data-testid={testId}
      className={`flex items-center gap-3 rounded-[4px] border px-4 py-3 text-[13px] ${
        isError
          ? 'border-[#e6b3b0] bg-[#fcedec] text-[#3c2423]'
          : 'border-[#cfe0ec] bg-[#f2f8fc] text-[#22394a]'
      }`}
    >
      {isError ? (
        <AlertCircle className="h-[18px] w-[18px] shrink-0 fill-[#c93018] text-white" />
      ) : (
        <Info className="h-[18px] w-[18px] shrink-0 text-[#2974a6]" />
      )}
      <span>{message}</span>
    </div>
  );
};
