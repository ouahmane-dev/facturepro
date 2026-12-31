export default function Input({ label, error, hint, as = 'input', className = '', ...rest }) {
  return (
    <label className={`field ${className}`}>
      {label && <span className="field-label">{label}</span>}
      {as === 'textarea'
        ? <textarea className={`input textarea ${error ? 'input-error' : ''}`} {...rest} />
        : <input className={`input ${error ? 'input-error' : ''}`} {...rest} />}
      {hint && !error && <span className="hint">{hint}</span>}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}