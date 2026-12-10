import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Perla, SelectorCantidad } from '../compartido/bebida-ui';
import { ErrorCampo } from '../compartido/error-campo';
import { Icono } from '../compartido/icono';
import { CatalogoService, PedidosService, PerfilService } from '../core/api.service';
import { AvisosService } from '../core/avisos.service';
import { CarritoService, MAX_CANTIDAD } from '../core/carrito.service';
import { aplicarErroresDelServidor, errorDe, mensajeDeError } from '../core/errores';
import { horaDe, SolesPipe } from '../core/formato';
import { MetodoPago, SolicitudPedido } from '../core/modelos';
import {
  formatearNumero, formatearVencimiento, marcaDe, TARJETAS_PRUEBA, tokenizar, validarTarjeta,
} from '../core/pasarela';
import { SesionService } from '../core/sesion.service';
import { horariosDeRecojo, TIENDA, tiendaAbierta } from '../core/tienda';
import { uuid } from '../core/util';
import { celularPeru, nombrePersona, normalizarNombre } from '../core/validaciones';

const PENDIENTE = 'panda-bobba.pedido-pendiente';
const CONTACTO = 'panda-bobba.contacto';

interface Pendiente {
  usuario: string;
  solicitud: SolicitudPedido;
}

@Component({
  selector: 'pb-pagar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, Icono, Perla, SelectorCantidad, ErrorCampo, SolesPipe],
  templateUrl: './pagar.html',
  styleUrl: './pagar.css',
})
export class Pagar {
  private readonly catalogo = inject(CatalogoService);
  private readonly pedidos = inject(PedidosService);
  private readonly perfil = inject(PerfilService);
  private readonly sesion = inject(SesionService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  private readonly anfitrion = inject(ElementRef<HTMLElement>);
  protected readonly carrito = inject(CarritoService);

  protected readonly tienda = TIENDA;
  protected readonly abierta = tiendaAbierta();
  protected readonly horarios = horariosDeRecojo();
  protected readonly tarjetasPrueba = TARJETAS_PRUEBA;
  protected readonly maximo = MAX_CANTIDAD;
  protected readonly horaDe = horaDe;
  protected readonly errorDe = errorDe;

  protected readonly verificando = signal(true);
  protected readonly avisoCarrito = signal<string | null>(null);
  protected readonly agotados = signal<string[]>([]);
  protected readonly etapa = signal<'listo' | 'tarjeta' | 'enviando'>('listo');
  protected readonly errorPago = signal<string | null>(null);
  protected readonly errorGeneral = signal<string | null>(null);
  protected readonly pendiente = signal<Pendiente | null>(this.leerPendiente());

  protected readonly datos = new FormGroup({
    nombre: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2), Validators.maxLength(100), nombrePersona] }),
    telefono: new FormControl('', { nonNullable: true, validators: [Validators.required, celularPeru] }),
    notas: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(200)] }),
    recojo: new FormControl<'ahora' | 'programado'>(tiendaAbierta() ? 'ahora' : 'programado', { nonNullable: true }),
    hora: new FormControl('', { nonNullable: true }),
    metodo: new FormControl<MetodoPago>('TARJETA', { nonNullable: true }),
  });

  protected readonly tarjeta = new FormGroup({
    numero: new FormControl('', { nonNullable: true }),
    titular: new FormControl('', { nonNullable: true }),
    vencimiento: new FormControl('', { nonNullable: true }),
    cvv: new FormControl('', { nonNullable: true }),
  });

  private readonly valores = toSignal(this.datos.valueChanges, { initialValue: this.datos.getRawValue() });
  private readonly numeroTarjeta = toSignal(this.tarjeta.controls.numero.valueChanges, { initialValue: '' });
  protected readonly metodo = computed(() => this.valores().metodo ?? 'TARJETA');
  protected readonly recojo = computed(() => this.valores().recojo ?? 'ahora');
  protected readonly marca = computed(() => marcaDe(this.numeroTarjeta()));
  protected readonly ocupado = computed(() => this.etapa() !== 'listo');
  protected readonly textoBoton = computed(() => {
    if (this.etapa() === 'tarjeta') return 'Validando tarjeta…';
    if (this.etapa() === 'enviando') return 'Enviando pedido…';
    if (this.pendiente()) return 'Reintentar el envío';
    return this.metodo() === 'TARJETA' ? 'Pagar' : 'Confirmar pedido';
  });

  constructor() {
    this.prellenarContacto();
    if (this.carrito.lineas().length === 0) {
      this.verificando.set(false);
      return;
    }
    // Precios y disponibilidad al día antes de pagar.
    forkJoin({ carta: this.catalogo.carta(), opciones: this.catalogo.opciones() }).subscribe({
      next: ({ carta, opciones }) => {
        const cambios = this.carrito.sincronizar(carta, opciones);
        this.agotados.set(cambios.agotados);
        if (cambios.precios) this.avisoCarrito.set('Actualizamos algunos precios del menú. Revisa el total antes de pagar.');
        this.verificando.set(false);
      },
      error: () => this.verificando.set(false),
    });
  }

  private prellenarContacto() {
    const usuario = this.sesion.sesion()?.usuario;
    try {
      const guardado = JSON.parse(localStorage.getItem(CONTACTO) ?? 'null');
      if (guardado?.usuario === usuario) {
        this.datos.patchValue({ nombre: guardado.nombre ?? '', telefono: guardado.telefono ?? '' });
      }
    } catch {
      // Sin datos guardados.
    }
    if (!this.datos.controls.nombre.value) {
      this.perfil.cuenta().subscribe({
        next: cuenta => {
          if (cuenta.nombreCompleto && !this.datos.controls.nombre.value) this.datos.patchValue({ nombre: cuenta.nombreCompleto });
        },
        error: () => { /* el nombre se escribe a mano */ },
      });
    }
  }

  protected quitarAgotados() {
    for (const linea of this.carrito.lineas()) if (!linea.disponible) this.carrito.quitar(linea.clave);
    this.agotados.set([]);
  }

  protected usarTarjeta(numero: string) {
    this.tarjeta.patchValue({
      numero: formatearNumero(numero),
      titular: this.tarjeta.controls.titular.value || normalizarNombre(this.datos.controls.nombre.value).toUpperCase(),
      vencimiento: '12/30',
      cvv: marcaDe(numero) === 'amex' ? '1234' : '123',
    });
    this.errorPago.set(null);
    for (const control of Object.values(this.tarjeta.controls)) control.setErrors(null);
  }

  protected formatear(campo: 'numero' | 'vencimiento', evento: Event) {
    const entrada = evento.target as HTMLInputElement;
    const valor = campo === 'numero' ? formatearNumero(entrada.value) : formatearVencimiento(entrada.value);
    this.tarjeta.controls[campo].setValue(valor);
  }

  protected errorTarjeta(campo: keyof typeof this.tarjeta.controls): string | null {
    const control = this.tarjeta.controls[campo];
    return control.touched && control.errors?.['mensaje'] ? control.errors['mensaje'] : null;
  }

  protected async enviar() {
    if (this.ocupado()) return;
    this.errorGeneral.set(null);
    this.errorPago.set(null);

    const pendiente = this.pendiente();
    if (pendiente && this.coincideConCarrito(pendiente.solicitud)) {
      this.mandar(pendiente.solicitud);
      return;
    }
    this.borrarPendiente();

    if (this.carrito.lineas().length === 0 || this.carrito.hayNoDisponibles()) return;
    const v = this.datos.getRawValue();
    if (v.recojo === 'programado' && !v.hora) {
      this.datos.controls.hora.setErrors({ mensaje: 'Elige a qué hora pasarás a recoger.' });
    }
    if (v.recojo === 'ahora' && !this.abierta) {
      this.datos.controls.recojo.setErrors({ mensaje: 'La tienda está cerrada ahora. Elige una hora de recojo.' });
    }
    this.datos.markAllAsTouched();
    let tarjetaValida = true;
    if (v.metodo === 'TARJETA') {
      const errores = validarTarjeta(this.tarjeta.getRawValue());
      for (const [campo, control] of Object.entries(this.tarjeta.controls)) {
        const mensaje = errores[campo as keyof typeof errores];
        control.setErrors(mensaje ? { mensaje } : null);
        control.markAsTouched();
      }
      tarjetaValida = Object.keys(errores).length === 0;
    }
    if (this.datos.invalid || !tarjetaValida) {
      this.enfocarPrimerError();
      return;
    }

    let token: string | null = null;
    if (v.metodo === 'TARJETA') {
      this.etapa.set('tarjeta');
      try {
        token = (await tokenizar(this.tarjeta.getRawValue())).token;
      } catch (error) {
        this.etapa.set('listo');
        this.errorPago.set(mensajeDeError(error, 'No pudimos validar la tarjeta.'));
        return;
      }
    }

    const solicitud: SolicitudPedido = {
      solicitudId: uuid(),
      nombre: normalizarNombre(v.nombre),
      telefono: v.telefono.trim(),
      notas: v.notas.trim() || null,
      recojo: v.recojo === 'programado' ? v.hora : null,
      pago: { metodo: v.metodo, token },
      items: this.carrito.lineas().map(l => ({
        productoId: l.productoId,
        cantidad: l.cantidad,
        precioUnitario: l.precioUnitario,
        personalizacion: l.personalizacion,
      })),
    };
    this.mandar(solicitud);
  }

  private mandar(solicitud: SolicitudPedido) {
    const usuario = this.sesion.sesion()?.usuario ?? '';
    this.etapa.set('enviando');
    this.guardarPendiente({ usuario, solicitud });
    this.pedidos.crear(solicitud).subscribe({
      next: pedido => {
        this.borrarPendiente();
        this.carrito.vaciar();
        try {
          localStorage.setItem(CONTACTO, JSON.stringify({ usuario, nombre: solicitud.nombre, telefono: solicitud.telefono }));
        } catch {
          // No es obligatorio recordar el contacto.
        }
        void this.router.navigate(['/pedidos', pedido.id], { queryParams: { nuevo: 1 } });
      },
      error: (error: unknown) => {
        this.etapa.set('listo');
        const estado = error instanceof HttpErrorResponse ? error.status : 0;
        if (estado === 401) return; // El interceptor lleva a "Ingresar"; el pedido pendiente se reintenta al volver.
        const definitivo = estado >= 400 && estado < 500 && ![408, 425, 429].includes(estado);
        if (!definitivo) {
          this.errorGeneral.set('No pudimos confirmar si tu pedido llegó. Pulsa "Reintentar el envío": si ya se registró, no se duplicará ni se cobrará dos veces.');
          return;
        }
        this.borrarPendiente();
        if (estado === 402) {
          this.errorPago.set(mensajeDeError(error));
          this.tarjeta.controls.cvv.reset('');
          // El mensaje está junto al formulario de la tarjeta: se lleva la vista hasta ahí.
          setTimeout(() => this.anfitrion.nativeElement.querySelector('#error-pago')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
          return;
        }
        if (estado === 400 && aplicarErroresDelServidor(this.datos, error)) {
          this.enfocarPrimerError();
          return;
        }
        this.errorGeneral.set(mensajeDeError(error, 'No pudimos registrar el pedido. Revisa los datos e inténtalo otra vez.'));
        if (estado === 409) this.reverificar();
      },
    });
  }

  private reverificar() {
    forkJoin({ carta: this.catalogo.carta(), opciones: this.catalogo.opciones() }).subscribe(({ carta, opciones }) => {
      const cambios = this.carrito.sincronizar(carta, opciones);
      this.agotados.set(cambios.agotados);
    });
  }

  private coincideConCarrito(solicitud: SolicitudPedido): boolean {
    const lineas = this.carrito.lineas();
    return solicitud.items.length === lineas.length && solicitud.items.every((item, i) =>
      item.productoId === lineas[i].productoId && item.cantidad === lineas[i].cantidad
      && item.precioUnitario === lineas[i].precioUnitario);
  }

  private enfocarPrimerError() {
    setTimeout(() => {
      const campo = this.anfitrion.nativeElement.querySelector('.ng-invalid.ng-touched, [aria-invalid="true"]') as HTMLElement | null;
      campo?.focus();
    });
  }

  private leerPendiente(): Pendiente | null {
    try {
      const datos = JSON.parse(sessionStorage.getItem(PENDIENTE) ?? 'null') as Pendiente | null;
      return datos && datos.usuario === this.sesion.sesion()?.usuario ? datos : null;
    } catch {
      return null;
    }
  }

  private guardarPendiente(pendiente: Pendiente) {
    this.pendiente.set(pendiente);
    try {
      sessionStorage.setItem(PENDIENTE, JSON.stringify(pendiente));
    } catch {
      // Queda en memoria.
    }
  }

  private borrarPendiente() {
    this.pendiente.set(null);
    try {
      sessionStorage.removeItem(PENDIENTE);
    } catch {
      // Nada que borrar.
    }
  }
}
