import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ErrorCampo } from '../compartido/error-campo';
import { Icono } from '../compartido/icono';
import { AvisosService } from '../core/avisos.service';
import { errorDe, mensajeDeError } from '../core/errores';
import { rutaSegura } from '../core/guards';
import { SesionService } from '../core/sesion.service';

@Component({
  selector: 'pb-ingresar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, ErrorCampo, Icono],
  template: `
    <div class="acceso">
      <div class="imagen" aria-hidden="true">
        <img src="/images/login-side.jpg" alt="" width="447" height="447">
        <p>Tus bebidas de siempre, listas para recoger.</p>
      </div>

      <form class="formulario" [formGroup]="form" (ngSubmit)="ingresar()" novalidate>
        <div class="pila-s">
          <h1 class="display-l">Ingresa a tu cuenta</h1>
          <p class="texto-suave">{{ bajada() }}</p>
        </div>

        <div class="campo">
          <label for="usuario">Usuario</label>
          <input id="usuario" class="entrada" formControlName="usuario" autocomplete="username" autocapitalize="none" spellcheck="false">
          <pb-error-campo [mensaje]="errorDe(form.controls.usuario, 'El usuario')" />
        </div>
        <div class="campo">
          <label for="clave">Contraseña</label>
          <div class="con-ojo">
            <input id="clave" class="entrada" formControlName="clave" [type]="ver() ? 'text' : 'password'" autocomplete="current-password">
            <button type="button" class="ojo" (click)="ver.set(!ver())" [attr.aria-label]="ver() ? 'Ocultar contraseña' : 'Mostrar contraseña'">
              <pb-icono [nombre]="ver() ? 'ojo-cerrado' : 'ojo'" [tamano]="18" />
            </button>
          </div>
          <pb-error-campo [mensaje]="errorDe(form.controls.clave, 'La contraseña')" />
        </div>

        @if (error()) {
          <p class="nota nota-error" role="alert"><pb-icono nombre="alerta" />{{ error() }}</p>
        }

        <button type="submit" class="btn btn-primario btn-lg btn-bloque" [disabled]="enviando()">
          @if (enviando()) { <pb-icono class="girando" nombre="cargando" /> }
          Ingresar
        </button>
        <p class="alterno">¿No tienes cuenta? <a routerLink="/registro" [queryParams]="volver() ? { volver: volver() } : {}">Crea una aquí</a></p>
      </form>
    </div>
  `,
  styleUrl: './acceso.css',
})
export class Ingresar {
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);
  private readonly avisos = inject(AvisosService);
  protected readonly errorDe = errorDe;

  /** Pantalla a la que se vuelve después de ingresar (?volver=/pagar). */
  readonly volver = input<string>();

  protected readonly ver = signal(false);
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly bajada = computed(() => {
    const destino = this.volver() ?? '';
    if (destino.startsWith('/pagar')) return 'Ingresa para terminar tu pedido. Lo que elegiste sigue en tu bolsa.';
    if (destino.startsWith('/admin')) return 'Ingresa con tu cuenta de administrador para abrir el panel.';
    return 'Sigue tus pedidos y paga más rápido.';
  });

  protected readonly form = new FormGroup({
    usuario: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    clave: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected ingresar() {
    this.error.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { usuario, clave } = this.form.getRawValue();
    this.enviando.set(true);
    this.sesion.ingresar(usuario.trim(), clave).subscribe({
      next: sesion => {
        this.enviando.set(false);
        const admin = sesion.roles.includes('ROLE_ADMIN');
        let destino = rutaSegura(this.volver(), admin ? '/admin' : '/menu');
        // Un administrador no puede comprar; un cliente no tiene panel.
        if (admin && (destino.startsWith('/pagar') || destino.startsWith('/pedidos'))) destino = '/admin';
        if (!admin && destino.startsWith('/admin')) destino = '/menu';
        this.avisos.ok(`Hola, ${this.sesion.nombreVisible()}.`);
        void this.router.navigateByUrl(destino);
      },
      error: (e: unknown) => {
        this.enviando.set(false);
        this.form.controls.clave.reset('');
        this.error.set(e instanceof HttpErrorResponse && e.status === 401
          ? 'Usuario o contraseña incorrectos.'
          : mensajeDeError(e, 'No pudimos iniciar sesión.'));
      },
    });
  }
}
