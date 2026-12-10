import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono } from '../compartido/icono';
import { SesionService } from '../core/sesion.service';

@Component({
  selector: 'pb-sin-permiso',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icono],
  template: `
    <div class="contenedor">
      <div class="vacio">
        <span class="vacio-icono"><pb-icono nombre="candado" [tamano]="28" /></span>
        <h1 class="display-m">Esta sección no es para tu cuenta</h1>
        @if (sesion.esAdmin()) {
          <p>Las cuentas de administrador gestionan la tienda pero no hacen compras. Para probar un pedido, ingresa con una cuenta de cliente.</p>
          <a class="btn btn-primario" routerLink="/admin">Ir al panel</a>
        } @else {
          <p>Tu cuenta es de cliente. El panel de administración solo lo usa el personal de Panda Bobba.</p>
          <a class="btn btn-primario" routerLink="/menu">Ir al menú</a>
        }
      </div>
    </div>
  `,
})
export class SinPermiso {
  protected readonly sesion = inject(SesionService);
}
