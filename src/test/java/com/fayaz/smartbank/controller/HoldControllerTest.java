package com.fayaz.smartbank.controller;
import com.fayaz.smartbank.service.*;
import com.fayaz.smartbank.repository.*;
import com.fayaz.smartbank.entity.*;
import com.fayaz.smartbank.exception.GlobalExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.mockito.Mockito.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.util.List;
class HoldControllerTest {
 @Test void publicCancelResponseIsGeneric() throws Exception {
  var service=mock(TransactionService.class);
  var mvc=MockMvcBuilders.standaloneSetup(new PublicHoldController(service)).build();
  var unknown=mvc.perform(post("/api/public/cancel-hold").contentType("application/json").content("{\"token\":\"unknown\"}")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
  var expired=mvc.perform(post("/api/public/cancel-hold").contentType("application/json").content("{\"token\":\"expired\"}")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
  org.junit.jupiter.api.Assertions.assertEquals(unknown,expired);
 }
 @Test void unauthorizedHoldOperationsAreNotFound() throws Exception {
  var service=mock(TransactionService.class);var customers=mock(CustomerService.class);
  var user=User.builder().id(2L).role(Role.CUSTOMER).status(UserStatus.ACTIVE).build();
  var owner=User.builder().id(1L).build();
  var tx=Transaction.builder().sourceAccount(Account.builder().customer(Customer.builder().id(1L).user(owner).build()).build()).build();
  var auth=new UsernamePasswordAuthenticationToken(user,null,List.of());
  when(customers.getCustomerByUserId(2L)).thenReturn(Customer.builder().id(2L).kycStatus(KycStatus.VERIFIED).status(CustomerStatus.ACTIVE).build());
  when(service.getByReference("REF")).thenReturn(tx);
  when(service.requestTransferOtp("REF",user)).thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND,"Transfer not found"));
  when(service.confirmTransfer("REF","123456",user)).thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND,"Transfer not found"));
  doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND,"Transfer not found")).when(service).cancelHold("REF",user);
  var mvc=MockMvcBuilders.standaloneSetup(new TransactionController(service,mock(TransactionRepository.class),customers,mock(AccountService.class),mock(TransferAuditRepository.class))).setControllerAdvice(new GlobalExceptionHandler()).build();
  mvc.perform(get("/api/transactions/reference/REF").principal(auth)).andExpect(status().isNotFound());
  mvc.perform(post("/api/transactions/reference/REF/otp").principal(auth)).andExpect(status().isNotFound());
  mvc.perform(post("/api/transactions/reference/REF/confirm").principal(auth).contentType("application/json").content("{\"otp\":\"123456\"}")).andExpect(status().isNotFound());
  mvc.perform(post("/api/transactions/reference/REF/cancel").principal(auth)).andExpect(status().isNotFound());
 }
}
