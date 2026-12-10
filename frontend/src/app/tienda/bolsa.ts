import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Perla, SelectorCantidad } from '../compartido/bebida-ui';
import { Icono } from '../compartido/icono';
import { CarritoService, MAX_CANTIDAD } from '../core/carrito.service';
import { SolesPipe } from '../core/formato';
import { SesionService } from '../core/sesion.service';

/** Panel lateral con el pedido en curso. Usa <dialog> para atrapar el foco y cerrarse con Escape. */
@Component({
  selector: 'pb-bolsa',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icono, Perla, SelectorCantidad, SolesPipe],
  template: `
    <dialog #panel class="bolsa" (close)="carrito.abierto.set(false)" (click)="clicFuera($event)" aria-labelledby="titulo-bolsa">
      <div class="interior">
        <header class="fila-entre encabezado">
          <h2 class="display-s" id="titulo-bolsa">Tu pedido</h2>
          <button type="button" class="btn btn-icono btn-fantasma" (click)="cerrar()" aria-label="Cerrar tu pedido">
            <pb-icono nombre="cerrar" />
          </button>
        </header>

        @if (carrito.lineas().length === 0) {
          <div class="vacio">
            <span class="vacio-icono"><pb-icono nombre="vaso" [tamano]="28" /></span>
            <p>Todavía no agregaste bebidas. Elige una del menú y ajústala a tu gusto.</p>
            <a class="btn btn-primario" routerLink="/menu" (click)="cerrar()">Ver el menú</a>
          </div>
        } @else {
          <ul class="lineas">
            @for (linea of carrito.lineas(); track linea.clave) {
              <li class="linea" [class.no-disponible]="!linea.disponible">
                <pb-perla [imagen]="linea.imagen" [categoria]="linea.categoria" [agotada]="!linea.disponible" />
                <div class="datos">
                  <div class="fila-entre arriba">
                    <a class="nombre" [routerLink]="['/menu', linea.productoId]" (click)="cerrar()">{{ linea.nombre }}</a>
                    <span class="precio">{{ linea.precioUnitario * linea.cantidad | soles }}</span>
                  </div>
                  <p class="detalle">{{ linea.detalle }}</p>
                  @if (!linea.disponible) {
                    <p class="campo-error">Ya no está disponible. Quítala para continuar.</p>
                  }
                  <div class="fila-entre">
                    <pb-cantidad [valor]="linea.cantidad" [minimo]="1" [maximo]="maximo" [etiqueta]="linea.nombre"
                      (cambio)="carrito.cambiarCantidad(linea.clave, $event)" />
                    <button type="button" class="btn btn-texto texto-pequeno" (click)="carrito.quitar(linea.clave)">Quitar</button>
                  </div>
                </div>
              </li>
            }
          </ul>

          <footer class="total">
            <div class="fila-entre">
              <span>Subtotal</span>
              <strong class="precio">{{ carrito.subtotal() | soles }}</strong>
            </div>
            <p class="texto-mini texto-suave">Recojo en tienda. Pagas con tarjeta en línea o al recoger.</p>
            <button type="button" class="btn btn-primario btn-lg btn-bloque" (click)="irAPagar()" [disabled]="carrito.hayNoDisponibles()">
              {{ sesion.activa() ? 'Ir a pagar' : 'Ingresa para pagar' }}
            </button>
          </footer>
        }
      </div>
    </dialog>
  `,
  styles: `
    .bolsa {
      margin: 0 0 0 auto;
      padding: 0;
      border: 0;
      width: min(440px, 100vw);
      max-width: 100vw;
      height: 100dvh;
      max-height: 100dvh;
      color: var(--tinta);
      background: var(--leche);
    }
    .bolsa[open] { animation: deslizar .25s cubic-bezier(.2,.8,.2,1); }
    .bolsa::backdrop { background: rgba(0, 0, 0, .4); }
    @keyframes deslizar { from { transform: translateX(40px); opacity: 0; } }
    .interior { display: flex; flex-direction: column; height: 100%; }
    .encabezado { padding: 18px 20px; border-bottom: 1px solid var(--linea); }
    .lineas { list-style: none; overflow-y: auto; flex: 1; padding: 8px 20px; }
    .linea { display: grid; grid-template-columns: 76px 1fr; gap: 14px; padding: 16px 0; border-bottom: 1px solid var(--linea); }
    .linea:last-child { border-bottom: 0; }
    .datos { display: grid; gap: 8px; }
    .arriba { align-items: flex-start; }
    .nombre { font-weight: 700; text-decoration: none; }
    .nombre:hover { text-decoration: underline; }
    .detalle { font-size: .875rem; color: var(--tinta-suave); line-height: 1.4; }
    .total { display: grid; gap: 10px; padding: 18px 20px 22px; border-top: 1px solid var(--linea); background: var(--leche); }
    .total .fila-entre { font-size: 1.05rem; }
  `,
})
export class Bolsa {
  protected readonly carrito = inject(CarritoService);
  protected readonly sesion = inject(SesionService);
  private readonly router = inject(Router);
  private readonly panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  protected readonly maximo = MAX_CANTIDAD;

  constructor() {
    effect(() => {
      const dialogo = this.panel().nativeElement;
      if (this.carrito.abierto() && !dialogo.open) dialogo.showModal();
      if (!this.carrito.abierto() && dialogo.open) dialogo.close();
    });
  }

  protected cerrar() {
    this.carrito.abierto.set(false);
  }

  protected clicFuera(evento: MouseEvent) {
    if (evento.target === this.panel().nativeElement) this.cerrar();
  }

  protected irAPagar() {
    this.cerrar();
    void this.router.navigateByUrl('/pagar');
  }
}
