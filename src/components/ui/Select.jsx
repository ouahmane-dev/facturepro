export default function Select({ label, error, hint, className = '', children, ...rest }) {
  return (
    <label className={`field ${className}`}>
      {label && <span className="field-label">{label}</span>}
      <select className={`input select ${error ? 'input-error' : ''}`} {...rest}>{children}</select>
      {hint && !error && <span className="hint">{hint}</span>}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}