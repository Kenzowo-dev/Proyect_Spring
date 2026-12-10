import { ChangeDetectionStrategy, Component, effect, ElementRef, input, output, viewChild } from '@angular/core';

/**
 * Confirmación con <dialog> nativo: atrapa el foco, se cierra con Escape y
 * devuelve el foco al botón que lo abrió.
 */
@Component({
  selector: 'pb-dialogo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialogo (close)="cerrado.emit()" (click)="clicFuera($event)" [attr.aria-labelledby]="'titulo-' + id">
      <div class="contenido">
        <h2 class="display-s" [id]="'titulo-' + id">{{ titulo() }}</h2>
        <div class="cuerpo"><ng-content /></div>
        <div class="acciones">
          <button type="button" class="btn btn-secundario" (click)="cerrar()" [disabled]="ocupado()">{{ textoCancelar() }}</button>
          <button type="button" class="btn" [class.btn-peligro]="peligro()" [class.btn-primario]="!peligro()"
            (click)="confirmado.emit()" [disabled]="ocupado()">{{ textoConfirmar() }}</button>
        </div>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      border: 0;
      padding: 0;
      border-radius: var(--r-panel);
      width: min(460px, calc(100vw - 32px));
      box-shadow: var(--sombra-flotante);
      color: var(--tinta);
    }
    dialog::backdrop { background: rgba(0, 0, 0, .45); }
    .contenido { display: grid; gap: 14px; padding: 26px; }
    .cuerpo { color: var(--tinta-suave); }
    .acciones { display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap; margin-top: 8px; }
  `,
})
export class Dialogo {
  private static contador = 0;
  protected readonly id = ++Dialogo.contador;
  private readonly elemento = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

  readonly abierto = input(false);
  readonly titulo = input.required<string>();
  readonly textoConfirmar = input('Confirmar');
  readonly textoCancelar = input('Cancelar');
  readonly peligro = input(false);
  readonly ocupado = input(false);
  readonly confirmado = output<void>();
  readonly cerrado = output<void>();

  constructor() {
    effect(() => {
      const dialogo = this.elemento().nativeElement;
      if (this.abierto() && !dialogo.open) dialogo.showModal();
      if (!this.abierto() && dialogo.open) dialogo.close();
    });
  }

  cerrar() {
    this.elemento().nativeElement.close();
  }

  protected clicFuera(evento: MouseEvent) {
    if (evento.target === this.elemento().nativeElement && !this.ocupado()) this.cerrar();
  }
}
