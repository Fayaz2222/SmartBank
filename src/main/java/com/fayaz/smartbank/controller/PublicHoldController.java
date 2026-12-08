package com.fayaz.smartbank.controller;
import com.fayaz.smartbank.service.TransactionService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
@RestController @RequestMapping("/api/public") @RequiredArgsConstructor
public class PublicHoldController {
 private final TransactionService transfers;
 public record CancelRequest(String token) {}
 @PostMapping("/cancel-hold")
 public Map<String,String> cancel(@RequestBody(required=false) CancelRequest request) {
  transfers.cancelByToken(request==null?null:request.token());
  return Map.of("message","If the link was valid and the transfer was still held, it has been cancelled. Sign in to check your transactions.");
 }
}
