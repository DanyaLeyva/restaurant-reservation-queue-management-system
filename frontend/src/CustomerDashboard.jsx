import { useState } from "react";

function CustomerDashboard({ customer, activeTab }) {
  const [selectedDate, setSelectedDate] = useState("");

  // sample data for testing.
  const upcomingReservations = [
    {
      reservation_id: 101,
      date: "2026-12-07",
      time: "5:00 PM",
      party_size: 4,
      status: "Confirmed",
    },
  ];

  const reservationHistory = [
    {
      reservation_id: 95,
      date: "2026-11-28",
      time: "6:00 PM",
      party_size: 2,
      status: "Completed",
    },
    {
      reservation_id: 98,
      date: "2026-11-30",
      time: "4:00 PM",
      party_size: 4,
      status: "Cancelled",
    },
  ];

  const filteredHistory = reservationHistory.filter(
    (reservation) => !selectedDate || reservation.date === selectedDate,
  );

  return (
    <section className="customer-page">
      <div className="dashboard-header">
        <h1>Welcome, {customer.name}!</h1>
        <p>Manage your Olive & Ember reservations.</p>
      </div>

      <div className="dashboard-reservations">
        <h2>Upcoming Reservations</h2>

        {upcomingReservations.length === 0 ? (
          <p>You have no upcoming reservations.</p>
        ) : (
          upcomingReservations.map((reservation) => (
            <div className="reservation-card" key={reservation.reservation_id}>
              <p>Reservation #{reservation.reservation_id}</p>
              <p>Date: {reservation.date}</p>
              <p>Time: {reservation.time}</p>
              <p>Party Size: {reservation.party_size}</p>
              <p>Status: {reservation.status}</p>
            </div>
          ))
        )}

        {activeTab === "history" && (
          <div className="reservation-history">
            <h2>Reservation History</h2>

            <label htmlFor="history_date">Filter by Date</label>

            <input
              id="history_date"
              type="date"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
            />

            <button type="button" onClick={() => setSelectedDate("")}>
              Clear Filter
            </button>

            {filteredHistory.length === 0 ? (
              <p>No reservations found for this date.</p>
            ) : (
              filteredHistory.map((reservation) => (
                <div
                  className="reservation-card"
                  key={reservation.reservation_id}
                >
                  <p>Reservation #{reservation.reservation_id}</p>
                  <p>Date: {reservation.date}</p>
                  <p>Time: {reservation.time}</p>
                  <p>Party Size: {reservation.party_size}</p>
                  <p>Status: {reservation.status}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export default CustomerDashboard;
