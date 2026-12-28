import { Check } from 'lucide-react';

interface CustomCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}

export function CustomCheckbox({ checked, onChange, label }: CustomCheckboxProps) {
  return (
    <label
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        minHeight: 44,
        cursor: 'pointer',
        fontWeight: 600,
        fontSize: '0.92rem',
        color: 'var(--text-secondary)',
        userSelect: 'none',
      }}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          border: `1.5px solid ${checked ? 'var(--accent-primary)' : 'var(--border-strong)'}`,
          background: checked ? 'var(--accent-primary)' : 'var(--bg-surface)',
          color: '#FFFFFF',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 0,
          flexShrink: 0,
          cursor: 'pointer',
          transition:
            'background-color var(--duration-fast) var(--ease-out), border-color var(--duration-fast) var(--ease-out)',
        }}
      >
        {checked && <Check size={14} strokeWidth={2.7} />}
      </button>
      <span>{label}</span>
    </label>
  );
}
