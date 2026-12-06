package com.fayaz.smartbank.service;
import org.springframework.stereotype.Component;
import org.springframework.beans.factory.annotation.Value;
import java.security.*;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
@Component
public class HoldSecrets {
 private static final SecureRandom RANDOM = new SecureRandom();
 @Value("${smartbank.hold.cancel-key:${smartbank.jwt.secret}}") private String key;
 public static String randomToken() { byte[] bytes=new byte[32]; RANDOM.nextBytes(bytes); return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes); }
 public static String hash(String token) {
  try { return java.util.HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8))); }
  catch (GeneralSecurityException ex) { throw new IllegalStateException(ex); }
 }
 // A random per-hold nonce and server-only key produce a 256-bit token.
 // The outbox can reconstruct the email link without persisting the raw bearer token.
 public String cancelToken(String nonce) {
  try { Mac mac=Mac.getInstance("HmacSHA256"); mac.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8),"HmacSHA256")); return Base64.getUrlEncoder().withoutPadding().encodeToString(mac.doFinal(("hold-cancel:"+nonce).getBytes(StandardCharsets.UTF_8))); }
  catch(GeneralSecurityException ex) { throw new IllegalStateException(ex); }
 }
}
