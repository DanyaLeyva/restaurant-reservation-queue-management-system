import { useState } from "react";

async function readApiResponse(response) {
  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    throw new Error(
      `Server returned an unexpected response (HTTP ${response.status}).`,
    );
  }

  return response.json();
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

function CustomerLogin({ onSignUp, onLogin }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  async function handleLogin(event) {
    event.preventDefault();
    try {
      const response = await fetch(
        "http://localhost:5000/api/customers/check",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            customer_name: name.trim(),
            customer_phone: phone,
          }),
        },
      );

      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error(
          `Server returned an unexpected response (HTTP ${response.status}).`,
        );
      }

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "Unable to check customer details.",
        );
      }
      // Pass the verified customer record to the dashboard
      onLogin(result.customer);
    } catch (error) {
      alert(error.message);
    }
  }

  return (
    <section className="customer-login">
      <h1>Customer Login</h1>
      <p>Log in to manage your Olive & Ember reservations.</p>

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
          placeholder="(123) 456-7890"
          value={phone}
          onChange={(event) => setPhone(formatPhoneNumber(event.target.value))}
          required
        />

        <button type="submit">Log In</button>
      </form>

      <p>Don't have an account?</p>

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
          result.error ||
            result.message ||
            result.Message ||
            "Registration failed.",
        );
      }

      alert(
        result.message || result.Message || "Account created successfully.",
      );
      setName("");
      setPhone("");
      onLogin();
    } catch (error) {
      alert(error.message);
    }
  }

  return (
    <section className="customer-register">
      <h1>Create an Account</h1>
      <p>Register to manage your Olive & Ember reservations.</p>

      <form onSubmit={handleRegister}>
        <label htmlFor="register_name">Full Name</label>
        <input
          id="register_name"
          maxLength={50}
          type="text"
          placeholder="Jane Doe"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />

        <label htmlFor="register_phone">Phone Number</label>
        <input
          id="register_phone"
          type="tel"
          inputMode="numeric"
          maxLength={14}
          pattern="\([0-9]{3}\) [0-9]{3}-[0-9]{4}"
          title="Enter a 10-digit phone number"
          placeholder="(123) 456-7890"
          value={phone}
          onChange={(event) => setPhone(formatPhoneNumber(event.target.value))}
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

function CustomerLoginPage({ onLogin }) {
  const [activeTab, setActiveTab] = useState("login");

  return (
    <section className="customer-page">
      {activeTab === "login" && (
        <CustomerLogin
          onSignUp={() => setActiveTab("register")}
          onLogin={onLogin}
        />
      )}

      {activeTab === "register" && (
        <CustomerRegister onLogin={() => setActiveTab("login")} />
      )}
    </section>
  );
}

export default CustomerLoginPage;
