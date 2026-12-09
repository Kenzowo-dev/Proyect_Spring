import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { errorMessage } from './products';

interface PedidoItem {
  productoId: number;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}
interface Pedido {
  id: number;
  estado: 'RECIBIDO' | 'ENTREGADO' | 'CANCELADO';
  creadoEn: string;
  total: number;
  nombre: string;
  items: PedidoItem[];
}

@Component({
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './orders.html',
})
export class Orders {
  private readonly http = inject(HttpClient);
  private readonly destroy = inject(DestroyRef);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly orders = signal<Pedido[]>([]);

  constructor() { this.load(); }

  load() {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.http.get<Pedido[]>('/api/pedidos/mios').pipe(
      takeUntilDestroyed(this.destroy), finalize(() => this.loading.set(false)),
    ).subscribe({
      next: orders => this.orders.set(orders),
      error: error => this.error.set(errorMessage(error, 'No pudimos cargar tus pedidos. Intenta nuevamente.')),
    });
  }

  status(status: Pedido['estado']) {
    return { RECIBIDO: 'Recibido por la cafetería', ENTREGADO: 'Entregado', CANCELADO: 'Cancelado' }[status];
  }
}
