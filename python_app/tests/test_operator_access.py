import tempfile
import unittest
from pathlib import Path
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
        portal_phone_login = self.client.post(
            "/portal/login",
            data={
                "portal": "company",
                "login_id": " 0911-123-456 ",
                "password": password,
            },
            follow_redirects=False,
        )
        self.assertEqual(portal_phone_login.status_code, 303)
        self.assertTrue(portal_phone_login.headers["location"].startswith("/company?"))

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

    def test_portal_login_logs_missing_password_without_logging_submitted_password(self):
        self.db["operators"].append(
            {
                "uid": "op-test-06",
                "email": "operator@example.com",
                "name": "Test Operator",
            }
        )
        supplied_password = "must-not-appear-in-portal-logs"
        with self.assertLogs(level="WARNING") as captured:
            response = self.client.post(
                "/portal/login",
                data={
                    "portal": "company",
                    "login_id": "operator@example.com",
                    "password": supplied_password,
                },
                follow_redirects=False,
            )

        self.assertEqual(response.status_code, 303)
        self.assertIn("Operator login failed: no password set", " ".join(captured.output))
        self.assertNotIn(supplied_password, " ".join(captured.output))

    def test_password_reset_persists_to_the_store_read_by_portal_login(self):
        password = "persisted-operator-password"
        with tempfile.TemporaryDirectory() as temp_dir:
            db_path = Path(temp_dir) / "db.json"
            persistent_store = main.store.__class__(db_path)
            data = persistent_store.get_all()
            data["operators"] = [
                {
                    "uid": "op-persisted",
                    "email": " Operator@Example.com ",
                    "name": "Persistent Operator",
                    "status": "approved",
                }
            ]
            persistent_store.save_all(data)

            with patch.object(main, "store", persistent_store):
                self._authorize_admin()
                reset = self.client.post(
                    "/api/operators/op-persisted/reset-password",
                    json={"newPassword": password},
                )
                self.assertEqual(reset.status_code, 200)

                reloaded_store = main.store.__class__(db_path)
                with patch.object(main, "store", reloaded_store):
                    login = self.client.post(
                        "/portal/login",
                        data={
                            "portal": "company",
                            "login_id": " operator@example.COM ",
                            "password": password,
                        },
                        follow_redirects=False,
                    )

        self.assertEqual(login.status_code, 303)
        self.assertTrue(login.headers["location"].startswith("/company?"))

    def test_legacy_password_hash_field_is_migrated_to_canonical_field(self):
        password = "legacy-field-operator-password"
        legacy_hash = main._hash_operator_password(password)
        self.db["operators"].append(
            {
                "uid": "op-legacy-field",
                "email": "legacy@example.com",
                "password_hash": legacy_hash,
            }
        )
        with patch.object(main.store, "save_all") as save_all:
            main._migrate_operator_password_storage()

        operator = self.db["operators"][0]
        self.assertEqual(operator["passwordHash"], legacy_hash)
        self.assertNotIn("password_hash", operator)
        self.assertTrue(main._verify_operator_password(password, operator["passwordHash"]))
        save_all.assert_called_once_with(self.db)

    def test_admin_creates_and_resets_hashed_operator_credentials(self):
        self._authorize_admin()
        password = "a-private-operator-password"
        created = self.client.post(
            "/api/operators",
            json={
                "uid": "op-test-02",
                "email": " New-Operator@Example.com ",
                "label": "New Operator",
                "phoneNumber": "+251 911 222 333",
                "password": password,
            },
        )
        self.assertEqual(created.status_code, 200)
        self.assertEqual(self.db["operators"][0]["email"], "new-operator@example.com")
        self.assertNotIn("password", created.json())
        self.assertNotIn("passwordHash", created.json())
        self.assertTrue(main._verify_operator_password(password, self.db["operators"][0]["passwordHash"]))
        with TestClient(main.app) as operator_client:
            portal_login = operator_client.post(
                "/portal/login",
                data={
                    "portal": "company",
                    "login_id": " NEW-operator@example.com ",
                    "password": password,
                },
                follow_redirects=False,
            )
        self.assertEqual(portal_login.status_code, 303)
        self.assertTrue(portal_login.headers["location"].startswith("/company?"))

        reauthorized = self.client.post(
            "/api/operators",
            json={
                "uid": "different-submitted-uid",
                "email": "new-operator@example.com",
                "label": "Updated Operator",
                "password": "replacement-operator-password",
            },
        )
        self.assertEqual(reauthorized.status_code, 200)
        self.assertEqual(self.db["operators"][0]["uid"], "op-test-02")
        self.assertTrue(
            main._verify_operator_password(
                "replacement-operator-password",
                self.db["operators"][0]["passwordHash"],
            )
        )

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

        with TestClient(main.app) as operator_client:
            updated_login = operator_client.post(
                "/portal/login",
                data={
                    "portal": "company",
                    "login_id": "new-operator@example.com",
                    "password": "replacement-operator-password",
                },
                follow_redirects=False,
            )
        self.assertEqual(updated_login.status_code, 303)
        reset_password = "new-reset-operator-password"
        reset = self.client.post(
            "/api/operators/op-test-02/reset-password",
            json={"newPassword": reset_password},
        )
        self.assertEqual(reset.status_code, 200)
        self.assertTrue(
            main._verify_operator_password(
                reset_password,
                self.db["operators"][0]["passwordHash"],
            )
        )
        self.assertNotIn("passwordHash", reset.json()["operator"])
        with TestClient(main.app) as operator_client:
            reset_login = operator_client.post(
                "/portal/login",
                data={
                    "portal": "company",
                    "login_id": "new-operator@example.com",
                    "password": reset_password,
                },
                follow_redirects=False,
            )
        self.assertEqual(reset_login.status_code, 303)
        self.assertTrue(reset_login.headers["location"].startswith("/company?"))

    def test_operator_admin_routes_accept_verified_admin_bearer(self):
        self.db["operators"].append(
            {
                "uid": "op-bole-01",
                "email": "operator@yonicarekub.com",
                "name": "Bole Showroom Operator",
            }
        )
        new_password = "strong-bole-password"
        reset_password = "replacement-bole-password"
        headers = {"Authorization": "Bearer verified-test-token"}
        with TestClient(main.app) as bearer_client, patch.object(
            main,
            "_verify_firebase_id_token",
            return_value={"email": main.PRIMARY_ADMIN_EMAIL, "uid": "admin-uid"},
        ):
            updated = bearer_client.post(
                "/api/operators",
                headers=headers,
                json={
                    "uid": "op-bole-01",
                    "email": "operator@yonicarekub.com",
                    "label": "Bole Showroom Operator",
                    "password": new_password,
                },
            )
            response = bearer_client.post(
                "/api/operators/op-bole-01/reset-password",
                headers=headers,
                json={"newPassword": reset_password},
            )

        self.assertEqual(updated.status_code, 200)
        self.assertEqual(response.status_code, 200)
        self.assertTrue(
            main._verify_operator_password(
                reset_password,
                self.db["operators"][0]["passwordHash"],
            )
        )
        self.assertNotEqual(self.db["operators"][0]["passwordHash"], reset_password)
        self.assertNotIn("passwordHash", response.json()["operator"])

    def test_resubmitting_existing_login_sets_missing_password_hash(self):
        self._authorize_admin()
        self.db["operators"].append(
            {
                "uid": "op-existing",
                "email": "existing-operator@example.com",
                "name": "Existing Operator",
                "phoneNumber": "",
            }
        )
        new_password = "new-operator-password"

        updated = self.client.post(
            "/api/operators",
            json={
                "uid": "op-existing",
                "email": "existing-operator@example.com",
                "label": "Existing Operator",
                "password": new_password,
            },
        )

        self.assertEqual(updated.status_code, 200)
        self.assertEqual(len(self.db["operators"]), 1)
        stored_hash = self.db["operators"][0]["passwordHash"]
        self.assertNotEqual(stored_hash, new_password)
        self.assertTrue(main._verify_operator_password(new_password, stored_hash))
        portal_login = self.client.post(
            "/portal/login",
            data={
                "portal": "company",
                "login_id": "existing-operator@example.com",
                "password": new_password,
            },
            follow_redirects=False,
        )
        self.assertEqual(portal_login.status_code, 303)
        self.assertTrue(portal_login.headers["location"].startswith("/company?"))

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
