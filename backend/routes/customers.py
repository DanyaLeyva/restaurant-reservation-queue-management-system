import re
from contextlib import closing

import pyodbc
from flask import Blueprint, current_app, jsonify,request

from db import get_connection

customers_bp = Blueprint("customers", __name__)

@customers_bp.route("/api/customers", methods=["POST"])
def create_customer():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"message": "Send a JSON object."}),400

    name = data.get("name")
    phone = data.get("phone")

    if not isinstance(name,str) or not 1<=len(name.strip()) <=50:
        return jsonify({
            "message" : "Enter a name"
        }),400

    if(not isinstance(phone,str)
       or re.fullmathc(r"\([0-9]{3}\) [0-9]{3}-[0-9]{4}", phone) is None
    ):
        return jsonify({
        "Message": "Use the phone format (123) 456-7890"
    }),400

    try:
        with closing(get_connection()) as connection:
            with closing(connection.cursor()) as cursor:
                cursor.execute(
                    """
                    INSERT INTO dbo.customer (Name, Phone)
                    VALUES (?,?)
                    """,
                    (name.strip(),phone),
                )
                connection.commit()
            return jsonify({
                "message": "Customer saved successfully!"
            }),201

    except pyodbc.Error:
            current_app.logger.exception("Customer insert failed")

            return jsonify({
                 "message": "Unable to save customer. Check the backend terminal."
            }),500

@customers_bp.route("/api/customers/check", methods=["POST"])
def check_customer():
    data=request.get_json(silent=True)

    if not isinstance(data,dict):
          return jsonify({
               "error" : "Invaild JSON data"
          }), 400
    name = data.get("customer_name")
    phone=data.get("customer_phone")

    if(
         not isinstance(name,str)
         or not 1<=len(name.strip()) <=45
    ):
         return jsonify({
                "error" : "Enter a valid customer name"
             }),400

    if not isinstance(phone,str):
         return jsonify({
                "error" : "Enter a valid phone number"
             }),400

    phone = re.sub(r"[()\s-]", "", phone)

    if re.fullmatch(r"[0-9]{10}", phone) is None:
         return jsonify({
                "error" : "Enter a 10-digit phone number"
             }),400

    try:
         with closing(get_connection()) as connection:
             with closing(connection.cursor()) as cursor:
                 cursor.execute(
                     """
                     SELECT TOP (1)
                        customerID,
                        Name,
                        Phone
                     FROM dbo.customer
                     WHERE Name = ? AND Phone = ?
                     ORDER BY customerID
                     """,
                     (name.strip(), phone),
                 )
                 customer = cursor.fetchone()

         
    except pyodbc.Error:
         current_app.logger.exception("Customer check failed")

         return jsonify({
              "error" : "Database error. Check the Flask Terminal"
         }),500

    if customer is None:
        return jsonify({
            "message" : "No customer record matches that name and phone number"
        }),404

    return jsonify({
        "message": "Customer record found",
        "customer": {
        "customer_id": customer[0],
        "customer_name": customer[1],
        "customer_phone": customer[2]
        },
    }),200