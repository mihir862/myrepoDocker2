from flask import Flask, jsonify, request

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024

@app.get("/")
def home():
    return jsonify({"status": "ok", "service": "starter-backend"})

@app.post("/submit")
def submit():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "A JSON object is required"}), 400

    required = ("name", "email", "department")
    if any(not isinstance(data.get(key), str) or not data[key].strip() for key in required):
        return jsonify({"error": "name, email and department are required"}), 400

    return jsonify({
        "message": "Form submitted successfully",
        "data": {
            "name": data["name"].strip(),
            "department": data["department"].strip()
        }
    }), 200

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)
