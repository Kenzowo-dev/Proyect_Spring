import { computed, Injectable, signal } from '@angular/core';
import { CatalogoOpciones, Personalizacion, Producto, Temperatura } from './modelos';

export interface LineaCarrito {
  clave: string;
  productoId: number;
  nombre: string;
  imagen: string;
  categoria: string;
  temperatura: Temperatura;
  precioBase: number;
  precioUnitario: number;
  cantidad: number;
  personalizacion: Personalizacion;
  detalle: string;
  disponible: boolean;
}

const CLAVE = 'panda-bobba.carrito.v3';
export const MAX_CANTIDAD = 99;
const MAX_LINEAS = 50;

const centimos = (valor: number) => Math.round(valor * 100);

/** Precio de una bebida personalizada. Usa los mismos recargos que Personalizacion.java. */
export function precioPersonalizado(base: number, p: Personalizacion, opciones: CatalogoOpciones): number {
  let total = centimos(base);
  total += centimos(opciones.tamanos.find(t => t.codigo === p.tamano)?.recargo ?? 0);
  for (const codigo of p.extras) {
    total += centimos(opciones.extras.find(e => e.codigo === codigo)?.precio ?? 0);
  }
  return total / 100;
}

/** Ordena los toppings y quita el hielo de bebidas calientes, igual que el backend. */
export function normalizar(p: Personalizacion, temperatura: Temperatura, opciones: CatalogoOpciones): Personalizacion {
  const orden = opciones.extras.map(e => e.codigo);
  const extras = [...new Set(p.extras)].sort((a, b) => orden.indexOf(a) - orden.indexOf(b));
  return { tamano: p.tamano, azucar: p.azucar, hielo: temperatura === 'CALIENTE' ? null : (p.hielo ?? 'NORMAL'), extras };
}

/** "Grande (22 oz), 50 % de azúcar, poco hielo, con jelly de coco": el mismo texto que guarda el pedido. */
export function describir(p: Personalizacion, opciones: CatalogoOpciones): string {
  const partes: string[] = [];
  const tamano = opciones.tamanos.find(t => t.codigo === p.tamano);
  if (tamano) partes.push(`${tamano.nombre} (${tamano.medida})`);
  partes.push(p.azucar === 0 ? 'sin azúcar' : p.azucar === 100 ? 'azúcar normal' : `${p.azucar} % de azúcar`);
  const hielo = opciones.hielo.find(h => h.codigo === p.hielo);
  if (hielo) partes.push(hielo.nombre.toLowerCase());
  const extras = p.extras.map(codigo => opciones.extras.find(e => e.codigo === codigo)?.nombre.toLowerCase()).filter(Boolean) as string[];
  if (extras.length === 1) partes.push(`con ${extras[0]}`);
  if (extras.length > 1) partes.push(`con ${extras.slice(0, -1).join(', ')} y ${extras[extras.length - 1]}`);
  return partes.join(', ');
}

function claveDe(productoId: number, p: Personalizacion): string {
  return `${productoId}#${p.tamano}|${p.azucar}|${p.hielo ?? '-'}|${p.extras.join(',')}`;
}

function leer(): LineaCarrito[] {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE) ?? '[]');
    return Array.isArray(datos) ? datos.filter(l => typeof l?.clave === 'string' && Number.isInteger(l.cantidad)) : [];
  } catch {
    return [];
  }
}

/**
 * Carrito del navegador (localStorage). Sirve sin sesión: al confirmar se pide ingresar
 * y el carrito sigue ahí. Los precios se vuelven a verificar contra la API antes de pagar.
 */
@Injectable({ providedIn: 'root' })
export class CarritoService {
  private readonly estado = signal<LineaCarrito[]>(leer());
  readonly lineas = this.estado.asReadonly();
  readonly abierto = signal(false);
  readonly cantidad = computed(() => this.estado().reduce((suma, l) => suma + l.cantidad, 0));
  readonly subtotal = computed(() => this.estado().reduce((suma, l) => suma + centimos(l.precioUnitario) * l.cantidad, 0) / 100);
  readonly hayNoDisponibles = computed(() => this.estado().some(l => !l.disponible));

  constructor() {
    // Mantiene sincronizadas varias pestañas abiertas.
    try {
      window.addEventListener('storage', evento => {
        if (evento.key === CLAVE) this.estado.set(leer());
      });
    } catch {
      // Entorno sin window.
    }
  }

  agregar(producto: Producto, personalizacion: Personalizacion, cantidad: number, opciones: CatalogoOpciones): boolean {
    if (!producto.disponible || cantidad < 1) return false;
    const p = normalizar(personalizacion, producto.temperatura, opciones);
    const clave = claveDe(producto.id, p);
    const existente = this.estado().find(l => l.clave === clave);
    if (!existente && this.estado().length >= MAX_LINEAS) return false;
    if (existente) {
      this.cambiarCantidad(clave, Math.min(MAX_CANTIDAD, existente.cantidad + cantidad));
      return true;
    }
    const linea: LineaCarrito = {
      clave,
      productoId: producto.id,
      nombre: producto.nombre,
      imagen: producto.imagen,
      categoria: producto.categoria,
      temperatura: producto.temperatura,
      precioBase: producto.precio,
      precioUnitario: precioPersonalizado(producto.precio, p, opciones),
      cantidad: Math.min(MAX_CANTIDAD, cantidad),
      personalizacion: p,
      detalle: describir(p, opciones),
      disponible: true,
    };
    this.guardar([...this.estado(), linea]);
    return true;
  }

  cambiarCantidad(clave: string, cantidad: number) {
    if (!Number.isInteger(cantidad)) return;
    if (cantidad <= 0) {
      this.quitar(clave);
      return;
    }
    this.guardar(this.estado().map(l => l.clave === clave ? { ...l, cantidad: Math.min(MAX_CANTIDAD, cantidad) } : l));
  }

  quitar(clave: string) {
    this.guardar(this.estado().filter(l => l.clave !== clave));
  }

  vaciar() {
    this.guardar([]);
  }

  /**
   * Compara el carrito con la carta actual. Devuelve qué cambió para avisar al cliente
   * antes de pagar (el backend también rechaza precios desactualizados con 409).
   */
  sincronizar(carta: Producto[], opciones: CatalogoOpciones): { precios: boolean; agotados: string[] } {
    const porId = new Map(carta.map(p => [p.id, p]));
    let precios = false;
    const agotados: string[] = [];
    const lineas = this.estado().map(linea => {
      const producto = porId.get(linea.productoId);
      if (!producto || !producto.disponible) {
        agotados.push(linea.nombre);
        return { ...linea, disponible: false };
      }
      const precioUnitario = precioPersonalizado(producto.precio, linea.personalizacion, opciones);
      if (centimos(precioUnitario) !== centimos(linea.precioUnitario)) precios = true;
      return {
        ...linea,
        nombre: producto.nombre,
        imagen: producto.imagen,
        categoria: producto.categoria,
        precioBase: producto.precio,
        precioUnitario,
        detalle: describir(linea.personalizacion, opciones),
        disponible: true,
      };
    });
    this.guardar(lineas);
    return { precios, agotados };
  }

  private guardar(lineas: LineaCarrito[]) {
    this.estado.set(lineas);
    try {
      localStorage.setItem(CLAVE, JSON.stringify(lineas));
    } catch {
      // El carrito sigue en memoria.
    }
  }
}
