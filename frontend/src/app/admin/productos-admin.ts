import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { debounceTime, Subject, switchMap, tap, catchError, EMPTY } from 'rxjs';
import { Perla } from '../compartido/bebida-ui';
import { Dialogo } from '../compartido/dialogo';
import { Icono } from '../compartido/icono';
import { AdminService, FiltrosProducto } from '../core/api.service';
import { AvisosService } from '../core/avisos.service';
import { mensajeDeError } from '../core/errores';
import { SolesPipe } from '../core/formato';
import { Producto } from '../core/modelos';

@Component({
  selector: 'pb-productos-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Icono, Perla, Dialogo, SolesPipe],
  templateUrl: './productos-admin.html',
  styles: `
    .precio-entrada { width: 110px; min-height: 38px; text-align: right; }
    .precio-entrada.cambiado { border-color: var(--te); background: var(--te-claro); }
    .barra-lote {
      position: sticky; bottom: 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px;
      flex-wrap: wrap; padding: 14px 18px; border-radius: 16px; background: var(--panda); color: var(--leche); box-shadow: var(--sombra-flotante);
    }
    .destacado { color: #b8742d; }
    .recargando { opacity: .55; transition: opacity .2s ease; }
    .descripcion { max-width: 36ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  `,
})
export class ProductosAdmin {
  private readonly admin = inject(AdminService);
  private readonly avisos = inject(AvisosService);

  protected readonly productos = signal<Producto[] | null>(null);
  protected readonly categorias = signal<string[]>([]);
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly texto = signal('');
  protected readonly categoria = signal('');
  protected readonly minimo = signal<number | null>(null);
  protected readonly maximo = signal<number | null>(null);
  protected readonly errorRango = computed(() => {
    const min = this.minimo();
    const max = this.maximo();
    return min != null && max != null && min > max ? 'El precio mínimo no puede ser mayor que el máximo.' : null;
  });

  protected readonly editandoPrecios = signal(false);
  protected readonly precios = signal<Record<number, number>>({});
  protected readonly guardandoPrecios = signal(false);
  protected readonly cambios = computed(() => {
    const lista = this.productos() ?? [];
    const editados = this.precios();
    return lista.filter(p => editados[p.id] != null && Math.abs(editados[p.id] - p.precio) > 0.0001)
      .map(p => ({ id: p.id, precio: Math.round(editados[p.id] * 100) / 100 }));
  });
  protected readonly preciosInvalidos = computed(() => this.cambios().some(c => !(c.precio > 0)));

  protected readonly porEliminar = signal<Producto | null>(null);
  protected readonly eliminando = signal(false);

  private readonly buscar$ = new Subject<FiltrosProducto>();

  constructor() {
    this.admin.nombresCategorias().subscribe({ next: c => this.categorias.set(c), error: () => {} });
    // Cada cambio de filtro consulta GET /api/productos con los parámetros; el servidor filtra en la base de datos.
    const busqueda = this.buscar$.pipe(
      debounceTime(250),
      tap(() => this.cargando.set(true)),
      switchMap(filtros => this.admin.productos(filtros).pipe(catchError(e => {
        this.cargando.set(false);
        this.error.set(mensajeDeError(e, 'No pudimos cargar los productos.'));
        if (this.productos() === null) this.productos.set([]);
        return EMPTY;
      }))),
    ).subscribe(lista => {
      this.productos.set(lista);
      this.cargando.set(false);
      this.error.set(null);
    });
    inject(DestroyRef).onDestroy(() => busqueda.unsubscribe());
    this.filtrar();
  }

  protected filtrar() {
    if (this.errorRango()) return;
    this.buscar$.next({ texto: this.texto(), categoria: this.categoria(), minimo: this.minimo(), maximo: this.maximo() });
  }

  protected limpiar() {
    this.texto.set('');
    this.categoria.set('');
    this.minimo.set(null);
    this.maximo.set(null);
    this.filtrar();
  }

  protected numero(valor: unknown): number | null {
    if (valor === '' || valor == null) return null;
    const n = Number(valor);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  protected alternarPrecios() {
    this.editandoPrecios.update(v => !v);
    this.precios.set({});
  }

  protected cambiarPrecio(id: number, valor: unknown) {
    const n = Number(valor);
    this.precios.update(p => ({ ...p, [id]: Number.isFinite(n) ? n : 0 }));
  }

  protected precioEditado(p: Producto): number {
    return this.precios()[p.id] ?? p.precio;
  }

  /** PATCH /api/productos/precios: todos los cambios se guardan juntos o ninguno (transacción). */
  protected guardarPrecios() {
    const cambios = this.cambios();
    if (cambios.length === 0 || this.preciosInvalidos()) return;
    this.guardandoPrecios.set(true);
    this.admin.actualizarPrecios(cambios).subscribe({
      next: actualizados => {
        this.guardandoPrecios.set(false);
        const porId = new Map(actualizados.map(p => [p.id, p]));
        this.productos.update(lista => (lista ?? []).map(p => porId.get(p.id) ?? p));
        this.precios.set({});
        this.editandoPrecios.set(false);
        this.avisos.ok(`Guardamos ${cambios.length === 1 ? '1 precio nuevo' : cambios.length + ' precios nuevos'}.`);
      },
      error: e => {
        this.guardandoPrecios.set(false);
        this.avisos.error(mensajeDeError(e, 'No se guardó ningún precio. Revisa los valores e inténtalo otra vez.'));
      },
    });
  }

  protected eliminar() {
    const producto = this.porEliminar();
    if (!producto) return;
    this.eliminando.set(true);
    this.admin.eliminarProducto(producto.id).subscribe({
      next: () => {
        this.eliminando.set(false);
        this.porEliminar.set(null);
        this.productos.update(lista => (lista ?? []).filter(p => p.id !== producto.id));
        this.avisos.ok(`Eliminaste «${producto.nombre}» del menú.`);
      },
      error: e => {
        this.eliminando.set(false);
        this.porEliminar.set(null);
        this.avisos.error(mensajeDeError(e, 'No pudimos eliminar el producto.'));
        this.filtrar();
      },
    });
  }
}
