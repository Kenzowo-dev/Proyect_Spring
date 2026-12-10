import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono } from '../compartido/icono';
import { AdminService } from '../core/api.service';
import { mensajeDeError } from '../core/errores';
import { fechaCompleta, SolesPipe } from '../core/formato';
import { Resumen } from '../core/modelos';
import { SesionService } from '../core/sesion.service';
import { GraficoVentas } from './grafico-ventas';

@Component({
  selector: 'pb-resumen-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icono, GraficoVentas, SolesPipe],
  template: `
    <div class="pagina-admin">
      <header class="cabecera-admin">
        <div>
          <h1>Hola, {{ sesion.nombreVisible() }}</h1>
          <p>{{ hoy }}</p>
        </div>
        <div class="fila">
          <button type="button" class="btn btn-secundario" (click)="cargar()" [disabled]="cargando()">
            <pb-icono nombre="refrescar" [tamano]="18" [class.girando]="cargando()" />Actualizar
          </button>
          <a class="btn btn-primario" routerLink="/admin/pedidos">Atender pedidos</a>
        </div>
      </header>

      @if (error()) {
        <p class="nota nota-error"><pb-icono nombre="alerta" />{{ error() }}</p>
      }

      @if (datos(); as r) {
        <section class="indicadores" aria-label="Indicadores de hoy" [class.recargando]="cargando()">
          <div class="indicador">
            <span class="etiqueta">Ventas de hoy</span>
            <strong class="valor">{{ r.ventasHoy | soles }}</strong>
            <span class="texto-suave texto-mini">Sin contar pedidos cancelados</span>
          </div>
          <div class="indicador">
            <span class="etiqueta">Pedidos de hoy</span>
            <strong class="valor">{{ r.pedidosHoy }}</strong>
            <span class="texto-suave texto-mini">{{ r.entregados }} {{ r.entregados === 1 ? 'entregado' : 'entregados' }} en total</span>
          </div>
          <div class="indicador">
            <span class="etiqueta">Ticket promedio</span>
            <strong class="valor">{{ r.ticketPromedio | soles }}</strong>
            <span class="texto-suave texto-mini">Últimos 7 días</span>
          </div>
          <a class="indicador enlace" routerLink="/admin/pedidos">
            <span class="etiqueta">Por atender</span>
            <strong class="valor">{{ enCurso() }}</strong>
            <span class="texto-suave texto-mini">{{ r.recibidos }} recibidos, {{ r.preparando }} en preparación, {{ r.listos }} listos</span>
          </a>
        </section>

        <div class="rejilla" [class.recargando]="cargando()">
          <section class="panel grafico" aria-labelledby="titulo-ventas">
            <div class="pila-s">
              <h2 class="titulo" id="titulo-ventas">Ventas por día, últimos 7 días</h2>
              <p class="texto-suave texto-mini">En soles, sin pedidos cancelados</p>
            </div>
            <pb-grafico-ventas [datos]="r.ventasSemana" />
          </section>

          <section class="panel" aria-labelledby="titulo-top">
            <h2 class="titulo" id="titulo-top">Más pedidas, últimos 30 días</h2>
            @if (r.masPedidos.length === 0) {
              <p class="texto-suave texto-pequeno vacio-corto">Todavía no hay pedidos en este periodo.</p>
            } @else {
              <ol class="ranking">
                @for (p of r.masPedidos; track p.nombre) {
                  <li>
                    <span class="nombre">{{ p.nombre }}</span>
                    <span class="barra-ranking" aria-hidden="true"><span [style.width.%]="(p.unidades / r.masPedidos[0].unidades) * 100"></span></span>
                    <span class="cifra unidades">{{ p.unidades }} {{ p.unidades === 1 ? 'vaso' : 'vasos' }}</span>
                  </li>
                }
              </ol>
            }
          </section>

          <section class="panel" aria-labelledby="titulo-alertas">
            <h2 class="titulo" id="titulo-alertas">Para revisar</h2>
            <ul class="alertas">
              <li>
                <span [class]="r.stockBajo > 0 ? 'chip chip-alerta' : 'chip chip-ok'">{{ r.stockBajo }}</span>
                <span>{{ r.stockBajo === 1 ? 'bebida agotada o con pocas porciones' : 'bebidas agotadas o con pocas porciones' }}</span>
                <a class="btn btn-texto texto-pequeno empujar" routerLink="/admin/disponibilidad">Revisar</a>
              </li>
              <li>
                <span class="chip chip-neutro">{{ r.sinStockDefinido }}</span>
                <span>{{ r.sinStockDefinido === 1 ? 'bebida sin límite de porciones' : 'bebidas sin límite de porciones' }}</span>
                <a class="btn btn-texto texto-pequeno empujar" routerLink="/admin/disponibilidad">Configurar</a>
              </li>
              <li>
                <span class="chip chip-info">{{ r.productos }}</span>
                <span>productos en el menú</span>
                <a class="btn btn-texto texto-pequeno empujar" routerLink="/admin/productos">Ver</a>
              </li>
              <li>
                <span class="chip chip-neutro">{{ r.usuariosActivos }}</span>
                <span>cuentas activas</span>
                <a class="btn btn-texto texto-pequeno empujar" routerLink="/admin/usuarios">Ver</a>
              </li>
            </ul>
          </section>
        </div>
      } @else if (!error()) {
        <div class="indicadores">
          @for (i of [1, 2, 3, 4]; track i) { <div class="esqueleto" style="height: 118px; border-radius: 20px"></div> }
        </div>
        <div class="esqueleto" style="height: 320px; border-radius: 20px"></div>
      }
    </div>
  `,
  styles: `
    .indicadores { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
    .indicador {
      display: grid; gap: 6px; align-content: start; padding: 20px; border-radius: var(--r-panel);
      background: var(--leche); border: 1px solid var(--linea); text-decoration: none; color: inherit;
    }
    .indicador.enlace { background: var(--panda); color: var(--leche); border-color: var(--panda); }
    .indicador.enlace .texto-suave, .indicador.enlace .etiqueta { color: #cfc8c2; }
    .indicador.enlace:hover { background: var(--te-oscuro); }
    .valor { font-size: 2rem; font-weight: 700; line-height: 1.1; letter-spacing: -.01em; }
    .rejilla { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
    .grafico { grid-column: 1 / -1; display: grid; gap: 16px; }
    .ranking { list-style: none; display: grid; gap: 14px; margin-top: 16px; }
    .ranking li { display: grid; grid-template-columns: minmax(0, 1fr) 1fr auto; align-items: center; gap: 12px; }
    .nombre { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .barra-ranking { height: 8px; border-radius: 8px; background: #efebe7; overflow: hidden; }
    .barra-ranking span { display: block; height: 100%; border-radius: 8px; background: #a8642a; }
    .unidades { font-size: .875rem; color: var(--tinta-suave); }
    .alertas { list-style: none; display: grid; gap: 12px; margin-top: 16px; }
    .alertas li { display: flex; align-items: center; gap: 12px; }
    .vacio-corto { margin-top: 12px; }
    .recargando { opacity: .6; transition: opacity .2s ease; }
    @media (max-width: 1100px) { .indicadores { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 760px) { .rejilla { grid-template-columns: 1fr; } }
    @media (max-width: 480px) { .indicadores { grid-template-columns: 1fr; } }
  `,
})
export class ResumenAdmin {
  private readonly admin = inject(AdminService);
  protected readonly sesion = inject(SesionService);
  protected readonly hoy = fechaCompleta(new Date());
  protected readonly datos = signal<Resumen | null>(null);
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly enCurso = computed(() => {
    const r = this.datos();
    return r ? r.recibidos + r.preparando + r.listos : 0;
  });

  constructor() {
    this.cargar();
  }

  protected cargar() {
    this.cargando.set(true);
    this.admin.resumen().subscribe({
      next: r => { this.datos.set(r); this.cargando.set(false); this.error.set(null); },
      error: e => { this.cargando.set(false); this.error.set(mensajeDeError(e, 'No pudimos cargar el resumen.')); },
    });
  }
}
