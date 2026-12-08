package com.fayaz.smartbank.service;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import static org.junit.jupiter.api.Assertions.*;
class HoldSecretsTest {
 @Test void cancellationTokenCanBeRebuiltForEmailButHashCannotBeUsedAsToken(){
  var secrets=new HoldSecrets();
  ReflectionTestUtils.setField(secrets,"key","local-test-only-key");
  String nonce=HoldSecrets.randomToken();String token=secrets.cancelToken(nonce);
  assertEquals(43,token.length());
  assertEquals(token,secrets.cancelToken(nonce));
  assertNotEquals(token,secrets.cancelToken(HoldSecrets.randomToken()));
  assertNotEquals(token,HoldSecrets.hash(token));
 }
}
