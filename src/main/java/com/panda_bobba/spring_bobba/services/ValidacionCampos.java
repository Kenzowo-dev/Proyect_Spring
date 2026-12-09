package com.panda_bobba.spring_bobba.services;

/** Reglas compartidas por la API; la interfaz replica estas reglas para dar feedback inmediato. */
public final class ValidacionCampos {
    private ValidacionCampos() { }

    // Se aceptan tildes, eñes, espacios, guiones y apóstrofes en nombres reales.
    // No se permiten números ni símbolos ajenos a los nombres.
    public static final String NOMBRE_PERSONA = "[\\p{L}\\p{M}]+(?:[ '\u2019-][\\p{L}\\p{M}]+)*";

    // Para retiro en tienda solicitamos un celular peruano, no un teléfono fijo.
    public static final String CELULAR_PERU = "9[0-9]{8}";
}
