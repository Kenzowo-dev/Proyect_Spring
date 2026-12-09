/** Validaciones del formulario; Spring Boot vuelve a validarlas en la API. */
export const nombrePersona = /^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u;
export const celularPeru = /^9[0-9]{8}$/;
export function normalizarNombre(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}
