# backend/routes/waitlist.py
# Owner: Alejandro Garcia
# Handles the restaurant waitlist
# Required Libraries: flask (uuid and datetime is part of Python's Standard Library)

from flask import Blueprint, request, jsonify, current_app
from contextlib import closing
import re, pyodbc
from db import get_connection
from notifications import notify_customer

waitlist_bp = Blueprint("waitlist", __name__)

# Use these exact field names:
# waitlist_id, customer_name, customer_phone, party_size,
# status, table_id, joined_at

# Waitlist status values:
# waiting, notified, seated, cancelled

# TODO (Alejandro): Add a customer to the waitlist
# POST /api/waitlist
# Uses: customer_name, customer_phone, party_size
# New entries should have status "waiting"

@waitlist_bp.route("/api/waitlist", methods = ["POST"])
def add_customer_to_waitList():
    
    # gets info sent by user
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Send a JSON object"
        }),400
    
    customer_name = data.get("customer_name")
    customer_phone = data.get("customer_phone")
    party_size = data.get("party_size")
    
    # incase data is missing somewhere, bad request
    if not customer_name or not customer_phone or party_size is None:
        return jsonify({
            "error": "Missing information"
        }), 400

    # Wont accept a Very long Name 
    if(not isinstance(customer_name,str)
       or not 1<= len(customer_name.strip()) <=45):
        return jsonify({
            "error" : "Name must contain 1 to 45 characters."
        }),400

    customer_name=customer_name.strip()

    # Check if phone number are real numbers, wont accept strings
    if not isinstance(customer_phone,str):
        return jsonify({
            "error" : "Invalid phone number."
        }),400

    customer_phone = re.sub(r"[()\s-]","",customer_phone)

    # Checks if the phone number is 10 digits long
    if re.fullmatch(r"[0-9]{10}",customer_phone) is None:
        return jsonify({
            "error" : "Enter a 10-digit phone Number"
        }),400

    # can't have of party of 0...
    if (type(party_size) is not int or (party_size < 1 or party_size > 8)):
            return jsonify({
                "error" : "Party size must be an integer from 1 to 8."
            }), 400
    
    try:
        with closing(get_connection()) as connection:
            connection.autocommit=False

            with closing(connection.cursor()) as cursor:
                #Coordinates availability checks with reservation creation
                cursor.execute(
                    """
                    SELECT TOP (1) tableID
                    FROM dbo.restaurant_tables WITH (TABLOCK, HOLDLOCK)
                    WHERE capacitySize >= ?
                        AND status_quo = 0
                    """,
                    (party_size,),
                )

                available_table=cursor.fetchone()

                #Return an existing active entry instead of duplicating it
                cursor.execute(
                    """
                    SELECT TOP (1)
                        w.waitlistID,
                        w.status,
                        w.partySize,
                        c.Name,
                        c.Phone
                    FROM dbo.waitlist AS w
                    JOIN dbo.customer AS c
                        ON c.customerID = w.customerID
                    WHERE c.Phone = ?
                        AND w.status IN ('waiting','notified')
                    ORDER BY w.joined_at, w.waitlistID
                    """,
                    (customer_phone,),
                )

                existing= cursor.fetchone()

                if existing:
                    return jsonify({
                        "message" : "You already have an active waitlist entry",
                        "waitlist_id" : existing[0],
                        "status" : existing[1],
                        "party_size" : existing[2],
                        "customer_name" : existing[3],
                        "customer_phone": existing[4],
                    }),200

                if available_table:
                    return jsonify({
                        "error":(
                            "A suitable table is available."
                            "Please use the reservation form to book it."
                        )
                    }), 409

                #Find or create the guest's customer record
                cursor.execute(
                    """
                    SELECT TOP (1) customerID
                    FROM dbo.customer
                    WHERE Name = ? AND Phone = ?
                    ORDER BY customerID
                    """,
                    (customer_name,customer_phone),
                )

                customer=cursor.fetchone()

                if customer:
                    customer_id=customer[0]
                else:
                    cursor.execute(
                        """
                        INSERT INTO dbo.customer (Name, Phone)
                        OUTPUT INSERTED.customerID
                        VALUES (?, ?)
                        """,
                        (customer_name,customer_phone),
                    )

                    customer_id=cursor.fetchone()[0]

                #No reservations or table assignment is needed yet
                cursor.execute(
                    """
                    INSERT INTO dbo.waitlist (
                        customerID,
                        partySize,
                        joined_at,
                        status
                    )
                    OUTPUT INSERTED.waitlistID
                    VALUES (?,?, SYSUTCDATETIME(), 'waiting')
                    """,
                    (customer_id,party_size),
                )

                waitlist_id= cursor.fetchone()[0]

            connection.commit()
        return jsonify({
            "message" : "You have successfully joined the waitlist.",
            "waitlist_id" : waitlist_id,
            "status": "waiting",
            "party_size" : party_size,
            "customer_name" : customer_name,
            "customer_phone" : customer_phone,
        }),201
    except pyodbc.Error:
        current_app.logger.exception(
            "Unable to join waitlist"
        )

        return jsonify({
            "error" : "Unable to join the waitlist. Check the Flask terminal."
        }),500

# TODO (Alejandro): View the current waitlist
# GET /api/waitlist

@waitlist_bp.route("/api/staff/waitlist/", methods = ["GET"])
def get_waitlist():
    try:
        with closing(get_connection()) as connection:
            with closing(connection.cursor()) as cursor:
                cursor.execute(
                    """
                    SELECT
                        w.waitlistID,
                        c.Name,
                        c.Phone,
                        w.partySize,
                        w.status,
                        w.joined_at,
                        r.tableID
                    FROM dbo.waitlist AS w
                    JOIN dbo.customer AS c
                        ON c.customerID = w.customerID
                    LEFT JOIN dbo.reservation AS r
                        ON r.reservationID = w.reservationID
                    WHERE w.status in ('waiting', 'notified')
                    ORDER BY w.joined_at, w.waitlistID
                    """
                )

                rows = cursor.fetchall()

        entries =[{
            "waitlist_id" :row[0],
            "customer_name": row[1],
            "customer_phone" : row[2],
            "party_size" : row[3],
            "status" : row[4],
            "joined_at" : (
                row[5].isoformat(timespec="seconds") + "Z"
                if row[5] is not None
                else None
            ),
            "table_id" : row[6]
        }
        for row in rows
        
    ]

        response=jsonify({"waitlist" : entries})
        response.headers["Cache-Control"] = "no-store"

        return response,200
    except pyodbc.Error:
        current_app.logger.exception(
            "Unable to load staff waitlist"
        )

        return jsonify({
            "error" : "Unable to load the waitlist"
        }),500


# GET /api/waitlist/<waitlist_id>/status
# Allows customers to check their waitlist status

@waitlist_bp.route("/api/waitlist/<int:waitlist_id>/status", methods = ["GET"])
def get_waitlist_status(waitlist_id):
    try:
        with closing(get_connection()) as connection:
            with closing(connection.cursor()) as cursor:
                cursor.execute(
                    """
                    SELECT status
                    FROM dbo.waitlist
                    WHERE waitlistID = ?
                    """,
                    (waitlist_id,),
                )

                entry = cursor.fetchone()

        if entry is None:
            return jsonify({
                "error": "Waitlist entry not found"
            }), 404

        response = jsonify({
            "status": entry[0]
        })

        response.headers["Cache-Control"] = "no-store"

        return response, 200

    except pyodbc.Error:
        current_app.logger.exception(
            "Unable to check waitlist status"
        )

        return jsonify({
            "error": "Unable to check waitlist status"
        }), 500

# TODO (Alejandro): Cancel a waitlist entry
# PATCH /api/waitlist/<waitlist_id>/cancel
# Change the status to "cancelled"

@waitlist_bp.route("/api/waitlist/<int:waitlist_id>/cancel", methods = ["PATCH"])
def cancel_waitlist_entry(waitlist_id):
    try:
        with closing(get_connection()) as connection:
            connection.autocommit = False

            with closing(connection.cursor()) as cursor:
                cursor.execute(
                    """
                    UPDATE dbo.waitlist
                    SET status = 'cancelled'
                    WHERE waitlistID = ?
                        AND status = 'waiting'
                        AND reservationID IS NULL
                    """,
                    (waitlist_id,),
                )

                if cursor.rowcount != 1:
                    connection.rollback()

                    return jsonify({
                        "error": "Waitlist entry not found or cannot be cancelled"
                    }), 409

            connection.commit()

        return jsonify({
            "message": "Waitlist entry cancelled successfully.",
            "waitlist_id": waitlist_id,
            "status": "cancelled"
        }), 200

    except pyodbc.Error:
        current_app.logger.exception(
            "Unable to cancel waitlist entry"
        )

        return jsonify({
            "error": "Unable to cancel waitlist entry"
        }), 500


# TODO (Alejandro): Assign a table to a waiting customer
# POST /api/waitlist/<waitlist_id>/assign-table
# Update the table_id and change the customer's status when appropriate

@waitlist_bp.route("/api/waitlist/<int:waitlist_id>/assign-table", methods = ["POST"])
def assign_table(waitlist_id):
    
    data = request.get_json(silent=True)
    
    if not isinstance(data, dict):
        return jsonify({
            "error": "Send a JSON object"
        }), 400
    
    table_id = data.get("table_id")

    if type(table_id) is not int or table_id <= 0:
        return jsonify({
            "error": "Invalid table ID"
        }), 400
    
    try:
        with closing(get_connection()) as connection:
            connection.autocommit = False

            try:
                with closing(connection.cursor()) as cursor:

                    # Lock tables to coordinate with reservation creation
                    cursor.execute(
                        """
                        SELECT capacitySize, status_quo
                        FROM dbo.restaurant_tables
                            WITH (TABLOCK, HOLDLOCK)
                        WHERE tableID = ?
                        """,
                        (table_id,),
                    )

                    table = cursor.fetchone()

                    if table is None:
                        return jsonify({
                            "error": "Table not found"
                        }), 404

                    if table[1] != 0:
                        return jsonify({
                            "error": "Table is not available"
                        }), 409

                    # Find the customer's waitlist entry
                    cursor.execute(
                        """
                        SELECT customerID, partySize,
                               status, reservationID
                        FROM dbo.waitlist
                            WITH (UPDLOCK, HOLDLOCK)
                        WHERE waitlistID = ?
                        """,
                        (waitlist_id,),
                    )

                    entry = cursor.fetchone()

                    if entry is None:
                        return jsonify({
                            "error": "Waitlist entry not found"
                        }), 404

                    customer_id = entry[0]
                    party_size = entry[1]
                    status = entry[2]
                    reservation_id = entry[3]

                    if status != "waiting":
                        return jsonify({
                            "error": "Customer is not waiting"
                        }), 400

                    if reservation_id is not None:
                        return jsonify({
                            "error": "Customer already has a table"
                        }), 409

                    # Check if the table can fit the party
                    if table[0] < party_size:
                        return jsonify({
                            "error": "Table cannot accommodate the party"
                        }), 400

                    # Mark the table as occupied
                    cursor.execute(
                        """
                        UPDATE dbo.restaurant_tables
                        SET status_quo = 1
                        WHERE tableID = ?
                            AND status_quo = 0
                        """,
                        (table_id,),
                    )

                    if cursor.rowcount != 1:
                        connection.rollback()

                        return jsonify({
                            "error": "Table is no longer available"
                        }), 409

                    # Create a reservation for the waiting customer
                    cursor.execute(
                        """
                        INSERT INTO dbo.reservation (
                            customerID,
                            partySize,
                            reservation_time,
                            tableID
                        )
                        OUTPUT INSERTED.reservationID
                        VALUES (?, ?, SYSUTCDATETIME(), ?)
                        """,
                        (customer_id, party_size, table_id),
                    )

                    reservation_id = cursor.fetchone()[0]

                    # Connect the reservation to the waitlist entry
                    cursor.execute(
                        """
                        UPDATE dbo.waitlist
                        SET reservationID = ?
                        WHERE waitlistID = ?
                            AND status = 'waiting'
                            AND reservationID IS NULL
                        """,
                        (reservation_id, waitlist_id),
                    )

                    if cursor.rowcount != 1:
                        connection.rollback()

                        return jsonify({
                            "error": "Waitlist entry has changed"
                        }), 409

                connection.commit()

            except Exception:
                connection.rollback()
                raise

        return jsonify({
            "message": "Table assigned successfully.",
            "waitlist_id": waitlist_id,
            "reservation_id": reservation_id,
            "table_id": table_id,
            "status": "waiting"
        }), 200

    except pyodbc.Error:
        current_app.logger.exception(
            "Unable to assign table"
        )

        return jsonify({
            "error": "Unable to assign table"
        }), 500


# TODO (Alejandro): Notify a customer that their table is ready
# POST /api/waitlist/<waitlist_id>/notify
# Use the notification function from notifications.py

@waitlist_bp.route("/api/waitlist/<int:waitlist_id>/notify", methods = ["POST"])
def notify_waitlisted_customer(waitlist_id):
    try:
        with closing(get_connection()) as connection:
            connection.autocommit = False

            with closing(connection.cursor()) as cursor:
                cursor.execute(
                    """
                    SELECT
                        c.Name,
                        c.Phone,
                        w.status,
                        r.tableID
                    FROM dbo.waitlist AS w
                    JOIN dbo.customer AS c
                        ON c.customerID = w.customerID
                    LEFT JOIN dbo.reservation AS r
                        ON r.reservationID = w.reservationID
                    WHERE w.waitlistID = ?
                    """,
                    (waitlist_id,),
                )

                entry = cursor.fetchone()

                if entry is None:
                    return jsonify({
                        "error": "Waitlist entry not found"
                    }), 404

                customer_name = entry[0]
                customer_phone = entry[1]
                status = entry[2]
                table_id = entry[3]

                if table_id is None:
                    return jsonify({
                        "error": "No table assigned"
                    }), 400

                if status != "waiting":
                    return jsonify({
                        "error": "Customer is not waiting"
                    }), 400

                success = notify_customer(
                    customer_name,
                    customer_phone
                )

                if not success:
                    return jsonify({
                        "error": "Notification failed"
                    }), 500

                cursor.execute(
                    """
                    UPDATE dbo.waitlist
                    SET status = 'notified'
                    WHERE waitlistID = ?
                        AND status = 'waiting'
                    """,
                    (waitlist_id,),
                )

                if cursor.rowcount != 1:
                    connection.rollback()

                    return jsonify({
                        "error": "Waitlist status has changed"
                    }), 409

            connection.commit()

        return jsonify({
            "message": "Customer marked as notified.",
            "waitlist_id": waitlist_id,
            "status": "notified",
            "table_id": table_id
        }), 200

    except pyodbc.Error:
        current_app.logger.exception(
            "Unable to notify customer"
        )

        return jsonify({
            "error": "Unable to notify customer"
        }), 500
