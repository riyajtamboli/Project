package com.shop.repo;

import com.shop.model.LoginCode;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface LoginCodeRepository extends JpaRepository<LoginCode, String> {
    /** Locked, so two tries at once can't both get past the limit. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from LoginCode c where c.phone = ?1")
    Optional<LoginCode> findLocked(String phone);
}
