import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Perla } from '../compartido/bebida-ui';
import { Icono } from '../compartido/icono';
import { AdminService } from '../core/api.service';
import { AvisosService } from '../core/avisos.service';
import { mensajeDeError } from '../core/errores';
import { ESTADOS_INVENTARIO } from '../core/formato';
import { EstadoInventario, Inventario } from '../core/modelos';

type Filtro = 'TODOS' | EstadoInventario;

@Component({
  selector: 'pb-disponibilidad',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icono, Perla],
  template: `
    <div class="pagina-admin">
      <header class="cabecera-admin">
        <div>
          <h1>Disponibilidad</h1>
          <p>Porciones que puedes vender hoy. Cada pedido descuenta las suyas y una cancelación las devuelve.</p>
        </div>
      </header>

      <p class="nota nota-info"><pb-icono nombre="info" />
        <span>Con <strong>porciones</strong>, la bebida aparece agotada al llegar a cero y nadie puede pedir más de las que quedan.
        <strong>Sin límite</strong>, se puede pedir siempre. "Avisar desde" marca la bebida como "Quedan pocas" en el panel.</span></p>

      <div class="segmentos" role="radiogroup" aria-label="Filtrar por estado">
        @for (f of filtros; track f.valor) {
          <label class="segmento">
            <input type="radio" name="filtro" [checked]="filtro() === f.valor" (change)="filtro.set(f.valor)">
            <span>{{ f.texto }} <span class="cifra">{{ conteo()[f.valor] || 0 }}</span></span>
          </label>
        }
      </div>

      <div class="tabla-envoltura">
        <table class="tabla">
          <thead>
            <tr><th>Bebida</th><th>Estado</th><th>Porciones</th><th>Avisar desde</th><th class="acciones"><span class="sr-only">Acciones</span></th></tr>
          </thead>
          <tbody>
            @if (items() === null) {
              <tr><td colspan="5"><div class="esqueleto" style="height: 160px"></div></td></tr>
            }
            @for (item of visibles(); track item.id) {
              @let borrador = borradores()[item.id];
              <tr>
                <td>
                  <div class="celda-producto">
                    <pb-perla class="miniatura" [imagen]="item.imagen" [categoria]="item.categoria" />
                    <div class="pila-s"><strong>{{ item.nombre }}</strong><span class="texto-suave texto-mini">{{ item.categoria }}</span></div>
                  </div>
                </td>
                <td><span [class]="'chip ' + estados[item.estado].clase">{{ estados[item.estado].etiqueta }}</span></td>
                <td>
                  <label class="sr-only" [for]="'stock-' + item.id">Porciones de {{ item.nombre }}</label>
                  <input class="entrada numero cifra" type="number" min="0" max="999999" [id]="'stock-' + item.id"
                    [value]="borrador?.stockActual ?? item.stockActual ?? ''" placeholder="Sin límite"
                    (input)="editar(item, 'stockActual', $any($event.target).value)">
                </td>
                <td>
                  <label class="sr-only" [for]="'minimo-' + item.id">Avisar desde, {{ item.nombre }}</label>
                  <input class="entrada numero cifra" type="number" min="0" max="999999" [id]="'minimo-' + item.id"
                    [value]="borrador?.stockMinimo ?? item.stockMinimo ?? ''" placeholder="0"
                    (input)="editar(item, 'stockMinimo', $any($event.target).value)">
                </td>
                <td class="acciones">
                  <button type="button" class="btn btn-sm btn-primario" (click)="guardar(item)" [disabled]="!borrador || guardando() === item.id">Guardar</button>
                  @if (item.stockActual !== null) {
                    <button type="button" class="btn btn-sm btn-fantasma" (click)="quitarLimite(item)" [disabled]="guardando() === item.id">Quitar límite</button>
                  }
                </td>
              </tr>
              @if (errores()[item.id]) {
                <tr class="fila-error"><td colspan="5"><p class="campo-error"><pb-icono nombre="alerta" [tamano]="15" />{{ errores()[item.id] }}</p></td></tr>
              }
            } @empty {
              @if (items() !== null) {
                <tr><td colspan="5" class="texto-suave">No hay bebidas con este filtro.</td></tr>
              }
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: `
    .numero { width: 120px; min-height: 38px; }
    .fila-error td { padding-top: 0; }
  `,
})
export class Disponibilidad {
  private readonly admin = inject(AdminService);
  private readonly avisos = inject(AvisosService);
  protected readonly estados = ESTADOS_INVENTARIO;

  protected readonly items = signal<Inventario[] | null>(null);
  protected readonly filtro = signal<Filtro>('TODOS');
  protected readonly borradores = signal<Record<number, { stockActual: string; stockMinimo: string }>>({});
  protected readonly errores = signal<Record<number, string>>({});
  protected readonly guardando = signal<number | null>(null);

  protected readonly filtros: { valor: Filtro; texto: string }[] = [
    { valor: 'TODOS', texto: 'Todas' },
    { valor: 'BAJO', texto: 'Quedan pocas' },
    { valor: 'AGOTADO', texto: 'Agotadas' },
    { valor: 'SIN_CONFIGURAR', texto: 'Sin límite' },
  ];

  protected readonly visibles = computed(() => {
    const filtro = this.filtro();
    return (this.items() ?? []).filter(i => filtro === 'TODOS' || i.estado === filtro);
  });
  protected readonly conteo = computed(() => {
    const lista = this.items() ?? [];
    const total: Partial<Record<Filtro, number>> = { TODOS: lista.length };
    for (const i of lista) total[i.estado] = (total[i.estado] ?? 0) + 1;
    return total;
  });

  constructor() {
    this.admin.inventario().subscribe({
      next: lista => this.items.set(lista),
      error: e => { this.items.set([]); this.avisos.error(mensajeDeError(e)); },
    });
  }

  protected editar(item: Inventario, campo: 'stockActual' | 'stockMinimo', valor: string) {
    this.borradores.update(b => {
      const actual = b[item.id] ?? { stockActual: item.stockActual?.toString() ?? '', stockMinimo: item.stockMinimo?.toString() ?? '' };
      return { ...b, [item.id]: { ...actual, [campo]: valor } };
    });
    this.errores.update(e => ({ ...e, [item.id]: '' }));
  }

  protected guardar(item: Inventario) {
    const borrador = this.borradores()[item.id];
    if (!borrador) return;
    const porciones = Number(borrador.stockActual);
    const aviso = borrador.stockMinimo === '' ? 0 : Number(borrador.stockMinimo);
    if (borrador.stockActual === '' || !Number.isInteger(porciones) || porciones < 0 || porciones > 999999) {
      this.errores.update(e => ({ ...e, [item.id]: 'Escribe las porciones como un número entero entre 0 y 999 999, o usa "Quitar límite".' }));
      return;
    }
    if (!Number.isInteger(aviso) || aviso < 0 || aviso > 999999) {
      this.errores.update(e => ({ ...e, [item.id]: '"Avisar desde" debe ser un número entero de 0 en adelante.' }));
      return;
    }
    this.enviar(item, { stockActual: porciones, stockMinimo: aviso });
  }

  protected quitarLimite(item: Inventario) {
    this.enviar(item, { sinLimite: true });
  }

  private enviar(item: Inventario, cambio: { stockActual: number; stockMinimo: number } | { sinLimite: true }) {
    this.guardando.set(item.id);
    this.admin.ajustarInventario(item.id, cambio).subscribe({
      next: actualizado => {
        this.guardando.set(null);
        this.items.update(lista => (lista ?? []).map(i => i.id === actualizado.id ? actualizado : i));
        this.borradores.update(b => { const copia = { ...b }; delete copia[item.id]; return copia; });
        this.avisos.ok('sinLimite' in cambio ? `${item.nombre} ya no tiene límite.` : `Guardamos las porciones de ${item.nombre}.`);
      },
      error: e => {
        this.guardando.set(null);
        this.errores.update(x => ({ ...x, [item.id]: mensajeDeError(e, 'No pudimos guardar el cambio.') }));
      },
    });
  }
}
