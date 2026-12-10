import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ErrorCampo } from '../compartido/error-campo';
import { Icono } from '../compartido/icono';
import { AvisosService } from '../core/avisos.service';
import { aplicarErroresDelServidor, errorDe, mensajeDeError } from '../core/errores';
import { rutaSegura } from '../core/guards';
import { SesionService } from '../core/sesion.service';
import { claveSegura, coincideCon, nombrePersona, normalizarNombre, usuarioValido } from '../core/validaciones';

@Component({
  selector: 'pb-registro',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, ErrorCampo, Icono],
  template: `
    <div class="acceso">
      <div class="imagen" aria-hidden="true">
        <img src="/images/macha.jpg" alt="" width="500" height="500">
        <p>Pide, paga y recoge sin hacer cola.</p>
      </div>

      <form class="formulario" [formGroup]="form" (ngSubmit)="registrar()" novalidate>
        <div class="pila-s">
          <h1 class="display-l">Crea tu cuenta</h1>
          <p class="texto-suave">Con tu cuenta haces pedidos para recoger y ves su avance en tiempo real.</p>
        </div>

        <div class="campo">
          <label for="nombre">Nombre completo</label>
          <input id="nombre" class="entrada" formControlName="nombre" autocomplete="name" maxlength="100">
          <pb-error-campo [mensaje]="errorDe(form.controls.nombre, 'El nombre')" />
        </div>
        <div class="campo">
          <label for="usuario">Usuario</label>
          <input id="usuario" class="entrada" formControlName="usuario" autocomplete="username" autocapitalize="none"
            spellcheck="false" maxlength="50" aria-describedby="ayuda-usuario">
          <span class="campo-ayuda" id="ayuda-usuario">Con él vas a ingresar. Letras, números, puntos o guiones.</span>
          <pb-error-campo [mensaje]="errorDe(form.controls.usuario, 'El usuario')" />
        </div>
        <div class="campo">
          <label for="clave">Contraseña</label>
          <div class="con-ojo">
            <input id="clave" class="entrada" formControlName="clave" [type]="ver() ? 'text' : 'password'" autocomplete="new-password"
              aria-describedby="ayuda-clave">
            <button type="button" class="ojo" (click)="ver.set(!ver())" [attr.aria-label]="ver() ? 'Ocultar contraseña' : 'Mostrar contraseña'">
              <pb-icono [nombre]="ver() ? 'ojo-cerrado' : 'ojo'" [tamano]="18" />
            </button>
          </div>
          <span class="campo-ayuda" id="ayuda-clave">Mínimo 12 caracteres. Una frase corta es fácil de recordar.</span>
          <pb-error-campo [mensaje]="errorDe(form.controls.clave, 'La contraseña')" />
        </div>
        <div class="campo">
          <label for="repetir">Repite la contraseña</label>
          <input id="repetir" class="entrada" formControlName="repetir" [type]="ver() ? 'text' : 'password'" autocomplete="new-password">
          <pb-error-campo [mensaje]="errorDe(form.controls.repetir, 'Este campo')" />
        </div>

        @if (error()) {
          <p class="nota nota-error" role="alert"><pb-icono nombre="alerta" />{{ error() }}</p>
        }

        <button type="submit" class="btn btn-primario btn-lg btn-bloque" [disabled]="enviando()">
          @if (enviando()) { <pb-icono class="girando" nombre="cargando" /> }
          Crear cuenta
        </button>
        <p class="alterno">¿Ya tienes cuenta? <a routerLink="/ingresar" [queryParams]="volver() ? { volver: volver() } : {}">Ingresa</a></p>
      </form>
    </div>
  `,
  styleUrl: './acceso.css',
})
export class Registro {
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);
  private readonly avisos = inject(AvisosService);
  protected readonly errorDe = errorDe;

  readonly volver = input<string>();

  protected readonly ver = signal(false);
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = new FormGroup({
    nombre: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2), Validators.maxLength(100), nombrePersona] }),
    usuario: new FormControl('', { nonNullable: true, validators: [Validators.required, usuarioValido] }),
    clave: new FormControl('', { nonNullable: true, validators: [Validators.required, claveSegura] }),
    repetir: new FormControl('', { nonNullable: true, validators: [Validators.required, coincideCon('clave')] }),
  });

  constructor() {
    this.form.controls.clave.valueChanges.subscribe(() => this.form.controls.repetir.updateValueAndValidity({ emitEvent: false }));
  }

  protected registrar() {
    this.error.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { nombre, usuario, clave } = this.form.getRawValue();
    this.enviando.set(true);
    this.sesion.registrar(usuario.trim(), clave, normalizarNombre(nombre)).subscribe({
      next: () => {
        this.enviando.set(false);
        this.avisos.ok('Tu cuenta está lista.');
        const destino = rutaSegura(this.volver(), '/menu');
        void this.router.navigateByUrl(destino.startsWith('/admin') ? '/menu' : destino);
      },
      error: (e: unknown) => {
        this.enviando.set(false);
        if (e instanceof HttpErrorResponse && e.status === 409) {
          this.form.controls.usuario.setErrors({ servidor: 'Ese usuario ya está en uso. Prueba con otro.' });
          return;
        }
        const alias = { username: 'usuario', password: 'clave', nombreCompleto: 'nombre' };
        if (!aplicarErroresDelServidor(this.form, e, alias)) this.error.set(mensajeDeError(e, 'No pudimos crear tu cuenta.'));
      },
    });
  }
}
