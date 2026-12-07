// frontend/src/StaffPage.jsx
// Owner: Danya

import { useEffect, useState } from "react";

async function readApiResponse(response) {
  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    throw new Error(
      `Server returned an unexpected response (HTTP ${response.status}).`,
    );
  }

  return response.json();
}

function StaffLogin({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  /*
  function handleLogin(event) {
    event.preventDefault();

    // TODO: Connect to backend staff authentication API.
    // Do not grant dashboard access until credentials are verified.
    alert("Staff login is not connected yet.");
  }*/
  //Demo purposes
  function handleLogin(event) {
    event.preventDefault();

    // TODO: Replace demo credentials with backend authentication.
    if (username === "admin" && password === "1234") {
      onLogin(username);
    } else {
      alert("Incorrect username or password.");
    }
  }

  return (
    <section className="staff-login">
      <h1>Staff Login</h1>
      <p>Log in to access the Olive & Ember staff dashboard.</p>

      <form onSubmit={handleLogin}>
        <label htmlFor="staff_username">Username</label>
        <input
          id="staff_username"
          type="text"
          placeholder="admin"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          required
        />

        <label htmlFor="staff_password">Password</label>
        <input
          id="staff_password"
          type="password"
          placeholder="Enter your password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />

        <button type="submit">Log In</button>
      </form>
    </section>
  );
}

function StaffPage({ activeTab, staffLoggedIn, staffName, onLogin }) {
  const [reservations, setReservations] = useState([]);
  const showLogin = !staffLoggedIn;

  const [reservationsLoading, setReservationsLoading] = useState(true);
  const [reservationsError, setReservationsError] = useState("");

  useEffect(() => {
    if (showLogin) return;

    let stopped = false;
    let refreshTimer;
    const controller = new AbortController();

    async function loadReservations() {
      try {
        const response = await fetch(
          "http://localhost:5000/api/staff/reservations",
          {
            signal: controller.signal,
            cache: "no-store",
          },
        );

        const result = await readApiResponse(response);

        if (!response.ok) {
          throw new Error(result.error || "Unable to load reservations.");
        }

        if (!stopped) {
          setReservations(result.reservations ?? []);
          setReservationsError("");
        }
      } catch (error) {
        if (!stopped && error.name !== "AbortError") {
          setReservationsError(
            error instanceof TypeError
              ? "Unable to connect to the reservation service."
              : error.message,
          );
        }
      } finally {
        if (!stopped) {
          setReservationsLoading(false);
          refreshTimer = setTimeout(loadReservations, 15000);
        }
      }
    }

    setReservationsLoading(true);
    loadReservations();

    return () => {
      stopped = true;
      clearTimeout(refreshTimer);
      controller.abort();
    };
  }, [showLogin]);

  const [waitlist, setWaitlist] = useState([]);
  const [waitlistLoading, setWaitlistLoading] = useState(true);
  const [waitlistError, setWaitlistError] = useState("");

  useEffect(() => {
    if (showLogin) return;

    let stopped = false;
    let refreshTimer;
    const controller = new AbortController();

    async function loadWaitlist() {
      try {
        const response = await fetch(
          "http://localhost:5000/api/staff/waitlist/",
          {
            signal: controller.signal,
            cache: "no-store",
          },
        );

        const result = await readApiResponse(response);

        if (!response.ok) {
          throw new Error(result.error || "Unable to load waitlist.");
        }

        if (!stopped) {
          setWaitlist(Array.isArray(result) ? result : (result.waitlist ?? []));
          setWaitlistError("");
        }
      } catch (error) {
        if (!stopped && error.name !== "AbortError") {
          setWaitlistError(
            error instanceof TypeError
              ? "Unable to connect to the waitlist service."
              : error.message,
          );
        }
      } finally {
        if (!stopped) {
          setWaitlistLoading(false);
          refreshTimer = setTimeout(loadWaitlist, 15000);
        }
      }
    }

    setWaitlistLoading(true);
    loadWaitlist();

    return () => {
      stopped = true;
      clearTimeout(refreshTimer);
      controller.abort();
    };
  }, [showLogin]);

  const [tables, setTables] = useState([]);
  const [tablesLoading, setTablesLoading] = useState(true);
  const [tablesError, setTablesError] = useState("");

  useEffect(() => {
    if (showLogin) return;

    let stopped = false;
    let refreshTimer;
    const controller = new AbortController();

    async function loadTables() {
      try {
        const response = await fetch("http://localhost:5000/api/tables", {
          signal: controller.signal,
          cache: "no-store",
        });

        const result = await readApiResponse(response);

        if (!response.ok) {
          throw new Error(result.error || "Unable to load tables.");
        }

        if (!stopped) {
          setTables(result.tables ?? []);
          setTablesError("");
        }
      } catch (error) {
        if (!stopped && error.name !== "AbortError") {
          setTablesError(
            error instanceof TypeError
              ? "Unable to connect to the table service."
              : error.message,
          );
        }
      } finally {
        if (!stopped) {
          setTablesLoading(false);
          refreshTimer = setTimeout(loadTables, 15000);
        }
      }
    }

    setTablesLoading(true);
    loadTables();

    return () => {
      stopped = true;
      clearTimeout(refreshTimer);
      controller.abort();
    };
  }, [showLogin]);

  async function handleTableStatus(tableId) {
    const selectedTable = tables.find((table) => table.table_id === tableId);

    if (!selectedTable) return;

    const newStatus =
      selectedTable.status === "available" ? "occupied" : "available";

    try {
      const response = await fetch(
        `http://localhost:5000/api/tables/${tableId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status: newStatus,
          }),
        },
      );

      const result = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "Unable to update table status.",
        );
      }

      setTables((currentTables) =>
        currentTables.map((table) =>
          table.table_id === tableId ? { ...table, status: newStatus } : table,
        ),
      );
    } catch (error) {
      alert(error.message);
    }
  }

  async function handleAssignTable(waitlistId, tableId) {
    const selectedTable = tables.find(
      (table) => table.table_id === Number(tableId),
    );

    if (!selectedTable || selectedTable.status !== "available") {
      alert("This table is not available.");
      return;
    }

    const customer = waitlist.find(
      (person) => person.waitlist_id === waitlistId,
    );

    if (!customer || selectedTable.capacity < Number(customer.party_size)) {
      alert("This table cannot accommodate the party.");
      return;
    }

    try {
      const response = await fetch(
        `http://localhost:5000/api/waitlist/${waitlistId}/assign-table`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            table_id: Number(tableId),
          }),
        },
      );

      const result = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "Unable to assign table.",
        );
      }

      setWaitlist((currentWaitlist) =>
        currentWaitlist.map((person) =>
          person.waitlist_id === waitlistId
            ? {
                ...person,
                table_id: selectedTable.table_id,
                status: result.status ?? person.status,
              }
            : person,
        ),
      );

      setTables((currentTables) =>
        currentTables.map((table) =>
          table.table_id === selectedTable.table_id
            ? { ...table, status: "occupied" }
            : table,
        ),
      );

      alert(result.message || "Table assigned successfully.");
    } catch (error) {
      alert(error.message);
    }
  }

  async function handleNotifyCustomer(waitlistId) {
    try {
      const response = await fetch(
        `http://localhost:5000/api/waitlist/${waitlistId}/notify`,
        {
          method: "POST",
        },
      );

      const result = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "Unable to notify customer.",
        );
      }

      setWaitlist((currentWaitlist) =>
        currentWaitlist.map((customer) =>
          customer.waitlist_id === waitlistId
            ? { ...customer, status: "notified" }
            : customer,
        ),
      );

      alert(result.message || "Customer marked as notified.");
    } catch (error) {
      alert(error.message);
    }
  }

  const totalTables = tables.length;

  const totalCapacity = tables.reduce(
    (total, table) => total + table.capacity,
    0,
  );

  const occupiedTables = tables.filter(
    (table) => table.status === "occupied",
  ).length;

  const availableSeats = tables
    .filter((table) => table.status === "available")
    .reduce((total, table) => total + table.capacity, 0);

  if (showLogin) {
    return <StaffLogin onLogin={onLogin} />;
  }

  return (
    <section className="staff-page">
      <h1>Staff Dashboard</h1>
      <h2>
        Welcome, {staffName.charAt(0).toUpperCase() + staffName.slice(1)}!
      </h2>
      {activeTab === "reservations" && (
        <div>
          <h3>View and manage upcoming customer reservations.</h3>

          {reservationsError && <p role="alert">{reservationsError}</p>}

          {reservationsLoading && <p>Loading reservations....</p>}

          {!reservationsLoading &&
            !reservationsError &&
            reservations.length === 0 && <p> No reservations available</p>}

          {/* Staff Reservation Table */}
          {!reservationsLoading && reservations.length > 0 && (
            <div className="reservation-table-container">
              <table className="reservation-table">
                {/* Reservation Table Headings */}
                <thead>
                  <tr>
                    <th>Guest Name</th>
                    <th>Reservation #</th>
                    <th>Phone Number</th>
                    <th>Party Size</th>
                    <th>Date & Time</th>
                    <th>Status</th>
                    <th>Table</th>
                  </tr>
                </thead>

                {/* Reservation Data */}
                <tbody>
                  {reservations.map((reservation) => (
                    <tr key={reservation.reservation_id}>
                      <td>{reservation.customer_name}</td>
                      <td>#{reservation.reservation_id}</td>
                      <td>{reservation.customer_phone}</td>
                      <td>{reservation.party_size}</td>
                      <td>
                        {reservation.reservation_time
                          ? new Date(
                              reservation.reservation_time,
                            ).toLocaleString()
                          : "Not specified"}
                      </td>
                      <td>{reservation.status || "Not provided"}</td>
                      <td>{reservation.table_id ?? "Not assigned"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {/* Staff Waitlist Dashboard */}
      {activeTab === "waitlist" && (
        <div>
          <h3>View customers currently waiting for a table.</h3>

          {/* Display loading and error messages */}
          {waitlistError && <p role="alert">{waitlistError}</p>}
          {waitlistLoading && <p>Loading waitlist...</p>}

          {waitlistLoading || waitlistError ? null : waitlist.length === 0 ? (
            <p>No customers currently waiting for a table.</p>
          ) : (
            <div className="reservation-table-container">
              <table className="reservation-table">
                {/* Waitlist table headings */}
                <thead>
                  <tr>
                    <th>Queue Position</th>
                    <th>Guest Name</th>
                    <th>Phone Number</th>
                    <th>Party Size</th>
                    <th>Status</th>
                    <th>Assigned Table</th>
                    <th>Action</th>
                  </tr>
                </thead>

                {/* Display customer waitlist information */}
                <tbody>
                  {waitlist.map((customer, index) => (
                    <tr key={customer.waitlist_id}>
                      <td>{index + 1}</td>
                      <td>{customer.customer_name}</td>
                      <td>{customer.customer_phone}</td>
                      <td>{customer.party_size}</td>
                      <td>{customer.status}</td>
                      <td>{customer.table_id ?? "Not assigned"}</td>

                      <td>
                        {/* Notify customer when a table is assigned */}
                        {customer.status === "waiting" &&
                          customer.table_id != null && (
                            <button
                              type="button"
                              onClick={() =>
                                handleNotifyCustomer(customer.waitlist_id)
                              }
                            >
                              Notify Customer
                            </button>
                          )}

                        {/* Manually assign an available table */}
                        {customer.status === "waiting" &&
                          customer.table_id == null && (
                            <select
                              aria-label={`Assign table to ${customer.customer_name}`}
                              value=""
                              onChange={(event) => {
                                if (event.target.value) {
                                  handleAssignTable(
                                    customer.waitlist_id,
                                    event.target.value,
                                  );
                                }
                              }}
                            >
                              <option value="" disabled>
                                Assign Table
                              </option>

                              {/* Only display suitable available tables */}
                              {tables
                                .filter(
                                  (table) =>
                                    table.status === "available" &&
                                    table.capacity >=
                                      Number(customer.party_size),
                                )
                                .map((table) => (
                                  <option
                                    key={table.table_id}
                                    value={table.table_id}
                                  >
                                    Table {table.table_id} — {table.capacity}{" "}
                                    seats
                                  </option>
                                ))}
                            </select>
                          )}

                        {/* No action for customers no longer waiting */}
                        {customer.status !== "waiting" && "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Architectural Restaurant Floor Plan */}
      {activeTab === "floor-plan" && (
        <div>
          <h3>View restaurant tables and their availability.</h3>

          {/* Display loading and connection errors */}
          {tablesError && <p role="alert">{tablesError}</p>}
          {tablesLoading && <p>Loading restaurant tables...</p>}

          {/* Restaurant capacity summary */}
          {!tablesLoading && !tablesError && (
            <div className="capacity-summary">
              <p>Total Tables: {totalTables}</p>
              <p>Total Capacity: {totalCapacity} guests</p>
              <p>Occupied Tables: {occupiedTables}</p>
              <p>Available Seats: {availableSeats}</p>
            </div>
          )}

          {tablesLoading || tablesError ? null : tables.length === 0 ? (
            <p>No table information available.</p>
          ) : (
            <>
              {/* Table availability legend */}
              <div className="floor-legend">
                <span className="legend-available">Unassigned</span>
                <span className="legend-occupied">Assigned</span>
              </div>

              {/* Architectural restaurant layout */}
              <div className="restaurant-floor">
                <div className="booth-bench"></div>
                <div className="floor-walkway">Walkway</div>
                <div className="host-stand">Host Stand</div>
                <div className="service-station">Service Station</div>
                <div className="floor-entrance">Entrance</div>

                {/* Display actual tables from the database */}
                {tables.map((table) => (
                  <div
                    className={`floor-table ${table.status} table-position-${table.table_id}`}
                    key={table.table_id}
                    tabIndex={0}
                  >
                    {/* Display chairs based on table capacity */}
                    <div className="floor-chairs">
                      {Array.from(
                        { length: Math.ceil(table.capacity / 2) },
                        (_, index) => (
                          <span className="floor-chair" key={index}></span>
                        ),
                      )}
                    </div>

                    {/* Table surface */}
                    <div className="floor-table-surface">
                      <strong>Table {table.table_id}</strong>
                      <span>
                        {table.status === "available"
                          ? "Unassigned"
                          : table.status === "occupied"
                            ? "Assigned"
                            : table.status}
                      </span>
                    </div>

                    {/* Chairs on the opposite side */}
                    <div className="floor-chairs">
                      {Array.from(
                        { length: Math.floor(table.capacity / 2) },
                        (_, index) => (
                          <span className="floor-chair" key={index}></span>
                        ),
                      )}
                    </div>

                    {/* Table information displayed on hover or focus */}
                    <div className="floor-table-details">
                      <h3>Table {table.table_id}</h3>
                      <p>Capacity: {table.capacity} guests</p>
                      <p>Status: {table.status}</p>
                      {/* Display reservation records associated with this table */}
                      {reservations
                        .filter(
                          (reservation) =>
                            Number(reservation.table_id) ===
                              Number(table.table_id) &&
                            new Date(reservation.reservation_time) >
                              new Date() &&
                            reservation.status?.toLowerCase() !== "cancelled",
                        )
                        .map((reservation) => (
                          <div
                            className="floor-guest-info"
                            key={reservation.reservation_id}
                          >
                            <hr />
                            <p>
                              <strong>Upcoming Reservation</strong>
                            </p>
                            <p>Guest: {reservation.customer_name}</p>
                            <p>Party Size: {reservation.party_size}</p>
                            <p>
                              Date & Time:{" "}
                              {new Date(
                                reservation.reservation_time,
                              ).toLocaleString()}
                            </p>
                            <p>
                              Status: {reservation.status || "Not provided"}
                            </p>
                          </div>
                        ))}

                      {/* Display active waitlist assignments */}
                      {waitlist
                        .filter(
                          (customer) =>
                            Number(customer.table_id) ===
                              Number(table.table_id) &&
                            ["waiting", "notified"].includes(customer.status),
                        )
                        .map((customer) => (
                          <div
                            className="floor-guest-info"
                            key={customer.waitlist_id}
                          >
                            <hr />
                            <p>
                              <strong>Waitlist Assignment</strong>
                            </p>
                            <p>Guest: {customer.customer_name}</p>
                            <p>Party Size: {customer.party_size}</p>
                            <p>Status: {customer.status}</p>
                          </div>
                        ))}

                      {/* Allow staff to manually update table status */}
                      <button
                        type="button"
                        onClick={() => handleTableStatus(table.table_id)}
                      >
                        {table.status === "available"
                          ? "Mark as Occupied"
                          : "Mark as Available"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

export default StaffPage;
