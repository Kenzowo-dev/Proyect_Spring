import { CurrencyPipe } from '@angular/common';
import { Component, computed, effect, inject, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from './auth';
import { Cart, maxQuantity } from './cart';
import { nombrePersona, celularPeru, normalizarNombre } from './validaciones';

@Component({
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink],
  templateUrl: './checkout.html',
})
export class Checkout {
  private readonly auth = inject(AuthService);
  private readonly username = computed(() => this.auth.session()?.username);
  readonly signedIn = computed(() => Boolean(this.username()));
  readonly cart = inject(Cart);
  readonly maxQuantity = maxQuantity;
  readonly form = inject(FormBuilder).nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100), Validators.pattern(nombrePersona)]],
    telefono: ['', [Validators.required, Validators.pattern(celularPeru)]],
  });

  constructor() {
    effect(() => {
      const username = this.username();
      const pending = username ? untracked(this.cart.pending) : null;
      this.form.reset({ nombre: pending?.nombre ?? '', telefono: pending?.telefono ?? '' });
    });
    this.cart.refresh();
  }

  confirm() {
    if (!this.signedIn()) return;
    this.form.controls.nombre.setValue(normalizarNombre(this.form.controls.nombre.value));
    this.form.controls.telefono.setValue(this.form.controls.telefono.value.trim());
    this.form.markAllAsTouched();
    if (this.form.valid) this.cart.submit(this.form.getRawValue());
  }
}
