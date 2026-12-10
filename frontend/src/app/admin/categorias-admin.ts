import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Dialogo } from '../compartido/dialogo';
import { ErrorCampo } from '../compartido/error-campo';
import { Icono } from '../compartido/icono';
import { AdminService } from '../core/api.service';
import { AvisosService } from '../core/avisos.service';
import { aplicarErroresDelServidor, errorDe, mensajeDeError } from '../core/errores';
import { Categoria } from '../core/modelos';

@Component({
  selector: 'pb-categorias-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Icono, ErrorCampo, Dialogo],
  template: `
    <div class="pagina-admin">
      <header class="cabecera-admin">
        <div>
          <h1>Categorías</h1>
          <p>Son las secciones del menú. Si renombras una, sus productos se mueven con ella.</p>
        </div>
      </header>

      <div class="rejilla">
        <div class="tabla-envoltura">
          <table class="tabla">
            <thead><tr><th>Categoría</th><th class="num">Productos</th><th class="acciones"><span class="sr-only">Acciones</span></th></tr></thead>
            <tbody>
              @if (categorias() === null) {
                <tr><td colspan="3"><div class="esqueleto" style="height: 120px"></div></td></tr>
              }
              @for (c of categorias() ?? []; track c.id) {
                <tr [class.seleccionada]="editando()?.id === c.id">
                  <td>
                    <strong>{{ c.nombre }}</strong>
                    @if (c.descripcion) { <br><span class="texto-suave texto-mini">{{ c.descripcion }}</span> }
                  </td>
                  <td class="num">{{ c.productos }}</td>
                  <td class="acciones">
                    <button type="button" class="btn btn-sm btn-fantasma" (click)="editar(c)" [attr.aria-label]="'Editar ' + c.nombre">
                      <pb-icono nombre="lapiz" [tamano]="16" />Editar
                    </button>
                    <button type="button" class="btn btn-sm btn-fantasma btn-icono" (click)="porEliminar.set(c)"
                      [disabled]="c.productos > 0" [attr.aria-label]="'Eliminar ' + c.nombre"
                      [title]="c.productos > 0 ? 'Mueve sus productos a otra categoría antes de eliminarla' : 'Eliminar'">
                      <pb-icono nombre="basura" [tamano]="16" />
                    </button>
                  </td>
                </tr>
              } @empty {
                @if (categorias() !== null) {
                  <tr><td colspan="3" class="texto-suave">Todavía no hay categorías. Crea la primera con el formulario.</td></tr>
                }
              }
            </tbody>
          </table>
        </div>

        <form class="panel grupo-campos" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
          <h2 class="titulo">{{ editando() ? 'Editar «' + editando()!.nombre + '»' : 'Nueva categoría' }}</h2>
          <div class="campo">
            <label for="cat-nombre">Nombre</label>
            <input id="cat-nombre" class="entrada" formControlName="nombre" maxlength="50" autocomplete="off">
            <pb-error-campo [mensaje]="errorDe(form.controls.nombre, 'El nombre')" />
          </div>
          <div class="campo">
            <label for="cat-descripcion">Descripción <span class="campo-opcional">(opcional)</span></label>
            <textarea id="cat-descripcion" class="entrada" formControlName="descripcion" maxlength="160" rows="2"></textarea>
            <span class="campo-ayuda">Aparece bajo el nombre de la sección en el menú.</span>
            <pb-error-campo [mensaje]="errorDe(form.controls.descripcion, 'La descripción')" />
          </div>
          @if (error()) {
            <p class="nota nota-error" role="alert"><pb-icono nombre="alerta" />{{ error() }}</p>
          }
          <div class="fila fila-envolver">
            <button type="submit" class="btn btn-primario" [disabled]="guardando()">{{ editando() ? 'Guardar cambios' : 'Crear categoría' }}</button>
            @if (editando()) {
              <button type="button" class="btn btn-secundario" (click)="cancelar()">Cancelar</button>
            }
          </div>
        </form>
      </div>
    </div>

    <pb-dialogo [abierto]="porEliminar() !== null" [titulo]="'¿Eliminar «' + (porEliminar()?.nombre ?? '') + '»?'"
      textoConfirmar="Eliminar categoría" [peligro]="true" [ocupado]="eliminando()"
      (confirmado)="eliminar()" (cerrado)="porEliminar.set(null)">
      <p>La categoría no tiene productos, así que el menú no cambia.</p>
    </pb-dialogo>
  `,
  styles: `
    .rejilla { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(280px, 1fr); gap: 20px; align-items: start; }
    tr.seleccionada td { background: var(--te-claro); }
    @media (max-width: 900px) { .rejilla { grid-template-columns: 1fr; } }
  `,
})
export class CategoriasAdmin {
  private readonly admin = inject(AdminService);
  private readonly avisos = inject(AvisosService);
  protected readonly errorDe = errorDe;

  protected readonly categorias = signal<Categoria[] | null>(null);
  protected readonly editando = signal<Categoria | null>(null);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly porEliminar = signal<Categoria | null>(null);
  protected readonly eliminando = signal(false);

  protected readonly form = new FormGroup({
    nombre: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(50)] }),
    descripcion: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(160)] }),
  });

  constructor() {
    this.cargar();
  }

  private cargar() {
    this.admin.categorias().subscribe({
      next: lista => this.categorias.set(lista),
      error: e => { this.categorias.set([]); this.error.set(mensajeDeError(e)); },
    });
  }

  protected editar(c: Categoria) {
    this.editando.set(c);
    this.error.set(null);
    this.form.reset({ nombre: c.nombre, descripcion: c.descripcion ?? '' });
  }

  protected cancelar() {
    this.editando.set(null);
    this.error.set(null);
    this.form.reset({ nombre: '', descripcion: '' });
  }

  protected guardar() {
    this.error.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    const datos = { nombre: v.nombre.trim(), descripcion: v.descripcion.trim() || null };
    const actual = this.editando();
    this.guardando.set(true);
    (actual ? this.admin.actualizarCategoria(actual.id, datos) : this.admin.crearCategoria(datos)).subscribe({
      next: c => {
        this.guardando.set(false);
        this.avisos.ok(actual ? `Guardamos «${c.nombre}».` : `Creaste la categoría «${c.nombre}».`);
        this.cancelar();
        this.cargar();
      },
      error: e => {
        this.guardando.set(false);
        if (!aplicarErroresDelServidor(this.form, e)) this.error.set(mensajeDeError(e, 'No pudimos guardar la categoría.'));
      },
    });
  }

  protected eliminar() {
    const c = this.porEliminar();
    if (!c) return;
    this.eliminando.set(true);
    this.admin.eliminarCategoria(c.id).subscribe({
      next: () => {
        this.eliminando.set(false);
        this.porEliminar.set(null);
        if (this.editando()?.id === c.id) this.cancelar();
        this.avisos.ok(`Eliminaste la categoría «${c.nombre}».`);
        this.cargar();
      },
      error: e => {
        this.eliminando.set(false);
        this.porEliminar.set(null);
        this.avisos.error(mensajeDeError(e, 'No pudimos eliminar la categoría.'));
        this.cargar();
      },
    });
  }
}
