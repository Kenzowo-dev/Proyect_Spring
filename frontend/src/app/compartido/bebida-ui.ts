import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { saborDe, SolesPipe } from '../core/formato';
import { Producto } from '../core/modelos';
import { Icono } from './icono';

/** Foto de la bebida dentro de un círculo con el color de su categoría. */
@Component({
  selector: 'pb-perla',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'clases()' },
  template: `<img [src]="imagen()" [alt]="alt()" loading="lazy" decoding="async" width="400" height="400">`,
})
export class Perla {
  readonly imagen = input.required<string>();
  readonly alt = input('');
  readonly categoria = input<string | null>('');
  readonly agotada = input(false);
  protected readonly clases = computed(() => `perla ${saborDe(this.categoria())}${this.agotada() ? ' perla-agotada' : ''}`);
}

/** Tarjeta del menú: foto, nombre y precio. Toda la tarjeta es un enlace a la ficha. */
@Component({
  selector: 'pb-tarjeta-bebida',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Perla, SolesPipe],
  template: `
    <a class="tarjeta" [routerLink]="['/menu', producto().id]">
      <pb-perla [imagen]="producto().imagen" [categoria]="producto().categoria" [agotada]="!producto().disponible" />
      <span class="nombre">{{ producto().nombre }}</span>
      <span class="pie">
        <span class="precio">{{ producto().precio | soles }}</span>
        @if (!producto().disponible) {
          <span class="chip chip-error chip-sin-punto">Agotado</span>
        }
      </span>
    </a>
  `,
  styles: `
    .tarjeta {
      display: grid;
      gap: 10px;
      text-decoration: none;
      padding: 10px 10px 14px;
      border-radius: 24px;
      transition: background-color .15s ease;
    }
    .tarjeta:hover { background: var(--fondo); }
    .tarjeta:hover .nombre { text-decoration: underline; text-underline-offset: 3px; }
    pb-perla { width: min(100%, 220px); justify-self: center; }
    .nombre { font-weight: 700; font-size: 1.02rem; line-height: 1.3; }
    .pie { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; color: var(--tinta-suave); }
    .precio { color: var(--tinta); }
  `,
})
export class TarjetaBebida {
  readonly producto = input.required<Producto>();
}

/** Botones − cantidad + con límites. */
@Component({
  selector: 'pb-cantidad',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icono],
  template: `
    <div class="cantidad" role="group" [attr.aria-label]="'Cantidad de ' + etiqueta()">
      <button type="button" class="btn btn-icono btn-sm btn-fantasma" (click)="cambio.emit(valor() - 1)"
        [disabled]="valor() <= minimo()" [attr.aria-label]="'Quitar uno de ' + etiqueta()">
        <pb-icono nombre="menos" [tamano]="16" />
      </button>
      <span class="valor cifra" aria-live="polite">{{ valor() }}</span>
      <button type="button" class="btn btn-icono btn-sm btn-fantasma" (click)="cambio.emit(valor() + 1)"
        [disabled]="valor() >= maximo()" [attr.aria-label]="'Agregar uno de ' + etiqueta()">
        <pb-icono nombre="mas" [tamano]="16" />
      </button>
    </div>
  `,
  styles: `
    .cantidad {
      display: inline-flex;
      align-items: center;
      border: 1.5px solid var(--linea);
      border-radius: var(--r-pill);
      padding: 2px;
      background: var(--leche);
    }
    .valor { min-width: 28px; text-align: center; font-weight: 700; }
  `,
})
export class SelectorCantidad {
  readonly valor = input.required<number>();
  readonly minimo = input(0);
  readonly maximo = input(99);
  readonly etiqueta = input('la bebida');
  readonly cambio = output<number>();
}
