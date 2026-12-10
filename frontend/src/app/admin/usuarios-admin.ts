import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Dialogo } from '../compartido/dialogo';
import { AdminService } from '../core/api.service';
import { AvisosService } from '../core/avisos.service';
import { mensajeDeError } from '../core/errores';
import { Usuario } from '../core/modelos';
import { SesionService } from '../core/sesion.service';

@Component({
  selector: 'pb-usuarios-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Dialogo],
  template: `
    <div class="pagina-admin">
      <header class="cabecera-admin">
        <div>
          <h1>Usuarios</h1>
          <p>Una cuenta suspendida no puede ingresar y su sesión abierta deja de funcionar de inmediato.</p>
        </div>
      </header>

      <div class="barra-filtros">
        <div class="campo">
          <label for="buscar-usuario">Buscar</label>
          <input id="buscar-usuario" class="entrada" type="search" placeholder="Usuario o nombre" [ngModel]="busqueda()" (ngModelChange)="busqueda.set($event)">
        </div>
        <div class="campo">
          <label for="filtro-rol">Rol</label>
          <select id="filtro-rol" class="entrada" [ngModel]="rol()" (ngModelChange)="rol.set($event)">
            <option value="">Todos</option>
            <option value="ROLE_USER">Clientes</option>
            <option value="ROLE_ADMIN">Administradores</option>
          </select>
        </div>
      </div>

      <div class="tabla-envoltura">
        <table class="tabla">
          <thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Estado</th><th class="acciones"><span class="sr-only">Acciones</span></th></tr></thead>
          <tbody>
            @if (usuarios() === null) {
              <tr><td colspan="5"><div class="esqueleto" style="height: 140px"></div></td></tr>
            }
            @for (u of visibles(); track u.id) {
              @let propia = u.username === actual();
              <tr>
                <td><strong>{{ u.username }}</strong>@if (propia) { <span class="chip chip-oscuro chip-sin-punto tu">Tú</span> }</td>
                <td>@if (u.nombreCompleto) { {{ u.nombreCompleto }} } @else { <span class="texto-suave">Sin nombre</span> }</td>
                <td>
                  @for (r of u.roles; track r) {
                    <span [class]="r === 'ROLE_ADMIN' ? 'chip chip-info chip-sin-punto' : 'chip chip-sin-punto'">{{ r === 'ROLE_ADMIN' ? 'Administrador' : 'Cliente' }}</span>
                  }
                </td>
                <td><span [class]="u.enabled ? 'chip chip-ok' : 'chip chip-error'">{{ u.enabled ? 'Activa' : 'Suspendida' }}</span></td>
                <td class="acciones">
                  @if (u.enabled) {
                    <button type="button" class="btn btn-sm btn-secundario" (click)="porSuspender.set(u)" [disabled]="propia || cambiando() === u.id"
                      [title]="propia ? 'No puedes suspender tu propia cuenta' : ''">Suspender</button>
                  } @else {
                    <button type="button" class="btn btn-sm btn-primario" (click)="cambiar(u, true)" [disabled]="cambiando() === u.id">Reactivar</button>
                  }
                </td>
              </tr>
            } @empty {
              @if (usuarios() !== null) {
                <tr><td colspan="5" class="texto-suave">No hay cuentas con este filtro.</td></tr>
              }
            }
          </tbody>
        </table>
      </div>
    </div>

    <pb-dialogo [abierto]="porSuspender() !== null" [titulo]="'¿Suspender a ' + (porSuspender()?.username ?? '') + '?'"
      textoConfirmar="Suspender cuenta" [peligro]="true" (confirmado)="confirmarSuspension()" (cerrado)="porSuspender.set(null)">
      <p>No podrá ingresar ni hacer pedidos hasta que la reactives. Sus pedidos anteriores se conservan.</p>
    </pb-dialogo>
  `,
  styles: `.tu { margin-left: 8px; }`,
})
export class UsuariosAdmin {
  private readonly admin = inject(AdminService);
  private readonly avisos = inject(AvisosService);
  private readonly sesion = inject(SesionService);
  protected readonly actual = computed(() => this.sesion.sesion()?.usuario ?? '');

  protected readonly usuarios = signal<Usuario[] | null>(null);
  protected readonly busqueda = signal('');
  protected readonly rol = signal('');
  protected readonly cambiando = signal<number | null>(null);
  protected readonly porSuspender = signal<Usuario | null>(null);

  protected readonly visibles = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    const rol = this.rol();
    return (this.usuarios() ?? []).filter(u =>
      (!texto || `${u.username} ${u.nombreCompleto ?? ''}`.toLowerCase().includes(texto))
      && (!rol || u.roles.includes(rol as Usuario['roles'][number])));
  });

  constructor() {
    this.admin.usuarios().subscribe({
      next: lista => this.usuarios.set(lista),
      error: e => { this.usuarios.set([]); this.avisos.error(mensajeDeError(e)); },
    });
  }

  protected confirmarSuspension() {
    const u = this.porSuspender();
    this.porSuspender.set(null);
    if (u) this.cambiar(u, false);
  }

  protected cambiar(u: Usuario, activa: boolean) {
    this.cambiando.set(u.id);
    this.admin.cambiarAcceso(u.id, activa).subscribe({
      next: actualizado => {
        this.cambiando.set(null);
        this.usuarios.update(lista => (lista ?? []).map(x => x.id === actualizado.id ? actualizado : x));
        this.avisos.ok(activa ? `Reactivaste la cuenta de ${u.username}.` : `Suspendiste la cuenta de ${u.username}.`);
      },
      error: e => {
        this.cambiando.set(null);
        this.avisos.error(mensajeDeError(e, 'No pudimos cambiar el acceso.'));
      },
    });
  }
}
