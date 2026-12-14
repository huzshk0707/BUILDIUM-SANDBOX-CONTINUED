import React, { useState } from 'react';

interface TooltipProps {
  content: string;
  children: React.ReactNode;
  testId?: string;
}

export const Tooltip: React.FC<TooltipProps> = ({ content, children, testId }) => {
  const [visible, setVisible] = useState(false);

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
      data-testid={testId}
    >
      {children}
      {visible && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 -translate-x-1/2 rounded-[4px] bg-[#36414c] px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap text-white shadow-md"
        >
          {content}
        </span>
      )}
    </span>
  );
};
