import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono } from '../compartido/icono';
import { PerfilForm } from '../compartido/perfil-form';
import { SesionService } from '../core/sesion.service';

@Component({
  selector: 'pb-cuenta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PerfilForm, Icono],
  template: `
    <div class="contenedor">
      <header class="encabezado">
        <h1 class="display-l">Mi cuenta</h1>
        <div class="fila fila-envolver">
          @if (sesion.esCliente()) {
            <a class="btn btn-secundario" routerLink="/pedidos"><pb-icono nombre="recibo" [tamano]="18" />Mis pedidos</a>
          } @else {
            <a class="btn btn-secundario" routerLink="/admin"><pb-icono nombre="panel" [tamano]="18" />Ir al panel</a>
          }
          <button type="button" class="btn btn-fantasma" (click)="sesion.salir()"><pb-icono nombre="salir" [tamano]="18" />Cerrar sesión</button>
        </div>
      </header>
      <pb-perfil-form />
    </div>
  `,
  styles: `.encabezado { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; padding: 36px 0 28px; }`,
})
export class CuentaPagina {
  protected readonly sesion = inject(SesionService);
}
