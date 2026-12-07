// frontend/src/CustomerPage.jsx
// Owner: Danya Leyva
// Customer side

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

function CustomerLogin({ onSignUp }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  function handleLogin(event) {
    event.preventDefault();

    // TODO: Connect to backend customer authentication API.
    // Do not grant access until the backend verifies credentials.

    alert("Customer login is not connected yet.");
  }
  return (
    <section className="customer-login">
      <h1>Customer Login</h1>
      <p> Log in to manage your Olive & Ember Reservations</p>

      <form onSubmit={handleLogin}>
        <label htmlFor="login_name">Full Name</label>
        <input
          id="login_name"
          type="text"
          placeholder="Jane Doe"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
        <label htmlFor="login_phone">Phone Number</label>
        <input
          id="login_phone"
          type="tel"
          inputMode="numeric"
          maxLength={14}
          pattern="\([0-9]{3}\) [0-9]{3}-[0-9]{4}"
          title="Enter a 10-digit phone number"
          placeholder="(123) 456-6789"
          value={phone}
          onChange={(event) => {
            setPhone(formatPhoneNumber(event.target.value));
          }}
          required
        />

        <button type="submit"> Log In</button>
      </form>
      <p>Don't have an account? Create one here.</p>
      <button type="button" onClick={onSignUp}>
        Sign Up
      </button>
    </section>
  );
}
function CustomerRegister({ onLogin }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  async function handleRegister(event) {
    event.preventDefault();

    try {
      const response = await fetch("http://localhost:5000/api/customers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone,
        }),
      });

      const result = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(
          result.message || result.Message || "Registration failed.",
        );
      }

      alert(result.message);
      setName("");
      setPhone("");
      onLogin();
    } catch (error) {
      alert(error.message);
    }
  }

  return (
    <section className="customer-register">
      <h1> Create an Account</h1>
      <p>Register to manage Olive & Ember reservation</p>

      <form onSubmit={handleRegister}>
        <label htmlFor="register_name">Name</label>
        <input
          id="register_name"
          maxLength={50}
          type="text"
          placeholder="Jane Doe"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />

        <label htmlFor="register_phone">Phone</label>
        <input
          id="register_phone"
          type="tel"
          inputMode="numeric"
          maxLength={14}
          pattern="\([0-9]{3}\) [0-9]{3}-[0-9]{4}"
          placeholder="(123) 456-7890"
          value={phone}
          onChange={(event) => {
            setPhone(formatPhoneNumber(event.target.value));
          }}
          required
        />

        <button type="submit">Create Account</button>
      </form>
      <p>Already have an account?</p>
      <button type="button" onClick={onLogin}>
        Back to Login
      </button>
    </section>
  );
}

function formatPhoneNumber(value) {
  const digits = value.replace(/\D/g, "").slice(0, 10);

  if (digits.length > 6) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }

  if (digits.length > 3) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  }
  return digits;
}

function CustomerPage({ customer = null, dashboardTab = null }) {
  // Prefill reservation information for logged-in customers
  const [reservation, setReservation] = useState({
    customer_name: customer?.customer_name || "",
    customer_phone: formatPhoneNumber(customer?.customer_phone || ""),
    party_size: "",
    reservation_time: "",
  });
  // Use dashboard navigation when the customer is logged in
  const [guestTab, setActiveTab] = useState("reservation");
  const activeTab = customer ? dashboardTab : guestTab;

  // Prefill waitlist information for logged-in customers
  const [waitlist, setWaitlist] = useState({
    customer_name: customer?.customer_name || "",
    customer_phone: formatPhoneNumber(customer?.customer_phone || ""),
    party_size: "",
  });

  const [searchPhone, setSearchPhone] = useState("");
  const [myReservations, setMyReservations] = useState([]);
  const [lookupMessage, setLookupMessage] = useState("");
  const [myWaitlistEntry, setMyWaitlistEntry] = useState(null);

  const waitlistId = myWaitlistEntry?.waitlist_id;
  const waitlistStatus = myWaitlistEntry?.status;

  const [tableReady, setTableReady] = useState(false);

  useEffect(() => {
    if (!waitlistId || waitlistStatus !== "waiting") return;

    let stopped = false;
    let timer;

    async function checkTableStatus() {
      try {
        const response = await fetch(
          `http://localhost:5000/api/waitlist/${waitlistId}/status`,
          { cache: "no-store" },
        );

        if (!response.ok) {
          throw new Error("Unable to check waitlist status");
        }

        const data = await response.json();

        if (stopped) return;

        if (data.status === "notified") {
          setMyWaitlistEntry((previous) =>
            previous?.waitlist_id === waitlistId
              ? { ...previous, status: "notified" }
              : previous,
          );
          setTableReady(true);
          return;
        }

        if (data.status === "cancelled" || data.status === "seated") {
          setMyWaitlistEntry((previous) =>
            previous?.waitlist_id === waitlistId
              ? { ...previous, status: data.status }
              : previous,
          );
          return;
        }

        timer = setTimeout(checkTableStatus, 5000);
      } catch (error) {
        if (stopped) return;

        console.error("Waitlist notification check failed:", error);

        timer = setTimeout(checkTableStatus, 5000);
      }
    }

    checkTableStatus();

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [waitlistId, waitlistStatus]);

  function handleChange(event) {
    const { name, value } = event.target;

    setReservation({
      ...reservation,
      [name]: name === "party_size" ? value.replace(/^0+/, "") : value,
    });
  }
  // TODO (Danya): Create the reservation form
  // POST /api/reservations
  async function handleSubmit(event) {
    event.preventDefault();

    if (new Date(reservation.reservation_time) <= new Date()) {
      alert("Please select a future date and time.");
      return;
    }

    const partySize = Number(reservation.party_size);
    if (!Number.isInteger(partySize) || partySize < 1 || partySize > 8) {
      alert("Party size must be between 1 and 8.");
      return;
    }

    try {
      const response = await fetch("http://localhost:5000/api/reservations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customer_name: reservation.customer_name.trim(),
          customer_phone: reservation.customer_phone,
          party_size: Number(reservation.party_size),
          reservation_time: reservation.reservation_time,
        }),
      });

      const result = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "Unable to make reservation.",
        );
      }

      alert(
        `Your reservation is confirmed!\nReservation number: ${result.reservation_id}`,
      );
    } catch (error) {
      alert(error.message);
    }
  }

  function handleWaitlistChange(event) {
    const { name, value } = event.target;

    setWaitlist({
      ...waitlist,
      [name]: name === "party_size" ? value.replace(/^0+/, "") : value,
    });
  }

  async function handleWaitlistSubmit(event) {
    event.preventDefault();

    try {
      const response = await fetch("http://localhost:5000/api/waitlist", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customer_name: waitlist.customer_name.trim(),
          customer_phone: waitlist.customer_phone,
          party_size: Number(waitlist.party_size),
        }),
      });

      const result = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "Unable to join waitlist.",
        );
      }

      setMyWaitlistEntry({
        ...waitlist,
        waitlist_id: result.waitlist_id,
        status: "waiting",
      });

      alert("You have successfully joined the waitlist.");
    } catch (error) {
      alert(error.message);
    }
  }

  async function handleCancelWaitlist(waitlistId) {
    const confirmed = window.confirm(
      "Are you sure you want to leave the waitlist?",
    );

    if (!confirmed) {
      return;
    }

    try {
      const response = await fetch(
        `http://localhost:5000/api/waitlist/${waitlistId}/cancel`,
        {
          method: "PATCH",
        },
      );

      const result = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "Unable to cancel waitlist entry.",
        );
      }

      setMyWaitlistEntry((previous) =>
        previous && previous.waitlist_id === waitlistId
          ? { ...previous, status: "cancelled" }
          : previous,
      );

      alert("You have been removed from the waitlist.");
    } catch (error) {
      alert(error.message);
    }
  }

  async function handleReservationSearch(event) {
    event.preventDefault();

    const phone = searchPhone.replace(/[()\s-]/g, "");

    setMyReservations([]);

    if (!/^[0-9]{10}$/.test(phone)) {
      setLookupMessage("Enter a valid 10-digit phone number.");
      return;
    }

    setLookupMessage("Searching for reservations...");

    try {
      const response = await fetch(
        `http://localhost:5000/api/reservations/lookup?customer_phone=${encodeURIComponent(phone)}`,
      );

      const result = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(result.error || "Unable to look up reservations.");
      }

      setMyReservations(result.reservations ?? []);
      setLookupMessage(result.message);
    } catch (error) {
      setLookupMessage(error.message);
    }
  }
  async function handleCancelReservation(reservationId) {
    const confirmed = window.confirm(
      "Are you sure you want to cancel your reservation?",
    );

    if (!confirmed) {
      return;
    }

    try {
      const response = await fetch(
        `http://localhost:5000/api/reservations/${reservationId}/cancel`,
        {
          method: "PATCH",
        },
      );

      const result = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "Unable to cancel reservation.",
        );
      }

      setMyReservations((previous) =>
        previous.map((item) =>
          item.reservation_id === reservationId
            ? { ...item, status: "cancelled" }
            : item,
        ),
      );

      alert("Your reservation has been cancelled.");
    } catch (error) {
      alert(error.message);
    }
  }

  // TODO (Danya): Display the customer's reservations
  // GET /api/reservations?customer_phone=...
  return (
    <section className="customer-page">
      {/* Customer Navigation Tabs */}
      {!customer && (
        <div className="customer-tabs">
          <button
            type="button"
            className={activeTab === "reservation" ? "active" : ""}
            onClick={() => setActiveTab("reservation")}
          >
            Make a Reservation
          </button>

          <button
            type="button"
            className={activeTab === "waitlist" ? "active" : ""}
            onClick={() => setActiveTab("waitlist")}
          >
            Join Waitlist
          </button>

          <button
            type="button"
            className={activeTab === "my-reservations" ? "active" : ""}
            onClick={() => setActiveTab("my-reservations")}
          >
            My Reservations
          </button>
        </div>
      )}

      {activeTab === "reservation" && (
        <div>
          <h4>Fill out the information below to request a table.</h4>
          <h4>
            Reservations for parties of 1–8 guests are automatically confirmed
            based on table availability. If no suitable table is available, you
            may select another time or join the waitlist..{" "}
          </h4>

          <form onSubmit={handleSubmit}>
            <label htmlFor="customer_name">Full Name</label>
            <input
              id="customer_name"
              type="text"
              name="customer_name"
              placeholder="Jane Doe"
              value={reservation.customer_name}
              readOnly={Boolean(customer)}
              onChange={handleChange}
              required
            />

            <label htmlFor="customer_phone">Phone Number</label>
            <input
              id="customer_phone"
              type="tel"
              name="customer_phone"
              inputMode="numeric"
              maxLength={14}
              pattern="\([0-9]{3}\) [0-9]{3}-[0-9]{4}"
              title="Enter a 10-digit phone number"
              placeholder="(123) 456-6789"
              value={reservation.customer_phone}
              readOnly={Boolean(customer)}
              onChange={(event) => {
                setReservation({
                  ...reservation,
                  customer_phone: formatPhoneNumber(event.target.value),
                });
              }}
              required
            />

            <label htmlFor="party_size">Party Size</label>
            <input
              id="party_size"
              type="text"
              inputMode="numeric"
              name="party_size"
              placeholder="0"
              value={reservation.party_size}
              onChange={(event) => {
                const value = event.target.value;

                if (value === "" || /^[1-8]$/.test(value)) {
                  setReservation({
                    ...reservation,
                    party_size: value,
                  });
                }
              }}
              pattern="[1-8]"
              title="Reservation are limited to 1-8 guests"
              required
            />

            <label htmlFor="reservation_time">Date & Time</label>
            <input
              id="reservation_time"
              type="datetime-local"
              name="reservation_time"
              step={60}
              value={reservation.reservation_time}
              onChange={handleChange}
              required
            />

            <button type="submit"> Request Reservation</button>
          </form>
        </div>
      )}
      {activeTab === "waitlist" && (
        <div>
          <h4>Enter your information to join our waitlist.</h4>

          <form onSubmit={handleWaitlistSubmit}>
            <label htmlFor="waitlist_name">Full Name</label>
            <input
              id="waitlist_name"
              type="text"
              name="customer_name"
              placeholder="Jhon Doe"
              value={waitlist.customer_name}
              readOnly={Boolean(customer)}
              onChange={handleWaitlistChange}
              required
            />

            <label htmlFor="waitlist_phone">Phone Number</label>
            <input
              id="waitlist_phone"
              type="tel"
              name="customer_phone"
              inputMode="numeric"
              maxLength={14}
              pattern="\([0-9]{3}\) [0-9]{3}-[0-9]{4}"
              title="Enter a 10-digit phone number"
              placeholder="(123) 456-6789"
              value={waitlist.customer_phone}
              readOnly={Boolean(customer)}
              onChange={(event) => {
                setWaitlist({
                  ...waitlist,
                  customer_phone: formatPhoneNumber(event.target.value),
                });
              }}
              required
            />

            <label htmlFor="waitlist_party_size">Party Size</label>
            <input
              id="waitlist_party_size"
              type="text"
              inputMode="numeric"
              name="party_size"
              placeholder="0"
              value={waitlist.party_size}
              onChange={(event) => {
                const value = event.target.value;

                if (value === "" || /^[1-8]$/.test(value)) {
                  setWaitlist({
                    ...waitlist,
                    party_size: value,
                  });
                }
              }}
              pattern="[1-8]"
              title="Maximum 8 guest per party"
              required
            />

            <button type="submit">Join Waitlist</button>
          </form>
          {myWaitlistEntry && (
            <div className="waitlist-entry">
              <h3>Your Waitlist Entry</h3>
              <p>Name: {myWaitlistEntry.customer_name}</p>
              <p>Party Size: {myWaitlistEntry.party_size}</p>
              <p>Status: {myWaitlistEntry.status}</p>
              {myWaitlistEntry.status === "notified" && (
                <p className="waitlist-notification" role="status">
                  Your table is ready! Please proceed to the host stand.
                </p>
              )}

              <button
                type="button"
                onClick={() =>
                  handleCancelWaitlist(myWaitlistEntry.waitlist_id)
                }
                disabled={myWaitlistEntry.status !== "waiting"}
              >
                Leave Waitlist
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab === "my-reservations" && (
        <div>
          <h4>Enter your phone number to find your reservations</h4>
          <form onSubmit={handleReservationSearch}>
            <label htmlFor="search_phone"> Phone Number</label>
            <input
              id="search_phone"
              type="tel"
              inputMode="numeric"
              maxLength={14}
              pattern="\([0-9]{3}\) [0-9]{3}-[0-9]{4}"
              title="Enter a 10-digit phone number"
              placeholder="(123) 456-6789"
              value={searchPhone}
              onChange={(event) =>
                setSearchPhone(formatPhoneNumber(event.target.value))
              }
              required
            />

            <button type="submit">Find Reservations</button>
          </form>

          {lookupMessage && <p role="status">{lookupMessage}</p>}
          {myReservations.map((item) => (
            <div key={item.reservation_id}>
              <h3>Reservation #{item.reservation_id}</h3>
              <p>Name: {item.customer_name}</p>
              <p>Party Size: {item.party_size}</p>
              <p>Date & Time: {item.reservation_time}</p>
              <p>Status: {item.status}</p>
              <button
                type="button"
                onClick={() => handleCancelReservation(item.reservation_id)}
                disabled={item.status === "cancelled"}
              >
                cancel Reservation
              </button>
            </div>
          ))}
        </div>
      )}

      {activeTab === "login" && (
        <CustomerLogin onSignUp={() => setActiveTab("register")} />
      )}
      {activeTab === "register" && (
        <CustomerRegister onLogin={() => setActiveTab("login")} />
      )}

      {/* Notifcation pop up - Alejandro */}
      {tableReady && (
        <div className="table-ready-overlay">
          <div
            className="table-ready-popup"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="table-ready-title"
            aria-describedby="table-ready-description"
          >
            <h2 id="table-ready-title">Your table is ready!</h2>
            <p id="table-ready-description">
              Please come to the host stand. We're ready to seat you!
            </p>
            <button type="button" onClick={() => setTableReady(false)}>
              OK
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export default CustomerPage;
