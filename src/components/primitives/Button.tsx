import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'icon-square';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#66b376] text-white border border-[#55a265] hover:bg-[#56a366] disabled:bg-[#b6dbb9] disabled:border-[#b6dbb9]',
  secondary:
    'bg-white text-[#47535e] border border-[#d4dbe1] hover:bg-[#f7f9fa] hover:border-[#bfc9d2] disabled:text-[#a8b3bd] disabled:bg-[#f9fafb]',
  ghost:
    'bg-transparent text-[#47535e] border border-transparent hover:bg-[#f1f4f7] disabled:text-[#a8b3bd]',
  danger:
    'bg-[#d94e14] text-white border border-[#c94510] hover:bg-[#c2420e] disabled:opacity-50',
  'icon-square':
    'bg-white text-[#47535e] border border-[#d4dbe1] hover:bg-[#f7f9fa] px-2.5 disabled:opacity-50',
};

const SIZE_CLASSES: Record<'sm' | 'md', string> = {
  sm: 'h-[32px] px-3 text-[12.5px]',
  md: 'h-[38px] px-4 text-[13px]',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  className = '',
  children,
  disabled,
  type = 'button',
  ...rest
}) => {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-[4px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2974a6] disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${
        variant === 'icon-square' ? 'h-[38px] w-[42px]' : SIZE_CLASSES[size]
      } ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : leftIcon}
      {children}
      {rightIcon}
    </button>
  );
};
