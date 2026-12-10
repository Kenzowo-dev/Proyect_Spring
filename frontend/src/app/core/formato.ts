import { Pipe, PipeTransform } from '@angular/core';
import { EstadoInventario, EstadoPago, EstadoPedido, MetodoPago } from './modelos';
import { TIENDA } from './tienda';

const soles = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
const hora = new Intl.DateTimeFormat('es-PE', { timeZone: TIENDA.zona, hour: 'numeric', minute: '2-digit' });
const fechaCorta = new Intl.DateTimeFormat('es-PE', { timeZone: TIENDA.zona, day: 'numeric', month: 'short' });
const fechaLarga = new Intl.DateTimeFormat('es-PE', {
  timeZone: TIENDA.zona, weekday: 'long', day: 'numeric', month: 'long',
});
const diaSemana = new Intl.DateTimeFormat('es-PE', { timeZone: 'UTC', weekday: 'short' });

export function moneda(valor: number | null | undefined): string {
  return soles.format(valor ?? 0);
}

export function horaDe(fecha: string | Date): string {
  return hora.format(new Date(fecha));
}

/** "Hoy, 10:42 a. m.", "Ayer, 7:15 p. m." o "3 dic., 9:00 a. m.". */
export function momento(fecha: string | Date): string {
  const valor = new Date(fecha);
  const dia = fechaCorta.format(valor);
  const hoy = fechaCorta.format(new Date());
  const ayer = fechaCorta.format(new Date(Date.now() - 86_400_000));
  const prefijo = dia === hoy ? 'Hoy' : dia === ayer ? 'Ayer' : dia;
  return `${prefijo}, ${hora.format(valor)}`;
}

export function fechaCompleta(fecha: string | Date): string {
  const texto = fechaLarga.format(new Date(fecha));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Etiqueta corta del día para el gráfico de ventas ("lun", "mar"...). La fecha llega como AAAA-MM-DD. */
export function diaCorto(fechaIso: string): string {
  return diaSemana.format(new Date(fechaIso + 'T12:00:00Z')).replace('.', '');
}

/** "hace 4 min" para el tablero de pedidos. */
export function haceCuanto(fecha: string, ahora = Date.now()): string {
  const minutos = Math.max(0, Math.floor((ahora - new Date(fecha).getTime()) / 60_000));
  if (minutos < 1) return 'recién';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  return momento(fecha);
}

export const ESTADOS_PEDIDO: Record<EstadoPedido, { etiqueta: string; clase: string; detalle: string }> = {
  RECIBIDO: {
    etiqueta: 'Recibido',
    clase: 'chip-info',
    detalle: 'Recibimos tu pedido. En unos minutos empezamos a prepararlo.',
  },
  PREPARANDO: {
    etiqueta: 'Preparando',
    clase: 'chip-alerta',
    detalle: 'Tu pedido ya está en la barra.',
  },
  LISTO: {
    etiqueta: 'Listo para recoger',
    clase: 'chip-ok',
    detalle: 'Acércate a la caja y di tu código.',
  },
  ENTREGADO: {
    etiqueta: 'Entregado',
    clase: 'chip-neutro',
    detalle: 'Ya recogiste tu pedido. Gracias por venir.',
  },
  CANCELADO: {
    etiqueta: 'Cancelado',
    clase: 'chip-error',
    detalle: 'Este pedido se canceló.',
  },
};

export const ETAPAS: EstadoPedido[] = ['RECIBIDO', 'PREPARANDO', 'LISTO', 'ENTREGADO'];

export function textoPago(metodo: MetodoPago, estado: EstadoPago, marca?: string | null, ultimos4?: string | null): string {
  if (metodo === 'TARJETA') {
    const tarjeta = marca ? `${nombreMarca(marca)} terminada en ${ultimos4}` : 'Tarjeta';
    if (estado === 'REEMBOLSADO') return `${tarjeta}, reembolsado`;
    return `${tarjeta}, pagado`;
  }
  if (estado === 'PAGADO') return 'Pagado en caja';
  if (estado === 'ANULADO') return 'Pago en caja anulado';
  return 'Se paga al recoger';
}

export function nombreMarca(marca: string): string {
  return { VISA: 'Visa', MASTERCARD: 'Mastercard', AMEX: 'American Express' }[marca] ?? marca;
}

export const ESTADOS_INVENTARIO: Record<EstadoInventario, { etiqueta: string; clase: string }> = {
  DISPONIBLE: { etiqueta: 'Disponible', clase: 'chip-ok' },
  BAJO: { etiqueta: 'Quedan pocas', clase: 'chip-alerta' },
  AGOTADO: { etiqueta: 'Agotado', clase: 'chip-error' },
  SIN_CONFIGURAR: { etiqueta: 'Sin límite', clase: 'chip-neutro' },
};

const SABORES = ['sabor-taro', 'sabor-matcha', 'sabor-fresa', 'sabor-mango', 'sabor-hielo', 'sabor-azucar'];

/** Color de fondo de la perla según la categoría: palabras conocidas primero, luego un color estable por nombre. */
export function saborDe(categoria: string | null | undefined): string {
  const texto = (categoria ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  if (texto.includes('calient') || texto.includes('cafe')) return 'sabor-azucar';
  if (texto.includes('frio') || texto.includes('helad')) return 'sabor-hielo';
  if (texto.includes('matcha') || texto.includes('verde')) return 'sabor-matcha';
  if (texto.includes('bubble') || texto.includes('bobba') || texto.includes('boba')) return 'sabor-taro';
  if (texto.includes('fruta') || texto.includes('fresa')) return 'sabor-fresa';
  let suma = 0;
  for (const letra of texto) suma = (suma * 31 + letra.charCodeAt(0)) >>> 0;
  return SABORES[suma % SABORES.length];
}

@Pipe({ name: 'soles' })
export class SolesPipe implements PipeTransform {
  transform(valor: number | null | undefined): string {
    return moneda(valor);
  }
}

@Pipe({ name: 'momento' })
export class MomentoPipe implements PipeTransform {
  transform(valor: string | null | undefined): string {
    return valor ? momento(valor) : '';
  }
}

@Pipe({ name: 'hora' })
export class HoraPipe implements PipeTransform {
  transform(valor: string | null | undefined): string {
    return valor ? horaDe(valor) : '';
  }
}
