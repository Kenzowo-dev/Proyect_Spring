import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Perla, SelectorCantidad, TarjetaBebida } from '../compartido/bebida-ui';
import { Icono } from '../compartido/icono';
import { CatalogoService } from '../core/api.service';
import { AvisosService } from '../core/avisos.service';
import { CarritoService, describir, MAX_CANTIDAD, normalizar, precioPersonalizado } from '../core/carrito.service';
import { SolesPipe } from '../core/formato';
import { CatalogoOpciones, Producto } from '../core/modelos';
import { SesionService } from '../core/sesion.service';
import { anclaDe } from './menu';

@Component({
  selector: 'pb-bebida',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icono, Perla, SelectorCantidad, TarjetaBebida, SolesPipe],
  templateUrl: './bebida.html',
  styleUrl: './bebida.css',
})
export class Bebida {
  private readonly catalogo = inject(CatalogoService);
  private readonly carrito = inject(CarritoService);
  private readonly avisos = inject(AvisosService);
  private readonly titulo = inject(Title);
  protected readonly sesion = inject(SesionService);

  /** Viene de la ruta /menu/:id. */
  readonly id = input.required<string>();

  protected readonly producto = signal<Producto | null>(null);
  protected readonly opciones = signal<CatalogoOpciones | null>(null);
  protected readonly relacionados = signal<Producto[]>([]);
  protected readonly error = signal<string | null>(null);

  protected readonly tamano = signal('REGULAR');
  protected readonly azucar = signal(100);
  protected readonly hielo = signal<string | null>('NORMAL');
  protected readonly extras = signal<string[]>([]);
  protected readonly cantidad = signal(1);
  protected readonly maximo = MAX_CANTIDAD;
  protected readonly ancla = anclaDe;

  protected readonly caliente = computed(() => this.producto()?.temperatura === 'CALIENTE');
  protected readonly personalizacion = computed(() => ({
    tamano: this.tamano(),
    azucar: this.azucar(),
    hielo: this.caliente() ? null : this.hielo(),
    extras: this.extras(),
  }));
  protected readonly precioUnitario = computed(() => {
    const producto = this.producto();
    const opciones = this.opciones();
    return producto && opciones ? precioPersonalizado(producto.precio, this.personalizacion(), opciones) : 0;
  });
  protected readonly detalle = computed(() => {
    const producto = this.producto();
    const opciones = this.opciones();
    return producto && opciones ? describir(normalizar(this.personalizacion(), producto.temperatura, opciones), opciones) : '';
  });
  protected readonly maxExtras = computed(() => this.opciones()?.maxExtras ?? 3);

  constructor() {
    effect(() => {
      const id = Number(this.id());
      untracked(() => this.cargar(id));
    });
  }

  private cargar(id: number) {
    this.producto.set(null);
    this.error.set(null);
    this.reiniciar();
    if (!Number.isInteger(id) || id <= 0) {
      this.error.set('Esta bebida no existe.');
      return;
    }
    forkJoin({ producto: this.catalogo.bebida(id), opciones: this.catalogo.opciones(), carta: this.catalogo.carta() }).subscribe({
      next: ({ producto, opciones, carta }) => {
        this.producto.set(producto);
        this.opciones.set(opciones);
        this.relacionados.set(carta.filter(p => p.categoria === producto.categoria && p.id !== producto.id && p.disponible).slice(0, 4));
        this.titulo.setTitle(`${producto.nombre} | Panda Bobba`);
      },
      error: (e: unknown) => {
        this.error.set(e instanceof HttpErrorResponse && e.status === 404
          ? 'Esta bebida ya no está en el menú.'
          : 'No pudimos cargar la bebida. Revisa tu conexión y vuelve a intentarlo.');
      },
    });
  }

  private reiniciar() {
    this.tamano.set('REGULAR');
    this.azucar.set(100);
    this.hielo.set('NORMAL');
    this.extras.set([]);
    this.cantidad.set(1);
  }

  protected etiquetaAzucar(nivel: number): string {
    return nivel === 0 ? 'Sin azúcar' : nivel === 100 ? 'Normal' : `${nivel} %`;
  }

  protected alternarExtra(codigo: string, marcado: boolean) {
    this.extras.update(lista => marcado
      ? (lista.length < this.maxExtras() && !lista.includes(codigo) ? [...lista, codigo] : lista)
      : lista.filter(c => c !== codigo));
  }

  protected agregar() {
    const producto = this.producto();
    const opciones = this.opciones();
    if (!producto || !opciones) return;
    if (this.carrito.agregar(producto, this.personalizacion(), this.cantidad(), opciones)) {
      const unidades = this.cantidad() === 1 ? '' : ` (${this.cantidad()})`;
      this.avisos.ok(`Agregaste ${producto.nombre}${unidades} a tu pedido.`, { etiqueta: 'Ir a pagar', ruta: '/pagar' });
      this.reiniciar();
    } else {
      this.avisos.error('No pudimos agregar la bebida. Tu pedido llegó al máximo de 50 bebidas distintas.');
    }
  }

  protected total(): number {
    return Math.round(this.precioUnitario() * 100) * this.cantidad() / 100;
  }
}
