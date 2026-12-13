const TEXTOS: Record<string, string> = {
  'auth/invalid-credential': 'El correo o la contraseña no coinciden.',
  'auth/wrong-password': 'El correo o la contraseña no coinciden.',
  'auth/user-not-found': 'No hay una cuenta con ese correo.',
  'auth/email-already-in-use': 'Ese correo ya tiene cuenta. Probá con Entrar.',
  'auth/credential-already-in-use': 'Esa cuenta ya se usa en otro taller. Elegí otra.',
  'auth/weak-password': 'La contraseña necesita al menos 8 caracteres.',
  'auth/invalid-email': 'Revisá el correo: parece incompleto.',
  'auth/too-many-requests': 'Hubo muchos intentos. Esperá unos minutos y probá de nuevo.',
  'auth/network-request-failed': 'No hay señal. Para entrar por primera vez hace falta conexión.',
  'auth/popup-blocked': 'El navegador bloqueó la ventana de Google. Permitila o entrá con tu correo.',
  unavailable: 'No hay señal. Probá de nuevo cuando vuelva.',
  'permission-denied': 'No se pudo completar. Si la invitación ya se usó o venció, pedí una nueva.',
}
/** null si la persona canceló: ahí no hay nada que avisar. */
export function explicar(e: unknown): string | null {
  const c = (e as { code?: string }).code ?? ''
  if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') return null
  return TEXTOS[c] ?? 'Algo salió mal. Probá de nuevo.'
}
