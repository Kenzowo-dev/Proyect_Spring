/**
 * Datos de la tienda que se muestran en la web y se usan para ofrecer horas de recojo.
 * IMPORTANTE: el horario es un valor de ejemplo. Cámbialo por el horario real de Panda Bobba.
 */
export const TIENDA = {
  nombre: 'Panda Bobba',
  ciudad: 'Trujillo, La Libertad',
  instagram: 'https://www.instagram.com/pandabobba_trujillo/',
  instagramUsuario: '@pandabobba_trujillo',
  zona: 'America/Lima',
  /** Horas en formato 24 h, hora de Lima. */
  apertura: 9,
  cierre: 23,
  /** Lo que tarda la barra en tener listo un pedido normal. */
  preparacion: 'entre 15 y 20 minutos',
  inicioMarca: 2023,
};

// Perú no usa horario de verano: la hora de Lima siempre es UTC−5.
const DESFASE_LIMA_MS = -5 * 60 * 60 * 1000;
const MINUTO = 60_000;

function horaLima(instante: number): { hora: number; minuto: number } {
  const lima = new Date(instante + DESFASE_LIMA_MS);
  return { hora: lima.getUTCHours(), minuto: lima.getUTCMinutes() };
}

/** Instante (ms) de una hora de Lima en el día de `referencia` (más `dias`). */
function instanteLima(referencia: number, hora: number, dias = 0): number {
  const lima = new Date(referencia + DESFASE_LIMA_MS);
  const utc = Date.UTC(lima.getUTCFullYear(), lima.getUTCMonth(), lima.getUTCDate() + dias, hora, 0, 0);
  return utc - DESFASE_LIMA_MS;
}

export function tiendaAbierta(ahora = Date.now()): boolean {
  const { hora, minuto } = horaLima(ahora);
  const minutos = hora * 60 + minuto;
  // Se aceptan pedidos "lo antes posible" hasta 20 minutos antes del cierre.
  return minutos >= TIENDA.apertura * 60 && minutos <= TIENDA.cierre * 60 - 20;
}

/**
 * Horas de recojo cada 15 minutos: desde 20 minutos después de ahora y dentro del horario.
 * Si hoy ya no queda horario, ofrece las del día siguiente (el backend acepta hasta 24 horas).
 */
export function horariosDeRecojo(ahora = Date.now()): { valor: string; dia: 'hoy' | 'mañana'; instante: number }[] {
  const salida: { valor: string; dia: 'hoy' | 'mañana'; instante: number }[] = [];
  const limite = ahora + 23 * 60 * MINUTO;
  for (const dias of [0, 1]) {
    const desde = Math.max(ahora + 20 * MINUTO, instanteLima(ahora, TIENDA.apertura, dias) + 15 * MINUTO);
    const hasta = instanteLima(ahora, TIENDA.cierre, dias) - 15 * MINUTO;
    let actual = Math.ceil(desde / (15 * MINUTO)) * 15 * MINUTO;
    while (actual <= hasta && actual <= limite) {
      salida.push({ valor: new Date(actual).toISOString(), dia: dias === 0 ? 'hoy' : 'mañana', instante: actual });
      actual += 15 * MINUTO;
    }
    if (salida.length > 0 && dias === 0) break;
  }
  return salida;
}

export function textoHorario(): string {
  const formato = (h: number) => `${h}:00`;
  return `Todos los días, de ${formato(TIENDA.apertura)} a ${formato(TIENDA.cierre)}`;
}
