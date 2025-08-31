from flask import Flask, request, jsonify
from flask_cors import CORS


app = Flask(__name__)
CORS(app)

# ✅ Add this route for homepage testing
@app.route("/")
def home():
    return "Flask Backend is Running ✅"

# Example form submission handler
@app.route("/submit", methods=["POST"])
def submit():
    data = request.json
    name = data.get("name")
    email = data.get("email")
    return jsonify({"message": f"Received data for {name} with email {email}!"})

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
