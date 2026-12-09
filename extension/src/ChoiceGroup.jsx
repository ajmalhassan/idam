export function ChoiceGroup({ label, value, options, onChange, disabled = false }) {
  return (
    <div className="choice-group" role="group" aria-label={label}>
      {options.map(([id, text]) => (
        <button
          type="button"
          key={id}
          disabled={disabled}
          aria-pressed={value === id}
          onClick={() => onChange(id)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
