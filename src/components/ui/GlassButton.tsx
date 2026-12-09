import React from 'react';

interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'pill' | 'icon';
  prominent?: boolean;
  children: React.ReactNode;
}

export const GlassButton: React.FC<GlassButtonProps> = ({
  variant = 'pill',
  prominent = false,
  className = '',
  children,
  ...props
}) => {
  const materialClass = prominent ? 'liquid-glass-prominent' : 'liquid-glass';
  const shapeClass =
    variant === 'icon'
      ? 'w-11 h-11 rounded-full inline-flex items-center justify-center shrink-0'
      : 'h-11 px-5 rounded-full inline-flex items-center justify-center gap-2 text-[14px] font-medium';

  return (
    <button
      type="button"
      className={`${materialClass} ${shapeClass} cursor-pointer select-none disabled:opacity-40 disabled:pointer-events-none ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export default GlassButton;