import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

import main


class OperatorAccessTests(unittest.TestCase):
    def setUp(self):
        self.db = {
            "operators": [],
            "operator_applications": [],
            "admins": [],
        }
        self.client = TestClient(main.app)
        self.addCleanup(self.client.close)
        self.get_all_patch = patch.object(main.store, "get_all", return_value=self.db)
        self.save_all_patch = patch.object(main.store, "save_all")
        self.passcode_patch = patch.object(main, "PORTAL_PASSCODE", "shared-admin-passcode")
        self.get_all_patch.start()
        self.save_all_patch.start()
        self.passcode_patch.start()
        self.addCleanup(self.get_all_patch.stop)
        self.addCleanup(self.save_all_patch.stop)
        self.addCleanup(self.passcode_patch.stop)
        with main._operator_login_failures_lock:
            main._operator_login_failures.clear()
            main._operator_login_locked_until.clear()

    def _authorize_admin(self):
        token = main._sign_session(
            {
                "email": main.PRIMARY_ADMIN_EMAIL,
                "exp": 4_102_444_800,
            }
        )
        self.client.cookies.set(main.SESSION_COOKIE_NAME, token)

    def test_operator_login_requires_unique_password_not_shared_portal_passcode(self):
        password = "operator-private-pass"
        self.db["operators"].append(
            {
                "uid": "op-test-01",
                "email": "operator@example.com",
                "name": "Test Operator",
                "phoneNumber": "+251 911 123 456",
                "compactPhone": "+251911123456",
                "passwordHash": main._hash_operator_password(password),
            }
        )

        shared_passcode = self.client.post(
            "/api/operator/login",
            json={"loginId": "operator@example.com", "password": "shared-admin-passcode"},
        )
        self.assertEqual(shared_passcode.status_code, 401)

        email_login = self.client.post(
            "/api/operator/login",
            json={"loginId": "operator@example.com", "password": password},
        )
        self.assertEqual(email_login.status_code, 200)
        self.assertNotIn("passwordHash", email_login.json()["operator"])

        phone_login = self.client.post(
            "/api/operator/login",
            json={"loginId": "+251 911 123 456", "password": password},
        )
        self.assertEqual(phone_login.status_code, 200)

        local_phone_login = self.client.post(
            "/api/operator/login",
            json={"loginId": "0911-123-456", "password": password},
        )
        self.assertEqual(local_phone_login.status_code, 200)

    def test_five_failed_attempts_temporarily_lock_login(self):
        for _ in range(main._OPERATOR_LOGIN_FAILURE_LIMIT):
            response = self.client.post(
                "/api/operator/login",
                json={"loginId": "missing@example.com", "password": "wrong"},
            )
            self.assertEqual(response.status_code, 401)

        locked = self.client.post(
            "/api/operator/login",
            json={"loginId": "missing@example.com", "password": "wrong"},
        )
        self.assertEqual(locked.status_code, 429)

    def test_failed_attempts_for_another_login_do_not_lock_operator(self):
        password = "operator-private-pass"
        self.db["operators"].append(
            {
                "uid": "op-test-03",
                "email": "operator@example.com",
                "name": "Test Operator",
                "passwordHash": main._hash_operator_password(password),
            }
        )
        for _ in range(main._OPERATOR_LOGIN_FAILURE_LIMIT):
            failed = self.client.post(
                "/api/operator/login",
                json={"loginId": "unknown@example.com", "password": "wrong"},
            )
            self.assertEqual(failed.status_code, 401)

        valid = self.client.post(
            "/api/operator/login",
            json={"loginId": "operator@example.com", "password": password},
        )
        self.assertEqual(valid.status_code, 200)

    def test_successful_login_resets_that_login_rate_limit(self):
        password = "operator-private-pass"
        self.db["operators"].append(
            {
                "uid": "op-test-04",
                "email": "operator@example.com",
                "name": "Test Operator",
                "passwordHash": main._hash_operator_password(password),
            }
        )
        for _ in range(main._OPERATOR_LOGIN_FAILURE_LIMIT - 1):
            failed = self.client.post(
                "/api/operator/login",
                json={"loginId": "operator@example.com", "password": "wrong"},
            )
            self.assertEqual(failed.status_code, 401)

        valid = self.client.post(
            "/api/operator/login",
            json={"loginId": "operator@example.com", "password": password},
        )
        self.assertEqual(valid.status_code, 200)

        for _ in range(main._OPERATOR_LOGIN_FAILURE_LIMIT):
            failed = self.client.post(
                "/api/operator/login",
                json={"loginId": "operator@example.com", "password": "wrong"},
            )
            self.assertEqual(failed.status_code, 401)
        locked = self.client.post(
            "/api/operator/login",
            json={"loginId": "operator@example.com", "password": password},
        )
        self.assertEqual(locked.status_code, 429)

    def test_missing_operator_password_is_logged_without_password_values(self):
        self.db["operators"].append(
            {
                "uid": "op-test-05",
                "email": "operator@example.com",
                "name": "Test Operator",
            }
        )
        supplied_password = "must-not-appear-in-logs"
        with self.assertLogs(level="WARNING") as captured:
            response = self.client.post(
                "/api/operator/login",
                json={"loginId": "operator@example.com", "password": supplied_password},
            )

        self.assertEqual(response.status_code, 401)
        self.assertIn("no password set", " ".join(captured.output))
        self.assertNotIn(supplied_password, " ".join(captured.output))

    def test_admin_creates_and_resets_hashed_operator_credentials(self):
        self._authorize_admin()
        password = "a-private-operator-password"
        created = self.client.post(
            "/api/operators",
            json={
                "uid": "op-test-02",
                "email": "new-operator@example.com",
                "label": "New Operator",
                "phoneNumber": "+251 911 222 333",
                "password": password,
            },
        )
        self.assertEqual(created.status_code, 200)
        self.assertNotIn("password", created.json())
        self.assertNotIn("passwordHash", created.json())
        self.assertTrue(main._verify_operator_password(password, self.db["operators"][0]["passwordHash"]))

        duplicate_email = self.client.post(
            "/api/operators",
            json={
                "uid": "op-test-03",
                "email": "new-operator@example.com",
                "label": "Another Operator",
                "password": password,
            },
        )
        self.assertEqual(duplicate_email.status_code, 409)

        duplicate_phone = self.client.post(
            "/api/operators",
            json={
                "uid": "op-test-03",
                "email": "another-operator@example.com",
                "label": "Another Operator",
                "phoneNumber": "+251 911 222 333",
                "password": password,
            },
        )
        self.assertEqual(duplicate_phone.status_code, 409)

        reset = self.client.post("/api/operators/op-test-02/reset-password")
        self.assertEqual(reset.status_code, 200)
        reset_password = reset.json()["temporaryPassword"]
        self.assertTrue(
            main._verify_operator_password(
                reset_password,
                self.db["operators"][0]["passwordHash"],
            )
        )
        self.assertNotIn("passwordHash", reset.json()["operator"])

    def test_legacy_plaintext_password_is_migrated_to_a_hash(self):
        legacy_password = "legacy-operator-password"
        legacy_db = {
            "operators": [
                {
                    "uid": "legacy-op",
                    "email": "legacy@example.com",
                    "password": legacy_password,
                }
            ],
            "operator_applications": [],
        }
        with patch.object(main.store, "get_all", return_value=legacy_db), patch.object(
            main.store, "save_all"
        ) as save_all:
            main._migrate_operator_password_storage()

        migrated = legacy_db["operators"][0]
        self.assertNotIn("password", migrated)
        self.assertNotEqual(migrated.get("passwordHash"), legacy_password)
        self.assertTrue(
            main._verify_operator_password(legacy_password, migrated["passwordHash"])
        )
        save_all.assert_called_once_with(legacy_db)

    def test_registration_routes_are_not_available_and_admin_passcode_remains(self):
        self.assertEqual(self.client.post("/portal/register-operator").status_code, 404)
        self.assertEqual(self.client.post("/api/operator/register").status_code, 404)

        operator_page = self.client.get("/portal/login?portal=company&lang=en")
        self.assertEqual(operator_page.status_code, 200)
        operator_html = operator_page.text
        self.assertIn("Sign in with the credentials given to you by the platform admin.", operator_html)
        self.assertIn("Login ID (Email or +251 Phone Number)", operator_html)
        self.assertIn('placeholder="Password"', operator_html)
        self.assertIn("Sign In to Operator Portal", operator_html)
        self.assertIn("Return to Customer Page", operator_html)
        self.assertNotIn("Request Operator Access", operator_html)

        admin_login = self.client.post(
            "/portal/login",
            data={
                "portal": "admin",
                "email": main.PRIMARY_ADMIN_EMAIL,
                "passcode": "shared-admin-passcode",
            },
            follow_redirects=False,
        )
        self.assertEqual(admin_login.status_code, 303)
        self.assertTrue(admin_login.headers["location"].startswith("/admin?"))


if __name__ == "__main__":
    unittest.main()
