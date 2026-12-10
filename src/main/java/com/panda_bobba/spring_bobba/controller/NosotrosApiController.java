package com.panda_bobba.spring_bobba.controller;

import java.util.List;

import com.panda_bobba.spring_bobba.services.Members_chargesServices;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Equipo que aparece en la página Nosotros (tablas members, charges y members_charges). */
@RestController
public class NosotrosApiController {
    private final Members_chargesServices equipo;

    public NosotrosApiController(Members_chargesServices equipo) {
        this.equipo = equipo;
    }

    public record Integrante(String nombre, String cargo, String descripcion) {}

    @GetMapping("/api/nosotros")
    public List<Integrante> listar() {
        return equipo.fetchMembersCharges().stream()
            .map(dto -> new Integrante(dto.getMemberName(), dto.getChargeName(), dto.getDescripcion()))
            .toList();
    }
}
