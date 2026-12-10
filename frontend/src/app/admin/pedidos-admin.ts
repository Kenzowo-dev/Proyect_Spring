import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catchError, EMPTY, switchMap, timer } from 'rxjs';
import { Dialogo } from '../compartido/dialogo';
import { Icono } from '../compartido/icono';
import { AdminService } from '../core/api.service';
import { AvisosService } from '../core/avisos.service';
import { mensajeDeError } from '../core/errores';
import { ESTADOS_PEDIDO, haceCuanto, horaDe, MomentoPipe, SolesPipe, textoPago } from '../core/formato';
import { EstadoPedido, Pedido } from '../core/modelos';

interface Columna {
  estado: EstadoPedido;
  titulo: string;
  vacio: string;
  siguiente: { estado: EstadoPedido; texto: string };
}

@Component({
  selector: 'pb-pedidos-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Icono, Dialogo, SolesPipe, MomentoPipe],
  templateUrl: './pedidos-admin.html',
  styleUrl: './pedidos-admin.css',
})
export class PedidosAdmin {
  private readonly admin = inject(AdminService);
  private readonly avisos = inject(AvisosService);

  protected readonly pedidos = signal<Pedido[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly vista = signal<'curso' | 'historial'>('curso');
  protected readonly ahora = signal(Date.now());
  protected readonly ultimaCarga = signal<Date | null>(null);
  protected readonly cambiando = signal<number | null>(null);
  protected readonly porCancelar = signal<Pedido | null>(null);
  protected readonly filtroEstado = signal<EstadoPedido | ''>('');
  protected readonly busqueda = signal('');
  protected readonly estados = ESTADOS_PEDIDO;
  protected readonly horaDe = horaDe;

  protected readonly columnas: Columna[] = [
    { estado: 'RECIBIDO', titulo: 'Recibidos', vacio: 'Sin pedidos nuevos.', siguiente: { estado: 'PREPARANDO', texto: 'Empezar a preparar' } },
    { estado: 'PREPARANDO', titulo: 'En preparación', vacio: 'Nada en la barra.', siguiente: { estado: 'LISTO', texto: 'Marcar como listo' } },
    { estado: 'LISTO', titulo: 'Listos para recoger', vacio: 'Nadie esperando.', siguiente: { estado: 'ENTREGADO', texto: 'Entregar' } },
  ];

  protected readonly porColumna = computed(() => {
    const lista = this.pedidos() ?? [];
    // El más antiguo primero: es el que lleva más tiempo esperando.
    const orden = (a: Pedido, b: Pedido) => new Date(a.creadoEn).getTime() - new Date(b.creadoEn).getTime();
    return Object.fromEntries(this.columnas.map(c => [c.estado, lista.filter(p => p.estado === c.estado).sort(orden)])) as Record<string, Pedido[]>;
  });

  protected readonly enCurso = computed(() => (this.pedidos() ?? []).filter(p => !['ENTREGADO', 'CANCELADO'].includes(p.estado)).length);

  protected readonly historial = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    const estado = this.filtroEstado();
    return (this.pedidos() ?? []).filter(p =>
      (!estado || p.estado === estado)
      && (!texto || `${p.codigo} ${p.nombre} ${p.telefono} ${p.usuario ?? ''}`.toLowerCase().includes(texto)));
  });

  constructor() {
    // Refresca cada 15 segundos sin avisos de error: la última lista se mantiene si la red falla.
    const sondeo = timer(0, 15_000).pipe(
      switchMap(() => this.admin.pedidos(this.pedidos() !== null).pipe(catchError(error => {
        if (this.pedidos() === null) {
          this.pedidos.set([]);
          this.error.set(mensajeDeError(error, 'No pudimos cargar los pedidos.'));
        }
        return EMPTY;
      }))),
    ).subscribe(lista => {
      this.pedidos.set(lista);
      this.error.set(null);
      this.ultimaCarga.set(new Date());
    });
    const reloj = setInterval(() => this.ahora.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => { sondeo.unsubscribe(); clearInterval(reloj); });
  }

  protected recargar() {
    this.admin.pedidos().subscribe({
      next: lista => { this.pedidos.set(lista); this.ultimaCarga.set(new Date()); this.error.set(null); },
      error: () => { /* El interceptor ya mostró el aviso. */ },
    });
  }

  protected espera(p: Pedido): string {
    return haceCuanto(p.creadoEn, this.ahora());
  }

  protected esNuevo(p: Pedido): boolean {
    return p.estado === 'RECIBIDO' && this.ahora() - new Date(p.creadoEn).getTime() < 3 * 60_000;
  }

  protected pago(p: Pedido): string {
    return textoPago(p.pago.metodo, p.pago.estado, p.pago.marca, p.pago.ultimos4);
  }

  protected mover(p: Pedido, estado: EstadoPedido) {
    this.cambiando.set(p.id);
    this.admin.cambiarEstado(p.id, estado).subscribe({
      next: actualizado => {
        this.cambiando.set(null);
        this.pedidos.update(lista => (lista ?? []).map(x => x.id === actualizado.id ? actualizado : x));
        const textos: Partial<Record<EstadoPedido, string>> = {
          PREPARANDO: `${p.codigo} pasó a preparación.`,
          LISTO: `${p.codigo} está listo. El cliente lo ve en su pantalla.`,
          ENTREGADO: `${p.codigo} se entregó.`,
          CANCELADO: `${p.codigo} se canceló.${p.pago.metodo === 'TARJETA' ? ' El pago se devolvió a la tarjeta.' : ''}`,
        };
        this.avisos.ok(textos[estado] ?? 'Pedido actualizado.');
      },
      error: error => {
        this.cambiando.set(null);
        this.avisos.error(mensajeDeError(error, 'No pudimos actualizar el pedido.'));
        this.recargar();
      },
    });
  }

  protected confirmarCancelacion() {
    const p = this.porCancelar();
    if (!p) return;
    this.porCancelar.set(null);
    this.mover(p, 'CANCELADO');
  }
}
