import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Perla, TarjetaBebida } from '../compartido/bebida-ui';
import { Icono } from '../compartido/icono';
import { CatalogoService } from '../core/api.service';
import { Producto, SeccionMenu } from '../core/modelos';
import { TIENDA, textoHorario, tiendaAbierta } from '../core/tienda';
import { anclaDe } from './menu';

@Component({
  selector: 'pb-inicio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icono, Perla, TarjetaBebida],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css',
})
export class Inicio {
  private readonly catalogo = inject(CatalogoService);
  protected readonly tienda = TIENDA;
  protected readonly horario = textoHorario();
  protected readonly abierta = tiendaAbierta();

  protected readonly productos = signal<Producto[] | null>(null);
  protected readonly secciones = signal<SeccionMenu[]>([]);
  protected readonly fallo = signal(false);

  /** Primero los destacados en el panel y, si faltan, otras bebidas disponibles hasta completar cuatro. */
  protected readonly favoritos = computed(() => {
    const disponibles = (this.productos() ?? []).filter(p => p.disponible);
    return [...disponibles.filter(p => p.destacado), ...disponibles.filter(p => !p.destacado)].slice(0, 4);
  });

  /** Tres fotos para la portada. */
  protected readonly portada = computed(() => {
    const fotos = this.favoritos();
    const base: Pick<Producto, 'imagen' | 'nombre' | 'categoria'>[] = [
      { imagen: '/images/oreo.jpg', nombre: 'Oreo Bobba', categoria: 'Bubble Tea' },
      { imagen: '/images/macha.jpg', nombre: 'Iced Matcha', categoria: 'Matcha' },
      { imagen: '/images/cafelate.webp', nombre: 'Cold Latte', categoria: 'Caliente' },
    ];
    return [0, 1, 2].map(i => fotos[i] ?? base[i]);
  });

  protected readonly categorias = computed(() => {
    const lista = this.productos() ?? [];
    return this.secciones().map(seccion => ({
      ...seccion,
      ancla: anclaDe(seccion.nombre),
      imagen: lista.find(p => p.categoria === seccion.nombre)?.imagen ?? '/images/icono.jpg',
      cantidad: lista.filter(p => p.categoria === seccion.nombre).length,
    }));
  });

  constructor() {
    forkJoin({ productos: this.catalogo.carta(), secciones: this.catalogo.secciones() }).subscribe({
      next: ({ productos, secciones }) => {
        this.productos.set(productos);
        this.secciones.set(secciones);
      },
      error: () => {
        this.productos.set([]);
        this.fallo.set(true);
      },
    });
  }
}
