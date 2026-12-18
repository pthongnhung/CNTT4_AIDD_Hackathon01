package com.homenest.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.homenest.model.Booking;
import com.homenest.model.DateChange;
import java.util.List;

public record BookingDetail(
    Booking booking,
    List<DateChange> history,
    @JsonInclude(JsonInclude.Include.NON_NULL) Integer fee) {}
