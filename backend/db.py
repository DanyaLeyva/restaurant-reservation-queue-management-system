# backend/db.py
# Owner: Eduardo Salvador, Kristopher Manalang
# Handles the connection between Flask and MySQL

# Database tables:
# restaurant_tables
# reservations
# waitlist_entries

import os
from pathlib import Path
import pyodbc
from dotenv import load_dotenv
from contextlib import closing
from datetime import timedelta

from allocation import find_available_table

#Find .env beside this db.py file
load_dotenv(Path(__file__).resolve().parent / ".env")

class NoAvailableTable(Exception):
    pass

class DuplicateReservation(Exception):
    pass

def get_connection():
    connection_string= os.getenv("AZURE_SQL_CONNECTIONSTRING")

    if not connection_string:
        raise RuntimeError("AZURE_SQL_CONNECTIONSTRING is missing from backend/.env")

    return pyodbc.connect(connection_string, timeout=30)

def save_guest_reservation(customer_name, customer_phone, party_size, reservation_time,):
    with closing(get_connection()) as connection:
        connection.autocommit = False

        try:
            with closing(connection.cursor()) as cursor:

                #==============================================
                # 1. FIND AN ASSIGNABLE TABLE
                #==============================================

                # Define the time block
                hourly_block_start = reservation_time.replace(minute = 0, second = 0)
                hourly_block_end = hourly_block_start + timedelta(hours = 1) 

                # Grab all available tables for the hourly time block that can accomodate the reservation's party size
                cursor.execute(
                    """
                    SELECT tableID, capacitySize
                    FROM dbo.restaurant_tables WITH (TABLOCKX, HOLDLOCK)
                    WHERE capacitySize >= ?
                    AND NOT EXISTS (
                        SELECT 1
                        FROM dbo.reservation
                        WHERE reservation.tableID = restaurant_tables.tableID
                        AND reservation_time >= ?
                        AND reservation_time < ?
                        )
                    
                    """, (party_size, hourly_block_start, hourly_block_end)
                )

                tables = [
                    {
                        "table_id": row[0],
                        "capacity": row[1],
                        "status": "available",
                    }
                    for row in cursor.fetchall()
                ]

                # Pick the smallest table that accomodates the group, as well as the smallest id identifier.
                selected = find_available_table(tables, party_size)

                if selected is None: 
                    raise NoAvailableTable("No suitable table is currently available.")
                
                table_id = selected["table_id"] # This is the best table available to seat the party!

                #=====================================================================
                # 2. CUSTOMER IDENTIFICATION + VERIFICATION OF RESERVATION ELIGIBILITY
                #=====================================================================

                # Find customerID of the customer being added --> Use only phone number, if we also used name, then customers can bypass the reservation system by using a different alias, but the same number. We assume that two people cannot have the same phone number.
                cursor.execute(
                    """
                    SELECT TOP (1) customerID
                    FROM dbo.customer
                    WHERE Phone = ?
                    ORDER BY customerID
                    """,
                    (customer_phone, ),
                )

                customer = cursor.fetchone()

                if customer:
                    customer_id = customer[0]

                else: # If they do not exist yet, go ahead and add them to the customer database 
                    cursor.execute(
                        """ 
                        INSERT INTO dbo.customer (Name, Phone)
                        OUTPUT INSERTED.customerID
                        VALUES (?, ?)
                        """,
                        (customer_name, customer_phone)
                    )

                    customer_id = cursor.fetchone()[0]

                # Grab the customer (identified by ID) and determine if they have already have pending reservations
                cursor.execute(
                    """
                    SELECT reservationID
                    FROM dbo.reservation
                    WHERE customerID = ?
                    AND CAST(reservation_time as DATE) = CAST(? as DATE)
                    """, (customer_id, reservation_time)
                    )

                # Possible improvement: have a column in dbo.reservations indicating if the reservation is cancelled or accepted
                existing_reservation = cursor.fetchone()

                if existing_reservation is not None:
                    raise DuplicateReservation("You already have a reservation today! Please cancel your current reservation or join the waitlist.")

                #===================================================
                # 3. VALID RESERVATION, SAVE TO RESERVATION DATABASE
                #===================================================

                # Insert into the database
                cursor.execute(
                    """
                    INSERT INTO dbo.reservation (
                    customerID,
                    partySize,
                    reservation_time,
                    tableID
                )
                OUTPUT INSERTED.reservationID
                VALUES (?, ?, ?, ?)    
                """, (customer_id, party_size, reservation_time, table_id,),
                )

                reservation_id = cursor.fetchone()[0]

            connection.commit()
            return {
                "reservation_id" : reservation_id,
                "table_id" :table_id,
            }
        except Exception:
            connection.rollback()
            raise

# TODO (Eduardo): create a function that opens and returns
# a database connection

# Important: do not put the MySQL password directly in this file.

#You need to install a extension called MySQL DataBase on VSCODE
#Once you have insalled MySQL, look at the left side of your tool bar and look for a cyclinadr shape container
#It should be called DataBase, and click on add connection
# Under Server Type, Hover over the more option and click on Azure SQL server
# Enter the following information
# Host = library-sql-db-1.database.windows.net
#Auth Type = SQL Server Auth
#Username = Ben
#Database = LibraryDB
#PS: <CSC481>