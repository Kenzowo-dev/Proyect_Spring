package com.panda_bobba.spring_bobba.repositories;

import java.util.List;
import java.util.Optional;

import com.panda_bobba.spring_bobba.model.Categoria;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CategoriaRepository extends JpaRepository<Categoria, Long> {
    boolean existsByNombre(String nombre);

    boolean existsByNombreIgnoreCase(String nombre);

    Optional<Categoria> findFirstByNombreIgnoreCase(String nombre);

    List<Categoria> findAllByOrderByNombreAsc();
}
