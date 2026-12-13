import type { Rubro } from './tipos'

export interface Control { id: string; texto: string; tipo: 'si_no' | 'texto' }
export interface InfoRubro {
  nombre: string
  equipo: string
  elEquipo: string
  serie: string
  ejemploSerie: string
  ejemploModelo: string
  tipos: string[]
  marcas: string[]
  fallas: string[]
  control: Control[]
  fotos: string[]
  fotosEntrega: string[]
  kilometros: boolean
  condiciones: string
}

export const RUBROS: Record<Rubro, InfoRubro> = {
  mecanica: {
    nombre: 'Taller mecánico',
    equipo: 'Vehículo',
    elEquipo: 'el vehículo',
    serie: 'Patente',
    ejemploSerie: 'AB 123 CD',
    ejemploModelo: 'Gol Trend 1.6',
    tipos: ['Auto', 'Camioneta', 'Moto', 'Utilitario', 'Camión'],
    marcas: ['Volkswagen', 'Fiat', 'Renault', 'Ford', 'Chevrolet', 'Peugeot', 'Toyota', 'Citroën', 'Nissan', 'Honda', 'Jeep', 'Hyundai', 'Kia', 'Mercedes-Benz', 'Suzuki', 'Yamaha', 'Motomel', 'Zanella'],
    fallas: ['Service', 'Frenos', 'Motor', 'Tren delantero', 'Electricidad', 'Embrague', 'No arranca', 'Pierde líquido', 'Aire', 'Ruido'],
    control: [
      { id: 'testigos', texto: 'Testigos encendidos en el tablero', tipo: 'texto' },
      { id: 'auxilio', texto: 'Tiene rueda de auxilio', tipo: 'si_no' },
      { id: 'gato', texto: 'Tiene gato y llave', tipo: 'si_no' },
      { id: 'papeles', texto: 'Deja los papeles', tipo: 'si_no' },
      { id: 'golpes', texto: 'Tiene golpes o rayones', tipo: 'si_no' },
      { id: 'objetos', texto: 'Objetos de valor adentro', tipo: 'texto' },
    ],
    fotos: ['Frente', 'Lado izquierdo', 'Atrás', 'Lado derecho', 'Tablero', 'Interior'],
    fotosEntrega: ['Trabajo terminado', 'Repuesto cambiado'],
    kilometros: true,
    condiciones:
      'El taller revisa y repara lo indicado en esta orden. Cualquier trabajo adicional se avisa y se presupuesta antes de hacerlo. ' +
      'Los repuestos reemplazados quedan a disposición del cliente hasta el momento del retiro. ' +
      'Las fotos y el control de ingreso muestran el estado del vehículo al recibirlo. ' +
      'La reparación tiene garantía por el plazo que figura en la constancia de entrega.',
  },
  celulares: {
    nombre: 'Celulares e informática',
    equipo: 'Equipo',
    elEquipo: 'el equipo',
    serie: 'IMEI o serie',
    ejemploSerie: '356 938 035 643 809',
    ejemploModelo: 'Galaxy A54',
    tipos: ['Celular', 'Notebook', 'PC', 'Tablet', 'Consola', 'Impresora', 'Otro'],
    marcas: ['Samsung', 'Motorola', 'Apple', 'Xiaomi', 'TCL', 'Huawei', 'LG', 'Lenovo', 'HP', 'Dell', 'Asus', 'Acer', 'Sony', 'Bangho', 'Epson', 'Brother'],
    fallas: ['Pantalla', 'Batería', 'No carga', 'No enciende', 'Software', 'Se mojó', 'Cámara', 'Audio', 'Lento', 'Limpieza'],
    control: [
      { id: 'enciende', texto: 'Enciende', tipo: 'si_no' },
      { id: 'tactil', texto: 'Funciona el táctil o el teclado', tipo: 'si_no' },
      { id: 'camaras', texto: 'Funcionan las cámaras', tipo: 'si_no' },
      { id: 'mojado', texto: 'Señales de humedad', tipo: 'si_no' },
      { id: 'cuenta', texto: 'El cliente conoce su cuenta y clave', tipo: 'si_no' },
      { id: 'accesorios', texto: 'Accesorios que deja', tipo: 'texto' },
    ],
    fotos: ['Frente', 'Dorso', 'Bordes', 'Pantalla encendida'],
    fotosEntrega: ['Funcionando'],
    kilometros: false,
    condiciones:
      'El servicio técnico revisa y repara lo indicado en esta orden. Cualquier trabajo adicional se avisa y se presupuesta antes de hacerlo. ' +
      'Recomendamos hacer una copia de seguridad: no nos responsabilizamos por la pérdida de información. ' +
      'Las fotos y el control de ingreso muestran el estado del equipo al recibirlo. ' +
      'La reparación tiene garantía por el plazo que figura en la constancia de entrega. No cubre golpes ni humedad posteriores.',
  },
}
