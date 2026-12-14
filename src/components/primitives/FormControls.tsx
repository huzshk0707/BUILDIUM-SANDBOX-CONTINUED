import React from 'react';
import { Calendar, Check } from 'lucide-react';

interface TextInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  requiredMark?: boolean;
  helperText?: string;
  showCharCount?: boolean;
  testId?: string;
}

export const TextInput: React.FC<TextInputProps> = ({
  label,
  requiredMark,
  helperText,
  showCharCount,
  testId,
  className = '',
  value,
  maxLength,
  ...rest
}) => {
  const strLen = typeof value === 'string' ? value.length : 0;
  return (
    <div className={className}>
      {label && (
        <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
          {label}
          {requiredMark && <span className="ml-0.5 text-[#c93018]">*</span>}
        </label>
      )}
      <input
        data-testid={testId}
        value={value}
        maxLength={maxLength}
        className="h-[38px] w-full rounded-[4px] border border-[#d4dbe1] bg-white px-3 text-[13px] text-[#22292f] placeholder-[#8996a3] outline-none transition-colors focus:border-[#66b376] disabled:bg-[#f4f6f8] disabled:text-[#8d99a6]"
        {...rest}
      />
      {(helperText || showCharCount) && (
        <div className="mt-1 flex items-center justify-between text-[11px] text-[#8996a3]">
          <span>{helperText ?? ''}</span>
          {showCharCount && <span>{maxLength ? maxLength - strLen : strLen}</span>}
        </div>
      )}
    </div>
  );
};

interface DateInputProps {
  label?: string;
  requiredMark?: boolean;
  value: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  className?: string;
  testId?: string;
}

export const DateInput: React.FC<DateInputProps> = ({
  label,
  requiredMark,
  value,
  onChange,
  disabled = false,
  className = '',
  testId,
}) => {
  return (
    <div className={className}>
      {label && (
        <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
          {label}
          {requiredMark && <span className="ml-0.5 text-[#c93018]">*</span>}
        </label>
      )}
      <div
        className={`flex h-[38px] items-center overflow-hidden rounded-[4px] border ${
          disabled
            ? 'border-[#e2e7ec] bg-[#f4f6f8] text-[#8d99a6]'
            : 'border-[#d4dbe1] bg-white focus-within:border-[#66b376]'
        }`}
      >
        <input
          type="text"
          data-testid={testId}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange?.(e.target.value)}
          className="h-full w-full bg-transparent px-3 text-[13px] outline-none disabled:cursor-not-allowed"
        />
        <span className="flex h-full items-center border-l border-[#e5eaef] px-2.5 text-[#8996a3]">
          <Calendar className="h-4 w-4" />
        </span>
      </div>
    </div>
  );
};

interface CheckboxProps {
  label?: string;
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  testId?: string;
}

export const Checkbox: React.FC<CheckboxProps> = ({
  label,
  checked,
  indeterminate = false,
  onChange,
  disabled = false,
  testId,
}) => {
  return (
    <label
      className={`inline-flex items-center gap-2 text-[13px] select-none ${
        disabled ? 'cursor-not-allowed text-[#99a4af]' : 'cursor-pointer text-[#22292f]'
      }`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={indeterminate ? 'mixed' : checked}
        disabled={disabled}
        data-testid={testId}
        onClick={() => !disabled && onChange(!checked)}
        className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[3px] border transition-colors ${
          checked || indeterminate
            ? 'border-[#66b376] bg-[#66b376] text-white'
            : 'border-[#c3ccd4] bg-white hover:border-[#95a3b0]'
        } ${disabled ? 'opacity-50' : ''}`}
      >
        {checked && !indeterminate && <Check className="h-3.5 w-3.5 stroke-[3]" />}
        {indeterminate && <span className="h-0.5 w-2.5 bg-white" />}
      </button>
      {label && <span>{label}</span>}
    </label>
  );
};

interface RadioGroupProps {
  label?: string;
  options: Array<{ value: string; label: string; testId?: string }>;
  value: string;
  onChange: (value: string) => void;
}

export const RadioGroup: React.FC<RadioGroupProps> = ({ label, options, value, onChange }) => {
  return (
    <div>
      {label && (
        <div className="mb-2 text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
          {label}
        </div>
      )}
      <div className="flex items-center gap-4">
        {options.map((opt) => {
          const selected = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={selected}
              data-testid={opt.testId}
              onClick={() => onChange(opt.value)}
              className="inline-flex items-center gap-2 text-[13px] text-[#22292f]"
            >
              <span
                className={`flex h-[16px] w-[16px] items-center justify-center rounded-full border ${
                  selected ? 'border-[#66b376] bg-[#66b376]' : 'border-[#c3ccd4] bg-white'
                }`}
              >
                {selected && <span className="h-2 w-2 rounded-full bg-white" />}
              </span>
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface ToggleSwitchProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  testId?: string;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({ label, checked, onChange, testId }) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      data-testid={testId}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2.5 text-[13px] text-[#22292f]"
    >
      <span
        className={`relative inline-flex h-[20px] w-[36px] items-center rounded-full transition-colors ${
          checked ? 'bg-[#66b376]' : 'bg-[#c5cdd5]'
        }`}
      >
        <span
          className={`inline-block h-[16px] w-[16px] transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-[18px]' : 'translate-x-[2px]'
          }`}
        />
      </span>
      <span>{label}</span>
    </button>
  );
};

interface SegmentedControlProps {
  options: Array<{ value: string; label: string; testId?: string }>;
  value: string;
  onChange: (value: string) => void;
}

export const SegmentedControl: React.FC<SegmentedControlProps> = ({ options, value, onChange }) => {
  return (
    <div className="inline-flex overflow-hidden rounded-[4px] border border-[#d4dbe1]">
      {options.map((opt, idx) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            data-testid={opt.testId}
            onClick={() => onChange(opt.value)}
            className={`px-4 py-2 text-[13px] transition-colors ${
              idx > 0 ? 'border-l border-[#d4dbe1]' : ''
            } ${
              active
                ? 'border-[#66b376] bg-white font-medium text-[#539e63] ring-1 ring-inset ring-[#66b376]'
                : 'bg-white text-[#5c6873] hover:bg-[#f7f9fa]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
};
