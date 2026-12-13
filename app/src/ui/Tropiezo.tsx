import { Component, type ReactNode } from 'react'
import { registrarError } from '../datos/avisador'

/** Si una pantalla falla, ofrece volver a abrir la app en vez de quedar en blanco. */
export class Tropiezo extends Component<{ children: ReactNode }, { mal: boolean }> {
  state = { mal: false }
  static getDerivedStateFromError() { return { mal: true } }
  componentDidCatch(e: unknown) { registrarError(e, 'pantalla') }
  render() {
    if (!this.state.mal) return this.props.children
    return (
      <main className="pagina" style={{ paddingTop: '12dvh', maxWidth: 440, gap: 20 }} role="alert">
        <h1>Algo falló en esta pantalla</h1>
        <p className="suave">Lo que ya guardaste sigue guardado. Volvé a abrir la app para seguir.</p>
        <button className="boton lleno grande" onClick={() => location.assign('/app/')}>Volver a abrir</button>
      </main>
    )
  }
}
