import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SesionService } from './sesion.service';

/*
 * Los guards ordenan la navegación en Angular. La seguridad real está en Spring Boot:
 * aunque alguien salte un guard, la API responde 401 sin token y 403 si el rol no alcanza.
 */

function irAIngresar(volver: string) {
  return inject(Router).createUrlTree(['/ingresar'], { queryParams: { volver } });
}

/** Rutas que necesitan cualquier sesión. */
export const conSesion: CanActivateFn = (_ruta, estado) =>
  inject(SesionService).vigente() ? true : irAIngresar(estado.url);

/** Comprar y ver pedidos propios: solo clientes (el administrador no compra). */
export const soloCliente: CanActivateFn = (_ruta, estado) => {
  const sesion = inject(SesionService);
  if (!sesion.vigente()) return irAIngresar(estado.url);
  return sesion.esCliente() ? true : inject(Router).createUrlTree(['/sin-permiso']);
};

/** Panel de administración. */
export const soloAdmin: CanActivateFn = (_ruta, estado) => {
  const sesion = inject(SesionService);
  if (!sesion.vigente()) return irAIngresar(estado.url);
  return sesion.esAdmin() ? true : inject(Router).createUrlTree(['/sin-permiso']);
};

/** Ingresar y crear cuenta: si ya hay sesión, no tiene sentido mostrarlas. */
export const soloInvitado: CanActivateFn = () => {
  const sesion = inject(SesionService);
  if (!sesion.vigente()) return true;
  return inject(Router).createUrlTree([sesion.esAdmin() ? '/admin' : '/menu']);
};

/** Acepta solo rutas internas como destino de "volver" (evita redirecciones a otros sitios). */
export function rutaSegura(valor: string | null | undefined, porDefecto: string): string {
  if (!valor || !valor.startsWith('/') || valor.startsWith('//') || valor.startsWith('/\\')) return porDefecto;
  if (valor.startsWith('/ingresar') || valor.startsWith('/registro')) return porDefecto;
  return valor;
}
