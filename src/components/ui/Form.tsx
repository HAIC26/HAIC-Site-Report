import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

interface FieldProps { label?: ReactNode; error?: string; hint?: string; className?: string }

function Wrap({ id, label, error, hint, className, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="lbl">{label}</label>}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {error && <p className="mt-1 text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
}

export function TextInput({ label, error, hint, className, ...rest }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return <Wrap id={id} {...{ label, error, hint, className }}><input id={id} className="ctl" aria-invalid={!!error} {...rest} /></Wrap>;
}

export function NumberInput({ label, error, hint, className, ...rest }: FieldProps & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const id = useId();
  return <Wrap id={id} {...{ label, error, hint, className }}><input id={id} type="number" inputMode="decimal" step="any" className="ctl" aria-invalid={!!error} {...rest} /></Wrap>;
}

export function DateInput({ label, error, hint, className, ...rest }: FieldProps & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const id = useId();
  return <Wrap id={id} {...{ label, error, hint, className }}><input id={id} type="date" className="ctl" aria-invalid={!!error} {...rest} /></Wrap>;
}

export function TextArea({ label, error, hint, className, ...rest }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return <Wrap id={id} {...{ label, error, hint, className }}><textarea id={id} className="ctl" aria-invalid={!!error} {...rest} /></Wrap>;
}

export function Select({ label, error, hint, className, children, ...rest }: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return <Wrap id={id} {...{ label, error, hint, className }}><select id={id} className="ctl" aria-invalid={!!error} {...rest}>{children}</select></Wrap>;
}

export function Checkbox({ label, ...rest }: { label: ReactNode } & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center gap-2 text-fg">
      <input id={id} type="checkbox" className="h-4 w-4 accent-[var(--c-accent)]" {...rest} />
      <span>{label}</span>
    </label>
  );
}
