import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono } from '../compartido/icono';

@Component({
  selector: 'pb-no-encontrado',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icono],
  template: `
    <div class="contenedor">
      <div class="vacio">
        <span class="vacio-icono"><pb-icono nombre="vaso" [tamano]="28" /></span>
        <h1 class="display-m">No encontramos esa página</h1>
        <p>Puede que el enlace esté mal escrito o que la página ya no exista.</p>
        <a class="btn btn-primario" routerLink="/">Volver al inicio</a>
      </div>
    </div>
  `,
})
export class NoEncontrado {}
