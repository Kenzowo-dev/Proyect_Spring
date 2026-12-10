import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { PerfilService } from '../core/api.service';
import { AvisosService } from '../core/avisos.service';
import { aplicarErroresDelServidor, errorDe, mensajeDeError } from '../core/errores';
import { SesionService } from '../core/sesion.service';
import { claveSegura, coincideCon, nombrePersona, normalizarNombre } from '../core/validaciones';
import { ErrorCampo } from './error-campo';
import { Icono } from './icono';

/** Datos de la cuenta y cambio de contraseña. Se usa en "Mi cuenta" y en el perfil del panel. */
@Component({
  selector: 'pb-perfil-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ErrorCampo, Icono],
  template: `
    <div class="columnas">
      <form class="panel pila-l" [formGroup]="datos" (ngSubmit)="guardarNombre()" novalidate>
        <div class="pila-s">
          <h2 class="display-s">Tus datos</h2>
          <p class="texto-suave texto-pequeno">Usamos tu nombre para saludarte y para completar tus pedidos.</p>
        </div>
        <div class="campo">
          <label for="usuario">Usuario</label>
          <input id="usuario" class="entrada" [value]="usuario()" disabled>
          <span class="campo-ayuda">El usuario no se puede cambiar.</span>
        </div>
        <div class="campo">
          <label for="nombreCompleto">Nombre completo</label>
          <input id="nombreCompleto" class="entrada" formControlName="nombreCompleto" autocomplete="name" maxlength="100">
          <pb-error-campo [mensaje]="errorDe(datos.controls.nombreCompleto, 'El nombre')" />
        </div>
        <div><button type="submit" class="btn btn-primario" [disabled]="guardandoNombre()">Guardar datos</button></div>
      </form>

      <form class="panel pila-l" [formGroup]="clave" (ngSubmit)="cambiarClave()" novalidate>
        <div class="pila-s">
          <h2 class="display-s">Contraseña</h2>
          <p class="texto-suave texto-pequeno">Al cambiarla cerramos tu sesión para que ingreses con la nueva.</p>
        </div>
        <div class="campo">
          <label for="actual">Contraseña actual</label>
          <input id="actual" class="entrada" formControlName="actual" [type]="ver() ? 'text' : 'password'" autocomplete="current-password">
          <pb-error-campo [mensaje]="errorDe(clave.controls.actual, 'La contraseña actual')" />
        </div>
        <div class="campo">
          <label for="nueva">Contraseña nueva</label>
          <input id="nueva" class="entrada" formControlName="nueva" [type]="ver() ? 'text' : 'password'" autocomplete="new-password">
          <span class="campo-ayuda">De 12 a 72 caracteres.</span>
          <pb-error-campo [mensaje]="errorDe(clave.controls.nueva, 'La contraseña nueva')" />
        </div>
        <div class="campo">
          <label for="repetir">Repite la contraseña nueva</label>
          <input id="repetir" class="entrada" formControlName="repetir" [type]="ver() ? 'text' : 'password'" autocomplete="new-password">
          <pb-error-campo [mensaje]="errorDe(clave.controls.repetir, 'Este campo')" />
        </div>
        <label class="casilla texto-pequeno"><input type="checkbox" [checked]="ver()" (change)="ver.set(!ver())">Mostrar contraseñas</label>
        @if (errorClave()) {
          <p class="nota nota-error" role="alert"><pb-icono nombre="alerta" />{{ errorClave() }}</p>
        }
        <div><button type="submit" class="btn btn-primario" [disabled]="guardandoClave()">Cambiar contraseña</button></div>
      </form>
    </div>
  `,
  styles: `
    .columnas { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 20px; align-items: start; }
  `,
})
export class PerfilForm {
  private readonly perfil = inject(PerfilService);
  private readonly sesion = inject(SesionService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  protected readonly errorDe = errorDe;

  protected readonly usuario = signal(this.sesion.sesion()?.usuario ?? '');
  protected readonly guardandoNombre = signal(false);
  protected readonly guardandoClave = signal(false);
  protected readonly errorClave = signal<string | null>(null);
  protected readonly ver = signal(false);

  protected readonly datos = new FormGroup({
    nombreCompleto: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2), Validators.maxLength(100), nombrePersona] }),
  });

  protected readonly clave = new FormGroup({
    actual: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    nueva: new FormControl('', { nonNullable: true, validators: [Validators.required, claveSegura] }),
    repetir: new FormControl('', { nonNullable: true, validators: [Validators.required, coincideCon('nueva')] }),
  });

  constructor() {
    this.perfil.cuenta().subscribe({
      next: cuenta => {
        this.usuario.set(cuenta.username);
        this.datos.patchValue({ nombreCompleto: cuenta.nombreCompleto ?? '' });
      },
      error: () => { /* El interceptor muestra el aviso. */ },
    });
    this.clave.controls.nueva.valueChanges.subscribe(() => this.clave.controls.repetir.updateValueAndValidity({ emitEvent: false }));
  }

  protected guardarNombre() {
    this.datos.markAllAsTouched();
    if (this.datos.invalid) return;
    const nombre = normalizarNombre(this.datos.controls.nombreCompleto.value);
    this.guardandoNombre.set(true);
    this.perfil.cambiarNombre(nombre).subscribe({
      next: respuesta => {
        this.guardandoNombre.set(false);
        this.datos.patchValue({ nombreCompleto: respuesta.nombreCompleto });
        this.sesion.recordarNombre(respuesta.nombreCompleto);
        this.avisos.ok('Guardamos tus datos.');
      },
      error: error => {
        this.guardandoNombre.set(false);
        if (!aplicarErroresDelServidor(this.datos, error)) this.avisos.error(mensajeDeError(error));
      },
    });
  }

  protected cambiarClave() {
    this.errorClave.set(null);
    this.clave.markAllAsTouched();
    if (this.clave.invalid) return;
    const { actual, nueva } = this.clave.getRawValue();
    this.guardandoClave.set(true);
    this.perfil.cambiarClave(actual, nueva).subscribe({
      next: () => {
        this.guardandoClave.set(false);
        this.sesion.cerrar();
        this.avisos.ok('Cambiaste tu contraseña. Ingresa de nuevo con la nueva.');
        void this.router.navigate(['/ingresar']);
      },
      error: error => {
        this.guardandoClave.set(false);
        if (!aplicarErroresDelServidor(this.clave, error)) {
          this.errorClave.set(mensajeDeError(error, 'No pudimos cambiar la contraseña.'));
        }
      },
    });
  }
}
