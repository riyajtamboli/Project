package com.shop.repo;

import com.shop.model.StoredPhoto;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StoredPhotoRepository extends JpaRepository<StoredPhoto, String> {
}
