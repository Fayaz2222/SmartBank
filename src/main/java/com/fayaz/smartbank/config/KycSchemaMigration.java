package com.fayaz.smartbank.config;

import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import javax.sql.DataSource;

/** Hibernate update does not reliably relax existing NOT NULL columns or extend native MySQL enums. */
@Configuration
public class KycSchemaMigration {
    @Bean @Order(0)
    ApplicationRunner migrateKycColumns(DataSource dataSource, JdbcTemplate jdbc) {
        return args -> {
            try(var connection=dataSource.getConnection()) {
                if(!connection.getMetaData().getDatabaseProductName().toLowerCase(java.util.Locale.ROOT).contains("mysql"))return;
            }
            for(String[] column:new String[][]{{"full_name","VARCHAR(100)"},{"phone","VARCHAR(15)"},{"date_of_birth","DATE"}}) {
                String nullable=jdbc.queryForObject("SELECT IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='customers' AND COLUMN_NAME=?",String.class,column[0]);
                if("NO".equals(nullable))jdbc.execute("ALTER TABLE customers MODIFY COLUMN "+column[0]+" "+column[1]+" NULL");
            }
            extendEnum(jdbc,"status","PENDING_KYC","ENUM('ACTIVE','BLOCKED','CLOSED','PENDING_KYC')");
            extendEnum(jdbc,"kyc_status","SUBMITTED","ENUM('PENDING','VERIFIED','REJECTED','SUBMITTED')");
            // Preserve existing accounts and balances. Only unverified active customers must finish KYC.
            jdbc.update("UPDATE customers SET status='PENDING_KYC' WHERE status='ACTIVE' AND kyc_status<>'VERIFIED'");
        };
    }
    private void extendEnum(JdbcTemplate jdbc,String column,String value,String type) {
        String actual=jdbc.queryForObject("SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='customers' AND COLUMN_NAME=?",String.class,column);
        if(actual!=null&&actual.startsWith("enum(")&&!actual.contains("'"+value+"'"))jdbc.execute("ALTER TABLE customers MODIFY COLUMN "+column+" "+type+" NOT NULL");
    }
}
