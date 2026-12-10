import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icono } from './icono';

/** Mensaje de error debajo de un campo. Se anuncia a lectores de pantalla. */
@Component({
  selector: 'pb-error-campo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icono],
  template: `
    @if (mensaje()) {
      <p class="campo-error" [id]="id()" role="alert"><pb-icono nombre="alerta" [tamano]="15" />{{ mensaje() }}</p>
    }
  `,
})
export class ErrorCampo {
  readonly mensaje = input<string | null>(null);
  readonly id = input<string>('');
}
