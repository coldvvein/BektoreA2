# Design notes

Parameters: n = 37, C = 11 seats, P = 2 credits per seat.

State: capacity, unitPrice (set in constructor, no setters), totalBooked,
mapping credits, mapping seats. Owner comes from OpenZeppelin Ownable.

Functions: grantCredits (onlyOwner), book, cancel, availableSeats (view).
Modifier: positiveQuantity. Library: BookingMath.cost(quantity, price).
Events: CreditsGranted, SeatsBooked, SeatsCancelled.

Prediction for the Part D trace (written before the code):

| Step                   | credits A | seats A | totalBooked | availableSeats |
|------------------------|-----------|---------|-------------|----------------|
| Owner grants 3 x P = 6 | 6         | 0       | 0           | 11             |
| A books 2 seats        | 2         | 2       | 2           | 9              |
| A cancels 1 seat       | 4         | 1       | 1           | 10             |
