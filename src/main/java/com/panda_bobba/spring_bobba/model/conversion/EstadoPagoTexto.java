package com.panda_bobba.spring_bobba.model.conversion;

import com.panda_bobba.spring_bobba.model.Pago;

public class EstadoPagoTexto extends TextoEnum<Pago.Estado> {
    public EstadoPagoTexto() {
        super(Pago.Estado.class);
    }
}
