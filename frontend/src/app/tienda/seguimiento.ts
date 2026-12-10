import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, EMPTY, Subscription, switchMap, timer } from 'rxjs';
import { Perla } from '../compartido/bebida-ui';
import { Dialogo } from '../compartido/dialogo';
import { Icono } from '../compartido/icono';
import { VasoProgreso } from '../compartido/vaso-progreso';
import { PedidosService } from '../core/api.service';
import { AvisosService } from '../core/avisos.service';
import { mensajeDeError } from '../core/errores';
import { ESTADOS_PEDIDO, ETAPAS, fechaCompleta, horaDe, momento, SolesPipe, textoPago } from '../core/formato';
import { Pedido } from '../core/modelos';
import { RepetirPedido } from '../core/repetir';

@Component({
  selector: 'pb-seguimiento',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icono, Perla, VasoProgreso, Dialogo, SolesPipe],
  templateUrl: './seguimiento.html',
  styleUrl: './seguimiento.css',
})
export class Seguimiento {
  private readonly pedidos = inject(PedidosService);
  private readonly avisos = inject(AvisosService);
  private readonly repetidor = inject(RepetirPedido);

  readonly id = input.required<string>();
  /** ?nuevo=1 cuando se llega desde el pago. */
  readonly nuevo = input<string>();

  protected readonly pedido = signal<Pedido | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly actualizado = signal<Date | null>(null);
  protected readonly confirmarCancelacion = signal(false);
  protected readonly cancelando = signal(false);
  protected readonly etapas = ETAPAS;
  protected readonly estados = ESTADOS_PEDIDO;
  protected readonly horaDe = horaDe;
  protected readonly momento = momento;

  protected readonly indice = computed(() => {
    const estado = this.pedido()?.estado;
    return estado ? ETAPAS.indexOf(estado) : -1;
  });
  protected readonly enCurso = computed(() => {
    const estado = this.pedido()?.estado;
    return estado === 'RECIBIDO' || estado === 'PREPARANDO' || estado === 'LISTO';
  });
  protected readonly pago = computed(() => {
    const p = this.pedido()?.pago;
    return p ? textoPago(p.metodo, p.estado, p.marca, p.ultimos4) : '';
  });
  protected readonly recojo = computed(() => {
    const p = this.pedido();
    if (!p) return '';
    return p.recojo ? `${fechaCompleta(p.recojo)}, ${horaDe(p.recojo)}` : 'Lo antes posible';
  });

  private sondeo?: Subscription;

  constructor() {
    effect(() => {
      const id = Number(this.id());
      untracked(() => this.seguir(id));
    });
    inject(DestroyRef).onDestroy(() => this.sondeo?.unsubscribe());
  }

  /** Carga el pedido y lo vuelve a consultar cada 15 segundos mientras siga en curso. */
  private seguir(id: number) {
    this.sondeo?.unsubscribe();
    this.pedido.set(null);
    this.error.set(null);
    let primera = true;
    this.sondeo = timer(0, 15_000).pipe(
      switchMap(() => this.pedidos.ver(id, !primera).pipe(
        catchError((error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.error.set('No encontramos ese pedido en tu cuenta.');
            this.sondeo?.unsubscribe();
          } else if (!this.pedido()) {
            this.error.set(mensajeDeError(error, 'No pudimos cargar tu pedido.'));
            this.sondeo?.unsubscribe();
          }
          // Si ya se mostraba el pedido, un corte de red no lo borra: se reintenta en la siguiente vuelta.
          return EMPTY;
        }),
      )),
    ).subscribe(pedido => {
      primera = false;
      const anterior = this.pedido()?.estado;
      this.pedido.set(pedido);
      this.actualizado.set(new Date());
      if (anterior && anterior !== pedido.estado && pedido.estado === 'LISTO') {
        this.avisos.ok(`Tu pedido ${pedido.codigo} está listo para recoger.`);
      }
      if (pedido.estado === 'ENTREGADO' || pedido.estado === 'CANCELADO') this.sondeo?.unsubscribe();
    });
  }

  protected cancelar() {
    const pedido = this.pedido();
    if (!pedido) return;
    this.cancelando.set(true);
    this.pedidos.cancelar(pedido.id).subscribe({
      next: actualizado => {
        this.pedido.set(actualizado);
        this.cancelando.set(false);
        this.confirmarCancelacion.set(false);
        this.sondeo?.unsubscribe();
        this.avisos.ok(actualizado.pago.metodo === 'TARJETA'
          ? 'Cancelaste el pedido. Devolvimos el pago a tu tarjeta.'
          : 'Cancelaste el pedido.');
      },
      error: (error: unknown) => {
        this.cancelando.set(false);
        this.confirmarCancelacion.set(false);
        this.avisos.error(mensajeDeError(error, 'No pudimos cancelar el pedido.'));
        // Puede que la barra ya lo haya empezado: se recarga para mostrar el estado real.
        this.seguir(Number(this.id()));
      },
    });
  }

  protected volverAPedir() {
    const pedido = this.pedido();
    if (!pedido) return;
    this.repetidor.repetir(pedido).subscribe(({ agregadas, faltantes }) => {
      if (agregadas > 0) this.avisos.ok('Agregamos las bebidas a tu pedido.', { etiqueta: 'Ir a pagar', ruta: '/pagar' });
      if (faltantes.length > 0) this.avisos.info(`Hoy no hay ${faltantes.join(', ')}.`);
    });
  }
}
