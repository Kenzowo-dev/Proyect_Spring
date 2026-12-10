package com.panda_bobba.spring_bobba.model.conversion;

import jakarta.persistence.AttributeConverter;

/**
 * Guarda un enum como texto. Con un conversor, Hibernate no crea un CHECK con la lista de valores,
 * así que se pueden agregar estados nuevos sin migrar restricciones en PostgreSQL.
 */
public abstract class TextoEnum<E extends Enum<E>> implements AttributeConverter<E, String> {
    private final Class<E> tipo;

    protected TextoEnum(Class<E> tipo) {
        this.tipo = tipo;
    }

    @Override
    public String convertToDatabaseColumn(E valor) {
        return valor == null ? null : valor.name();
    }

    @Override
    public E convertToEntityAttribute(String texto) {
        return texto == null || texto.isBlank() ? null : Enum.valueOf(tipo, texto.strip());
    }
}
