package com.panda_bobba.spring_bobba.repositories;

import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

import com.panda_bobba.spring_bobba.model.User;

import java.util.Optional;
import java.util.List;


@Repository
public interface UserRepository extends CrudRepository<User, Long> {
    Optional<User> findByUsername(String username);
    List<User> findAllByOrderByUsernameAsc();
    boolean existsByUsername(String username);
    boolean existsByUsernameIgnoreCase(String username);
}
