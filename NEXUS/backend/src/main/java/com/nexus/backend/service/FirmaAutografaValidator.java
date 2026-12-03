package com.nexus.backend.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;

/**
 * Validador único para firmas autógrafas (ADR-001 / Regla R2).
 *
 * Verifica:
 * - Data URL estricta: data:image/png;base64, o data:image/jpeg;base64, (acepta image/jpg).
 * - Límite de longitud configurable (nexus.firma.max-chars).
 * - Decodificación Base64 válida y coincidencia con magic bytes binarios (PNG/JPEG).
 * - Lectura real mediante ImageIO y dimensiones máximas permitidas.
 * - Cálculo del hash SHA-256 (hexadecimal) de los bytes decodificados.
 *
 * Nunca incluye el contenido Base64 en mensajes de error ni logs (Regla R3).
 */
@Component
public class FirmaAutografaValidator {

    private static final String PREFIX_PNG = "data:image/png;base64,";
    private static final String PREFIX_JPEG = "data:image/jpeg;base64,";
    private static final String PREFIX_JPG = "data:image/jpg;base64,";

    private static final byte[] PNG_MAGIC = new byte[]{
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A
    };

    private final int maxChars;
    private final int maxWidth;
    private final int maxHeight;

    public FirmaAutografaValidator(
            @Value("${nexus.firma.max-chars:200000}") int maxChars,
            @Value("${nexus.firma.max-width:2000}") int maxWidth,
            @Value("${nexus.firma.max-height:1000}") int maxHeight
    ) {
        this.maxChars = maxChars;
        this.maxWidth = maxWidth;
        this.maxHeight = maxHeight;
    }

    public record ValidatedFirma(String dataUrlNormalizada, String sha256Hex) {
    }

    /**
     * Valida una Data URL de firma autógrafa y devuelve la Data URL normalizada junto con su SHA-256 hex.
     * Lanza {@link IllegalArgumentException} ante cualquier incumplimiento (HTTP 400).
     */
    public ValidatedFirma validar(String rawDataUrl) {
        if (rawDataUrl == null || rawDataUrl.isBlank()) {
            throw new IllegalArgumentException("La firma autógrafa es obligatoria.");
        }

        String trimmed = rawDataUrl.trim();
        if (trimmed.length() > maxChars) {
            throw new IllegalArgumentException(
                    "La firma autógrafa excede el tamaño máximo permitido (" + maxChars + " caracteres)."
            );
        }

        String lower = trimmed.toLowerCase(Locale.ROOT);
        String declaredMime;
        String base64Part;

        if (lower.startsWith(PREFIX_PNG)) {
            declaredMime = "image/png";
            base64Part = trimmed.substring(PREFIX_PNG.length());
        } else if (lower.startsWith(PREFIX_JPEG)) {
            declaredMime = "image/jpeg";
            base64Part = trimmed.substring(PREFIX_JPEG.length());
        } else if (lower.startsWith(PREFIX_JPG)) {
            declaredMime = "image/jpeg";
            base64Part = trimmed.substring(PREFIX_JPG.length());
        } else {
            throw new IllegalArgumentException(
                    "Formato de firma no permitido. Solo se aceptan imágenes PNG o JPEG en formato Data URL Base64."
            );
        }

        if (base64Part.isBlank()) {
            throw new IllegalArgumentException("El contenido Base64 de la firma autógrafa está vacío.");
        }

        // Eliminar saltos de línea eventuales antes de decodificar
        String cleanBase64 = base64Part.replaceAll("\\s+", "");
        byte[] decodedBytes;
        try {
            decodedBytes = Base64.getDecoder().decode(cleanBase64);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("La firma autógrafa no contiene una cadena Base64 válida.");
        }

        if (decodedBytes.length == 0) {
            throw new IllegalArgumentException("La imagen de la firma autógrafa está vacía.");
        }

        boolean esPng = hasPngMagicBytes(decodedBytes);
        boolean esJpeg = hasJpegMagicBytes(decodedBytes);

        if ("image/png".equals(declaredMime) && !esPng) {
            throw new IllegalArgumentException(
                    "El contenido binario de la firma no corresponde a una imagen PNG válida."
            );
        }
        if ("image/jpeg".equals(declaredMime) && !esJpeg) {
            throw new IllegalArgumentException(
                    "El contenido binario de la firma no corresponde a una imagen JPEG válida."
            );
        }

        BufferedImage image;
        try {
            image = ImageIO.read(new ByteArrayInputStream(decodedBytes));
        } catch (IOException e) {
            throw new IllegalArgumentException("No se pudo leer la imagen de la firma autógrafa.");
        }

        if (image == null || image.getWidth() <= 0 || image.getHeight() <= 0) {
            throw new IllegalArgumentException("El archivo enviado no es una imagen PNG/JPEG legible.");
        }

        if (image.getWidth() > maxWidth || image.getHeight() > maxHeight) {
            throw new IllegalArgumentException(
                    String.format(
                            "Las dimensiones de la firma (%dx%d px) exceden el límite permitido (%dx%d px).",
                            image.getWidth(), image.getHeight(), maxWidth, maxHeight
                    )
            );
        }

        String normalizedDataUrl = "data:" + declaredMime + ";base64," + cleanBase64;
        String sha256Hex = calcularSha256Hex(decodedBytes);

        return new ValidatedFirma(normalizedDataUrl, sha256Hex);
    }

    private boolean hasPngMagicBytes(byte[] bytes) {
        if (bytes.length < PNG_MAGIC.length) {
            return false;
        }
        for (int i = 0; i < PNG_MAGIC.length; i++) {
            if (bytes[i] != PNG_MAGIC[i]) {
                return false;
            }
        }
        return true;
    }

    private boolean hasJpegMagicBytes(byte[] bytes) {
        return bytes.length >= 3
                && bytes[0] == (byte) 0xFF
                && bytes[1] == (byte) 0xD8
                && bytes[2] == (byte) 0xFF;
    }

    private String calcularSha256Hex(byte[] bytes) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(bytes);
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Algoritmo SHA-256 no disponible en la JVM.", e);
        }
    }
}
