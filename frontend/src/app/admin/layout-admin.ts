import { HttpContext } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { catchError, EMPTY, filter, switchMap, timer } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { Icono } from '../compartido/icono';
import { AvisosService } from '../core/avisos.service';
import { SILENCIOSO } from '../core/interceptores';
import { Resumen } from '../core/modelos';
import { SesionService } from '../core/sesion.service';

@Component({
  selector: 'pb-layout-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icono],
  template: `
    <a class="saltar" href="#contenido-admin">Ir al contenido</a>
    <div class="admin" [class.menu-abierto]="menuAbierto()">
      <aside class="lateral" aria-label="Panel de administración">
        <a class="marca" routerLink="/admin">
          <img src="/images/icono.jpg" alt="" width="36" height="36">
          <span>Panda Bobba<small>Panel</small></span>
        </a>
        <nav class="navegacion">
          <a routerLink="/admin" [routerLinkActiveOptions]="{ exact: true }" routerLinkActive="activo" ariaCurrentWhenActive="page">
            <pb-icono nombre="panel" />Resumen
          </a>
          <a routerLink="/admin/pedidos" routerLinkActive="activo" ariaCurrentWhenActive="page">
            <pb-icono nombre="recibo" />Pedidos
            @if (activos() > 0) {
              <span class="insignia cifra" [attr.aria-label]="activos() + ' en curso'">{{ activos() }}</span>
            }
          </a>
          <a routerLink="/admin/productos" routerLinkActive="activo" ariaCurrentWhenActive="page"><pb-icono nombre="vaso" />Productos</a>
          <a routerLink="/admin/categorias" routerLinkActive="activo" ariaCurrentWhenActive="page"><pb-icono nombre="etiqueta" />Categorías</a>
          <a routerLink="/admin/disponibilidad" routerLinkActive="activo" ariaCurrentWhenActive="page"><pb-icono nombre="caja" />Disponibilidad</a>
          <a routerLink="/admin/usuarios" routerLinkActive="activo" ariaCurrentWhenActive="page"><pb-icono nombre="usuarios" />Usuarios</a>
        </nav>
        <div class="pie-lateral">
          <a routerLink="/" class="enlace-lateral"><pb-icono nombre="tienda" />Ver la tienda</a>
          <a routerLink="/admin/perfil" routerLinkActive="activo" class="enlace-lateral"><pb-icono nombre="usuario" />{{ sesion.nombreVisible() }}</a>
          <button type="button" class="enlace-lateral" (click)="sesion.salir()"><pb-icono nombre="salir" />Cerrar sesión</button>
        </div>
      </aside>

      <div class="principal">
        <header class="barra-movil">
          <button type="button" class="btn btn-icono btn-fantasma" (click)="menuAbierto.set(!menuAbierto())"
            [attr.aria-expanded]="menuAbierto()" aria-label="Abrir menú del panel">
            <pb-icono [nombre]="menuAbierto() ? 'cerrar' : 'menu'" />
          </button>
          <span class="marca-movil">Panel Panda Bobba</span>
        </header>
        <main id="contenido-admin" tabindex="-1">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: `
    .saltar {
      position: absolute; left: 12px; top: -60px; z-index: 60; padding: 10px 16px; border-radius: var(--r-pill);
      background: var(--leche); color: var(--panda); font-weight: 700; text-decoration: none;
    }
    .saltar:focus { top: 12px; }
    .admin { display: grid; grid-template-columns: 248px 1fr; min-height: 100dvh; background: var(--fondo); }
    .lateral {
      position: sticky; top: 0; height: 100dvh; display: flex; flex-direction: column; gap: 28px;
      padding: 22px 14px; background: var(--panda); color: #cfc8c2; overflow-y: auto;
    }
    .marca { display: flex; align-items: center; gap: 10px; padding: 0 8px; color: var(--leche); text-decoration: none;
      font-family: var(--f-display); font-weight: 650; letter-spacing: -.02em; }
    .marca img { width: 36px; height: 36px; border-radius: 50%; }
    .marca small { display: block; font-family: var(--f-texto); font-weight: 600; font-size: .78rem; color: #a39a93; letter-spacing: 0; }
    .navegacion { display: grid; gap: 2px; }
    .navegacion a, .enlace-lateral {
      display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 12px;
      color: inherit; text-decoration: none; font-weight: 600; border: 0; background: transparent; text-align: left; width: 100%;
    }
    .navegacion a:hover, .enlace-lateral:hover { background: #1c1917; color: var(--leche); }
    .navegacion a.activo, .enlace-lateral.activo { background: var(--te); color: var(--leche); }
    .insignia {
      margin-left: auto; min-width: 24px; height: 22px; padding: 0 7px; border-radius: var(--r-pill);
      display: grid; place-items: center; background: var(--leche); color: var(--panda); font-size: .78rem; font-weight: 800;
    }
    .pie-lateral { margin-top: auto; display: grid; gap: 2px; border-top: 1px solid #2a2624; padding-top: 14px; }
    .principal { min-width: 0; }
    main { padding: clamp(20px, 3vw, 36px); outline: none; max-width: 1280px; }
    .barra-movil { display: none; }
    @media (max-width: 900px) {
      .admin { grid-template-columns: 1fr; }
      .lateral { position: fixed; inset: 0 auto 0 0; width: 260px; z-index: 50; transform: translateX(-100%); transition: transform .2s ease; }
      .menu-abierto .lateral { transform: none; box-shadow: var(--sombra-flotante); }
      .barra-movil {
        display: flex; align-items: center; gap: 8px; position: sticky; top: 0; z-index: 20;
        padding: 8px 12px; background: var(--leche); border-bottom: 1px solid var(--linea);
      }
      .marca-movil { font-family: var(--f-display); font-weight: 650; }
    }
  `,
})
export class LayoutAdmin {
  private readonly http = inject(HttpClient);
  private readonly avisos = inject(AvisosService);
  protected readonly sesion = inject(SesionService);
  protected readonly menuAbierto = signal(false);
  protected readonly activos = signal(0);
  private recibidos: number | null = null;

  constructor() {
    const router = inject(Router);
    const destruir = inject(DestroyRef);
    const navegacion = router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => this.menuAbierto.set(false));

    // Revisa cada 30 segundos si llegaron pedidos nuevos para avisar desde cualquier sección del panel.
    const sondeo = timer(0, 30_000).pipe(
      // Un error de red no detiene el sondeo: se ignora esa vuelta y se intenta en la siguiente.
      switchMap(() => this.http.get<Resumen>('/api/admin/resumen', { context: new HttpContext().set(SILENCIOSO, true) })
        .pipe(catchError(() => EMPTY))),
    ).subscribe({
      next: resumen => {
        this.activos.set(resumen.recibidos + resumen.preparando + resumen.listos);
        if (this.recibidos !== null && resumen.recibidos > this.recibidos) {
          this.avisos.ok('Llegó un pedido nuevo.', { etiqueta: 'Ver pedidos', ruta: '/admin/pedidos' });
        }
        this.recibidos = resumen.recibidos;
      },
    });
    destruir.onDestroy(() => { navegacion.unsubscribe(); sondeo.unsubscribe(); });
  }
}
