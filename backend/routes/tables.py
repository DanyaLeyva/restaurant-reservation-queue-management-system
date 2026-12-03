# backend/routes/tables.py
# Owner: Eduardo Salvador
# Handles restaurant table information

from flask import Blueprint, request, jsonify, current_app
from contextlib import closing
import pyodbc
from db import get_connection

tables_bp = Blueprint("tables", __name__)

def table_to_dict(row):
    return{
        'table_id': row[0],
        'capacity': row[1],
        'status': {
            0: 'available',
            1: 'occupied',
        }.get(row[2], 'unknown'),
    }
# Use these exact database field names:
# table_id, table_number, capacity, status

# Table status values:
# available, occupied

# TODO (Eduardo): create a route for viewing all restaurant tables
# GET /api/tables
@tables_bp.route("/api/tables", methods=["GET"])
def get_all_tables():
    try:
        with closing(get_connection()) as connection:
            with closing(connection.cursor()) as cursor:
                cursor.execute(
                    """
                    SELECT tableID, capacitySize, status_quo
                    FROM dbo.restaurant_tables
                    ORDER BY tableID
                    """
                )

                rows = cursor.fetchall()
        response = jsonify({
            "tables" : [table_to_dict(row) for row in rows]
        })
        response.headers["Cache-Control"] = "no-store"

        return response, 200

    except pyodbc.Error:
        current_app.logger.exception("Failed to retrieve tables")
        return jsonify({"message": "Unable to retrieve tables. Check the backend terminal."}), 500


# TODO (Eduardo): create a route for changing a table's status
# PATCH /api/tables/<table_id>/status
@tables_bp.route("/api/tables/<int:table_id>/status", methods=["PATCH"],)
def update_table_status(table_id):
    data=request.get_json(silent=True)
    if not isinstance(data,dict):
        return jsonify({
            "error": "Send a JSON object"
        }),400

    status=data.get("status")

    if status not in ["available","occupied"]:
        return jsonify({
            "error": "Status must be available or occupied"
        }) ,400

    status_value = 0 if status == "available" else 1

    try:
        with closing(get_connection()) as connection:
            with closing(connection.cursor()) as cursor:
                cursor.execute(
                    """
                    UPDATE dbo.restaurant_tables
                    SET status_quo = ?
                    OUTPUT
                        INSERTED.tableID,
                        INSERTED.capacitySize,
                        INSERTED.status_quo
                    WHERE tableID = ?
                    """,
                    (status_value, table_id)
                )
                row = cursor.fetchone()

                if row is None:
                    return jsonify({
                        "error" : "Table does not exist"
                    }), 404

            connection.commit()

        return jsonify({
            "message": f"Table {table_id} status updated to {status}",
            "table": table_to_dict(row)
        }), 200
    except pyodbc.Error:
        current_app.logger.exception(
            "Unable to update table status for table_id %s", table_id
        )

        return jsonify({
            "error": ""
        })