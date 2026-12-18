package com.homenest.controller;

import com.homenest.dto.BookingDetail;
import com.homenest.dto.ChangeDateRequest;
import com.homenest.dto.ChangeRoomRequest;
import com.homenest.dto.CreateBookingRequest;
import com.homenest.model.Booking;
import com.homenest.service.BookingService;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {
  private final BookingService bookingService;

  public BookingController(BookingService bookingService) {
    this.bookingService = bookingService;
  }

  @GetMapping
  public Map<String, List<Booking>> listBookings(
      @RequestParam(required = false) String status,
      @RequestParam(required = false) String date,
      @RequestParam(required = false) String minNights) {
    return Map.of("bookings", bookingService.listBookings(status, date, minNights));
  }

  @PostMapping("/{id}/check-in")
  public Map<String, Booking> checkIn(@PathVariable Long id) {
    return Map.of("booking", bookingService.checkIn(id));
  }

  @GetMapping("/{id}")
  public BookingDetail getDetail(@PathVariable Long id) {
    return bookingService.getDetail(id);
  }

  @PostMapping("/{id}/change-date")
  public BookingDetail changeDate(@PathVariable Long id, @RequestBody ChangeDateRequest request) {
    return bookingService.changeDate(id, request.newCheckInDate());
  }

  @PostMapping("/{id}/cancel")
  public Map<String, Booking> cancel(@PathVariable Long id) {
    return Map.of("booking", bookingService.cancel(id));
  }

  @PostMapping("/{id}/change-room")
  public Map<String, Booking> changeRoom(@PathVariable Long id, @RequestBody ChangeRoomRequest request) {
    return Map.of("booking", bookingService.changeRoom(id, request.newRoomId()));
  }

  @PostMapping
  public ResponseEntity<Map<String, Booking>> createBooking(@RequestBody CreateBookingRequest request) {
    Booking created = bookingService.createBooking(request);
    return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("booking", created));
  }
}
