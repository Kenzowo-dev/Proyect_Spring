import { inject, Injectable } from '@angular/core';
import { forkJoin, map, Observable } from 'rxjs';
import { CatalogoService } from './api.service';
import { CarritoService } from './carrito.service';
import { Pedido } from './modelos';

/** "Volver a pedir": copia un pedido anterior al carrito con los precios de hoy. */
@Injectable({ providedIn: 'root' })
export class RepetirPedido {
  private readonly catalogo = inject(CatalogoService);
  private readonly carrito = inject(CarritoService);

  repetir(pedido: Pedido): Observable<{ agregadas: number; faltantes: string[] }> {
    return forkJoin({ carta: this.catalogo.carta(), opciones: this.catalogo.opciones() }).pipe(
      map(({ carta, opciones }) => {
        let agregadas = 0;
        const faltantes: string[] = [];
        for (const item of pedido.items) {
          const producto = carta.find(p => p.id === item.productoId);
          if (!producto || !producto.disponible) {
            faltantes.push(item.nombre);
            continue;
          }
          const personalizacion = item.personalizacion
            ?? { tamano: 'REGULAR', azucar: 100, hielo: producto.temperatura === 'CALIENTE' ? null : 'NORMAL', extras: [] };
          if (this.carrito.agregar(producto, personalizacion, item.cantidad, opciones)) agregadas += item.cantidad;
        }
        return { agregadas, faltantes };
      }),
    );
  }
}
