package com.panda_bobba.spring_bobba.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

@Controller
public class AuthController {
    /** Conserva enlaces antiguos, pero utiliza un solo formulario de acceso para cliente y administrador. */
    @GetMapping("/login")
    public String login(@RequestParam(value = "error", required = false) String error,
                        @RequestParam(value = "logout", required = false) String logout) {
        if (error != null) return "redirect:/gestion-catalogo/acceso?volver=/panel&motivo=error";
        if (logout != null) return "redirect:/gestion-catalogo/acceso?volver=/panel&motivo=logout";
        return "redirect:/gestion-catalogo/acceso?volver=/panel";
    }

    @GetMapping("/access-denied")
    public String accessDenied() {
        return "access-denied";
    }
}
