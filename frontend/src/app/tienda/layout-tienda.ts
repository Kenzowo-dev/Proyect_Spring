import { ChangeDetectionStrategy, Component, computed, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Icono } from '../compartido/icono';
import { CarritoService } from '../core/carrito.service';
import { SesionService } from '../core/sesion.service';
import { TIENDA, textoHorario } from '../core/tienda';
import { Bolsa } from './bolsa';

@Component({
  selector: 'pb-layout-tienda',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icono, Bolsa],
  templateUrl: './layout-tienda.html',
  styleUrl: './layout-tienda.css',
})
export class LayoutTienda {
  private readonly router = inject(Router);
  protected readonly sesion = inject(SesionService);
  protected readonly carrito = inject(CarritoService);
  protected readonly tienda = TIENDA;
  protected readonly horario = textoHorario();
  protected readonly anio = new Date().getFullYear();

  protected readonly menuMovil = signal(false);
  protected readonly menuCuenta = signal(false);
  private readonly cuenta = viewChild<ElementRef<HTMLElement>>('cuenta');

  private readonly ruta = toSignal(
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(e => (e as NavigationEnd).urlAfterRedirects)),
    { initialValue: this.router.url },
  );
  /** En "Finaliza tu pedido" la bolsa no se abre: el resumen ya está en la página. */
  protected readonly enPago = computed(() => this.ruta().startsWith('/pagar'));

  constructor() {
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => {
      this.menuMovil.set(false);
      this.menuCuenta.set(false);
      this.carrito.abierto.set(false);
    });
  }

  protected abrirBolsa() {
    if (this.enPago()) return;
    this.carrito.abierto.set(true);
  }

  protected salir() {
    this.menuCuenta.set(false);
    this.sesion.salir();
  }

  @HostListener('document:click', ['$event'])
  protected clicFuera(evento: MouseEvent) {
    const cuenta = this.cuenta()?.nativeElement;
    if (this.menuCuenta() && cuenta && !cuenta.contains(evento.target as Node)) this.menuCuenta.set(false);
  }

  @HostListener('document:keydown.escape')
  protected escape() {
    this.menuCuenta.set(false);
    this.menuMovil.set(false);
  }
}
