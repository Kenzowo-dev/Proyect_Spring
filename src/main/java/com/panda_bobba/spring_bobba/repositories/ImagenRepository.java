package com.panda_bobba.spring_bobba.repositories;

import java.time.Instant;
import java.util.List;

import com.panda_bobba.spring_bobba.model.Imagen;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ImagenRepository extends JpaRepository<Imagen, Long> {
    /** Proyección sin los bytes: la galería del panel solo necesita el identificador. */
    interface Resumen {
        Long getId();
        String getTipo();
        int getTamano();
        Instant getCreadoEn();
    }

    List<Resumen> findAllByOrderByIdDesc();
}
