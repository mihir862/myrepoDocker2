import unittest

from app import app


class StarterApiTests(unittest.TestCase):
    def setUp(self):
        app.config["TESTING"] = True
        self.client = app.test_client()

    def test_health_endpoint(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["status"], "ok")

    def test_rejects_non_json_body(self):
        response = self.client.post("/submit", data="not-json", content_type="text/plain")
        self.assertEqual(response.status_code, 400)

    def test_rejects_missing_fields(self):
        response = self.client.post("/submit", json={"name": "Test"})
        self.assertEqual(response.status_code, 400)

    def test_rejects_invalid_email(self):
        response = self.client.post(
            "/submit",
            json={"name": "Test User", "email": "not-an-email", "department": "engineering"},
        )
        self.assertEqual(response.status_code, 400)

    def test_rejects_oversized_field(self):
        response = self.client.post(
            "/submit",
            json={"name": "N" * 101, "email": "test@example.com", "department": "engineering"},
        )
        self.assertEqual(response.status_code, 400)


    def test_rejects_whitespace_only_required_fields(self):
        response = self.client.post(
            "/submit",
            json={"name": "   ", "email": "test@example.com", "department": "engineering"},
        )
        self.assertEqual(response.status_code, 400)

    def test_rejects_json_array_instead_of_object(self):
        response = self.client.post("/submit", json=["not", "an", "object"])
        self.assertEqual(response.status_code, 400)

    def test_accepts_fields_at_documented_length_limits(self):
        email_local_length = 254 - len("@example.com")
        response = self.client.post(
            "/submit",
            json={
                "name": "N" * 100,
                "email": ("a" * email_local_length) + "@example.com",
                "department": "D" * 80,
            },
        )
        self.assertEqual(response.status_code, 200)

    def test_rejects_request_over_body_size_limit(self):
        response = self.client.post(
            "/submit",
            data='{"padding":"' + ("x" * (16 * 1024)) + '"}',
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 413)


    def test_rejects_overlong_email(self):
        response = self.client.post(
            "/submit",
            json={"name": "Test User", "email": ("a" * 243) + "@example.com", "department": "engineering"},
        )
        self.assertEqual(response.status_code, 400)

    def test_rejects_overlong_department(self):
        response = self.client.post(
            "/submit",
            json={"name": "Test User", "email": "test@example.com", "department": "D" * 81},
        )
        self.assertEqual(response.status_code, 400)

    def test_success_response_does_not_echo_email(self):
        response = self.client.post(
            "/submit",
            json={"name": "Test User", "email": "test@example.com", "department": "engineering"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("email", response.get_json()["data"])

    def test_accepts_valid_submission(self):
        response = self.client.post(
            "/submit",
            json={"name": "Test User", "email": "test@example.com", "department": "engineering"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["data"]["name"], "Test User")
        self.assertEqual(response.get_json()["data"]["department"], "engineering")


if __name__ == "__main__":
    unittest.main()
