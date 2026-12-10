import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { map, Observable, tap } from 'rxjs';
import { AvisosService } from './avisos.service';
import { Cuenta, RespuestaSesion, Sesion } from './modelos';

const CLAVE = 'panda-bobba.sesion';

function leerGuardada(): Sesion | null {
  try {
    const datos = JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null') as Sesion | null;
    if (datos && typeof datos.token === 'string' && typeof datos.usuario === 'string'
        && Array.isArray(datos.roles) && typeof datos.expira === 'number' && datos.expira > Date.now()) {
      return datos;
    }
  } catch {
    // Si el almacenamiento no está disponible, la sesión vive solo en memoria.
  }
  return null;
}

/**
 * Sesión con JWT. El token se guarda en sessionStorage (se borra al cerrar la pestaña)
 * y la sesión se cierra sola cuando el token vence.
 */
@Injectable({ providedIn: 'root' })
export class SesionService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly avisos = inject(AvisosService);
  private readonly actual = signal<Sesion | null>(leerGuardada());
  private temporizador?: ReturnType<typeof setTimeout>;

  readonly sesion = this.actual.asReadonly();
  readonly activa = computed(() => this.actual() !== null);
  readonly esAdmin = computed(() => this.actual()?.roles.includes('ROLE_ADMIN') ?? false);
  readonly esCliente = computed(() => {
    const roles = this.actual()?.roles ?? [];
    return roles.includes('ROLE_USER') && !roles.includes('ROLE_ADMIN');
  });
  readonly nombreVisible = computed(() => {
    const sesion = this.actual();
    if (!sesion) return '';
    return (sesion.nombre?.split(' ')[0] || sesion.usuario);
  });

  constructor() {
    this.programarVencimiento();
  }

  ingresar(usuario: string, clave: string): Observable<Sesion> {
    return this.http.post<RespuestaSesion>('/api/auth/login', { username: usuario, password: clave })
      .pipe(map(respuesta => this.abrir(respuesta)), tap(() => this.cargarNombre()));
  }

  registrar(usuario: string, clave: string, nombreCompleto: string): Observable<Sesion> {
    return this.http.post<RespuestaSesion>('/api/auth/register', { username: usuario, password: clave, nombreCompleto })
      .pipe(map(respuesta => this.abrir(respuesta, nombreCompleto)));
  }

  /** Devuelve el token si la sesión sigue vigente. */
  token(): string | null {
    const sesion = this.actual();
    if (!sesion) return null;
    if (sesion.expira <= Date.now()) {
      this.cerrar();
      return null;
    }
    return sesion.token;
  }

  vigente(): boolean {
    return this.token() !== null;
  }

  cerrar() {
    clearTimeout(this.temporizador);
    this.actual.set(null);
    try {
      sessionStorage.removeItem(CLAVE);
    } catch {
      // Nada que limpiar.
    }
  }

  salir() {
    this.cerrar();
    this.avisos.info('Cerraste sesión.');
    void this.router.navigateByUrl('/');
  }

  /** Guarda el nombre actualizado desde "Mi cuenta" para mostrarlo en la cabecera. */
  recordarNombre(nombre: string) {
    const sesion = this.actual();
    if (sesion) this.guardar({ ...sesion, nombre });
  }

  private abrir(respuesta: RespuestaSesion, nombre?: string): Sesion {
    const sesion: Sesion = {
      token: respuesta.accessToken,
      usuario: respuesta.username,
      roles: respuesta.roles,
      expira: Date.now() + respuesta.expiresIn * 1000,
      nombre,
    };
    this.guardar(sesion);
    this.programarVencimiento();
    return sesion;
  }

  private cargarNombre() {
    this.http.get<Cuenta>('/api/auth/me').subscribe({
      next: cuenta => { if (cuenta.nombreCompleto) this.recordarNombre(cuenta.nombreCompleto); },
      error: () => { /* El nombre es opcional: la cabecera usa el usuario. */ },
    });
  }

  private guardar(sesion: Sesion) {
    this.actual.set(sesion);
    try {
      sessionStorage.setItem(CLAVE, JSON.stringify(sesion));
    } catch {
      // Sin almacenamiento la sesión sigue en memoria.
    }
  }

  private programarVencimiento() {
    clearTimeout(this.temporizador);
    const sesion = this.actual();
    if (!sesion) return;
    const restante = sesion.expira - Date.now();
    // setTimeout no admite esperas mayores a ~24 días; el JWT dura 30 minutos.
    this.temporizador = setTimeout(() => this.vencer(), Math.max(0, Math.min(restante, 2_000_000_000)));
  }

  private vencer() {
    if (!this.actual()) return;
    this.cerrar();
    this.avisos.info('Tu sesión terminó por seguridad. Ingresa de nuevo para continuar.');
    const ruta = this.router.url;
    if (ruta.startsWith('/admin') || ruta.startsWith('/pagar') || ruta.startsWith('/pedidos') || ruta.startsWith('/cuenta')) {
      void this.router.navigate(['/ingresar'], { queryParams: { volver: ruta } });
    }
  }
}
