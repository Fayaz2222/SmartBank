package com.fayaz.smartbank.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.Arrays;

/** Authenticated encryption for private document bytes in the backing database. */
@Component
public class KycDocumentCipher {
    private final SecretKeySpec key;
    private static final SecureRandom RANDOM=new SecureRandom();
    public KycDocumentCipher(@Value("${smartbank.kyc.storage-key:${smartbank.jwt.secret}}") String secret) {
        if(secret==null||secret.length()<32)throw new IllegalStateException("KYC storage secret must have at least 32 characters.");
        try {key=new SecretKeySpec(MessageDigest.getInstance("SHA-256").digest(("smartbank-kyc-v1:"+secret).getBytes(StandardCharsets.UTF_8)),"AES");}
        catch(GeneralSecurityException e){throw new IllegalStateException("Unable to initialize KYC storage.",e);}
    }
    public byte[] encrypt(byte[] bytes,Long submission,String kind){
        byte[] nonce=new byte[12];RANDOM.nextBytes(nonce);
        byte[] encrypted=crypt(Cipher.ENCRYPT_MODE,bytes,nonce,submission,kind);
        byte[] result=Arrays.copyOf(nonce,nonce.length+encrypted.length);System.arraycopy(encrypted,0,result,nonce.length,encrypted.length);return result;
    }
    public byte[] decrypt(byte[] bytes,Long submission,String kind){
        if(bytes.length<28)throw new IllegalStateException("Invalid stored document.");
        return crypt(Cipher.DECRYPT_MODE,Arrays.copyOfRange(bytes,12,bytes.length),Arrays.copyOf(bytes,12),submission,kind);
    }
    private byte[] crypt(int mode,byte[] bytes,byte[] nonce,Long submission,String kind){
        try {Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(mode,key,new GCMParameterSpec(128,nonce));cipher.updateAAD((submission+":"+kind).getBytes(StandardCharsets.UTF_8));return cipher.doFinal(bytes);}
        catch(GeneralSecurityException e){throw new IllegalStateException("Unable to process private KYC document.");}
    }
}
