import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { diaCorto, moneda } from '../core/formato';
import { VentaDia } from '../core/modelos';

const ANCHO = 960;
const ALTO = 260;
const M = { arriba: 28, derecha: 8, abajo: 30, izquierda: 56 };

/** Escala "bonita": el máximo del eje se redondea a 1, 2 o 5 por potencia de 10. */
function maximoLimpio(valor: number): { maximo: number; paso: number } {
  if (valor <= 0) return { maximo: 100, paso: 50 };
  const bruto = valor / 3;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 5, 10].map(f => f * potencia).find(p => p >= bruto)!;
  return { maximo: Math.ceil(valor / paso) * paso, paso };
}

/**
 * Ventas por día en columnas (una sola serie, sin leyenda). Columnas de 24 px como máximo,
 * esquinas redondeadas solo arriba, etiqueta solo en el día de hoy y detalle al pasar el mouse
 * o al enfocar con el teclado. Debajo hay una tabla con los mismos datos.
 */
@Component({
  selector: 'pb-grafico-ventas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grafico">
      <svg [attr.viewBox]="'0 0 ' + ancho + ' ' + alto" role="group" aria-label="Ventas por día de los últimos 7 días">
        @for (t of ticks(); track t.valor) {
          <line class="rejilla" [attr.x1]="m.izquierda" [attr.x2]="ancho - m.derecha" [attr.y1]="t.y" [attr.y2]="t.y" />
          <text class="eje" [attr.x]="m.izquierda - 10" [attr.y]="t.y + 4" text-anchor="end">{{ t.texto }}</text>
        }
        @for (b of barras(); track b.fecha) {
          <g class="barra" tabindex="0" [attr.aria-label]="b.etiquetaAccesible"
            (pointerenter)="activa.set($index)" (pointerleave)="activa.set(null)"
            (focus)="activa.set($index)" (blur)="activa.set(null)">
            <rect class="zona" [attr.x]="b.xBanda" [attr.y]="m.arriba" [attr.width]="b.banda" [attr.height]="alto - m.arriba - m.abajo" />
            @if (b.altura > 0) {
              <path class="columna" [class.activa]="activa() === $index" [attr.d]="b.trazo" />
            }
            <text class="eje" [attr.x]="b.centro" [attr.y]="alto - 9" text-anchor="middle" [class.hoy]="b.hoy">{{ b.dia }}</text>
            @if (b.hoy) {
              <text class="valor" [attr.x]="b.centro" [attr.y]="b.y - 8" text-anchor="middle">{{ b.totalTexto }}</text>
            }
          </g>
        }
        <line class="base" [attr.x1]="m.izquierda" [attr.x2]="ancho - m.derecha" [attr.y1]="alto - m.abajo" [attr.y2]="alto - m.abajo" />
      </svg>

      @if (activa() !== null) {
        @let b = barras()[activa()!];
        <div class="tooltip" [style.left.%]="(b.centro / ancho) * 100" [style.top.%]="(b.y / alto) * 100" role="status">
          <strong>{{ b.totalTexto }}</strong>
          <span>{{ b.diaLargo }}, {{ b.pedidos }} {{ b.pedidos === 1 ? 'pedido' : 'pedidos' }}</span>
        </div>
      }
    </div>

    <details class="tabla-datos">
      <summary>Ver los datos en una tabla</summary>
      <table class="tabla">
        <thead><tr><th>Día</th><th class="num">Pedidos</th><th class="num">Ventas</th></tr></thead>
        <tbody>
          @for (b of barras(); track b.fecha) {
            <tr><td>{{ b.diaLargo }}</td><td class="num">{{ b.pedidos }}</td><td class="num">{{ b.totalTexto }}</td></tr>
          }
        </tbody>
      </table>
    </details>
  `,
  styles: `
    :host { display: grid; gap: 10px; }
    .grafico { position: relative; }
    svg { width: 100%; height: auto; display: block; overflow: visible; }
    .rejilla { stroke: #ece8e4; stroke-width: 1; }
    .base { stroke: #d8d1ca; stroke-width: 1; }
    .eje { fill: var(--tinta-suave); font-size: 12px; font-variant-numeric: tabular-nums; }
    .eje.hoy { fill: var(--tinta); font-weight: 700; }
    .valor { fill: var(--tinta); font-size: 12.5px; font-weight: 700; }
    .zona { fill: transparent; }
    .columna { fill: #a8642a; transition: opacity .12s ease; }
    .columna.activa { opacity: .78; }
    .barra { outline: none; cursor: default; }
    .barra:focus-visible .zona { fill: rgba(122, 101, 84, .08); stroke: var(--te); stroke-width: 2; }
    .tooltip {
      position: absolute; transform: translate(-50%, calc(-100% - 12px)); pointer-events: none;
      display: grid; gap: 2px; padding: 8px 12px; border-radius: 10px; white-space: nowrap;
      background: var(--panda); color: var(--leche); font-size: .8125rem; box-shadow: var(--sombra-flotante);
    }
    .tooltip strong { font-size: .95rem; }
    .tooltip span { color: #cfc8c2; }
    .tabla-datos summary { cursor: pointer; font-size: .875rem; font-weight: 600; color: var(--te-oscuro); }
    .tabla-datos .tabla { margin-top: 10px; }
  `,
})
export class GraficoVentas {
  readonly datos = input.required<VentaDia[]>();
  protected readonly activa = signal<number | null>(null);
  protected readonly ancho = ANCHO;
  protected readonly alto = ALTO;
  protected readonly m = M;

  private readonly escala = computed(() => maximoLimpio(Math.max(0, ...this.datos().map(d => d.total))));

  protected readonly ticks = computed(() => {
    const { maximo, paso } = this.escala();
    const lista = [];
    for (let v = 0; v <= maximo + 1e-9; v += paso) {
      lista.push({ valor: v, y: this.y(v), texto: v >= 1000 ? `${(v / 1000).toLocaleString('es-PE')} mil` : `S/ ${v}` });
    }
    return lista;
  });

  protected readonly barras = computed(() => {
    const datos = this.datos();
    const util = ANCHO - M.izquierda - M.derecha;
    const banda = util / Math.max(1, datos.length);
    const grosor = Math.min(24, banda * 0.5);
    const formatoLargo = new Intl.DateTimeFormat('es-PE', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'short' });
    return datos.map((d, i) => {
      const centro = M.izquierda + banda * i + banda / 2;
      const y = this.y(d.total);
      const base = ALTO - M.abajo;
      const altura = base - y;
      const x = centro - grosor / 2;
      const r = Math.min(4, altura, grosor / 2);
      // Esquinas redondeadas arriba (extremo del dato) y rectas en la línea base.
      const trazo = `M${x},${base} V${y + r} Q${x},${y} ${x + r},${y} H${x + grosor - r} Q${x + grosor},${y} ${x + grosor},${y + r} V${base} Z`;
      const hoy = i === datos.length - 1;
      const diaLargo = formatoLargo.format(new Date(d.fecha + 'T12:00:00Z'));
      return {
        fecha: d.fecha,
        dia: hoy ? 'hoy' : diaCorto(d.fecha),
        diaLargo: diaLargo.charAt(0).toUpperCase() + diaLargo.slice(1),
        hoy,
        centro,
        xBanda: M.izquierda + banda * i,
        banda,
        y,
        altura,
        trazo,
        pedidos: d.pedidos,
        totalTexto: moneda(d.total),
        etiquetaAccesible: `${diaLargo}: ${moneda(d.total)} en ${d.pedidos} ${d.pedidos === 1 ? 'pedido' : 'pedidos'}`,
      };
    });
  });

  private y(valor: number): number {
    const { maximo } = this.escala();
    return ALTO - M.abajo - (valor / maximo) * (ALTO - M.arriba - M.abajo);
  }
}
