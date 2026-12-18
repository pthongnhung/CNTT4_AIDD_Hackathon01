package com.homenest.repository;

import com.homenest.model.Room;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface RoomRepository extends JpaRepository<Room, Long> {
  List<Room> findAllByOrderByIdAsc();

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<Room> findForUpdateById(Long id);
}
