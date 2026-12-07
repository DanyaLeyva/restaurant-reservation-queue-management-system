import { useState, useEffect } from "react";

function CustomerDashboard({ customer, activeTab }) {
  const [selectedDate, setSelectedDate] = useState("");

  // Store reservations retrieved from the database
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Retrieve the logged-in customer's reservations
  useEffect(() => {
    const controller = new AbortController();

    async function loadReservations() {
      setLoading(true);
      setError("");

      try {
        const phone = encodeURIComponent(customer.customer_phone);

        const response = await fetch(
          `http://localhost:5000/api/reservations/lookup?customer_phone=${phone}`,
          { signal: controller.signal, cache: "no-store" },
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Unable to load reservations.");
        }

        // Format reservation records for display
        const records = result.reservations
          .filter(
            (item) =>
              item.customer_name.trim().toLowerCase() ===
              customer.customer_name.trim().toLowerCase(),
          )
          .map((item) => ({
            ...item,
            date: item.reservation_time.split("T")[0],
            time: new Date(item.reservation_time).toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            }),
            status: item.status || "Not provided",
          }));

        setReservations(records);
      } catch (error) {
        if (error.name !== "AbortError") {
          setError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadReservations();

    return () => controller.abort();
  }, [customer, activeTab]);

  // Separate upcoming reservations from reservation history
  const upcomingReservations = reservations.filter(
    (reservation) =>
      new Date(reservation.reservation_time) > new Date() &&
      reservation.status.toLowerCase() !== "cancelled",
  );

  const reservationHistory = reservations.filter(
    (reservation) =>
      new Date(reservation.reservation_time) <= new Date() ||
      reservation.status.toLowerCase() === "cancelled",
  );

  // Allow customers to cancel an upcoming reservation
  async function handleCancelReservation(reservationId) {
    const confirmed = window.confirm(
      "Are you sure you want to cancel your reservation?",
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `http://localhost:5000/api/reservations/${reservationId}/cancel`,
        { method: "PATCH" },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "Unable to cancel reservation.",
        );
      }

      // Update the reservation status in the dashboard
      setReservations((previous) =>
        previous.map((reservation) =>
          reservation.reservation_id === reservationId
            ? { ...reservation, status: "cancelled" }
            : reservation,
        ),
      );

      alert("Your reservation has been cancelled.");
    } catch (error) {
      alert(error.message);
    }
  }

  const filteredHistory = reservationHistory.filter(
    (reservation) => !selectedDate || reservation.date === selectedDate,
  );

  return (
    <section className="customer-page">
      <div className="dashboard-header">
        <h1>Welcome, {customer.customer_name}!</h1>
        <p>Manage your Olive & Ember reservations.</p>
      </div>

      <div className="dashboard-reservations">
        {/* Display loading and connection messages */}
        {loading && <p>Loading reservations...</p>}
        {error && <p>{error}</p>}
        {/* Display upcoming reservations only on the upcoming tab */}
        {activeTab === "upcoming" && (
          <>
            <h2>Upcoming Reservations</h2>

            {loading || error ? null : upcomingReservations.length === 0 ? (
              <p>You have no upcoming reservations.</p>
            ) : (
              upcomingReservations.map((reservation) => (
                <div
                  className="reservation-card"
                  key={reservation.reservation_id}
                >
                  <p>Reservation #{reservation.reservation_id}</p>
                  <p>Date: {reservation.date}</p>
                  <p>Time: {reservation.time}</p>
                  <p>Party Size: {reservation.party_size}</p>
                  <p>Status: {reservation.status}</p>
                  {/* Allow cancellation of upcoming reservations */}
                  <button
                    type="button"
                    onClick={() =>
                      handleCancelReservation(reservation.reservation_id)
                    }
                  >
                    Cancel Reservation
                  </button>
                </div>
              ))
            )}
          </>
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

            {loading || error ? null : filteredHistory.length === 0 ? (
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
