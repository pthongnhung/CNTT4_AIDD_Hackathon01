package com.homenest.repository;

import com.homenest.model.DateChange;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DateChangeRepository extends JpaRepository<DateChange, Long> {
  List<DateChange> findByBookingIdOrderByIdAsc(Long bookingId);
}
