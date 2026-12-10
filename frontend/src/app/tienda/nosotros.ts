import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono } from '../compartido/icono';
import { CatalogoService } from '../core/api.service';
import { Integrante } from '../core/modelos';
import { TIENDA, textoHorario } from '../core/tienda';

@Component({
  selector: 'pb-nosotros',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icono],
  template: `
    <section class="cabecera-pagina">
      <div class="contenedor rejilla">
        <div class="pila-l">
          <h1 class="display-xl">Calidad cercana, sabor constante.</h1>
          <p class="bajada lectura">
            Somos una marca joven de {{ ciudad }}. Desde {{ tienda.inicioMarca }} juntamos la cultura del té, el café
            y el bubble tea con ingredientes seleccionados y atención cuidada.
          </p>
          <div><a class="btn btn-claro btn-lg" routerLink="/menu">Ver el menú</a></div>
        </div>
        <img src="/images/fondonosotros.jpeg" alt="Dibujo de vasos de bubble tea con perlas y caritas de panda" width="1600" height="676">
      </div>
    </section>

    <section class="contenedor bloque" aria-labelledby="titulo-valores">
      <h2 class="display-l" id="titulo-valores">Lo que nos guía</h2>
      <div class="valores">
        <article>
          <h3 class="titulo">Misión</h3>
          <p class="texto-suave">Crear momentos agradables con bebidas artesanales y un servicio atento.</p>
        </article>
        <article>
          <h3 class="titulo">Cómo trabajamos</h3>
          <p class="texto-suave">Cuidamos cada receta con orden y limpieza para que tu bebida sepa igual en cada visita.</p>
        </article>
        <article>
          <h3 class="titulo">Para quién</h3>
          <p class="texto-suave">Para quien quiere un buen té o café sin complicarse: una carta corta y bien hecha.</p>
        </article>
      </div>
    </section>

    <section class="contenedor bloque" aria-labelledby="titulo-equipo">
      <h2 class="display-l" id="titulo-equipo">El equipo</h2>
      @if (equipo() === null) {
        <div class="equipo">
          @for (i of [1, 2]; track i) { <div class="esqueleto" style="height: 140px; border-radius: 20px"></div> }
        </div>
      } @else if (equipo()!.length === 0) {
        <p class="texto-suave">Pronto presentaremos al equipo.</p>
      } @else {
        <div class="equipo">
          @for (persona of equipo(); track persona.nombre + persona.cargo) {
            <article class="integrante">
              <span class="inicial" aria-hidden="true">{{ persona.nombre.charAt(0) }}</span>
              <div class="pila-s">
                <h3 class="titulo">{{ persona.nombre }}</h3>
                <span class="chip chip-sin-punto">{{ persona.cargo }}</span>
                <p class="texto-suave">{{ persona.descripcion }}</p>
              </div>
            </article>
          }
        </div>
      }
    </section>

    <section class="contenedor bloque">
      <div class="visita">
        <pb-icono nombre="ubicacion" [tamano]="28" />
        <div class="pila-s">
          <h2 class="display-s">Te esperamos en {{ tienda.ciudad }}</h2>
          <p class="texto-suave">{{ horario }}. Pide por la web y pasa a recoger.</p>
        </div>
        <a class="btn btn-primario empujar" [href]="tienda.instagram" target="_blank" rel="noopener noreferrer">
          <pb-icono nombre="instagram" [tamano]="18" />Síguenos
        </a>
      </div>
    </section>
  `,
  styles: `
    .cabecera-pagina { background: var(--panda); color: var(--leche); }
    .rejilla { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; align-items: center; padding-top: 64px; padding-bottom: 64px; }
    .rejilla img { width: 100%; border-radius: 24px; }
    .bajada { font-size: 1.15rem; color: #ddd6cf; }
    .bloque { margin-top: 72px; display: grid; gap: 28px; }
    .valores { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
    .valores article { display: grid; gap: 8px; padding: 24px; border-top: 3px solid var(--panda); background: var(--fondo); border-radius: 0 0 20px 20px; }
    .equipo { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
    .integrante { display: flex; gap: 18px; padding: 22px; border: 1px solid var(--linea); border-radius: 20px; }
    .inicial {
      width: 56px; height: 56px; flex: none; border-radius: 50%; display: grid; place-items: center;
      background: var(--te); color: var(--leche); font-family: var(--f-display); font-weight: 650; font-size: 1.3rem;
    }
    .visita { display: flex; align-items: center; gap: 18px; flex-wrap: wrap; padding: 28px; border: 1.5px solid var(--tinta); border-radius: 20px; }
    @media (max-width: 860px) {
      .rejilla { grid-template-columns: 1fr; padding-top: 40px; }
      .valores { grid-template-columns: 1fr; }
    }
  `,
})
export class Nosotros {
  private readonly catalogo = inject(CatalogoService);
  protected readonly tienda = TIENDA;
  protected readonly ciudad = TIENDA.ciudad.split(',')[0];
  protected readonly horario = textoHorario();
  protected readonly equipo = signal<Integrante[] | null>(null);

  constructor() {
    this.catalogo.equipo().subscribe({
      next: lista => this.equipo.set(lista),
      error: () => this.equipo.set([]),
    });
  }
}
