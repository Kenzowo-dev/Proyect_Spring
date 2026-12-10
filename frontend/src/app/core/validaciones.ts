import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Mismas reglas que ValidacionCampos.java; el servidor vuelve a revisarlas. */
export const NOMBRE_PERSONA = /^[\p{L}\p{M}]+(?:[ '’-][\p{L}\p{M}]+)*$/u;
export const CELULAR_PERU = /^9[0-9]{8}$/;
export const USUARIO = /^[A-Za-z0-9][A-Za-z0-9._-]{2,49}$/;

export function normalizarNombre(valor: string): string {
  return valor.trim().replace(/\s+/g, ' ');
}

function regla(prueba: (valor: string) => boolean, mensaje: string): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const valor = typeof control.value === 'string' ? control.value : '';
    if (!valor.trim()) return null;
    return prueba(valor) ? null : { mensaje };
  };
}

export const nombrePersona = regla(
  valor => NOMBRE_PERSONA.test(normalizarNombre(valor)),
  'Usa solo letras y espacios (se aceptan tildes, guiones y apóstrofes).',
);

export const celularPeru = regla(
  valor => CELULAR_PERU.test(valor.trim()),
  'Escribe un celular de 9 dígitos que empiece con 9.',
);

export const usuarioValido = regla(
  valor => USUARIO.test(valor.trim()),
  'De 3 a 50 caracteres: letras, números, puntos, guiones o guion bajo. Empieza con letra o número.',
);

export const claveSegura = regla(
  valor => valor.length >= 12 && new TextEncoder().encode(valor).length <= 72,
  'Usa de 12 a 72 caracteres.',
);

/** Para formularios con "repite la contraseña". */
export function coincideCon(otro: string): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const padre = control.parent;
    if (!padre || !control.value) return null;
    return padre.get(otro)?.value === control.value ? null : { mensaje: 'Las contraseñas no coinciden.' };
  };
}
