import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AvisosService } from '../core/avisos.service';
import { Icono } from './icono';

@Component({
  selector: 'pb-avisos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icono, RouterLink],
  template: `
    <div class="avisos" aria-live="polite" aria-atomic="false">
      @for (aviso of avisos.lista(); track aviso.id) {
        <div class="aviso" [class]="'aviso aviso-' + aviso.tipo" role="status">
          <pb-icono [nombre]="aviso.tipo === 'error' ? 'alerta' : aviso.tipo === 'ok' ? 'check-circulo' : 'info'" />
          <span class="texto">{{ aviso.texto }}</span>
          @if (aviso.accion) {
            <a class="accion" [routerLink]="aviso.accion.ruta" (click)="avisos.cerrar(aviso.id)">{{ aviso.accion.etiqueta }}</a>
          }
          <button type="button" class="cerrar" (click)="avisos.cerrar(aviso.id)" aria-label="Cerrar aviso">
            <pb-icono nombre="cerrar" [tamano]="16" />
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .avisos {
      position: fixed;
      z-index: 100;
      left: 50%;
      bottom: 20px;
      transform: translateX(-50%);
      display: grid;
      gap: 10px;
      width: min(440px, calc(100vw - 24px));
      pointer-events: none;
    }
    .aviso {
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 12px 12px 16px;
      border-radius: 16px;
      background: var(--panda);
      color: var(--leche);
      box-shadow: var(--sombra-flotante);
      font-size: .9375rem;
      font-weight: 550;
      animation: entrar .25s ease-out;
    }
    .aviso-error { background: #5b130e; }
    .texto { flex: 1; line-height: 1.35; }
    .accion { color: var(--leche); font-weight: 700; text-underline-offset: 3px; white-space: nowrap; }
    .cerrar {
      border: 0; background: transparent; color: inherit; opacity: .7;
      width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center;
    }
    .cerrar:hover { opacity: 1; background: rgba(255,255,255,.12); }
    @keyframes entrar { from { opacity: 0; transform: translateY(12px); } }
  `,
})
export class Avisos {
  protected readonly avisos = inject(AvisosService);
}
