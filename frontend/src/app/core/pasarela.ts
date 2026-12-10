/**
 * SDK de la pasarela en modo de prueba.
 *
 * Funciona como el SDK de un proveedor real (Culqi, Mercado Pago, Izipay): valida la tarjeta en el
 * navegador y la cambia por un token de un solo uso. El número completo y el CVV nunca se envían
 * al backend de Panda Bobba; la API solo recibe el token. En modo de prueba solo se aceptan las
 * tarjetas de la lista, así nadie escribe una tarjeta real por error.
 */

export interface DatosTarjeta {
  numero: string;
  titular: string;
  vencimiento: string;
  cvv: string;
}

export interface TokenTarjeta {
  token: string;
  marca: Marca;
  ultimos4: string;
}

export type Marca = 'visa' | 'mastercard' | 'amex';

type Escenario = Marca | 'rechazada' | 'fondos';

export const TARJETAS_PRUEBA: { numero: string; marca: string; resultado: string; escenario: Escenario }[] = [
  { numero: '4111 1111 1111 1111', marca: 'Visa', resultado: 'Pago aprobado', escenario: 'visa' },
  { numero: '5555 5555 5555 4444', marca: 'Mastercard', resultado: 'Pago aprobado', escenario: 'mastercard' },
  { numero: '3782 822463 10005', marca: 'American Express', resultado: 'Pago aprobado', escenario: 'amex' },
  { numero: '4000 0000 0000 0002', marca: 'Visa', resultado: 'El banco la rechaza', escenario: 'rechazada' },
  { numero: '4000 0000 0000 9995', marca: 'Visa', resultado: 'Sin saldo suficiente', escenario: 'fondos' },
];

export function soloDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

export function marcaDe(numero: string): Marca | null {
  const d = soloDigitos(numero);
  if (/^3[47]/.test(d)) return 'amex';
  if (/^4/.test(d)) return 'visa';
  if (/^(5[1-5]|2[2-7])/.test(d)) return 'mastercard';
  return null;
}

/** Agrupa los dígitos como aparecen en la tarjeta (4-6-5 en American Express, 4-4-4-4 en las demás). */
export function formatearNumero(valor: string): string {
  const d = soloDigitos(valor).slice(0, marcaDe(valor) === 'amex' ? 15 : 16);
  if (marcaDe(d) === 'amex') return [d.slice(0, 4), d.slice(4, 10), d.slice(10)].filter(Boolean).join(' ');
  return d.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatearVencimiento(valor: string): string {
  const d = soloDigitos(valor).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

/** Algoritmo de Luhn: detecta números de tarjeta mal escritos. */
export function luhnValido(numero: string): boolean {
  const d = soloDigitos(numero);
  if (d.length < 13) return false;
  let suma = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    suma += n;
  }
  return suma % 10 === 0;
}

/** Errores por campo, con el mismo nombre que los controles del formulario. */
export function validarTarjeta(datos: DatosTarjeta, ahora = new Date()): Partial<Record<keyof DatosTarjeta, string>> {
  const errores: Partial<Record<keyof DatosTarjeta, string>> = {};
  const digitos = soloDigitos(datos.numero);
  const marca = marcaDe(digitos);
  if (!digitos) errores.numero = 'Escribe el número de la tarjeta.';
  else if (!marca) errores.numero = 'Aceptamos Visa, Mastercard y American Express.';
  else if (digitos.length !== (marca === 'amex' ? 15 : 16) || !luhnValido(digitos)) errores.numero = 'El número de tarjeta no es válido.';
  else if (!TARJETAS_PRUEBA.some(t => soloDigitos(t.numero) === digitos)) errores.numero = 'Estamos en modo de prueba: usa una de las tarjetas de prueba.';

  if (datos.titular.trim().length < 3) errores.titular = 'Escribe el nombre como aparece en la tarjeta.';

  const venc = /^(\d{2})\/(\d{2})$/.exec(datos.vencimiento.trim());
  if (!venc) {
    errores.vencimiento = 'Usa el formato MM/AA.';
  } else {
    const mes = Number(venc[1]);
    const anio = 2000 + Number(venc[2]);
    const finDeMes = new Date(anio, mes, 0, 23, 59, 59);
    if (mes < 1 || mes > 12) errores.vencimiento = 'El mes debe estar entre 01 y 12.';
    else if (finDeMes < ahora) errores.vencimiento = 'La tarjeta está vencida.';
  }

  const cvv = soloDigitos(datos.cvv);
  const largoCvv = marca === 'amex' ? 4 : 3;
  if (cvv.length !== largoCvv) errores.cvv = `El código de seguridad tiene ${largoCvv} dígitos.`;
  return errores;
}

function aleatorio(largo: number): string {
  const letras = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.getRandomValues(new Uint8Array(largo));
  return Array.from(bytes, b => letras[b % letras.length]).join('');
}

/** Cambia la tarjeta por un token. Demora un poco para simular la ida al proveedor. */
export async function tokenizar(datos: DatosTarjeta): Promise<TokenTarjeta> {
  const errores = validarTarjeta(datos);
  const primero = Object.values(errores)[0];
  if (primero) throw new Error(primero);
  const digitos = soloDigitos(datos.numero);
  const prueba = TARJETAS_PRUEBA.find(t => soloDigitos(t.numero) === digitos)!;
  await new Promise(resolver => setTimeout(resolver, 700));
  const ultimos4 = digitos.slice(-4);
  return {
    token: `tok_test_${prueba.escenario}_${ultimos4}_${aleatorio(16)}`,
    marca: marcaDe(digitos)!,
    ultimos4,
  };
}
