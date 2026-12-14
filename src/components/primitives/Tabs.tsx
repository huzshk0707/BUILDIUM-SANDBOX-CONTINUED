import React from 'react';

export interface TabItem {
  key: string;
  label: string;
  testId?: string;
}

interface TabsProps {
  items: TabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  size?: 'primary' | 'secondary';
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  items,
  activeKey,
  onChange,
  size = 'primary',
  className = '',
}) => {
  const isPrimary = size === 'primary';

  return (
    <div
      role="tablist"
      className={`flex items-center gap-7 border-b border-[#e2e7ec] ${className}`}
    >
      {items.map((item) => {
        const isActive = item.key === activeKey;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            data-testid={item.testId}
            onClick={() => onChange(item.key)}
            className={`relative pb-2.5 transition-colors ${
              isPrimary ? 'text-[13.5px]' : 'text-[12.5px]'
            } ${
              isActive
                ? 'font-semibold text-[#22292f]'
                : 'font-normal text-[#5c6873] hover:text-[#22292f]'
            }`}
          >
            {item.label}
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute right-0 -bottom-px left-0 h-[2.5px] bg-[#66b376]"
              />
            )}
          </button>
        );
      })}
    </div>
  );
};
