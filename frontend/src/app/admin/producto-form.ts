import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Perla } from '../compartido/bebida-ui';
import { Dialogo } from '../compartido/dialogo';
import { ErrorCampo } from '../compartido/error-campo';
import { Icono } from '../compartido/icono';
import { AdminService } from '../core/api.service';
import { AvisosService } from '../core/avisos.service';
import { aplicarErroresDelServidor, errorDe, mensajeDeError } from '../core/errores';
import { SolesPipe } from '../core/formato';
import { Categoria, DatosProducto, ImagenSubida, Temperatura } from '../core/modelos';

/** Fotos que vienen con el proyecto (src/main/resources/static/images). */
const FOTOS_INCLUIDAS = ['/images/oreo.jpg', '/images/macha.jpg', '/images/cafelate.webp', '/images/login-side.jpg'];
const TIPOS = ['image/jpeg', 'image/png', 'image/webp'];
const MAXIMO_BYTES = 2 * 1024 * 1024;

@Component({
  selector: 'pb-producto-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, Icono, Perla, ErrorCampo, Dialogo, SolesPipe],
  templateUrl: './producto-form.html',
  styleUrl: './producto-form.css',
})
export class ProductoForm {
  private readonly admin = inject(AdminService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  protected readonly errorDe = errorDe;

  /** /admin/productos/:id (vacío en /admin/productos/nuevo). */
  readonly id = input<string>();
  protected readonly editando = computed(() => !!this.id());

  protected readonly categorias = signal<Categoria[]>([]);
  protected readonly galeria = signal<string[]>(FOTOS_INCLUIDAS);
  protected readonly cargando = signal(false);
  protected readonly guardando = signal(false);
  protected readonly subiendo = signal(false);
  protected readonly arrastrando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorFoto = signal<string | null>(null);
  protected readonly confirmarEliminar = signal(false);
  protected readonly eliminando = signal(false);
  protected readonly nombreOriginal = signal('');

  protected readonly form = new FormGroup({
    nombre: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(100)] }),
    descripcion: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(255)] }),
    categoria: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    precio: new FormControl<number | null>(null, { validators: [Validators.required, Validators.min(0.1), Validators.max(9999)] }),
    imagen: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^(\/images\/|\/api\/imagenes\/|https:\/\/)\S+$/)] }),
    temperatura: new FormControl<Temperatura>('FRIA', { nonNullable: true }),
    destacado: new FormControl(false, { nonNullable: true }),
  });

  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly vistaPrevia = computed(() => {
    const v = this.valores();
    return {
      nombre: v.nombre?.trim() || 'Nombre de la bebida',
      descripcion: v.descripcion?.trim() || 'Aquí aparece la descripción.',
      categoria: v.categoria || '',
      precio: Number(v.precio) > 0 ? Number(v.precio) : 0,
      imagen: v.imagen || '',
      temperatura: v.temperatura ?? 'FRIA',
    };
  });
  protected readonly largoDescripcion = computed(() => this.valores().descripcion?.length ?? 0);

  constructor() {
    this.admin.categorias().subscribe({
      next: lista => {
        this.categorias.set(lista);
        if (!this.editando() && !this.form.controls.categoria.value && lista.length > 0) {
          this.form.controls.categoria.setValue(lista[0].nombre);
        }
      },
      error: () => {},
    });
    this.admin.imagenes().subscribe({
      next: subidas => this.galeria.set([...subidas.map(s => s.url), ...FOTOS_INCLUIDAS]),
      error: () => {},
    });
    effect(() => {
      const id = Number(this.id());
      if (id) untracked(() => this.cargar(id));
    });
  }

  private cargar(id: number) {
    this.cargando.set(true);
    this.admin.producto(id).subscribe({
      next: p => {
        this.cargando.set(false);
        this.nombreOriginal.set(p.nombre);
        this.form.reset({
          nombre: p.nombre, descripcion: p.descripcion, categoria: p.categoria, precio: p.precio,
          imagen: p.imagen, temperatura: p.temperatura, destacado: p.destacado,
        });
        // Una categoría escrita a mano en un producto antiguo también se puede elegir.
        if (!this.categorias().some(c => c.nombre === p.categoria)) {
          this.categorias.update(lista => [...lista, { id: 0, nombre: p.categoria, descripcion: null, productos: 1 }]);
        }
      },
      error: (e: unknown) => {
        this.cargando.set(false);
        this.error.set(e instanceof HttpErrorResponse && e.status === 404
          ? 'Este producto ya no existe. Puede que alguien lo haya eliminado.'
          : mensajeDeError(e, 'No pudimos cargar el producto.'));
      },
    });
  }

  protected elegirFoto(url: string) {
    this.form.controls.imagen.setValue(url);
    this.form.controls.imagen.markAsTouched();
    this.errorFoto.set(null);
  }

  protected alSoltar(evento: DragEvent) {
    evento.preventDefault();
    this.arrastrando.set(false);
    const archivo = evento.dataTransfer?.files?.[0];
    if (archivo) this.subir(archivo);
  }

  protected alElegirArchivo(evento: Event) {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    if (archivo) this.subir(archivo);
    entrada.value = '';
  }

  /** POST multipart a /api/admin/imagenes. El servidor revisa el tipo real del archivo. */
  private subir(archivo: File) {
    this.errorFoto.set(null);
    if (!TIPOS.includes(archivo.type)) {
      this.errorFoto.set('Sube una foto en formato JPG, PNG o WEBP.');
      return;
    }
    if (archivo.size > MAXIMO_BYTES) {
      this.errorFoto.set('La foto pesa más de 2 MB. Usa una versión más liviana.');
      return;
    }
    this.subiendo.set(true);
    this.admin.subirImagen(archivo).subscribe({
      next: (subida: ImagenSubida) => {
        this.subiendo.set(false);
        this.galeria.update(lista => [subida.url, ...lista.filter(u => u !== subida.url)]);
        this.elegirFoto(subida.url);
        this.avisos.ok('Subimos la foto.');
      },
      error: e => {
        this.subiendo.set(false);
        this.errorFoto.set(mensajeDeError(e, 'No pudimos subir la foto.'));
      },
    });
  }

  protected guardar() {
    this.error.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      if (this.form.controls.imagen.invalid) this.errorFoto.set('Elige o sube una foto para la bebida.');
      return;
    }
    const v = this.form.getRawValue();
    const datos: DatosProducto = {
      nombre: v.nombre.trim(),
      descripcion: v.descripcion.trim(),
      categoria: v.categoria,
      precio: Math.round(Number(v.precio) * 100) / 100,
      imagen: v.imagen,
      temperatura: v.temperatura,
      destacado: v.destacado,
    };
    const id = Number(this.id());
    this.guardando.set(true);
    const peticion = id ? this.admin.actualizarProducto(id, datos) : this.admin.crearProducto(datos);
    peticion.subscribe({
      next: producto => {
        this.guardando.set(false);
        this.avisos.ok(id ? `Guardamos los cambios de «${producto.nombre}».` : `Agregaste «${producto.nombre}» al menú.`);
        void this.router.navigate(['/admin/productos']);
      },
      error: e => {
        this.guardando.set(false);
        if (!aplicarErroresDelServidor(this.form, e)) this.error.set(mensajeDeError(e, 'No pudimos guardar el producto.'));
      },
    });
  }

  protected eliminar() {
    const id = Number(this.id());
    if (!id) return;
    this.eliminando.set(true);
    this.admin.eliminarProducto(id).subscribe({
      next: () => {
        this.eliminando.set(false);
        this.confirmarEliminar.set(false);
        this.avisos.ok(`Eliminaste «${this.nombreOriginal()}» del menú.`);
        void this.router.navigate(['/admin/productos']);
      },
      error: e => {
        this.eliminando.set(false);
        this.confirmarEliminar.set(false);
        this.avisos.error(mensajeDeError(e, 'No pudimos eliminar el producto.'));
      },
    });
  }
}
