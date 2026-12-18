package com.shop.repo;

import com.shop.model.StoredSecret;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StoredSecretRepository extends JpaRepository<StoredSecret, String> {
}
