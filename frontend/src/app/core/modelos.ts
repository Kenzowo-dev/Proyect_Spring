/** Tipos que devuelve la API de Spring Boot. Los nombres coinciden con los records de Java. */

export type Rol = 'ROLE_USER' | 'ROLE_ADMIN';

export interface RespuestaSesion {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  username: string;
  roles: Rol[];
}

export interface Sesion {
  token: string;
  usuario: string;
  roles: Rol[];
  /** Momento (ms) en que vence el JWT. */
  expira: number;
  nombre?: string;
}

export interface Cuenta {
  username: string;
  roles: { authority: Rol }[];
  nombreCompleto: string;
  enabled: boolean;
}

export type Temperatura = 'FRIA' | 'CALIENTE';

export interface Producto {
  id: number;
  nombre: string;
  descripcion: string;
  categoria: string;
  precio: number;
  imagen: string;
  disponible: boolean;
  temperatura: Temperatura;
  destacado: boolean;
}

export interface DatosProducto {
  nombre: string;
  descripcion: string;
  categoria: string;
  precio: number;
  imagen: string;
  temperatura: Temperatura;
  destacado: boolean;
}

export interface SeccionMenu {
  nombre: string;
  descripcion: string | null;
}

export interface Personalizacion {
  tamano: string;
  azucar: number;
  hielo: string | null;
  extras: string[];
}

export interface CatalogoOpciones {
  tamanos: { codigo: string; nombre: string; medida: string; recargo: number }[];
  azucar: number[];
  hielo: { codigo: string; nombre: string }[];
  extras: { codigo: string; nombre: string; precio: number }[];
  maxExtras: number;
}

export type EstadoPedido = 'RECIBIDO' | 'PREPARANDO' | 'LISTO' | 'ENTREGADO' | 'CANCELADO';
export type MetodoPago = 'TARJETA' | 'TIENDA';
export type EstadoPago = 'PENDIENTE' | 'PAGADO' | 'REEMBOLSADO' | 'ANULADO';

export interface ItemPedido {
  productoId: number;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  detalle: string | null;
  imagen: string | null;
  personalizacion: Personalizacion | null;
}

export interface Pedido {
  id: number;
  codigo: string;
  usuario: string | null;
  nombre: string;
  telefono: string;
  total: number;
  estado: EstadoPedido;
  creadoEn: string;
  actualizadoEn: string;
  notas: string | null;
  recojo: string | null;
  pago: {
    metodo: MetodoPago;
    estado: EstadoPago;
    referencia: string | null;
    marca: string | null;
    ultimos4: string | null;
  };
  items: ItemPedido[];
}

export interface SolicitudPedido {
  solicitudId: string;
  nombre: string;
  telefono: string;
  items: { productoId: number; cantidad: number; precioUnitario: number; personalizacion: Personalizacion }[];
  notas: string | null;
  recojo: string | null;
  pago: { metodo: MetodoPago; token: string | null };
}

export interface VentaDia {
  fecha: string;
  total: number;
  pedidos: number;
}

export interface Resumen {
  productos: number;
  pendientes: number;
  entregados: number;
  cancelados: number;
  sinStockDefinido: number;
  stockBajo: number;
  usuariosActivos: number;
  recibidos: number;
  preparando: number;
  listos: number;
  ventasHoy: number;
  pedidosHoy: number;
  ticketPromedio: number;
  ventasSemana: VentaDia[];
  masPedidos: { nombre: string; unidades: number; ingresos: number }[];
}

export type EstadoInventario = 'SIN_CONFIGURAR' | 'AGOTADO' | 'BAJO' | 'DISPONIBLE';

export interface Inventario {
  id: number;
  nombre: string;
  categoria: string;
  imagen: string;
  stockActual: number | null;
  stockMinimo: number | null;
  estado: EstadoInventario;
}

export interface Usuario {
  id: number;
  username: string;
  nombreCompleto: string | null;
  enabled: boolean;
  roles: Rol[];
}

export interface Categoria {
  id: number;
  nombre: string;
  descripcion: string | null;
  productos: number;
}

export interface ImagenSubida {
  id: number;
  url: string;
  tipo: string;
  tamano: number;
  creadoEn: string;
}

export interface Integrante {
  nombre: string;
  cargo: string;
  descripcion: string;
}

/** Cuerpo de error de la API: siempre trae "message"; en errores de validación, también "fieldErrors". */
export interface ErrorApi {
  message?: string;
  fieldErrors?: Record<string, string>;
}
