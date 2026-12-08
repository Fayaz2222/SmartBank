package com.fayaz.smartbank.security;

import com.fayaz.smartbank.entity.User;
import com.fayaz.smartbank.repository.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserRepository userRepository;

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        String requestUri = request.getRequestURI();

        System.out.println(
                "JWT FILTER -> " +
                request.getMethod() +
                " " +
                requestUri
        );

        String authHeader = request.getHeader("Authorization");

        if (authHeader == null) {

            System.out.println(
                    "JWT FILTER -> No Authorization header"
            );

            filterChain.doFilter(request, response);
            return;
        }

        if (!authHeader.startsWith("Bearer ")) {

            System.out.println(
                    "JWT FILTER -> Authorization header is not Bearer"
            );

            filterChain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(7).trim();

        if (token.isEmpty()) {

            System.out.println(
                    "JWT FILTER -> Empty JWT token"
            );

            filterChain.doFilter(request, response);
            return;
        }

        try {

            String username =
                    jwtService.extractUsername(token);

            System.out.println(
                    "JWT FILTER -> Username from token: " +
                    username
            );

            if (username == null || username.isBlank()) {

                System.out.println(
                        "JWT FILTER -> Username is empty"
                );

                filterChain.doFilter(request, response);
                return;
            }

            if (SecurityContextHolder
                    .getContext()
                    .getAuthentication() != null) {

                System.out.println(
                        "JWT FILTER -> Authentication already exists"
                );

                filterChain.doFilter(request, response);
                return;
            }

            User user =
                    userRepository
                            .findByUsername(username)
                            .orElse(null);

            if (user == null || user.getStatus() != com.fayaz.smartbank.entity.UserStatus.ACTIVE) {

                System.out.println(
                        "JWT FILTER -> User not found: " +
                        username
                );

                filterChain.doFilter(request, response);
                return;
            }

            if (!jwtService.isTokenValid(token)) {

                System.out.println(
                        "JWT FILTER -> Token is invalid or expired"
                );

                filterChain.doFilter(request, response);
                return;
            }

            String role =
                    user.getRole().name();

            System.out.println(
                    "JWT FILTER -> User found: " +
                    user.getUsername()
            );

            System.out.println(
                    "JWT FILTER -> Role: " +
                    role
            );

            SimpleGrantedAuthority authority =
                    new SimpleGrantedAuthority(
                            "ROLE_" + role
                    );

            UsernamePasswordAuthenticationToken authentication =
                    new UsernamePasswordAuthenticationToken(
                            user,
                            null,
                            List.of(authority)
                    );

            SecurityContextHolder
                    .getContext()
                    .setAuthentication(authentication);

            System.out.println(
                    "JWT FILTER -> Authentication SUCCESS"
            );

        } catch (Exception e) {

            System.out.println(
                    "JWT FILTER -> ERROR: " +
                    e.getClass().getName()
            );

            System.out.println(
                    "JWT FILTER -> MESSAGE: " +
                    e.getMessage()
            );

            e.printStackTrace();
        }

        filterChain.doFilter(request, response);
    }
}