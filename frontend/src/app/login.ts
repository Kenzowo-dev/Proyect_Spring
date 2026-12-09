import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService, managementReturnPath, storefrontReturnPath } from './auth';
import { errorMessage } from './products';

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="login-layout panel" aria-labelledby="login-title">
      <div class="login-photo" role="img" aria-label="Bebida de Panda Bobba"></div>
      <div class="login-body">
        <h1 id="login-title">Iniciar sesión</h1>
        @if (storefrontPath() === '/carrito') { <p>Ingresa para confirmar tu pedido.</p> }
        @if (notice()) { <p class="notice" role="status">{{ notice() }}</p> }
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="field">
            <label for="username">Usuario</label>
            <input id="username" formControlName="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="100" required
              [attr.aria-invalid]="form.controls.username.touched && form.controls.username.invalid"
              aria-describedby="username-feedback">
            <p class="field-error" id="username-feedback">
              @if (form.controls.username.touched && form.controls.username.invalid) { Ingresa tu usuario. }
            </p>
          </div>
          <div class="field">
            <label for="password">Contraseña</label>
            <input id="password" type="password" formControlName="password" autocomplete="current-password" maxlength="255" required
              [attr.aria-invalid]="form.controls.password.touched && form.controls.password.invalid"
              aria-describedby="password-feedback">
            <p class="field-error" id="password-feedback">
              @if (form.controls.password.touched && form.controls.password.invalid) { Ingresa tu contraseña. }
            </p>
          </div>
          @if (error()) { <p class="notice error" role="alert">{{ error() }}</p> }
          <button class="button primary" type="submit" [disabled]="busy()">
            {{ busy() ? 'Iniciando sesión…' : 'Iniciar sesión' }}
          </button>
        </form>
        @if (!panelAccess()) {
          <p class="auth-support">¿Aún no tienes cuenta? <a routerLink="/registro" [queryParams]="{ volver: accountAccess() ? '/mi-cuenta' : (storefrontPath() ?? '/carta') }">Crear cuenta</a></p>
        }
      </div>
    </section>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroy = inject(DestroyRef);
  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  readonly storefrontPath = computed(() => storefrontReturnPath(this.params().get('volver')));
  readonly panelAccess = computed(() => this.params().get('volver') === '/panel');
  readonly accountAccess = computed(() => this.params().get('volver') === '/mi-cuenta');
  readonly notice = computed(() => {
    switch (this.params().get('motivo')) {
      case 'sesion': return 'Tu sesión ha terminado. Inicia sesión nuevamente.';
      case 'logout': return 'Cerraste sesión correctamente.';
      case 'password': return 'Tu contraseña se actualizó. Ingresa con la nueva contraseña.';
      case 'error': return 'Inicia sesión para continuar.';
      default: return '';
    }
  });
  readonly busy = signal(false);
  readonly error = signal('');
  readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', [Validators.required, Validators.pattern(/\S/)]],
    password: ['', Validators.required],
  });

  submit() {
    if (this.busy()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const { username, password } = this.form.getRawValue();
    this.error.set('');
    this.busy.set(true);
    this.auth.login(username.trim(), password).pipe(
      takeUntilDestroyed(this.destroy),
      finalize(() => this.busy.set(false)),
    ).subscribe({
      next: () => {
        const account = this.auth.session();
        const esAdmin = account !== null && account.roles.includes('ROLE_ADMIN');
        if (esAdmin && (this.storefrontPath() === '/carrito' || this.storefrontPath() === '/mis-pedidos')) {
          window.location.assign('/panel');
          return;
        }
        if (this.accountAccess() || this.panelAccess()) {
          window.location.assign(esAdmin ? '/panel' : '/mi-cuenta');
          return;
        }
        if (esAdmin && !this.storefrontPath() && !managementReturnPath(this.params().get('volver'))) {
          window.location.assign('/panel');
          return;
        }
        const destination = this.storefrontPath() ?? managementReturnPath(this.params().get('volver')) ?? '/carta';
        void this.router.navigateByUrl(destination, { replaceUrl: true });
      },
      error: error => this.error.set(error instanceof HttpErrorResponse && error.status === 401
        ? 'Usuario o contraseña incorrectos.'
        : errorMessage(error, 'No pudimos iniciar sesión. Inténtalo nuevamente.')),
    });
  }
}
