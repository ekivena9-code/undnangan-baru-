import { Children, isValidElement, type ReactNode } from 'react';

function hasRequiredControl(children: ReactNode): boolean {
  return Children.toArray(children).some((child) => {
    if (!isValidElement<{ required?: boolean; children?: ReactNode }>(child)) return false;
    return child.props.required === true || hasRequiredControl(child.props.children);
  });
}

export function Field({
  label,
  hint,
  children,
  full,
  required,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  full?: boolean;
  required?: boolean;
}) {
  const isRequired = required ?? hasRequiredControl(children);

  return (
    <label className={`adm-field ${full ? 'adm-field--full' : ''}`}>
      <span className="adm-field__label">
        {label}
        {isRequired && <span className="adm-field__required" aria-hidden="true">*</span>}
      </span>
      {children}
      {hint && <span className="adm-field__hint">{hint}</span>}
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      className={`adm-toggle ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
      aria-pressed={checked}
    >
      <span className="adm-toggle__track">
        <span className="adm-toggle__thumb" />
      </span>
      <span>{label}</span>
    </button>
  );
}

export function ConfirmButton({
  onConfirm,
  children,
  className = 'adm-btn adm-btn--danger-ghost',
  message = 'Hapus item ini? Tindakan tidak bisa dibatalkan.',
  label = 'Hapus',
}: {
  onConfirm: () => void;
  children: ReactNode;
  className?: string;
  message?: string;
  label?: string;
}) {
  return (
    <button
      type="button"
      className={className}
      title={label}
      aria-label={label}
      onClick={() => {
        if (window.confirm(message)) onConfirm();
      }}
    >
      {children}
    </button>
  );
}
