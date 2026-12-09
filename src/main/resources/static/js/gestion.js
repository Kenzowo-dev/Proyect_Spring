'use strict';

const sessionKey = 'pandaBobba.session';
const $ = id => document.getElementById(id);
const moneda = new Intl.NumberFormat('es-PE', {style:'currency', currency:'PEN'});
const fechaPedido = new Intl.DateTimeFormat('es-PE', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima'
});
const estadosPedido = {RECIBIDO: 'Recibido', ENTREGADO: 'Entregado', CANCELADO: 'Cancelado'};
const confirmacionesPedido = {
  ENTREGADO: {titulo: '¿Confirmar la entrega?', boton: 'Confirmar entrega', clase: 'primary'},
  CANCELADO: {titulo: '¿Cancelar este pedido?', boton: 'Confirmar cancelación', clase: 'danger'}
};

let token = null;
let admin = false;
let vistaActual = '';
let consultaCatalogo = 0;
let pendienteEliminar = null;
let preciosBase = [];
let cambiosPreparados = [];
let pedidos = [];
let cargandoPedidos = false;
let pendientePedido = null;
let cuentaActual = null;
let cargandoInventario = false;
let cargandoUsuarios = false;
let listaUsuarios = [];
let pendienteUsuario = null;

function informar(mensaje, error = false) {
  const estado = $('estado');
  estado.hidden = false;
  estado.textContent = mensaje;
  estado.className = `app-notice ${error ? 'error' : 'success'}`;
}

function cerrarSesion(motivo = 'logout') {
  token = null;
  sessionStorage.removeItem(sessionKey);
  sessionStorage.removeItem('panda-catalogo.session');
  const destino = admin ? '/panel' : '/mi-cuenta';
  location.replace(`/gestion-catalogo/acceso?volver=${encodeURIComponent(destino)}&motivo=${encodeURIComponent(motivo)}`);
}

async function solicitud(url, method = 'GET', body) {
  const headers = {Authorization: `Bearer ${token}`};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let response;
  try {
    response = await fetch(url, {
      method, headers, credentials: 'omit', cache: 'no-store',
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    throw new Error('No pudimos conectar con el servidor. Inténtalo de nuevo.');
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (response.ok) return data;

  if (response.status === 401) cerrarSesion('expired');
  const mensajes = {
    401: 'Tu sesión terminó. Inicia sesión para continuar.',
    403: 'Tu cuenta no tiene permiso para realizar esta acción.',
    404: 'El registro ya no está disponible.'
  };
  const campos = data?.fieldErrors ?? {};
  const detalle = Object.values(campos).join('\n') || data?.message || data?.detail
    || mensajes[response.status] || 'No se pudo completar la operación.';
  const error = new Error(detalle);
  error.estado = response.status;
  error.campos = campos;
  throw error;
}

function conectar(id, operacion, mensaje) {
  const formulario = $(id);
  formulario.addEventListener('submit', async event => {
    event.preventDefault();
    const button = event.submitter;
    const label = button?.textContent;
    if (button) {
      button.disabled = true;
      button.textContent = mensaje;
    }
    formulario.setAttribute('aria-busy', 'true');
    try {
      await operacion();
    } catch (error) {
      if (id === 'producto' && $('editor').open) {
        errorDialogo('errorProducto', error);
        for (const campo of Object.keys(error.campos ?? {})) {
          formulario.elements[campo]?.setAttribute('aria-invalid', 'true');
        }
        formulario.querySelector('[aria-invalid=true]')?.focus();
      } else {
        informar(error.message, true);
      }
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = label;
      }
      formulario.removeAttribute('aria-busy');
    }
  });
}

function texto(tag, valor, clase) {
  const elemento = document.createElement(tag);
  elemento.textContent = valor;
  if (clase) elemento.className = clase;
  return elemento;
}

function accion(etiqueta, clase, operacion) {
  const boton = texto('button', etiqueta, `app-button ${clase}`);
  boton.type = 'button';
  boton.addEventListener('click', async () => {
    boton.disabled = true;
    try {
      await operacion();
    } catch (error) {
      informar(error.message, true);
    } finally {
      boton.disabled = false;
    }
  });
  return boton;
}

function errorDialogo(id, error) {
  $(id).textContent = error.message;
  $(id).hidden = false;
}

function imagenProducto(producto, clase, alt = '') {
  const imagen = document.createElement('img');
  imagen.className = clase;
  imagen.alt = alt;
  imagen.loading = 'lazy';
  imagen.referrerPolicy = 'no-referrer';
  imagen.src = /^(\/images\/|https:\/\/)/.test(producto.imagen) ? producto.imagen : '/images/icono.jpg';
  imagen.addEventListener('error', () => { imagen.src = '/images/icono.jpg'; }, {once: true});
  return imagen;
}

function actualizarResumen(productos) {
  const grupos = new Map();
  for (const producto of productos) {
    grupos.set(producto.categoria, (grupos.get(producto.categoria) || 0) + 1);
  }

  $('cantidad').textContent = productos.length;
  $('cantidadDescripcion').textContent = productos.length === 1 ? 'producto encontrado' : 'productos encontrados';
  $('categorias').textContent = grupos.size;
  const precios = productos.map(producto => producto.precio);
  $('promedio').textContent = productos.length
    ? moneda.format(precios.reduce((suma, precio) => suma + precio, 0) / precios.length) : '—';
  $('precioMinimo').textContent = productos.length ? moneda.format(Math.min(...precios)) : '—';
  $('precioMaximo').textContent = productos.length ? moneda.format(Math.max(...precios)) : '—';
  $('vistasProductos').replaceChildren(...productos.slice(0, 3).map(producto => imagenProducto(producto, '', producto.nombre)));
  if (!productos.length) $('vistasProductos').append(texto('span', 'Sin productos', 'read-only'));

  const grafico = $('graficoCategorias');
  grafico.replaceChildren();
  if (!productos.length) {
    const mensaje = 'No hay productos en esta selección.';
    grafico.setAttribute('aria-label', mensaje);
    grafico.append(texto('p', mensaje, 'chart-empty'));
    return;
  }
  grafico.setAttribute('aria-label', [...grupos].map(([nombre, total]) => `${nombre}: ${total}`).join(', '));
  const maximo = Math.max(...grupos.values());
  for (const [nombre, total] of grupos) {
    const columna = texto('div', '', 'chart-column');
    const pista = texto('div', '', 'chart-track');
    const barra = texto('div', '', `chart-bar ${total === maximo ? 'highlight' : ''}`);
    barra.style.height = `${Math.max(8, total / maximo * 100)}%`;
    barra.append(texto('span', total, 'bar-count'));
    pista.append(barra);
    columna.append(pista, texto('span', nombre, 'bar-label'));
    grafico.append(columna);
  }
}

function agregarOpcion(select, nombre) {
  if (![...select.options].some(opcion => opcion.value === nombre)) {
    select.add(new Option(nombre, nombre));
  }
}

async function cargarCategorias() {
  const categorias = await solicitud('/api/categorias');
  for (const id of ['categoriaFiltro', 'categoria']) {
    const select = $(id);
    const seleccion = select.value;
    select.length = 1;
    for (const categoria of categorias) agregarOpcion(select, categoria);
    select.value = categorias.includes(seleccion) ? seleccion : '';
  }
}

function limpiarEditor() {
  const formulario = $('producto');
  formulario.reset();
  formulario.elements.id.value = '';
  $('tituloEditor').textContent = 'Nuevo producto';
  $('errorProducto').hidden = true;
  for (const input of formulario.querySelectorAll('[aria-invalid]')) input.removeAttribute('aria-invalid');
}

function editar(producto) {
  // The listing itself came from the API. Show the editor immediately rather
  // than making the user wait for a second GET whose errors could be off-screen.
  limpiarEditor();
  agregarOpcion($('categoria'), producto.categoria);
  const formulario = $('producto').elements;
  for (const campo of ['id', 'nombre', 'categoria', 'precio', 'descripcion', 'imagen']) {
    formulario[campo].value = producto[campo] ?? '';
  }
  $('tituloEditor').textContent = `Editar ${producto.nombre}`;
  $('editor').showModal();
  $('nombre').focus();
}

function filaProducto(producto) {
  const fila = document.createElement('tr');
  const principal = document.createElement('td');
  const celda = texto('div', '', 'product-cell');
  const titulo = texto('a', producto.nombre, 'product-name');
  titulo.href = `/gestion-catalogo/carta/${producto.id}`;
  const info = document.createElement('div');
  info.append(titulo, texto('span', producto.descripcion, 'product-description'));
  celda.append(imagenProducto(producto, 'product-thumb'), info);
  principal.append(celda);

  const categoria = document.createElement('td');
  const color = {Caliente: 'warm', 'Frío': 'cold'}[producto.categoria] || '';
  categoria.append(texto('span', producto.categoria, `category-chip ${color}`));
  const precio = texto('td', moneda.format(producto.precio), 'product-price');
  const acciones = document.createElement('td');
  const grupo = texto('div', '', 'row-actions');
  if (admin) {
    const edicion = accion('Editar', 'secondary', () => editar(producto));
    edicion.setAttribute('aria-label', `Editar ${producto.nombre}`);
    const eliminar = accion('Eliminar', 'ghost delete-action', () => {
      pendienteEliminar = producto;
      $('detalleEliminar').textContent = producto.nombre;
      $('errorEliminar').hidden = true;
      $('confirmarEliminar').showModal();
      $('cancelarEliminar').focus();
    });
    eliminar.setAttribute('aria-label', `Eliminar ${producto.nombre}`);
    grupo.append(edicion, eliminar);
  } else {
    grupo.append(texto('span', 'Solo consulta', 'read-only'));
  }
  acciones.append(grupo);
  categoria.dataset.label = 'Categoría';
  precio.dataset.label = 'Precio';
  acciones.dataset.label = 'Acciones';
  fila.append(principal, categoria, precio, acciones);
  return fila;
}

async function listar() {
  const consulta = ++consultaCatalogo;
  $('catalogo').setAttribute('aria-busy', 'true');
  try {
    const filtros = new URLSearchParams();
    for (const [campo, valor] of new FormData($('filtros'))) {
      if (valor.trim()) filtros.set(campo, campo === 'categoria' ? valor : valor.trim());
    }
    const productos = await solicitud(`/api/productos${filtros.size ? '?' + filtros : ''}`);
    if (consulta !== consultaCatalogo) return;
    actualizarResumen(productos);
    $('filas').replaceChildren(...productos.map(filaProducto));
    $('total').textContent = `${productos.length} ${productos.length === 1 ? 'producto' : 'productos'}`;
    $('total').hidden = false;
    $('vacio').hidden = productos.length !== 0;
    $('tablaProductos').hidden = productos.length === 0;
  } finally {
    if (consulta === consultaCatalogo) $('catalogo').removeAttribute('aria-busy');
  }
}

function cambiosDePrecios() {
  return preciosBase
    .map(producto => ({...producto, nuevoPrecio: Number($(`precioLote${producto.id}`).value)}))
    .filter(producto => producto.nuevoPrecio !== producto.precio);
}

function actualizarCambios() {
  const cambios = cambiosDePrecios();
  $('cambiosPendientes').textContent = cambios.length
    ? `${cambios.length} ${cambios.length === 1 ? 'precio pendiente' : 'precios pendientes'} de confirmación.`
    : 'No hay cambios pendientes.';
  for (const producto of preciosBase) {
    const nuevo = Number($(`precioLote${producto.id}`).value);
    const diferencia = Math.round((nuevo - producto.precio) * 100) / 100;
    $(`filaPrecio${producto.id}`).classList.toggle('changed', diferencia !== 0);
    $(`diferencia${producto.id}`).textContent = !Number.isFinite(nuevo) || nuevo <= 0 ? 'Revisa el precio'
      : diferencia ? `${diferencia > 0 ? '+' : ''}${moneda.format(diferencia)}` : 'Sin cambios';
  }
}

async function cargarPrecios(preservar = true) {
  const borrador = new Map(preservar ? cambiosDePrecios().map(producto => [producto.id, producto.nuevoPrecio]) : []);
  preciosBase = await solicitud('/api/productos');
  const tabla = $('preciosTabla');
  tabla.replaceChildren();
  for (const producto of preciosBase) {
    const fila = document.createElement('tr');
    fila.id = `filaPrecio${producto.id}`;
    const nombre = document.createElement('td');
    nombre.append(texto('span', producto.nombre, 'pricing-name'), texto('span', producto.categoria, 'pricing-category'));
    const actual = texto('td', moneda.format(producto.precio));
    const nuevo = document.createElement('td');
    const input = document.createElement('input');
    input.id = `precioLote${producto.id}`;
    input.type = 'number';
    input.min = '0.01';
    input.step = '0.01';
    input.required = true;
    input.value = (borrador.get(producto.id) ?? producto.precio).toFixed(2);
    input.setAttribute('aria-label', `Nuevo precio de ${producto.nombre}`);
    input.addEventListener('input', actualizarCambios);
    nuevo.append(input);
    const diferencia = texto('td', 'Sin cambios', 'price-difference');
    diferencia.id = `diferencia${producto.id}`;
    fila.append(nombre, actual, nuevo, diferencia);
    tabla.append(fila);
  }
  if (!preciosBase.length) {
    const fila = document.createElement('tr');
    const celda = texto('td', 'Agrega productos al catálogo para gestionar sus precios.');
    celda.colSpan = 4;
    fila.append(celda);
    tabla.append(fila);
  }
  actualizarCambios();
}

function informarPedidos(mensaje = '', error = false) {
  const estado = $('estadoPedidos');
  estado.textContent = mensaje;
  estado.className = `app-notice ${error ? 'error' : 'neutral'}`;
  estado.hidden = !mensaje;
}

function mostrarConfirmacionPedido(pedido, estado) {
  pendientePedido = {id: pedido.id, estado};
  const confirmacion = confirmacionesPedido[estado];
  $('tituloConfirmarPedido').textContent = confirmacion.titulo;
  $('detalleConfirmarPedido').textContent = `Pedido #${pedido.id} · ${pedido.nombre} · ${moneda.format(pedido.total)}`;
  $('aplicarPedido').textContent = confirmacion.boton;
  $('aplicarPedido').className = `app-button ${confirmacion.clase}`;
  $('errorConfirmarPedido').hidden = true;
  $('confirmarPedido').showModal();
  $('volverPedido').focus();
}

function tarjetaPedido(pedido) {
  const tarjeta = texto('article', '', 'pedido-card');
  const titulo = texto('h3', `Pedido #${pedido.id}`);
  titulo.id = `pedido-${pedido.id}`;
  titulo.tabIndex = -1;
  tarjeta.setAttribute('aria-labelledby', titulo.id);
  const cliente = texto('div', '', 'pedido-cliente');
  const telefono = texto('a', pedido.telefono);
  telefono.href = `tel:${pedido.telefono.replace(/[^\d+]/g, '')}`;
  cliente.append(texto('strong', pedido.nombre), telefono);

  const encabezado = texto('header', '', 'pedido-encabezado');
  const identificacion = document.createElement('div');
  const fecha = texto('time', fechaPedido.format(new Date(pedido.creadoEn)));
  fecha.dateTime = pedido.creadoEn;
  identificacion.append(titulo, fecha);
  const estado = texto('span', estadosPedido[pedido.estado], `pedido-estado ${pedido.estado.toLowerCase()}`);
  encabezado.append(identificacion, estado);

  const items = texto('ul', '', 'pedido-items');
  for (const item of pedido.items) {
    const fila = document.createElement('li');
    fila.append(texto('span', `${item.cantidad} × ${item.nombre}`), texto('span', moneda.format(item.subtotal)));
    items.append(fila);
  }
  const total = texto('div', '', 'pedido-total');
  total.append(texto('span', 'Total'), texto('strong', moneda.format(pedido.total)));
  tarjeta.append(encabezado, cliente, items, total);

  if (pedido.estado === 'RECIBIDO') {
    const acciones = texto('div', '', 'pedido-acciones');
    acciones.append(
      accion('Marcar como entregado', 'primary', () => mostrarConfirmacionPedido(pedido, 'ENTREGADO')),
      accion('Cancelar pedido', 'secondary delete-action', () => mostrarConfirmacionPedido(pedido, 'CANCELADO'))
    );
    tarjeta.append(acciones);
  }
  return tarjeta;
}

function mostrarPedidos() {
  const total = pedidos.filter(pedido => pedido.estado === 'RECIBIDO').length;
  $('pedidosPendientes').textContent = `${total} ${total === 1 ? 'pendiente' : 'pendientes'}`;
  $('pedidosPendientes').hidden = false;
  $('listaPedidos').replaceChildren(...pedidos.map(tarjetaPedido));
  if (!pedidos.length) $('listaPedidos').append(texto('p', 'Todavía no hay pedidos.', 'empty-state'));
}

async function cargarPedidos() {
  if (!admin || cargandoPedidos) return;
  cargandoPedidos = true;
  const boton = $('actualizarPedidos');
  boton.disabled = true;
  $('listaPedidos').setAttribute('aria-busy', 'true');
  $('listaPedidos').inert = true;
  informarPedidos('Actualizando pedidos…');
  try {
    pedidos = await solicitud('/api/pedidos');
    mostrarPedidos();
    informarPedidos();
  } catch (error) {
    informarPedidos(error.message, true);
  } finally {
    cargandoPedidos = false;
    boton.disabled = false;
    $('listaPedidos').removeAttribute('aria-busy');
    $('listaPedidos').inert = false;
  }
}

// Los módulos nuevos consumen datos del servidor; no se muestran métricas ficticias.
function informarModulo(id, mensaje = '', error = false) {
  const elemento = $(id);
  elemento.textContent = mensaje;
  elemento.hidden = !mensaje;
  elemento.className = `app-notice ${error ? 'error' : 'neutral'}`;
}

async function cargarMetricasOperativas() {
  if (!admin) return;
  try {
    const datos = await solicitud('/api/admin/resumen');
    $('kpiPendientes').textContent = datos.pendientes;
    $('kpiSinStock').textContent = datos.sinStockDefinido;
    $('kpiStockBajo').textContent = datos.stockBajo;
    $('kpiUsuarios').textContent = datos.usuariosActivos;
    $('operacionesMetricas').hidden = false;
  } catch (error) {
    // El catálogo sigue disponible si una métrica falla.
    informar(error.message, true);
  }
}

const nombresStock = {
  SIN_CONFIGURAR: 'Sin límite', AGOTADO: 'Agotada', BAJO: 'Pocas porciones', DISPONIBLE: 'Disponible'
};
function renderInventario(items) {
  const tbody = $('filasInventario');
  tbody.replaceChildren();
  for (const item of items) {
    const fila = document.createElement('tr');
    const nombre = document.createElement('td');
    nombre.append(texto('strong', item.nombre), texto('small', item.categoria, 'operations-muted'));
    const estado = document.createElement('td');
    estado.append(texto('span', nombresStock[item.estado] ?? item.estado, `stock-tag ${item.estado.toLowerCase()}`));
    const stock = document.createElement('input');
    const minimo = document.createElement('input');
    for (const [entrada, valor, etiqueta] of [[stock, item.stockActual, 'Porciones disponibles'], [minimo, item.stockMinimo, 'Umbral de aviso']]) {
      entrada.type = 'number'; entrada.min = '0'; entrada.step = '1'; entrada.max = '999999';
      entrada.required = true; entrada.value = valor ?? '';
      entrada.className = 'operations-number';
      entrada.setAttribute('aria-label', `${etiqueta} de ${item.nombre}`);
    }
    stock.placeholder = 'Sin límite'; minimo.placeholder = 'Ej. 5';
    const guardar = accion('Guardar límite', 'secondary', async () => {
      const cantidad = Number(stock.value);
      const umbral = Number(minimo.value);
      if (!stock.value.trim() || !minimo.value.trim() || !Number.isInteger(cantidad) || !Number.isInteger(umbral)
          || cantidad < 0 || umbral < 0 || cantidad > 999999 || umbral > 999999) {
        informarModulo('estadoInventario', 'Indica porciones disponibles y umbral de aviso como enteros de 0 a 999999.', true);
        stock.focus(); return;
      }
      const actualizado = await solicitud(`/api/admin/inventario/${item.id}`, 'PATCH', {stockActual: cantidad, stockMinimo: umbral});
      stock.value = actualizado.stockActual;
      minimo.value = actualizado.stockMinimo;
      item.stockActual = actualizado.stockActual;
      item.stockMinimo = actualizado.stockMinimo;
      item.estado = actualizado.estado;
      estado.replaceChildren(texto('span', nombresStock[actualizado.estado] ?? actualizado.estado,
        `stock-tag ${actualizado.estado.toLowerCase()}`));
      quitar.hidden = false;
      informarModulo('estadoInventario', `Límite de porciones de «${item.nombre}» guardado.`);
      void cargarMetricasOperativas();
    });
    const quitar = accion('Quitar límite', 'ghost', async () => {
      const actualizado = await solicitud(`/api/admin/inventario/${item.id}`, 'PATCH', {sinLimite: true});
      stock.value = ''; minimo.value = '';
      item.stockActual = actualizado.stockActual;
      item.stockMinimo = actualizado.stockMinimo;
      item.estado = actualizado.estado;
      estado.replaceChildren(texto('span', nombresStock[actualizado.estado] ?? actualizado.estado,
        `stock-tag ${actualizado.estado.toLowerCase()}`));
      quitar.hidden = true;
      informarModulo('estadoInventario', `«${item.nombre}» vuelve a admitir pedidos sin cupo configurado.`);
      void cargarMetricasOperativas();
    });
    quitar.hidden = item.stockActual == null;
    guardar.setAttribute('aria-label', `Guardar límite de porciones de ${item.nombre}`);
    quitar.setAttribute('aria-label', `Quitar límite de porciones de ${item.nombre}`);
    const botones = document.createElement('div'); botones.className = 'availability-actions'; botones.append(guardar, quitar);
    const celdaStock = document.createElement('td'); celdaStock.dataset.label = 'Porciones disponibles'; celdaStock.append(stock);
    const celdaMinimo = document.createElement('td'); celdaMinimo.dataset.label = 'Avisar desde'; celdaMinimo.append(minimo);
    const accionCelda = document.createElement('td'); accionCelda.dataset.label = 'Acciones'; accionCelda.append(botones);
    nombre.dataset.label = 'Producto';
    estado.dataset.label = 'Estado';
    fila.append(nombre, estado, celdaStock, celdaMinimo, accionCelda);
    tbody.append(fila);
  }
  if (!items.length) {
    const fila = document.createElement('tr'); const vacio = texto('td', 'Aún no hay productos en el catálogo.');
    vacio.colSpan = 5; fila.append(vacio); tbody.append(fila);
  }
}

async function cargarInventario() {
  if (!admin || cargandoInventario) return;
  cargandoInventario = true;
  $('actualizarInventario').disabled = true;
  try {
    const items = await solicitud('/api/admin/inventario');
    renderInventario(items);
    informarModulo('estadoInventario');
  } catch (error) { informarModulo('estadoInventario', error.message, true); }
  finally { cargandoInventario = false; $('actualizarInventario').disabled = false; }
}

function nombreDeCuenta(usuario) {
  if (typeof usuario?.nombreCompleto === 'string' && usuario.nombreCompleto.trim()) {
    return usuario.nombreCompleto.trim();
  }
  return usuario?.roles?.some(rol => (typeof rol === 'string' ? rol : rol.authority) === 'ROLE_ADMIN')
    ? 'Administrador' : 'Sin nombre registrado';
}

function actualizarTarjetaPerfil() {
  if (!cuentaActual) return;
  const nombre = nombreDeCuenta(cuentaActual);
  $('perfilNombre').textContent = nombre;
  $('perfilUsuario').textContent = `Usuario de acceso: @${cuentaActual.username}`;
  $('perfilNombreCompleto').value = cuentaActual.nombreCompleto ?? '';
  $('perfilRol').textContent = admin ? 'Administrador' : 'Cliente / usuario';
  $('perfilAcceso').textContent = admin ? 'Gestión completa' : 'Mis pedidos y perfil';
  $('perfilEstadoCuenta').textContent = cuentaActual.enabled === false ? 'Cuenta suspendida' : 'Cuenta activa';
  const nombreIniciales = (cuentaActual.nombreCompleto || '').trim();
  $('perfilAvatar').textContent = nombreIniciales
    ? nombreIniciales.split(/\s+/).slice(0, 2).map(parte => parte[0].toLocaleUpperCase('es-PE')).join('')
    : admin ? 'AD' : 'PB';
  const nombreCorto = nombreIniciales ? nombreIniciales.split(/\s+/)[0] : admin ? 'administrador' : 'cliente';
  $('bienvenidaUsuario').textContent = nombreCorto;
  $('cuentaBienvenida').textContent = nombreCorto;
  $('cuentaNombrePerfil').textContent = nombreIniciales
    ? `Nombre: ${cuentaActual.nombreCompleto}. Puedes actualizarlo cuando quieras.`
    : 'Todavía no has registrado tu nombre completo. Agrégalo desde Mi perfil.';
}

function renderUsuarios() {
  const filtro = $('buscarUsuario').value.toLocaleLowerCase('es-PE').trim();
  const tbody = $('filasUsuarios'); tbody.replaceChildren();
  const visibles = listaUsuarios.filter(u =>
    `${u.username} ${u.nombreCompleto || ''}`.toLocaleLowerCase('es-PE').includes(filtro));
  $('cuentasVisibles').textContent = `${visibles.length} ${visibles.length === 1 ? 'cuenta' : 'cuentas'}`;
  for (const item of visibles) {
    const fila = document.createElement('tr');
    const nombre = document.createElement('td');
    const identidad = texto('div', '', 'user-identity');
    identidad.append(texto('strong', nombreDeCuenta(item), 'user-display-name'),
      texto('span', `@${item.username}`, 'operations-muted'));
    nombre.append(identidad);
    const rol = texto('td', item.roles.includes('ROLE_ADMIN') ? 'Administrador' : 'Cliente');
    const estado = document.createElement('td');
    estado.append(texto('span', item.enabled ? 'Activa' : 'Suspendida', `stock-tag ${item.enabled ? 'disponible' : 'agotado'}`));
    const botones = document.createElement('td');
    if (item.username === cuentaActual?.username) {
      botones.append(texto('span', 'Tu cuenta', 'current-account-tag'));
    } else {
      const accionTexto = item.enabled ? 'Suspender' : 'Habilitar';
      const boton = accion(accionTexto, item.enabled ? 'secondary suspend-action' : 'primary', () => {
        pendienteUsuario = item;
        $('tituloConfirmarUsuario').textContent = item.enabled ? '¿Suspender esta cuenta?' : '¿Habilitar esta cuenta?';
        $('detalleConfirmarUsuario').textContent = `${nombreDeCuenta(item)} (@${item.username}) ${
          item.enabled ? 'no podrá iniciar sesión hasta que vuelvas a habilitarla.' : 'podrá iniciar sesión nuevamente.'}`;
        $('aplicarUsuario').textContent = item.enabled ? 'Suspender cuenta' : 'Habilitar cuenta';
        $('aplicarUsuario').className = `app-button ${item.enabled ? 'danger' : 'primary'}`;
        $('errorConfirmarUsuario').hidden = true;
        $('confirmarUsuario').showModal();
        $('volverUsuario').focus();
      });
      botones.append(boton);
    }
    for (const [celda, titulo] of [[nombre, 'Cuenta'], [rol, 'Perfil'], [estado, 'Estado'], [botones, 'Acción']]) {
      celda.dataset.label = titulo;
    }
    fila.append(nombre, rol, estado, botones);
    tbody.append(fila);
  }
  if (!visibles.length) {
    const fila = document.createElement('tr'); const vacio = texto('td', 'No encontramos cuentas con ese nombre.');
    vacio.colSpan = 4; fila.append(vacio); tbody.append(fila);
  }
}

async function cargarUsuarios() {
  if (!admin || cargandoUsuarios) return;
  cargandoUsuarios = true;
  $('actualizarUsuarios').disabled = true;
  try {
    listaUsuarios = await solicitud('/api/admin/usuarios');
    renderUsuarios();
    informarModulo('estadoUsuarios');
  } catch (error) { informarModulo('estadoUsuarios', error.message, true); }
  finally { cargandoUsuarios = false; $('actualizarUsuarios').disabled = false; }
}

$('formDatosPerfil').addEventListener('submit', async event => {
  event.preventDefault();
  const formulario = $('formDatosPerfil');
  if (!formulario.reportValidity()) return;
  const nombreCompleto = $('perfilNombreCompleto').value.trim().replace(/\s+/g, ' ');
  if (nombreCompleto.length < 2 || nombreCompleto.length > 100
      || !/^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u.test(nombreCompleto)) {
    informarModulo('perfilDatosEstado', 'Escribe un nombre válido, con letras y espacios, sin números ni símbolos.', true);
    $('perfilNombreCompleto').focus(); return;
  }
  const boton = formulario.querySelector('[type=submit]');
  boton.disabled = true;
  try {
    const actualizado = await solicitud('/api/auth/profile', 'PATCH', {nombreCompleto});
    cuentaActual.nombreCompleto = actualizado.nombreCompleto;
    listaUsuarios = listaUsuarios.map(usuario => usuario.username === cuentaActual.username
      ? {...usuario, nombreCompleto: actualizado.nombreCompleto} : usuario);
    actualizarTarjetaPerfil();
    if (admin) renderUsuarios();
    informarModulo('perfilDatosEstado', 'Tus datos se guardaron correctamente.');
  } catch (error) { informarModulo('perfilDatosEstado', error.message, true); }
  finally { boton.disabled = false; }
});

$('volverUsuario').addEventListener('click', () => $('confirmarUsuario').close());
$('aplicarUsuario').addEventListener('click', async () => {
  if (!pendienteUsuario) return;
  const usuario = pendienteUsuario;
  const boton = $('aplicarUsuario');
  boton.disabled = true;
  $('volverUsuario').disabled = true;
  $('errorConfirmarUsuario').hidden = true;
  try {
    const actualizado = await solicitud(`/api/admin/usuarios/${usuario.id}`, 'PATCH', {enabled: !usuario.enabled});
    listaUsuarios = listaUsuarios.map(item => item.id === usuario.id ? actualizado : item);
    $('confirmarUsuario').close();
    renderUsuarios();
    informarModulo('estadoUsuarios', `Acceso de @${usuario.username} ${actualizado.enabled ? 'habilitado' : 'suspendido'}.`);
    void cargarMetricasOperativas();
  } catch (error) { errorDialogo('errorConfirmarUsuario', error); }
  finally { boton.disabled = false; $('volverUsuario').disabled = false; }
});

$('actualizarInventario').addEventListener('click', cargarInventario);
$('actualizarUsuarios').addEventListener('click', cargarUsuarios);
$('buscarUsuario').addEventListener('input', renderUsuarios);
$('formPerfil').addEventListener('submit', async event => {
  event.preventDefault();
  const formulario = $('formPerfil');
  if (!formulario.reportValidity()) return;
  const actual = $('perfilActual').value;
  const nueva = $('perfilNueva').value;
  const confirmar = $('perfilConfirmacion').value;
  if (nueva !== confirmar) {
    informarModulo('perfilEstado', 'La confirmación no coincide con la nueva contraseña.', true);
    $('perfilConfirmacion').focus(); return;
  }
  if (new TextEncoder().encode(nueva).length > 72 || nueva.length < 12) {
    informarModulo('perfilEstado', 'Utiliza entre 12 caracteres y 72 bytes para la contraseña.', true);
    $('perfilNueva').focus(); return;
  }
  const boton = formulario.querySelector('[type=submit]'); boton.disabled = true;
  try {
    await solicitud('/api/auth/password', 'PATCH', {actual, nueva});
    formulario.reset();
    // La nueva credencial se verifica al iniciar una nueva sesión.
    cerrarSesion('password');
  } catch (error) { informarModulo('perfilEstado', error.message, true); }
  finally { boton.disabled = false; }
});

/** La cuenta consulta un único endpoint filtrado por el usuario autenticado.
 *  No se utiliza /api/pedidos, reservado para el administrador. */
async function cargarResumenCuenta() {
  if (admin) return;
  const boton = $('cuentaActualizarPedidos');
  const mensaje = $('cuentaPedidosMensaje');
  const lista = $('cuentaListaPedidos');
  boton.disabled = true;
  mensaje.hidden = false;
  mensaje.textContent = 'Actualizando tus pedidos…';
  lista.setAttribute('aria-busy', 'true');
  mensaje.classList.remove('error');
  try {
    const items = await solicitud('/api/pedidos/mios');
    const total = items.length;
    const pendientes = items.filter(item => item.estado === 'RECIBIDO').length;
    $('cuentaPedidosTotal').textContent = String(total);
    $('cuentaPedidosPendientes').textContent = String(pendientes);
    $('cuentaUltimoPedido').textContent = total ? `#${items[0].id}` : '—';
    $('cuentaUltimoEstado').textContent = total
      ? (estadosPedido[items[0].estado] ?? 'Estado pendiente de consulta')
      : 'Aún no tienes pedidos';
    lista.replaceChildren();
    if (!total) {
      const vacio = texto('div', '', 'cuenta-no-orders');
      vacio.append(texto('strong', 'Aún no tienes pedidos.'),
        texto('p', 'Cuando confirmes una bebida para recoger, aparecerá aquí.'));
      const enlace = texto('a', 'Elegir mi primera bebida →', 'cuenta-all-orders');
      enlace.href = '/gestion-catalogo/carta';
      vacio.append(enlace);
      lista.append(vacio);
      mensaje.textContent = 'No hay pedidos registrados todavía.';
      return;
    }
    for (const item of items.slice(0, 3)) {
      const tarjeta = texto('article', '', 'cuenta-order');
      const cabecera = texto('div', '', 'cuenta-order-top');
      const detalles = document.createElement('div');
      detalles.append(texto('strong', `Pedido N.º ${item.id}`));
      const creado = item.creadoEn ? new Date(item.creadoEn) : null;
      if (creado && !Number.isNaN(creado.getTime())) {
        detalles.append(texto('small', fechaPedido.format(creado)));
      }
      const estado = texto('span', estadosPedido[item.estado] ?? 'Consultar estado',
        `cuenta-order-state ${String(item.estado).toLowerCase()}`);
      cabecera.append(detalles, estado);
      const resumen = Array.isArray(item.items)
        ? item.items.map(linea => `${linea.cantidad} × ${linea.nombre}`).join(' · ')
        : '';
      tarjeta.append(cabecera, texto('p', resumen || 'Pedido para recoger', 'cuenta-order-summary'));
      const totalPedido = Number(item.total);
      if (Number.isFinite(totalPedido)) {
        tarjeta.append(texto('strong', moneda.format(totalPedido), 'cuenta-order-total'));
      }
      lista.append(tarjeta);
    }
    mensaje.textContent = `${total} ${total === 1 ? 'pedido registrado' : 'pedidos registrados'} en tu cuenta.`;
  } catch (error) {
    mensaje.textContent = `No pudimos consultar tus pedidos: ${error.message}`;
    mensaje.classList.add('error');
    return;
  } finally {
    lista.removeAttribute('aria-busy');
    boton.disabled = false;
  }
}

$('cuentaActualizarPedidos').addEventListener('click', cargarResumenCuenta);

function mostrarVista(hash, enfocar = false) {
  const nueva = hash.slice(1);
  const enlaces = [...$('navegacionPanel').querySelectorAll('a[data-vista]:not([hidden])')];
  const vista = enlaces.some(enlace => enlace.hash === hash) ? nueva : (admin ? 'resumen' : 'cuenta');
  if (vista === vistaActual) return;
  vistaActual = vista;
  $('estado').hidden = true;
  for (const seccion of document.querySelectorAll('.panel-vista')) {
    seccion.hidden = seccion.id !== vista;
  }
  for (const enlace of enlaces) {
    const activo = enlace.hash === `#${vista}`;
    enlace.classList.toggle('active', activo);
    if (activo) enlace.setAttribute('aria-current', 'location');
    else enlace.removeAttribute('aria-current');
  }
  if (enfocar) $(vista).querySelector('h1, h2').focus();
  if (vista === 'pedidos') void cargarPedidos();
  if (vista === 'inventario') void cargarInventario();
  if (vista === 'usuarios') void cargarUsuarios();
}

async function iniciarPanel() {
  let sesion;
  try {
    sesion = JSON.parse(sessionStorage.getItem('panda-catalogo.session') || sessionStorage.getItem(sessionKey));
  } catch {
    sessionStorage.removeItem(sessionKey);
  }
  const destino = location.pathname === '/mi-cuenta' ? '/mi-cuenta' : '/panel';
  if (typeof sesion?.accessToken !== 'string' || !sesion.accessToken
      || typeof sesion.expiresAt !== 'number' || sesion.expiresAt <= Date.now()) {
    location.replace(`/gestion-catalogo/acceso?volver=${encodeURIComponent(destino)}`);
    return;
  }
  token = sesion.accessToken;
  const cuenta = await solicitud('/api/auth/me');
  cuentaActual = cuenta;
  admin = Array.isArray(cuenta.roles) && cuenta.roles.some(rol =>
    (typeof rol === 'string' ? rol : rol.authority) === 'ROLE_ADMIN');
  document.body.classList.toggle('customer-space', !admin);
  // /panel es el espacio administrativo; la cuenta del cliente tiene URL propia.
  if (!admin && location.pathname === '/panel') {
    location.replace(`/mi-cuenta${location.hash === '#perfil' ? '#perfil' : ''}`);
    return;
  }
  if (admin && location.pathname === '/mi-cuenta') {
    location.replace(`/panel${location.hash === '#perfil' ? '#perfil' : ''}`);
    return;
  }
  actualizarTarjetaPerfil();
  for (const id of ['salir', 'rol', 'navegacionPanel', 'navPerfil']) $(id).hidden = false;
  for (const id of ['nuevo', 'navLote', 'navPedidos', 'navInventario', 'navUsuarios', 'navResumen', 'navCatalogo', 'abrirCartaPublica', 'abrirCrudAngular']) $(id).hidden = !admin;
  for (const id of ['navCuenta', 'navCartaCliente', 'navCarritoCliente', 'navMisPedidosCliente']) $(id).hidden = admin;
  $('rol').textContent = admin ? 'Administrador' : 'Cliente';
  $('panelTipo').textContent = admin ? 'Panel administrativo' : 'Mi cuenta';
  document.title = `${$('panelTipo').textContent} | Panda Bobba`;

  if (admin) {
    await Promise.all([listar(), cargarCategorias(), cargarPrecios()]);
    mostrarVista(location.hash);
    void cargarMetricasOperativas();
  } else {
    mostrarVista(location.hash);
    await cargarResumenCuenta();
  }
}

conectar('filtros', async () => {
  await listar();
  $('estado').hidden = true;
}, 'Buscando…');

conectar('producto', async () => {
  const datos = Object.fromEntries(new FormData($('producto')));
  const id = datos.id;
  delete datos.id;
  datos.precio = Number(datos.precio);
  await solicitud(id ? `/api/productos/${id}` : '/api/productos', id ? 'PUT' : 'POST', datos);
  $('editor').close();
  limpiarEditor();
  informar(id ? 'Producto actualizado.' : 'Producto creado.');
  await Promise.all([listar(), cargarCategorias(), cargarPrecios()]);
}, 'Guardando…');

conectar('lote', () => {
  cambiosPreparados = cambiosDePrecios();
  if (!cambiosPreparados.length) throw new Error('Edita al menos un precio antes de abrir la vista previa.');
  if (cambiosPreparados.length > 50) throw new Error('Puedes confirmar hasta 50 cambios a la vez.');
  const resumen = $('resumenPrecios');
  resumen.replaceChildren();
  $('errorPrecios').hidden = true;
  for (const producto of cambiosPreparados) {
    const fila = texto('div', '', 'price-preview-row');
    const valores = document.createElement('span');
    valores.append(
      texto('del', moneda.format(producto.precio)), texto('span', ' → '),
      texto('b', moneda.format(producto.nuevoPrecio))
    );
    fila.append(texto('strong', producto.nombre), valores);
    resumen.append(fila);
  }
  $('confirmarPrecios').showModal();
  $('volverPrecios').focus();
}, 'Preparando…');

$('restablecerPrecios').addEventListener('click', () => {
  for (const producto of preciosBase) $(`precioLote${producto.id}`).value = producto.precio.toFixed(2);
  actualizarCambios();
});
$('volverPrecios').addEventListener('click', () => $('confirmarPrecios').close());
$('aplicarPrecios').addEventListener('click', async () => {
  const boton = $('aplicarPrecios');
  boton.disabled = true;
  boton.textContent = 'Guardando precios…';
  $('volverPrecios').disabled = true;
  $('errorPrecios').hidden = true;
  let guardados = false;
  try {
    await solicitud('/api/productos/precios', 'PATCH', {
      cambios: cambiosPreparados.map(producto => ({id: producto.id, precio: producto.nuevoPrecio}))
    });
    guardados = true;
    $('confirmarPrecios').close();
    await Promise.all([cargarPrecios(false), listar()]);
    informar('Precios actualizados.');
  } catch (error) {
    if (guardados) informar('Los precios se guardaron, pero la vista no se actualizó. Recarga el panel para verlos.', true);
    else errorDialogo('errorPrecios', error);
  } finally {
    boton.disabled = false;
    boton.textContent = 'Confirmar cambios';
    $('volverPrecios').disabled = false;
  }
});

$('nuevo').addEventListener('click', () => {
  limpiarEditor();
  $('editor').showModal();
  $('nombre').focus();
});
for (const id of ['cancelar', 'cerrarEditor']) $(id).addEventListener('click', () => $('editor').close());
$('producto').addEventListener('input', event => event.target.removeAttribute('aria-invalid'));

$('cancelarEliminar').addEventListener('click', () => $('confirmarEliminar').close());
$('eliminarConfirmado').addEventListener('click', async () => {
  const boton = $('eliminarConfirmado');
  boton.disabled = true;
  $('cancelarEliminar').disabled = true;
  $('errorEliminar').hidden = true;
  try {
    await solicitud(`/api/productos/${pendienteEliminar.id}`, 'DELETE');
    $('confirmarEliminar').close();
    informar('Producto eliminado de la carta.');
    await Promise.all([listar(), cargarCategorias(), cargarPrecios()]);
  } catch (error) {
    if ($('confirmarEliminar').open) errorDialogo('errorEliminar', error);
    else informar(error.message, true);
  } finally {
    boton.disabled = false;
    $('cancelarEliminar').disabled = false;
  }
});

$('actualizarPedidos').addEventListener('click', cargarPedidos);
$('volverPedido').addEventListener('click', () => $('confirmarPedido').close());
$('aplicarPedido').addEventListener('click', async () => {
  const {id, estado} = pendientePedido;
  const boton = $('aplicarPedido');
  boton.disabled = true;
  $('volverPedido').disabled = true;
  $('errorConfirmarPedido').hidden = true;
  try {
    const actualizado = await solicitud(`/api/pedidos/${id}`, 'PATCH', {estado});
    pedidos = pedidos.map(pedido => pedido.id === actualizado.id ? actualizado : pedido);
    $('confirmarPedido').close();
    mostrarPedidos();
    informarPedidos(`Pedido #${id} ${estadosPedido[estado].toLowerCase()}.`);
    $(`pedido-${id}`).focus();
  } catch (error) {
    errorDialogo('errorConfirmarPedido', error);
    if (error.estado === 409) await cargarPedidos();
  } finally {
    boton.disabled = false;
    $('volverPedido').disabled = false;
  }
});

for (const [dialogo, boton] of [
  ['confirmarEliminar', 'eliminarConfirmado'], ['confirmarPrecios', 'aplicarPrecios'],
  ['confirmarPedido', 'aplicarPedido'], ['confirmarUsuario', 'aplicarUsuario']
]) {
  $(dialogo).addEventListener('cancel', event => {
    if ($(boton).disabled) event.preventDefault();
  });
}

$('salir').addEventListener('click', () => cerrarSesion());
for (const id of ['limpiarFiltros', 'restablecer']) {
  $(id).addEventListener('click', async () => {
    $('filtros').reset();
    try {
      await listar();
      $('estado').hidden = true;
    } catch (error) {
      informar(error.message, true);
    }
  });
}

for (const enlace of document.querySelectorAll('[data-vista]')) {
  enlace.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (enlace.hash !== location.hash) history.pushState(null, '', enlace.hash);
    mostrarVista(enlace.hash, true);
  });
}
window.addEventListener('hashchange', () => {
  if (vistaActual && location.hash !== '#contenido') mostrarVista(location.hash, true);
});
iniciarPanel().catch(error => {
  if (!$('navegacionPanel').hidden) mostrarVista(location.hash);
  informar(error.message, true);
});
