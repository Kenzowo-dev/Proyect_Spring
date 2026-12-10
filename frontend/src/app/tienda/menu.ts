import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { forkJoin } from 'rxjs';
import { TarjetaBebida } from '../compartido/bebida-ui';
import { Icono } from '../compartido/icono';
import { CatalogoService } from '../core/api.service';
import { Producto, SeccionMenu } from '../core/modelos';

/** "Bubble Tea" → "bubble-tea", para enlazar secciones del menú. */
export function anclaDe(nombre: string): string {
  return nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

@Component({
  selector: 'pb-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TarjetaBebida, Icono],
  templateUrl: './menu.html',
  styleUrl: './menu.css',
})
export class Menu {
  private readonly catalogo = inject(CatalogoService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly anfitrion = inject(ElementRef<HTMLElement>);

  protected readonly productos = signal<Producto[] | null>(null);
  private readonly secciones = signal<SeccionMenu[]>([]);
  protected readonly fallo = signal(false);
  protected readonly busqueda = signal('');
  protected readonly ocultarAgotadas = signal(false);
  protected readonly activa = signal<string>('');

  protected readonly grupos = computed(() => {
    const texto = normalizar(this.busqueda().trim());
    const lista = (this.productos() ?? []).filter(p =>
      (!texto || normalizar(`${p.nombre} ${p.descripcion}`).includes(texto))
      && (!this.ocultarAgotadas() || p.disponible));
    const nombres = this.secciones().map(s => s.nombre);
    // Categorías que existan en productos pero no lleguen en /categorias (no debería pasar, pero no se pierden).
    for (const p of lista) if (!nombres.includes(p.categoria)) nombres.push(p.categoria);
    return nombres
      .map(nombre => ({
        nombre,
        ancla: anclaDe(nombre),
        descripcion: this.secciones().find(s => s.nombre === nombre)?.descripcion ?? null,
        bebidas: lista.filter(p => p.categoria === nombre),
      }))
      .filter(grupo => grupo.bebidas.length > 0);
  });

  protected readonly total = computed(() => this.grupos().reduce((suma, g) => suma + g.bebidas.length, 0));

  constructor() {
    forkJoin({ productos: this.catalogo.carta(), secciones: this.catalogo.secciones() }).subscribe({
      next: ({ productos, secciones }) => {
        this.secciones.set(secciones);
        this.productos.set(productos);
        // Si se llegó con #seccion, se desplaza cuando la lista ya está pintada.
        const fragmento = this.ruta.snapshot.fragment;
        if (fragmento) setTimeout(() => this.irA(fragmento), 50);
      },
      error: () => {
        this.productos.set([]);
        this.fallo.set(true);
      },
    });

    // Marca en la barra lateral la sección que se está viendo.
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') return;
      const observador = new IntersectionObserver(entradas => {
        const visible = entradas.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) this.activa.set(visible.target.id);
      }, { rootMargin: '-120px 0px -60% 0px' });
      const mutaciones = new MutationObserver(() => {
        observador.disconnect();
        this.anfitrion.nativeElement.querySelectorAll('section[id]').forEach((s: Element) => observador.observe(s));
      });
      mutaciones.observe(this.anfitrion.nativeElement, { childList: true, subtree: true });
      destruir.onDestroy(() => { observador.disconnect(); mutaciones.disconnect(); });
    });
  }

  protected irA(ancla: string) {
    const destino = document.getElementById(ancla);
    if (!destino) return;
    destino.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    this.activa.set(ancla);
  }

  protected limpiar() {
    this.busqueda.set('');
    this.ocultarAgotadas.set(false);
  }
}
