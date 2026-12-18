package com.homenest.repository;

import com.homenest.model.Booking;
import com.homenest.model.BookingStatus;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface BookingRepository extends JpaRepository<Booking, Long> {
  @EntityGraph(attributePaths = "room")
  List<Booking> findAllByOrderByIdAsc();

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<Booking> findForUpdateById(Long id);

  List<Booking> findByRoomIdAndStatusIn(Long roomId, List<BookingStatus> statuses);
}
