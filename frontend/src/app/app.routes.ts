import { Routes } from '@angular/router';
import { conSesion, soloAdmin, soloCliente, soloInvitado } from './core/guards';

export const rutas: Routes = [
  {
    path: 'admin',
    canActivate: [soloAdmin],
    loadComponent: () => import('./admin/layout-admin').then(m => m.LayoutAdmin),
    children: [
      { path: '', title: 'Resumen | Panel Panda Bobba', loadComponent: () => import('./admin/resumen').then(m => m.ResumenAdmin) },
      { path: 'pedidos', title: 'Pedidos | Panel Panda Bobba', loadComponent: () => import('./admin/pedidos-admin').then(m => m.PedidosAdmin) },
      { path: 'productos', title: 'Productos | Panel Panda Bobba', loadComponent: () => import('./admin/productos-admin').then(m => m.ProductosAdmin) },
      { path: 'productos/nuevo', title: 'Nuevo producto | Panel Panda Bobba', loadComponent: () => import('./admin/producto-form').then(m => m.ProductoForm) },
      { path: 'productos/:id', title: 'Editar producto | Panel Panda Bobba', loadComponent: () => import('./admin/producto-form').then(m => m.ProductoForm) },
      { path: 'categorias', title: 'Categorías | Panel Panda Bobba', loadComponent: () => import('./admin/categorias-admin').then(m => m.CategoriasAdmin) },
      { path: 'disponibilidad', title: 'Disponibilidad | Panel Panda Bobba', loadComponent: () => import('./admin/disponibilidad').then(m => m.Disponibilidad) },
      { path: 'usuarios', title: 'Usuarios | Panel Panda Bobba', loadComponent: () => import('./admin/usuarios-admin').then(m => m.UsuariosAdmin) },
      { path: 'perfil', title: 'Mi perfil | Panel Panda Bobba', loadComponent: () => import('./admin/perfil-admin').then(m => m.PerfilAdmin) },
    ],
  },
  {
    path: '',
    loadComponent: () => import('./tienda/layout-tienda').then(m => m.LayoutTienda),
    children: [
      { path: '', pathMatch: 'full', title: 'Panda Bobba | Bubble tea en Trujillo', loadComponent: () => import('./tienda/inicio').then(m => m.Inicio) },
      { path: 'menu', title: 'Menú | Panda Bobba', loadComponent: () => import('./tienda/menu').then(m => m.Menu) },
      { path: 'menu/:id', title: 'Bebida | Panda Bobba', loadComponent: () => import('./tienda/bebida').then(m => m.Bebida) },
      { path: 'nosotros', title: 'Nosotros | Panda Bobba', loadComponent: () => import('./tienda/nosotros').then(m => m.Nosotros) },
      { path: 'pagar', title: 'Finaliza tu pedido | Panda Bobba', canActivate: [soloCliente], loadComponent: () => import('./tienda/pagar').then(m => m.Pagar) },
      { path: 'pedidos', title: 'Mis pedidos | Panda Bobba', canActivate: [soloCliente], loadComponent: () => import('./tienda/mis-pedidos').then(m => m.MisPedidos) },
      { path: 'pedidos/:id', title: 'Tu pedido | Panda Bobba', canActivate: [soloCliente], loadComponent: () => import('./tienda/seguimiento').then(m => m.Seguimiento) },
      { path: 'cuenta', title: 'Mi cuenta | Panda Bobba', canActivate: [conSesion], loadComponent: () => import('./tienda/cuenta').then(m => m.CuentaPagina) },
      { path: 'ingresar', title: 'Ingresar | Panda Bobba', canActivate: [soloInvitado], loadComponent: () => import('./tienda/ingresar').then(m => m.Ingresar) },
      { path: 'registro', title: 'Crear cuenta | Panda Bobba', canActivate: [soloInvitado], loadComponent: () => import('./tienda/registro').then(m => m.Registro) },
      { path: 'sin-permiso', title: 'Sin permiso | Panda Bobba', loadComponent: () => import('./tienda/sin-permiso').then(m => m.SinPermiso) },
      { path: '**', title: 'No encontramos esa página | Panda Bobba', loadComponent: () => import('./tienda/no-encontrado').then(m => m.NoEncontrado) },
    ],
  },
];
