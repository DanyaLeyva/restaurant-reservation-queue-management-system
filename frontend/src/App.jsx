// Owner: Danya
// Main application integration

// TODO (Danya): Replace the Vite starter page with the main application page
// TODO (Danya): Connect CustomerPage.jsx and StaffPage.jsx
// TODO (Danya): Add a way to choose between Customer and Staff views
import { useState } from "react";
import "./App.css";
import CustomerPage from "./CustomerPage";
import CustomerLoginPage from "./CustomerLoginPage";
import CustomerDashboard from "./CustomerDashboard";
import StaffPage from "./StaffPage";

function App() {
  const [page, setPage] = useState("home");

  const [customer, setCustomer] = useState(null);
  const [staffLoggedIn, setStaffLoggedIn] = useState(false);
  const [staffName, setStaffName] = useState("");
  const [dashboardTab, setDashboardTab] = useState("upcoming");

  return (
    <div className="app">
      <header className="navbar">
        <h2> Olive & Ember </h2>

        <nav>
          {customer ? (
            <>
              {/* Customer Dashboard Navigation */}
              <button
                className={dashboardTab === "upcoming" ? "active" : ""}
                onClick={() => setDashboardTab("upcoming")}
              >
                Upcoming Reservations
              </button>
              <button
                className={dashboardTab === "reservation" ? "active" : ""}
                onClick={() => setDashboardTab("reservation")}
              >
                Make a Reservation
              </button>

              <button
                className={dashboardTab === "waitlist" ? "active" : ""}
                onClick={() => setDashboardTab("waitlist")}
              >
                Join Waitlist
              </button>

              <button
                className={dashboardTab === "history" ? "active" : ""}
                onClick={() => setDashboardTab("history")}
              >
                View History
              </button>

              <button
                onClick={() => {
                  setCustomer(null);
                  setDashboardTab("upcoming");
                  setPage("home");
                }}
              >
                Log Out
              </button>
            </>
          ) : staffLoggedIn ? (
            <>
              {/* Staff Dashboard Navigation */}
              <button
                className={dashboardTab === "reservations" ? "active" : ""}
                onClick={() => setDashboardTab("reservations")}
              >
                Reservations
              </button>

              <button
                className={dashboardTab === "waitlist" ? "active" : ""}
                onClick={() => setDashboardTab("waitlist")}
              >
                Waitlist
              </button>

              <button
                className={dashboardTab === "floor-plan" ? "active" : ""}
                onClick={() => setDashboardTab("floor-plan")}
              >
                Floor Plan
              </button>
              <button
                onClick={() => {
                  setStaffLoggedIn(false);
                  setDashboardTab("upcoming");
                  setPage("home");
                }}
              >
                Log Out
              </button>
            </>
          ) : (
            <>
              {/* Public Navigation */}
              <button
                className={page === "home" ? "active" : ""}
                onClick={() => setPage("home")}
              >
                Home
              </button>

              <button
                className={page === "customer" ? "active" : ""}
                onClick={() => setPage("customer")}
              >
                Customer
              </button>

              <button
                className={page === "customer-login" ? "active" : ""}
                onClick={() => setPage("customer-login")}
              >
                Customer Login
              </button>

              <button
                className={page === "staff" ? "active" : ""}
                onClick={() => setPage("staff")}
              >
                Staff
              </button>
            </>
          )}
        </nav>
      </header>

      <main>
        {page == "home" && (
          <section className="home">
            <h1>Welcome to Olive & Ember</h1>
            <p>Good food. Great company. A table waiting for you.</p>

            <div className="home-buttons">
              <button onClick={() => setPage("customer")}>
                Make a Reservation
              </button>

              <button onClick={() => setPage("customer")}>Join Waitlist</button>
            </div>
          </section>
        )}
        {page === "customer" && <CustomerPage />}

        {page === "customer-login" && !customer && (
          <CustomerLoginPage
            onLogin={(customerData) => {
              setCustomer(customerData);
              setDashboardTab("upcoming");
            }}
          />
        )}

        {/* Display customer dashboard and booking forms */}
        {customer && (
          <>
            {(dashboardTab === "upcoming" || dashboardTab === "history") && (
              <CustomerDashboard customer={customer} activeTab={dashboardTab} />
            )}

            <CustomerPage
              key={customer.customer_id}
              customer={customer}
              dashboardTab={dashboardTab}
            />
          </>
        )}

        {page === "staff" && (
          <StaffPage
            activeTab={dashboardTab}
            staffLoggedIn={staffLoggedIn}
            staffName={staffName}
            onLogin={(username) => {
              setStaffLoggedIn(true);
              setStaffName(username);
              setDashboardTab("reservations");
            }}
          />
        )}
      </main>
    </div>
  );
}
export default App;
