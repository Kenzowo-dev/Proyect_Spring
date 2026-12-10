import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, shareReplay, timeout } from 'rxjs';
import { SILENCIOSO } from './interceptores';
import {
  CatalogoOpciones, Categoria, Cuenta, DatosProducto, EstadoPedido, ImagenSubida, Integrante, Inventario,
  Pedido, Producto, Resumen, SeccionMenu, SolicitudPedido, Usuario,
} from './modelos';

/** Menú público (sin sesión). */
@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private readonly http = inject(HttpClient);
  private opcionesCache?: Observable<CatalogoOpciones>;

  carta(): Observable<Producto[]> {
    return this.http.get<Producto[]>('/api/carta');
  }

  bebida(id: number): Observable<Producto> {
    return this.http.get<Producto>(`/api/carta/${id}`);
  }

  secciones(): Observable<SeccionMenu[]> {
    return this.http.get<SeccionMenu[]>('/api/carta/categorias');
  }

  /** Tamaños, azúcar, hielo y toppings. Se pide una vez por visita. */
  opciones(): Observable<CatalogoOpciones> {
    this.opcionesCache ??= this.http.get<CatalogoOpciones>('/api/carta/opciones').pipe(shareReplay({ bufferSize: 1, refCount: false }));
    return this.opcionesCache;
  }

  equipo(): Observable<Integrante[]> {
    return this.http.get<Integrante[]>('/api/nosotros');
  }
}

/** Pedidos del cliente. */
@Injectable({ providedIn: 'root' })
export class PedidosService {
  private readonly http = inject(HttpClient);

  crear(solicitud: SolicitudPedido): Observable<Pedido> {
    return this.http.post<Pedido>('/api/pedidos', solicitud).pipe(timeout(20_000));
  }

  mios(): Observable<Pedido[]> {
    return this.http.get<Pedido[]>('/api/pedidos/mios');
  }

  ver(id: number, silencioso = false): Observable<Pedido> {
    return this.http.get<Pedido>(`/api/pedidos/${id}`, { context: new HttpContext().set(SILENCIOSO, silencioso) });
  }

  cancelar(id: number): Observable<Pedido> {
    return this.http.post<Pedido>(`/api/pedidos/${id}/cancelacion`, {});
  }
}

/** Datos de la cuenta con sesión (cliente o administrador). */
@Injectable({ providedIn: 'root' })
export class PerfilService {
  private readonly http = inject(HttpClient);

  cuenta(): Observable<Cuenta> {
    return this.http.get<Cuenta>('/api/auth/me');
  }

  cambiarNombre(nombreCompleto: string): Observable<{ nombreCompleto: string }> {
    return this.http.patch<{ nombreCompleto: string }>('/api/auth/profile', { nombreCompleto });
  }

  cambiarClave(actual: string, nueva: string): Observable<void> {
    return this.http.patch<void>('/api/auth/password', { actual, nueva });
  }
}

export interface FiltrosProducto {
  texto?: string;
  categoria?: string;
  minimo?: number | null;
  maximo?: number | null;
}

/** Operaciones del panel. Todas exigen ROLE_ADMIN en el backend. */
@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);

  resumen(): Observable<Resumen> {
    return this.http.get<Resumen>('/api/admin/resumen');
  }

  pedidos(silencioso = false): Observable<Pedido[]> {
    return this.http.get<Pedido[]>('/api/pedidos', { context: new HttpContext().set(SILENCIOSO, silencioso) });
  }

  cambiarEstado(id: number, estado: EstadoPedido): Observable<Pedido> {
    return this.http.patch<Pedido>(`/api/pedidos/${id}`, { estado });
  }

  productos(filtros: FiltrosProducto = {}): Observable<Producto[]> {
    let params = new HttpParams();
    if (filtros.texto?.trim()) params = params.set('texto', filtros.texto.trim());
    if (filtros.categoria) params = params.set('categoria', filtros.categoria);
    if (filtros.minimo != null) params = params.set('minimo', filtros.minimo);
    if (filtros.maximo != null) params = params.set('maximo', filtros.maximo);
    return this.http.get<Producto[]>('/api/productos', { params });
  }

  producto(id: number): Observable<Producto> {
    return this.http.get<Producto>(`/api/productos/${id}`);
  }

  crearProducto(datos: DatosProducto): Observable<Producto> {
    return this.http.post<Producto>('/api/productos', datos);
  }

  actualizarProducto(id: number, datos: DatosProducto): Observable<Producto> {
    return this.http.put<Producto>(`/api/productos/${id}`, datos);
  }

  eliminarProducto(id: number): Observable<void> {
    return this.http.delete<void>(`/api/productos/${id}`);
  }

  actualizarPrecios(cambios: { id: number; precio: number }[]): Observable<Producto[]> {
    return this.http.patch<Producto[]>('/api/productos/precios', { cambios });
  }

  nombresCategorias(): Observable<string[]> {
    return this.http.get<string[]>('/api/categorias');
  }

  categorias(): Observable<Categoria[]> {
    return this.http.get<Categoria[]>('/api/admin/categorias');
  }

  crearCategoria(datos: { nombre: string; descripcion: string | null }): Observable<Categoria> {
    return this.http.post<Categoria>('/api/admin/categorias', datos);
  }

  actualizarCategoria(id: number, datos: { nombre: string; descripcion: string | null }): Observable<Categoria> {
    return this.http.put<Categoria>(`/api/admin/categorias/${id}`, datos);
  }

  eliminarCategoria(id: number): Observable<void> {
    return this.http.delete<void>(`/api/admin/categorias/${id}`);
  }

  inventario(): Observable<Inventario[]> {
    return this.http.get<Inventario[]>('/api/admin/inventario');
  }

  ajustarInventario(id: number, cambio: { stockActual: number; stockMinimo: number } | { sinLimite: true }): Observable<Inventario> {
    return this.http.patch<Inventario>(`/api/admin/inventario/${id}`, cambio);
  }

  usuarios(): Observable<Usuario[]> {
    return this.http.get<Usuario[]>('/api/admin/usuarios');
  }

  cambiarAcceso(id: number, enabled: boolean): Observable<Usuario> {
    return this.http.patch<Usuario>(`/api/admin/usuarios/${id}`, { enabled });
  }

  imagenes(): Observable<ImagenSubida[]> {
    return this.http.get<ImagenSubida[]>('/api/admin/imagenes');
  }

  subirImagen(archivo: File): Observable<ImagenSubida> {
    const datos = new FormData();
    datos.append('archivo', archivo);
    return this.http.post<ImagenSubida>('/api/admin/imagenes', datos);
  }
}
