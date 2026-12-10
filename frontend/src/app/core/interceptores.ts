import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AvisosService } from './avisos.service';
import { SesionService } from './sesion.service';

/** Para consultas automáticas (refresco del tablero): los errores no muestran avisos. */
export const SILENCIOSO = new HttpContextToken<boolean>(() => false);

/** Rutas públicas de la API. No llevan token: un token vencido haría que Spring respondiera 401. */
function esPublica(peticion: HttpRequest<unknown>): boolean {
  const url = peticion.url;
  if (url === '/api/auth/login' || url === '/api/auth/register') return true;
  if (peticion.method !== 'GET') return false;
  return url === '/api/carta' || url.startsWith('/api/carta/') || url === '/api/categorias'
    || url === '/api/nosotros' || url.startsWith('/api/imagenes/');
}

/** Agrega "Authorization: Bearer <token>" a cada petición protegida de la API. */
export const tokenInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  if (!peticion.url.startsWith('/api/') || esPublica(peticion)) return siguiente(peticion);
  const token = inject(SesionService).token();
  return siguiente(token ? peticion.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : peticion);
};

/**
 * Respuestas de error comunes a toda la aplicación:
 * 401 cierra la sesión y lleva a "Ingresar" volviendo después a la misma pantalla;
 * 403, falta de conexión y errores 5xx muestran un aviso.
 * Los demás (400, 402, 404, 409) los muestra cada pantalla junto al formulario.
 */
export const erroresInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  const sesion = inject(SesionService);
  const router = inject(Router);
  const avisos = inject(AvisosService);
  return siguiente(peticion).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && peticion.url.startsWith('/api/')) {
        const silencioso = peticion.context.get(SILENCIOSO);
        if (error.status === 401 && peticion.headers.has('Authorization')) {
          sesion.cerrar();
          avisos.info('Tu sesión terminó. Ingresa de nuevo para continuar.');
          const volver = router.url.startsWith('/ingresar') ? '/' : router.url;
          void router.navigate(['/ingresar'], { queryParams: { volver } });
        } else if (silencioso) {
          // Sin aviso: la pantalla decide cómo mostrarlo.
        } else if (error.status === 403) {
          avisos.error(error.error?.message ?? 'Tu cuenta no tiene permiso para hacer esto.');
        } else if (error.status === 0) {
          avisos.error('No hay conexión con el servidor. Revisa tu internet e inténtalo otra vez.');
        } else if (error.status >= 500) {
          avisos.error('El servidor tuvo un problema. Inténtalo otra vez en unos segundos.');
        }
      }
      return throwError(() => error);
    }),
  );
};
