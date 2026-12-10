package com.panda_bobba.spring_bobba.model;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Foto subida desde el panel. Se guarda en la base de datos para que no se pierda
 * cuando el contenedor se vuelve a desplegar (en PostgreSQL la columna es bytea).
 */
@Entity
@Table(name = "imagenes")
public class Imagen {
    public static final int TAMANO_MAXIMO = 2 * 1024 * 1024;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 30)
    private String tipo;

    @Column(nullable = false)
    private int tamano;

    @JdbcTypeCode(SqlTypes.VARBINARY)
    @Column(nullable = false, length = TAMANO_MAXIMO)
    private byte[] datos;

    @Column(name = "creado_en", nullable = false)
    private Instant creadoEn;

    protected Imagen() {}

    public Imagen(String tipo, byte[] datos) {
        this.tipo = tipo;
        this.datos = datos;
        this.tamano = datos.length;
        this.creadoEn = Instant.now();
    }

    public Long getId() { return id; }
    public String getTipo() { return tipo; }
    public int getTamano() { return tamano; }
    public byte[] getDatos() { return datos; }
    public Instant getCreadoEn() { return creadoEn; }
}
