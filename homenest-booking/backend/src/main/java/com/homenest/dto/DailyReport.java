package com.homenest.dto;

import java.time.LocalDate;

public record DailyReport(
    LocalDate date,
    int occupiedRooms,
    long totalRooms,
    long occupancyPercent,
    long roomRevenue,
    long cancellationFees) {}
