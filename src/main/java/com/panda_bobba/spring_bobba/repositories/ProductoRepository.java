package com.panda_bobba.spring_bobba.repositories;

import java.util.List;
import java.util.Collection;
import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.repository.query.Param;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import com.panda_bobba.spring_bobba.model.ProductoJPA;

@Repository
public interface ProductoRepository extends JpaRepository<ProductoJPA, Long>, JpaSpecificationExecutor<ProductoJPA> {
    @Query("select distinct p.categoryJPA from ProductoJPA p where p.categoryJPA is not null")
    List<String> categoriasUsadas();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from ProductoJPA p where p.idJPA = :id")
    Optional<ProductoJPA> bloquearUno(@Param("id") Long id);

    // Bloquea las fichas en orden estable durante la confirmación de pedidos.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from ProductoJPA p where p.idJPA in :ids order by p.idJPA")
    List<ProductoJPA> bloquearParaPedido(@Param("ids") Collection<Long> ids);

    ProductoJPA findTopByCategoryJPAOrderByPriceJPADesc(String categoryJPA);
    boolean existsByNameJPA(String nameJPA);
}
