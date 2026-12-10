package com.panda_bobba.spring_bobba.controller;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

/**
 * El límite de tamaño se revisa antes de elegir el controlador, por eso este manejador es global.
 * Solo atiende esa excepción.
 */
@RestControllerAdvice
public class SubidaExceptionHandler {
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, String>> archivoGrande() {
        return ApiExceptionHandler.mensaje(HttpStatus.PAYLOAD_TOO_LARGE, "La foto pesa más de 2 MB. Usa una versión más liviana.");
    }
}
