package com.panda_bobba.spring_bobba.model.conversion;

import com.panda_bobba.spring_bobba.model.Pedido;

public class EstadoPedidoTexto extends TextoEnum<Pedido.Estado> {
    public EstadoPedidoTexto() {
        super(Pedido.Estado.class);
    }
}
