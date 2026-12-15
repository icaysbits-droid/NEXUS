package com.nexus.backend;

import jakarta.annotation.PostConstruct;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.util.TimeZone;

@SpringBootApplication
@EnableScheduling
public class NexusBackendApplication {

	@PostConstruct
	public void init() {
		// Establecer zona horaria oficial del sistema en México Central (CDMX/Querétaro)
		TimeZone.setDefault(TimeZone.getTimeZone("America/Mexico_City"));
	}

	public static void main(String[] args) {
		SpringApplication.run(NexusBackendApplication.class, args);
	}

}
