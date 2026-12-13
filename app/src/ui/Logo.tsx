import { MARCA } from '../marca'
/** Una hoja de talonario con el renglón tildado. */
export const Logo = ({ alto = 36, texto = true }: { alto?: number; texto?: boolean }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontWeight: 780, fontSize: alto * 0.56, letterSpacing: '-0.02em', lineHeight: 1 }}>
    <svg width={alto} height={alto} viewBox="0 0 40 40" aria-hidden="true">
      <rect x="4" y="3" width="32" height="34" rx="5" fill="#ffd93b" />
      <path d="M11 3v34" stroke="#141d33" strokeOpacity=".25" strokeWidth="1.5" strokeDasharray="2 3" />
      <path d="M16 21.5l5 5.5 9.5-13" fill="none" stroke="#1a44c8" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    {texto && <span>{MARCA}</span>}
  </span>
)
