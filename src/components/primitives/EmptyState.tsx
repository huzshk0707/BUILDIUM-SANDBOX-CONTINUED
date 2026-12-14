import React from 'react';

interface EmptyStateProps {
  message: string;
  testId?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ message, testId }) => {
  return (
    <div
      data-testid={testId}
      className="rounded-[4px] border border-[#dce1e6] bg-white px-6 py-10 text-center text-[13.5px] text-[#5c6873]"
    >
      {message}
    </div>
  );
};
