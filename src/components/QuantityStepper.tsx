type Props = {
  value: number
  min?: number
  /** Omit or leave undefined for no upper limit (online orders ignore inventory caps). */
  max?: number
  onChange: (next: number) => void
  disabled?: boolean
  id?: string
  /** Compact for table cells; default is comfortable for product detail. */
  size?: 'sm' | 'md'
  className?: string
  'aria-label'?: string
}

export default function QuantityStepper({
  value,
  min = 1,
  max,
  onChange,
  disabled = false,
  id,
  size = 'md',
  className = '',
  'aria-label': ariaLabel = 'Quantity',
}: Props) {
  const safeMin = Math.max(1, min)
  const hasMax = typeof max === 'number' && Number.isFinite(max)
  const safeMax = hasMax ? Math.max(safeMin, max) : undefined
  const clamped = safeMax != null
    ? Math.min(Math.max(value, safeMin), safeMax)
    : Math.max(value, safeMin)
  const atMin = clamped <= safeMin
  const atMax = safeMax != null && clamped >= safeMax

  const setQty = (next: number) => {
    let n = Math.max(Math.round(next) || safeMin, safeMin)
    if (safeMax != null) n = Math.min(n, safeMax)
    if (n !== value) onChange(n)
  }

  return (
    <div
      className={`qty-stepper qty-stepper--${size}${className ? ` ${className}` : ''}${disabled ? ' is-disabled' : ''}`}
      role="group"
      aria-label={ariaLabel}
    >
      <button
        type="button"
        className="qty-stepper-btn"
        aria-label="Decrease quantity"
        disabled={disabled || atMin}
        onClick={() => setQty(clamped - 1)}
      >
        −
      </button>
      <input
        id={id}
        type="number"
        className="qty-stepper-input"
        inputMode="numeric"
        min={safeMin}
        max={safeMax}
        value={clamped}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => {
          const raw = e.target.value
          if (raw === '') return
          const n = parseInt(raw, 10)
          if (!Number.isNaN(n)) setQty(n)
        }}
        onBlur={() => setQty(clamped)}
      />
      <button
        type="button"
        className="qty-stepper-btn"
        aria-label="Increase quantity"
        disabled={disabled || atMax}
        onClick={() => setQty(clamped + 1)}
      >
        +
      </button>
    </div>
  )
}
