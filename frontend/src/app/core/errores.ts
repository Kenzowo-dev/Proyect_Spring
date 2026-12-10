import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormGroup } from '@angular/forms';
import { ErrorApi } from './modelos';

/** Mensaje para mostrar al usuario a partir de una respuesta de error de la API. */
export function mensajeDeError(error: unknown, porDefecto = 'No pudimos completar la operación. Inténtalo otra vez.'): string {
  if (!(error instanceof HttpErrorResponse)) {
    return error instanceof Error && error.message ? error.message : porDefecto;
  }
  const cuerpo = error.error as ErrorApi | null;
  switch (error.status) {
    case 0:
      return 'No hay conexión con el servidor. Revisa tu internet e inténtalo otra vez.';
    case 401:
      return cuerpo?.message ?? 'Tu sesión terminó. Ingresa de nuevo para continuar.';
    case 403:
      return cuerpo?.message ?? 'Tu cuenta no tiene permiso para hacer esto.';
    case 413:
      return cuerpo?.message ?? 'El archivo es demasiado pesado.';
    default:
      if (error.status >= 500) return 'El servidor tuvo un problema. Inténtalo otra vez en unos segundos.';
      return typeof cuerpo?.message === 'string' && cuerpo.message ? cuerpo.message : porDefecto;
  }
}

/**
 * Copia los errores por campo que devuelve Spring (400 con fieldErrors) a los controles del formulario,
 * para que aparezcan debajo de cada campo igual que las validaciones de Angular.
 * Devuelve true si encontró errores de campo.
 */
export function aplicarErroresDelServidor(formulario: FormGroup, error: unknown, alias: Record<string, string> = {}): boolean {
  if (!(error instanceof HttpErrorResponse) || error.status !== 400) return false;
  const campos = (error.error as ErrorApi | null)?.fieldErrors;
  if (!campos) return false;
  let aplicado = false;
  for (const [campo, mensaje] of Object.entries(campos)) {
    const control = formulario.get(alias[campo] ?? campo);
    if (control) {
      control.setErrors({ ...(control.errors ?? {}), servidor: mensaje });
      control.markAsTouched();
      aplicado = true;
    }
  }
  return aplicado;
}

/**
 * Primer mensaje de error de un control, con textos en español para las validaciones comunes.
 * `nombre` lleva su artículo ("El celular", "La contraseña") para concordar el género.
 */
export function errorDe(control: AbstractControl | null, nombre = 'Este campo'): string | null {
  if (!control || !control.errors || !(control.touched || control.dirty)) return null;
  const e = control.errors;
  if (e['servidor']) return e['servidor'];
  if (e['required']) return `${nombre} es ${/^(la|las|esta)\s/i.test(nombre) ? 'obligatoria' : 'obligatorio'}.`;
  if (e['minlength']) return `Usa al menos ${e['minlength'].requiredLength} caracteres.`;
  if (e['maxlength']) return `Usa como máximo ${e['maxlength'].requiredLength} caracteres.`;
  if (e['min']) return `El valor mínimo es ${e['min'].min}.`;
  if (e['max']) return `El valor máximo es ${e['max'].max}.`;
  if (e['email']) return 'Escribe un correo válido.';
  if (e['mensaje']) return e['mensaje'];
  if (e['pattern']) return 'El formato no es válido.';
  return 'Revisa este campo.';
}
