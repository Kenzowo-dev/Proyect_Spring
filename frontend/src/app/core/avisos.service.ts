import { Injectable, signal } from '@angular/core';

export type TipoAviso = 'ok' | 'error' | 'info';

export interface Aviso {
  id: number;
  texto: string;
  tipo: TipoAviso;
  accion?: { etiqueta: string; ruta: string };
}

/** Mensajes breves que aparecen abajo de la pantalla y se van solos. */
@Injectable({ providedIn: 'root' })
export class AvisosService {
  private siguiente = 1;
  readonly lista = signal<Aviso[]>([]);

  ok(texto: string, accion?: Aviso['accion']) {
    this.mostrar(texto, 'ok', accion);
  }

  error(texto: string) {
    this.mostrar(texto, 'error');
  }

  info(texto: string) {
    this.mostrar(texto, 'info');
  }

  mostrar(texto: string, tipo: TipoAviso, accion?: Aviso['accion']) {
    // Si el mismo mensaje ya está visible, no se repite.
    if (this.lista().some(aviso => aviso.texto === texto)) return;
    const aviso: Aviso = { id: this.siguiente++, texto, tipo, accion };
    this.lista.update(lista => [...lista.slice(-2), aviso]);
    setTimeout(() => this.cerrar(aviso.id), tipo === 'error' ? 7000 : 4500);
  }

  cerrar(id: number) {
    this.lista.update(lista => lista.filter(aviso => aviso.id !== id));
  }
}
