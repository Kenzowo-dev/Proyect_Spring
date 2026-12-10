import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono } from '../compartido/icono';
import { PedidosService } from '../core/api.service';
import { AvisosService } from '../core/avisos.service';
import { mensajeDeError } from '../core/errores';
import { ESTADOS_PEDIDO, MomentoPipe, SolesPipe, textoPago } from '../core/formato';
import { Pedido } from '../core/modelos';
import { RepetirPedido } from '../core/repetir';

@Component({
  selector: 'pb-mis-pedidos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterLink, Icono, SolesPipe, MomentoPipe],
  template: `
    <div class="contenedor">
      <header class="encabezado">
        <h1 class="display-l">Mis pedidos</h1>
        <a class="btn btn-primario" routerLink="/menu">Hacer un pedido</a>
      </header>

      @if (pedidos() === null) {
        <div class="pila">
          @for (i of [1, 2, 3]; track i) { <div class="esqueleto" style="height: 112px; border-radius: 20px"></div> }
        </div>
      } @else if (error()) {
        <p class="nota nota-error"><pb-icono nombre="alerta" />{{ error() }}</p>
      } @else if (pedidos()!.length === 0) {
        <div class="vacio panel">
          <span class="vacio-icono"><pb-icono nombre="recibo" [tamano]="28" /></span>
          <p>Todavía no tienes pedidos. Cuando hagas uno, aquí verás su estado y podrás repetirlo.</p>
          <a class="btn btn-primario" routerLink="/menu">Ver el menú</a>
        </div>
      } @else {
        @if (enCurso().length > 0) {
          <section class="grupo" aria-labelledby="titulo-curso">
            <h2 class="display-s" id="titulo-curso">En curso</h2>
            <ul class="lista">
              @for (p of enCurso(); track p.id) {
                <ng-container *ngTemplateOutlet="fila; context: { $implicit: p }" />
              }
            </ul>
          </section>
        }
        @if (anteriores().length > 0) {
          <section class="grupo" aria-labelledby="titulo-anteriores">
            <h2 class="display-s" id="titulo-anteriores">Anteriores</h2>
            <ul class="lista">
              @for (p of anteriores(); track p.id) {
                <ng-container *ngTemplateOutlet="fila; context: { $implicit: p }" />
              }
            </ul>
          </section>
        }
      }
    </div>

    <ng-template #fila let-p>
      <li class="pedido">
        <div class="pila-s">
          <div class="fila fila-envolver">
            <strong class="cifra codigo">{{ p.codigo }}</strong>
            <span [class]="'chip ' + estadoDe(p).clase">{{ estadoDe(p).etiqueta }}</span>
          </div>
          <span class="texto-suave texto-pequeno">{{ p.creadoEn | momento }}, {{ pago(p) }}</span>
          <span class="resumen-items">{{ resumen(p) }}</span>
        </div>
        <div class="lado">
          <strong class="precio">{{ p.total | soles }}</strong>
          <div class="fila">
            @if (p.estado === 'ENTREGADO' || p.estado === 'CANCELADO') {
              <button type="button" class="btn btn-sm btn-secundario" (click)="repetir(p)">Volver a pedir</button>
            }
            <a class="btn btn-sm btn-primario" [routerLink]="['/pedidos', p.id]">Ver pedido</a>
          </div>
        </div>
      </li>
    </ng-template>
  `,
  styles: `
    .encabezado { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px; padding: 36px 0 28px; }
    .grupo { display: grid; gap: 14px; margin-bottom: 36px; }
    .lista { list-style: none; display: grid; gap: 12px; }
    .pedido {
      display: flex; justify-content: space-between; align-items: center; gap: 20px; flex-wrap: wrap;
      padding: 18px 20px; border: 1px solid var(--linea); border-radius: var(--r-panel);
    }
    .codigo { font-size: 1.05rem; }
    .resumen-items { color: var(--tinta); }
    .lado { display: grid; gap: 10px; justify-items: end; }
    @media (max-width: 560px) { .lado { justify-items: start; } }
  `,
})
export class MisPedidos {
  private readonly servicio = inject(PedidosService);
  private readonly avisos = inject(AvisosService);
  private readonly repetidor = inject(RepetirPedido);

  protected readonly pedidos = signal<Pedido[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly estados = ESTADOS_PEDIDO;
  protected readonly enCurso = computed(() => (this.pedidos() ?? []).filter(p => !['ENTREGADO', 'CANCELADO'].includes(p.estado)));
  protected readonly anteriores = computed(() => (this.pedidos() ?? []).filter(p => ['ENTREGADO', 'CANCELADO'].includes(p.estado)));

  constructor() {
    this.servicio.mios().subscribe({
      next: lista => this.pedidos.set(lista),
      error: e => {
        this.pedidos.set([]);
        this.error.set(mensajeDeError(e, 'No pudimos cargar tus pedidos.'));
      },
    });
  }

  protected estadoDe(p: Pedido) {
    return ESTADOS_PEDIDO[p.estado];
  }

  protected resumen(p: Pedido): string {
    return p.items.map(i => `${i.cantidad} × ${i.nombre}`).join(', ');
  }

  protected pago(p: Pedido): string {
    return textoPago(p.pago.metodo, p.pago.estado, p.pago.marca, p.pago.ultimos4);
  }

  protected repetir(p: Pedido) {
    this.repetidor.repetir(p).subscribe(({ agregadas, faltantes }) => {
      if (agregadas > 0) this.avisos.ok('Agregamos las bebidas a tu pedido.', { etiqueta: 'Ir a pagar', ruta: '/pagar' });
      if (faltantes.length > 0) this.avisos.info(`Hoy no hay ${faltantes.join(', ')}.`);
    });
  }
}
