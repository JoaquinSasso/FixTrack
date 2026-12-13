import { useEffect, useState } from 'react'
import { toDataURL } from 'qrcode'

export function CodigoQR({ texto }: { texto: string }) {
  const [url, setUrl] = useState('')
  useEffect(() => { void toDataURL(texto, { width: 720, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#141d33', light: '#ffffff' } }).then(setUrl) }, [texto])
  return url ? <img src={url} alt="Código para escanear con la cámara" width="280" height="280" style={{ margin: '0 auto' }} /> : <div style={{ height: 280 }} />
}
