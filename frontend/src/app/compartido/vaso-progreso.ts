import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EstadoPedido } from '../core/modelos';

/**
 * El vaso se llena según la etapa del pedido: perlas (recibido), té (preparando),
 * tapa sellada (listo) y sorbete (entregado). Es el único elemento animado de la tienda.
 */
@Component({
  selector: 'pb-vaso-progreso',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 200 270" xmlns="http://www.w3.org/2000/svg" [class.cancelado]="estado() === 'CANCELADO'">
      <defs>
        <clipPath id="interior-vaso">
          <path d="M47 70 H153 L141 236 Q140 248 128 248 H72 Q60 248 59 236 Z" />
        </clipPath>
      </defs>

      <g clip-path="url(#interior-vaso)">
        <rect x="30" y="60" width="140" height="200" fill="#fff" />
        <g class="te" [style.transform]="'translateY(' + desplazamiento() + 'px)'">
          <rect x="30" y="60" width="140" height="200" fill="#d8bfa6" />
          <path d="M30 60 Q65 52 100 60 T170 60 V70 H30 Z" fill="#e7d3bf" />
        </g>
        @if (conPerlas()) {
          <g class="perlas" fill="#000">
            @for (perla of perlas; track $index) {
              <circle [attr.cx]="perla[0]" [attr.cy]="perla[1]" r="8.5" [style.animation-delay]="($index * 40) + 'ms'" />
            }
          </g>
        }
      </g>

      <path class="contorno" d="M47 70 H153 L141 236 Q140 248 128 248 H72 Q60 248 59 236 Z"
        fill="none" stroke="#000" stroke-width="5" stroke-linejoin="round" />

      <g class="tapa" [class.puesta]="conTapa()">
        <rect x="38" y="58" width="124" height="14" rx="7" fill="#000" />
        <path d="M48 58 Q100 34 152 58 Z" fill="#fff" stroke="#000" stroke-width="5" stroke-linejoin="round" />
      </g>

      <g class="sorbete" [class.puesto]="conSorbete()">
        <rect x="108" y="6" width="16" height="150" rx="8" fill="#7a6554" stroke="#000" stroke-width="4"
          transform="rotate(12 116 80)" />
      </g>
    </svg>
  `,
  styles: `
    :host { display: block; }
    svg { width: 100%; height: auto; overflow: visible; }
    .te { transition: transform 1.4s cubic-bezier(.22,.9,.3,1); }
    .perlas circle { animation: caer .55s cubic-bezier(.3,1.4,.6,1) both; }
    @keyframes caer {
      from { transform: translateY(-120px); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }
    .tapa { transform: translateY(-40px); opacity: 0; transition: transform .6s cubic-bezier(.3,1.3,.6,1), opacity .3s ease; }
    .tapa.puesta { transform: translateY(0); opacity: 1; }
    .sorbete { transform: translateY(-60px); opacity: 0; transition: transform .7s cubic-bezier(.3,1.3,.6,1) .2s, opacity .3s ease .2s; }
    .sorbete.puesto { transform: translateY(0); opacity: 1; }
    .cancelado .contorno { stroke: #b9b1aa; stroke-dasharray: 10 8; }
    @media (prefers-reduced-motion: reduce) {
      .te, .tapa, .sorbete { transition: none; }
      .perlas circle { animation: none; }
    }
  `,
})
export class VasoProgreso {
  readonly estado = input.required<EstadoPedido>();

  // Posiciones fijas de las perlas en el fondo del vaso.
  protected readonly perlas = [
    [72, 236], [92, 238], [112, 237], [130, 234], [82, 222], [101, 224], [120, 221],
    [67, 220], [137, 219], [91, 208], [111, 209], [128, 206],
  ];

  /** Cuánto baja la capa de té: 188 px = vaso vacío. */
  protected readonly desplazamiento = computed(() => {
    switch (this.estado()) {
      case 'RECIBIDO': return 150;
      case 'PREPARANDO': return 70;
      case 'LISTO':
      case 'ENTREGADO': return 22;
      default: return 190;
    }
  });
  protected readonly conPerlas = computed(() => this.estado() !== 'CANCELADO');
  protected readonly conTapa = computed(() => this.estado() === 'LISTO' || this.estado() === 'ENTREGADO');
  protected readonly conSorbete = computed(() => this.estado() === 'ENTREGADO');
}
