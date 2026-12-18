package com.shop.repo;

import com.shop.model.InvoiceCounter;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface InvoiceCounterRepository extends JpaRepository<InvoiceCounter, String> {
    /** Locked, so two deliveries at once never get the same number. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from InvoiceCounter c where c.financialYear = ?1")
    Optional<InvoiceCounter> findLocked(String financialYear);
}
