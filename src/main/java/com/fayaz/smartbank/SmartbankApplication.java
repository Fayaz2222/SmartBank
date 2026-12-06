package com.fayaz.smartbank;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@org.springframework.scheduling.annotation.EnableScheduling
public class SmartbankApplication {

	public static void main(String[] args) {
		SpringApplication.run(SmartbankApplication.class, args);
	}

}
