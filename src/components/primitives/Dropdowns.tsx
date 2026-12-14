import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Check, Search, X } from 'lucide-react';

export interface DropdownOption {
  value: string;
  label: string;
  group?: string;
}

interface SelectDropdownProps {
  label?: string;
  options: DropdownOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchable?: boolean;
  disabled?: boolean;
  className?: string;
  testId?: string;
}

export const SelectDropdown: React.FC<SelectDropdownProps> = ({
  label,
  options,
  value,
  onChange,
  placeholder = 'Select...',
  searchable = false,
  disabled = false,
  className = '',
  testId,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const selectedOption = options.find((opt) => opt.value === value);
  const filteredOptions = searchable
    ? options.filter((opt) => opt.label.toLowerCase().includes(query.toLowerCase()))
    : options;

  const groupedKeys: string[] = [];
  filteredOptions.forEach((opt) => {
    const g = opt.group ?? '';
    if (!groupedKeys.includes(g)) groupedKeys.push(g);
  });

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
          {label}
        </label>
      )}
      <button
        type="button"
        disabled={disabled}
        data-testid={testId}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`flex h-[38px] w-full items-center justify-between rounded-[4px] border px-3 text-left text-[13px] transition-colors ${
          disabled
            ? 'cursor-not-allowed border-[#e2e7ec] bg-[#f4f6f8] text-[#8d99a6]'
            : open
              ? 'border-[#335e7c] bg-white text-[#22292f]'
              : 'border-[#d4dbe1] bg-white text-[#22292f] hover:border-[#b9c4ce]'
        }`}
      >
        <span className={`truncate ${selectedOption ? 'text-[#22292f]' : 'text-[#8996a3]'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        {open ? (
          <ChevronUp className="ml-2 h-4 w-4 shrink-0 text-[#7a8793]" />
        ) : (
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 text-[#7a8793]" />
        )}
      </button>

      {open && !disabled && (
        <div
          role="listbox"
          className="absolute left-0 z-50 mt-1 max-h-[260px] w-full min-w-[180px] overflow-y-auto rounded-[4px] border border-[#d4dbe1] bg-white py-1 shadow-[0_6px_18px_rgba(16,38,56,0.14)]"
        >
          {searchable && (
            <div className="border-b border-[#e8edf1] px-2.5 py-2">
              <div className="flex items-center gap-2 rounded-[3px] border border-[#66b376] px-2 py-1">
                <Search className="h-3.5 w-3.5 text-[#8996a3]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search..."
                  autoFocus
                  className="w-full text-[12.5px] text-[#22292f] outline-none"
                />
                {query && (
                  <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
                    <X className="h-3.5 w-3.5 text-[#8996a3]" />
                  </button>
                )}
              </div>
            </div>
          )}

          {groupedKeys.map((groupName) => (
            <div key={groupName || '__default'}>
              {groupName && (
                <div className="px-3 pt-2.5 pb-1 text-[10.5px] font-bold tracking-wider text-[#5c6873] uppercase">
                  {groupName}
                </div>
              )}
              {filteredOptions
                .filter((opt) => (opt.group ?? '') === groupName)
                .map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                        setQuery('');
                      }}
                      className={`block w-full px-3 py-2 text-left text-[13px] transition-colors ${
                        isSelected
                          ? 'bg-[#eff3f6] font-medium text-[#22292f]'
                          : 'text-[#22292f] hover:bg-[#f4f7f9]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface MultiSelectDropdownProps {
  label?: string;
  options: DropdownOption[];
  selectedValues: string[];
  onChange: (values: string[]) => void;
  displayText: string;
  searchable?: boolean;
  showSelectAll?: boolean;
  disabled?: boolean;
  className?: string;
  testId?: string;
}

export const MultiSelectDropdown: React.FC<MultiSelectDropdownProps> = ({
  label,
  options,
  selectedValues,
  onChange,
  displayText,
  searchable = false,
  showSelectAll = true,
  disabled = false,
  className = '',
  testId,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filtered = searchable
    ? options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()))
    : options;

  const allSelected = options.length > 0 && selectedValues.length === options.length;

  const toggleValue = (val: string) => {
    if (selectedValues.includes(val)) {
      onChange(selectedValues.filter((v) => v !== val));
    } else {
      onChange([...selectedValues, val]);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
          {label}
        </label>
      )}
      <button
        type="button"
        disabled={disabled}
        data-testid={testId}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`flex h-[38px] w-full items-center justify-between rounded-[4px] border px-3 text-left text-[13px] transition-colors ${
          disabled
            ? 'cursor-not-allowed border-[#e2e7ec] bg-[#f4f6f8] text-[#8d99a6]'
            : open
              ? 'border-[#335e7c] bg-white text-[#22292f]'
              : 'border-[#d4dbe1] bg-white text-[#22292f] hover:border-[#b9c4ce]'
        }`}
      >
        <span className="truncate">{displayText}</span>
        {open ? (
          <ChevronUp className="ml-2 h-4 w-4 shrink-0 text-[#7a8793]" />
        ) : (
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 text-[#7a8793]" />
        )}
      </button>

      {open && !disabled && (
        <div
          role="listbox"
          aria-multiselectable="true"
          className="absolute left-0 z-50 mt-1 max-h-[280px] w-full min-w-[210px] overflow-y-auto rounded-[4px] border border-[#d4dbe1] bg-white py-1 shadow-[0_6px_18px_rgba(16,38,56,0.14)]"
        >
          {searchable && (
            <div className="border-b border-[#e8edf1] px-2.5 py-2">
              <div className="flex items-center gap-2 rounded-[3px] border border-[#66b376] px-2 py-1">
                <Search className="h-3.5 w-3.5 text-[#8996a3]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search..."
                  autoFocus
                  className="w-full text-[12.5px] text-[#22292f] outline-none"
                />
                {query && (
                  <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
                    <X className="h-3.5 w-3.5 text-[#8996a3]" />
                  </button>
                )}
              </div>
            </div>
          )}

          {showSelectAll && (
            <button
              type="button"
              onClick={() => onChange(allSelected ? [] : options.map((o) => o.value))}
              className="flex w-full items-center gap-2.5 border-b border-[#edf1f4] px-3 py-2 text-left text-[13px] font-medium text-[#22292f] hover:bg-[#f4f7f9]"
            >
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-[3px] border ${
                  allSelected || selectedValues.length > 0
                    ? 'border-[#66b376] bg-[#66b376] text-white'
                    : 'border-[#c3ccd4] bg-white'
                }`}
              >
                {allSelected ? (
                  <Check className="h-3 w-3 stroke-[3]" />
                ) : selectedValues.length > 0 ? (
                  <span className="h-0.5 w-2 bg-white" />
                ) : null}
              </span>
              <span>All ({options.length})</span>
            </button>
          )}

          {filtered.map((opt) => {
            const checked = selectedValues.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={checked}
                onClick={() => toggleValue(opt.value)}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] text-[#22292f] hover:bg-[#f4f7f9]"
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border ${
                    checked
                      ? 'border-[#66b376] bg-[#66b376] text-white'
                      : 'border-[#c3ccd4] bg-white'
                  }`}
                >
                  {checked && <Check className="h-3 w-3 stroke-[3]" />}
                </span>
                <span className="leading-snug">{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export interface PopoverMenuItem {
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
  testId?: string;
}

interface PopoverMenuProps {
  trigger: (props: { open: boolean; toggle: () => void }) => React.ReactNode;
  items: PopoverMenuItem[];
  align?: 'left' | 'right';
}

export const PopoverMenu: React.FC<PopoverMenuProps> = ({ trigger, items, align = 'right' }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative inline-block">
      {trigger({ open, toggle: () => setOpen((p) => !p) })}
      {open && (
        <div
          role="menu"
          className={`absolute ${
            align === 'right' ? 'right-0' : 'left-0'
          } z-50 mt-1 min-h-[36px] min-w-[180px] rounded-[4px] border border-[#d4dbe1] bg-white py-1 shadow-[0_6px_18px_rgba(16,38,56,0.16)]`}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              data-testid={item.testId}
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] text-[#22292f] hover:bg-[#f2f6f9]"
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
