package com.homenest.model;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "date_changes")
public class DateChange {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "booking_id", nullable = false)
  private Booking booking;

  @Column(name = "old_check_in_date", nullable = false)
  private LocalDate oldCheckInDate;

  @Column(name = "new_check_in_date", nullable = false)
  private LocalDate newCheckInDate;

  @Column(name = "notice_days", nullable = false)
  private int noticeDays;

  @Column(nullable = false)
  private int fee;

  @Column(name = "created_at", nullable = false)
  private LocalDate createdAt;

  protected DateChange() {}

  public DateChange(Booking booking, LocalDate newCheckInDate, int noticeDays, int fee, LocalDate createdAt) {
    this.booking = booking;
    this.oldCheckInDate = booking.getCheckInDate();
    this.newCheckInDate = newCheckInDate;
    this.noticeDays = noticeDays;
    this.fee = fee;
    this.createdAt = createdAt;
  }

  public Long getId() { return id; }
  public LocalDate getOldCheckInDate() { return oldCheckInDate; }
  public LocalDate getNewCheckInDate() { return newCheckInDate; }
  public int getNoticeDays() { return noticeDays; }
  public int getFee() { return fee; }
  public LocalDate getCreatedAt() { return createdAt; }
}
