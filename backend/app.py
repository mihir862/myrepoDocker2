import re

from flask import Flask, jsonify, request

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024

EMAIL_RE = re.compile(r"^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")
FIELD_LIMITS = {"name": 100, "email": 254, "department": 80}


@app.get("/")
def home():
    return jsonify({"status": "ok", "service": "starter-backend"})


@app.post("/submit")
def submit():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "A JSON object is required"}), 400

    cleaned = {}
    for key, max_length in FIELD_LIMITS.items():
        value = data.get(key)
        if not isinstance(value, str) or not value.strip():
            return jsonify({"error": f"{key} is required"}), 400
        value = value.strip()
        if len(value) > max_length:
            return jsonify({"error": f"{key} must be {max_length} characters or fewer"}), 400
        cleaned[key] = value

    if not EMAIL_RE.fullmatch(cleaned["email"]):
        return jsonify({"error": "A valid email address is required"}), 400

    return jsonify({
        "message": "Form submitted successfully",
        "data": {
            "name": cleaned["name"],
            "department": cleaned["department"]
        }
    }), 200


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)
