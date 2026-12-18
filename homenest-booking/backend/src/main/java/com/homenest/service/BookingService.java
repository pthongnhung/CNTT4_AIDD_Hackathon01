package com.homenest.service;

import com.homenest.dto.BookingDetail;
import com.homenest.dto.CreateBookingRequest;
import com.homenest.dto.DailyReport;
import com.homenest.exception.ApiException;
import com.homenest.model.Booking;
import com.homenest.model.BookingStatus;
import com.homenest.model.DateChange;
import com.homenest.model.Room;
import com.homenest.repository.BookingRepository;
import com.homenest.repository.DateChangeRepository;
import com.homenest.repository.RoomRepository;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BookingService {
  public static final int MAX_NIGHTS = 14;
  private static final int MAX_DATE_CHANGES = 2;
  private static final int FREE_NOTICE_DAYS = 7;
  private static final int REDUCED_NOTICE_DAYS = 3;
  private static final List<BookingStatus> ACTIVE_STATUSES = List.of(BookingStatus.BOOKED, BookingStatus.CHECKED_IN);

  private final BookingRepository bookingRepository;
  private final RoomRepository roomRepository;
  private final DateChangeRepository dateChangeRepository;
  private final LocalDate today;

  public BookingService(
      BookingRepository bookingRepository,
      RoomRepository roomRepository,
      DateChangeRepository dateChangeRepository,
      @Value("${homenest.today}") String configuredToday) {
    this.bookingRepository = bookingRepository;
    this.roomRepository = roomRepository;
    this.dateChangeRepository = dateChangeRepository;
    this.today = LocalDate.parse(configuredToday);
  }

  public LocalDate getToday() {
    return today;
  }

  public LocalDate parseStrictDate(String rawDate, String fieldName) {
    if (rawDate == null || !rawDate.matches("\\d{4}-\\d{2}-\\d{2}") || rawDate.startsWith("0000")) {
      throw new ApiException(HttpStatus.BAD_REQUEST, fieldName + " phải có định dạng YYYY-MM-DD.");
    }
    try {
      return LocalDate.parse(rawDate);
    } catch (DateTimeParseException ex) {
      throw new ApiException(HttpStatus.BAD_REQUEST, fieldName + " không phải ngày hợp lệ.");
    }
  }

  /** Two stays may share a check-out/check-in boundary but never a night. */
  public static boolean staysOverlap(LocalDate checkInA, LocalDate checkOutA, LocalDate checkInB, LocalDate checkOutB) {
    return checkInA.isBefore(checkOutB) && checkInB.isBefore(checkOutA);
  }

  public List<Room> listRooms() {
    return roomRepository.findAllByOrderByIdAsc();
  }

  public List<Booking> listBookings(String statusFilter, String dateFilter, String minNightsFilter) {
    BookingStatus status = parseStatus(statusFilter);
    LocalDate date = dateFilter == null || dateFilter.isEmpty() ? null : parseStrictDate(dateFilter, "Ngày lưu trú");
    long minNights = parseMinNights(minNightsFilter);
    return bookingRepository.findAllByOrderByIdAsc().stream()
        .filter(b -> status == null || b.getStatus() == status)
        .filter(b -> date == null || b.coversNight(date))
        .filter(b -> b.nights() >= minNights)
        .toList();
  }

  private BookingStatus parseStatus(String raw) {
    if (raw == null || raw.isEmpty()) {
      return null;
    }
    try {
      return BookingStatus.valueOf(raw);
    } catch (IllegalArgumentException ex) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Trạng thái đơn không hợp lệ.");
    }
  }

  private long parseMinNights(String raw) {
    if (raw == null) {
      return 0;
    }
    if (!raw.matches("0*[1-9][0-9]*")) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Số đêm tối thiểu phải là số nguyên dương.");
    }
    try {
      return Long.parseLong(raw);
    } catch (NumberFormatException ex) {
      // A valid integer larger than Long.MAX_VALUE exceeds any possible stay.
      return Long.MAX_VALUE;
    }
  }

  private Booking lockBooked(Long id) {
    Booking booking = bookingRepository.findForUpdateById(id)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy đơn đặt phòng."));
    if (booking.getStatus() != BookingStatus.BOOKED) {
      throw new ApiException(HttpStatus.CONFLICT, "Chỉ áp dụng cho đơn ở trạng thái Đã đặt.");
    }
    return booking;
  }

  @Transactional
  public Booking checkIn(Long id) {
    Booking booking = lockBooked(id);
    if (!booking.coversNight(today)) {
      throw new ApiException(HttpStatus.CONFLICT, "Chỉ nhận phòng từ ngày bắt đầu đến trước ngày trả phòng.");
    }
    booking.setStatus(BookingStatus.CHECKED_IN);
    return booking;
  }

  @Transactional(readOnly = true)
  public BookingDetail getDetail(Long id) {
    Booking booking = bookingRepository.findById(id)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy đơn đặt phòng."));
    return new BookingDetail(booking, dateChangeRepository.findByBookingIdOrderByIdAsc(id), null);
  }

  private Booking lockUpcoming(Long id) {
    Booking booking = lockBooked(id);
    if (booking.getCheckInDate().isBefore(today)) {
      throw new ApiException(HttpStatus.CONFLICT, "Đã qua ngày nhận phòng của đơn.");
    }
    return booking;
  }

  private int noticeDays(Booking booking) {
    return Math.toIntExact(ChronoUnit.DAYS.between(today, booking.getCheckInDate()));
  }

  private int dateChangeFee(int roomCharge, int noticeDays) {
    int percent = noticeDays >= FREE_NOTICE_DAYS ? 0 : noticeDays >= REDUCED_NOTICE_DAYS ? 10 : 25;
    // Adding half a đồng before integer division rounds ties up without floating point.
    return (int) (((long) roomCharge * percent + 50) / 100);
  }

  @Transactional(isolation = Isolation.READ_COMMITTED)
  public BookingDetail changeDate(Long id, String rawDate) {
    Booking booking = lockUpcoming(id);
    LocalDate newCheckIn = parseStrictDate(rawDate, "Ngày nhận phòng mới");
    if (newCheckIn.isBefore(today) || newCheckIn.equals(booking.getCheckInDate())) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Chọn ngày từ hôm nay và khác ngày nhận phòng hiện tại.");
    }
    if (booking.getChangeCount() >= MAX_DATE_CHANGES) {
      throw new ApiException(HttpStatus.CONFLICT, "Đơn đã đổi ngày đủ hai lần.");
    }
    LocalDate newCheckOut = newCheckIn.plusDays(booking.nights());
    if (newCheckOut.getYear() > 9999) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Ngày trả phòng mới vượt phạm vi cho phép.");
    }
    Room room = lockRoom(booking.getRoom().getId());
    requireAvailable(room.getId(), newCheckIn, newCheckOut, id);

    int notice = noticeDays(booking);
    int fee = dateChangeFee(booking.getRoomCharge(), notice);
    dateChangeRepository.save(new DateChange(booking, newCheckIn, notice, fee, today));
    booking.setCheckInDate(newCheckIn);
    booking.setCheckOutDate(newCheckOut);
    booking.setChangeCount(booking.getChangeCount() + 1);
    booking.setChangeFee(booking.getChangeFee() + fee);
    return new BookingDetail(booking, dateChangeRepository.findByBookingIdOrderByIdAsc(id), fee);
  }

  @Transactional
  public Booking cancel(Long id) {
    Booking booking = lockUpcoming(id);
    int notice = noticeDays(booking);
    int penaltyNights = notice >= FREE_NOTICE_DAYS ? 0 : notice >= REDUCED_NOTICE_DAYS ? 1 : 2;
    int fee = (int) Math.min(booking.nights(), penaltyNights) * booking.getNightlyRate();
    booking.setCancelFee(fee);
    booking.setRefundAmount(booking.getRoomCharge() - fee);
    booking.setCancelledDate(today);
    booking.setStatus(BookingStatus.CANCELLED);
    return booking;
  }

  @Transactional(isolation = Isolation.READ_COMMITTED)
  public Booking changeRoom(Long id, Long newRoomId) {
    Booking booking = lockUpcoming(id);
    Room destination = lockRoom(newRoomId);
    if (booking.getRoom().getId().equals(newRoomId)) {
      throw new ApiException(HttpStatus.CONFLICT, "Vui lòng chọn phòng khác phòng hiện tại.");
    }
    if (booking.getRoom().getRoomType() != destination.getRoomType()) {
      throw new ApiException(HttpStatus.CONFLICT, "Chỉ được chuyển sang phòng cùng hạng.");
    }
    requireAvailable(newRoomId, booking.getCheckInDate(), booking.getCheckOutDate(), id);
    booking.setRoom(destination);
    return booking;
  }

  @Transactional(readOnly = true)
  public DailyReport dailyReport(String rawDate) {
    LocalDate date = parseStrictDate(rawDate, "Ngày báo cáo");
    long totalRooms = roomRepository.count();
    Set<Long> occupied = new HashSet<>();
    long roomRevenue = 0;
    long cancellationFees = 0;
    for (Booking booking : bookingRepository.findAllByOrderByIdAsc()) {
      if (booking.getStatus() == BookingStatus.CANCELLED) {
        if (date.equals(booking.getCancelledDate())) {
          cancellationFees += booking.getCancelFee();
        }
      } else if (booking.coversNight(date)) {
        occupied.add(booking.getRoom().getId());
        roomRevenue += booking.getNightlyRate();
      }
    }
    long occupancy = totalRooms == 0 ? 0 : Math.round(100.0 * occupied.size() / totalRooms);
    return new DailyReport(date, occupied.size(), totalRooms, occupancy, roomRevenue, cancellationFees);
  }

  // Writers lock the destination room before checking availability, even when it has no bookings.
  private Room lockRoom(Long roomId) {
    if (roomId == null) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng chọn phòng.");
    }
    return roomRepository.findForUpdateById(roomId)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy phòng."));
  }

  private void requireAvailable(Long roomId, LocalDate checkIn, LocalDate checkOut, Long excludedId) {
    boolean conflict = bookingRepository.findByRoomIdAndStatusIn(roomId, ACTIVE_STATUSES).stream()
        .filter(other -> !other.getId().equals(excludedId))
        .anyMatch(other -> staysOverlap(checkIn, checkOut, other.getCheckInDate(), other.getCheckOutDate()));
    if (conflict) {
      throw new ApiException(HttpStatus.CONFLICT, "Phòng đã có khách đặt trong khoảng ngày này.");
    }
  }

  @Transactional(isolation = Isolation.READ_COMMITTED)
  public Booking createBooking(CreateBookingRequest request) {
    if (request == null || request.getGuestName() == null || request.getGuestName().isBlank()
        || request.getGuestName().strip().length() > 100) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Tên khách phải có từ 1 đến 100 ký tự.");
    }
    Room room = lockRoom(request.getRoomId());
    LocalDate checkInDate = parseStrictDate(request.getCheckInDate(), "Ngày nhận phòng");
    LocalDate checkOutDate = parseStrictDate(request.getCheckOutDate(), "Ngày trả phòng");
    if (checkInDate.isBefore(today)) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Ngày nhận phòng không được trước hôm nay.");
    }
    long nights = ChronoUnit.DAYS.between(checkInDate, checkOutDate);
    if (nights < 1 || nights > MAX_NIGHTS) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Mỗi đơn cần đặt từ 1 đến 14 đêm.");
    }
    requireAvailable(room.getId(), checkInDate, checkOutDate, null);
    long charge = nights * room.getNightlyRate();
    if (charge > Integer.MAX_VALUE) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Tiền phòng vượt giới hạn lưu trữ.");
    }

    Booking booking = new Booking();
    booking.setRoom(room);
    booking.setGuestName(request.getGuestName().strip());
    booking.setCheckInDate(checkInDate);
    booking.setCheckOutDate(checkOutDate);
    booking.setNightlyRate(room.getNightlyRate());
    booking.setRoomCharge((int) charge);
    booking.setStatus(BookingStatus.BOOKED);
    return bookingRepository.save(booking);
  }
}
