package com.panda_bobba.spring_bobba.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class GestionController {
    @GetMapping({"/panel", "/mi-cuenta"})
    public String panel() {
        // Ambos espacios comparten el perfil y la API. El rol decide qué experiencia mostrar.
        return "gestion";
    }

    @GetMapping("/gestion")
    public String gestion() {
        return "redirect:/panel";
    }
}
