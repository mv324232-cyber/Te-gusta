import { motion, AnimatePresence, animate } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

export const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { delay: i * 0.05, type: 'spring', stiffness: 260, damping: 24 } }),
}

export function Card({ children, className = '', i = 0, hover = false, ...p }) {
  return (
    <motion.div
      className={`card ${className}`}
      variants={fadeUp}
      initial="hidden"
      animate="show"
      custom={i}
      whileHover={hover ? { y: -5, boxShadow: '0 18px 40px -14px rgba(168,122,6,.45)' } : undefined}
      layout={p.layout}
      {...p}
    >
      {children}
    </motion.div>
  )
}

export function Btn({ variant = '', size = '', icon: Icon, children, className = '', ...p }) {
  return (
    <motion.button whileTap={{ scale: 0.95 }} whileHover={{ y: -1 }} className={`btn ${variant} ${size} ${className}`} {...p}>
      {Icon && <Icon size={size === 'sm' ? 15 : 17} strokeWidth={2.5} />}
      {children}
    </motion.button>
  )
}

export function IconBtn({ icon: Icon, title, danger, ...p }) {
  return (
    <motion.button whileTap={{ scale: 0.85 }} className={`icon-btn ${danger ? 'del' : ''}`} title={title} aria-label={title} {...p}>
      <Icon size={17} />
    </motion.button>
  )
}

export function Modal({ open, onClose, title, icon, children, footer, width = 560 }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.div
            className="modal"
            style={{ maxWidth: width }}
            initial={{ opacity: 0, y: 40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          >
            <div className="modal-head">
              <h2>{icon}{title}</h2>
              <IconBtn icon={X} title="Fechar" onClick={onClose} />
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-foot">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Field({ label, hint, children, style }) {
  return (
    <label className="field" style={style}>
      <span>{label} {hint && <em className="hint">· {hint}</em>}</span>
      {children}
    </label>
  )
}

/** Converte o que foi digitado ("7,49", "7.49", "1.250,90") em número */
export function parseNum(text) {
  let t = String(text ?? '').trim().replace(/[^\d.,-]/g, '')
  if (!t) return ''
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.') // vírgula é o decimal: pontos são milhar
  else if ((t.match(/\./g) || []).length > 1) t = t.replace(/\.(?=.*\.)/g, '')
  const n = Number(t)
  return Number.isFinite(n) ? n : ''
}
const fmtInput = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? '' : String(v).replace('.', ','))

/** Campo numérico que aceita vírgula (padrão brasileiro) e ponto, inclusive no celular */
export function NumInput({ value, onChange, step, min, ...p }) {
  const [text, setText] = useState(fmtInput(value))
  const focused = useRef(false)
  // acompanha mudanças vindas de fora (ex.: botão "Sugerido") sem atrapalhar a digitação
  useEffect(() => {
    if (!focused.current || parseNum(text) !== (value === '' ? '' : Number(value))) {
      if (!focused.current) setText(fmtInput(value))
    }
  }, [value]) // eslint-disable-line
  return (
    <input
      className="input"
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={text}
      onChange={(e) => {
        const raw = e.target.value.replace(/[^\d.,-]/g, '')
        setText(raw)
        onChange(parseNum(raw))
      }}
      onFocus={(e) => { focused.current = true; e.target.select() }}
      onBlur={() => { focused.current = false; setText(fmtInput(value)) }}
      {...p}
    />
  )
}

export function AnimatedNumber({ value, format = (v) => v }) {
  const ref = useRef(null)
  const prev = useRef(0)
  useEffect(() => {
    const ctrl = animate(prev.current, Number(value) || 0, {
      duration: 0.9,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (v) => { if (ref.current) ref.current.textContent = format(v) },
    })
    prev.current = Number(value) || 0
    return () => ctrl.stop()
  }, [value]) // eslint-disable-line
  return <span ref={ref}>{format(0)}</span>
}

export function Hex({ size = 90, className = '', style }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} style={style} fill="currentColor">
      <polygon points="50,3 93,27 93,73 50,97 7,73 7,27" />
    </svg>
  )
}

export function Stat({ icon: Icon, label, value, format, sub, tone = '', i = 0 }) {
  return (
    <Card className={`stat ${tone}`} i={i} hover>
      <motion.div animate={{ rotate: [0, 15, 0] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }} className="hexdeco">
        <Hex size={90} />
      </motion.div>
      <div className="ico"><Icon size={22} strokeWidth={2.4} /></div>
      <div className="label">{label}</div>
      <div className="value"><AnimatedNumber value={value} format={format} /></div>
      {sub && <div className="sub">{sub}</div>}
    </Card>
  )
}

export function Badge({ tone = '', children, style }) {
  return <span className={`badge ${tone}`} style={style}>{children}</span>
}

export function ProgressBar({ value, max = 100, tone = '' }) {
  const w = Math.max(0, Math.min(100, max > 0 ? (value / max) * 100 : 0))
  return (
    <div className={`bar ${tone}`}>
      <motion.div initial={{ width: 0 }} animate={{ width: `${w}%` }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} />
    </div>
  )
}

export function PageHead({ title, emoji, subtitle, children }) {
  return (
    <motion.div className="page-head" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 22 }}>
      <div>
        <h1>
          {emoji && <motion.span initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', delay: 0.1 }}>{emoji}</motion.span>}
          {title}
        </h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="actions">{children}</div>
    </motion.div>
  )
}

export function Empty({ title, text, action }) {
  return (
    <div className="empty">
      <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} style={{ display: 'inline-block' }}>
        <Bee size={90} />
      </motion.div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action && <div className="mt">{action}</div>}
    </div>
  )
}

export function Tabs({ value, onChange, options, id = 'tabs' }) {
  return (
    <div className="tabs">
      {options.map((o) => (
        <button key={o.value} className={`tab ${value === o.value ? 'active' : ''}`} onClick={() => onChange(o.value)}>
          {value === o.value && <motion.div layoutId={`${id}-bg`} className="tab-bg" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
          <span>{o.label}{o.count != null && <> · {o.count}</>}</span>
        </button>
      ))}
    </div>
  )
}

export function Chips({ value, onChange, options, id = 'chips', scroll }) {
  return (
    <div className={`chips ${scroll ? 'scroll' : ''}`}>
      {options.map((o) => (
        <motion.button whileTap={{ scale: 0.93 }} key={o.value} className={`chip ${value === o.value ? 'active' : ''}`} onClick={() => onChange(o.value)}>
          {value === o.value && <motion.div layoutId={`${id}-bg`} className="chip-bg" transition={{ type: 'spring', stiffness: 400, damping: 30 }} />}
          <span>{o.label}</span>
        </motion.button>
      ))}
    </div>
  )
}

/** Mascote abelhinha em SVG (inspirada na logo) */
export function Bee({ size = 60, flying = true }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden>
      <g stroke="#d9a514" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <g className={flying ? 'bee-wing' : ''}>
          <ellipse cx="74" cy="34" rx="15" ry="20" fill="#fffdf2" transform="rotate(25 74 34)" />
          <ellipse cx="90" cy="46" rx="12" ry="16" fill="#fffdf2" transform="rotate(55 90 46)" />
        </g>
        <ellipse cx="70" cy="74" rx="30" ry="26" fill="#f7dc6f" />
        <path d="M58 50 Q52 74 60 98" fill="none" strokeWidth="9" stroke="#e9b824" />
        <path d="M76 49 Q71 74 78 99" fill="none" strokeWidth="9" stroke="#e9b824" />
        <path d="M99 80 L108 86 L97 89" fill="#e9b824" />
        <circle cx="42" cy="48" r="24" fill="#f9e48f" />
        <path d="M32 26 Q28 12 22 12" fill="none" />
        <path d="M46 24 Q50 10 58 10" fill="none" />
        <circle cx="21" cy="12" r="2.5" fill="#d9a514" />
        <circle cx="59" cy="10" r="2.5" fill="#d9a514" />
        <path d="M32 46 q3 -4 6 0" fill="none" strokeWidth="3" />
        <path d="M46 46 q3 -4 6 0" fill="none" strokeWidth="3" />
        <path d="M37 55 q5 5 10 0" fill="none" strokeWidth="3" />
      </g>
      <circle cx="30" cy="54" r="3.5" fill="#f4b6a6" opacity=".8" />
      <circle cx="55" cy="54" r="3.5" fill="#f4b6a6" opacity=".8" />
    </svg>
  )
}

export function FlyingBee({ size = 70 }) {
  return (
    <motion.div
      animate={{ x: [0, 18, -6, 0], y: [0, -14, 6, 0], rotate: [0, 6, -4, 0] }}
      transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
      style={{ display: 'inline-block' }}
    >
      <Bee size={size} />
    </motion.div>
  )
}

export function Toast({ toast }) {
  return (
    <AnimatePresence>
      {toast && (
        <motion.div key={toast.id} className="toast" initial={{ opacity: 0, y: 40, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: 30, x: '-50%' }}>
          🐝 {toast.msg}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Chave liga/desliga */
export function Switch({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className={`switch ${checked ? 'on' : ''}`} onClick={onChange}>
      <span className="track"><motion.span className="knob" layout transition={{ type: 'spring', stiffness: 500, damping: 30 }} /></span>
      {label && <span className="lbl">{label}</span>}
    </button>
  )
}
