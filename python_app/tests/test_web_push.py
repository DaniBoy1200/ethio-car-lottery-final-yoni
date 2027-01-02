import base64
import os
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from cryptography.hazmat.primitives import serialization
from py_vapid import Vapid

import main
from app.store import default_seed_data


class WebPushTests(unittest.TestCase):
    def setUp(self):
        self.db = default_seed_data()
        self.db.update(
            {
                "operators": [
                    {"uid": "operator-a", "email": "operator-a@example.test"},
                    {"uid": "operator-b", "email": "operator-b@example.test"},
                ],
                "lotteries": [
                    {
                        "id": "lottery-a",
                        "name": "Blue Car",
                        "operatorEmail": "operator-a@example.test",
                        "operatorUid": "operator-a",
                        "status": "active",
                        "ticketsSold": 0,
                    },
                    {
                        "id": "lottery-b",
                        "name": "Red Car",
                        "operatorEmail": "operator-b@example.test",
                        "operatorUid": "operator-b",
                        "status": "active",
                        "ticketsSold": 0,
                    },
                ],
                "participants": [
                    self.participant("customer-a", "+251911000001"),
                    self.participant("customer-b", "+251911000002"),
                ],
                "orders": [
                    self.order("order-a", "lottery-a", "+251911000001"),
                    self.order("order-b", "lottery-b", "+251911000002"),
                ],
                "admin_notifications": [],
                "customer_notifications": [],
                "push_subscriptions": [],
                "operator_audit_logs": [],
            }
        )
        self.client = TestClient(main.app)
        self.addCleanup(self.client.close)
        self.get_all_patch = patch.object(main.store, "get_all", return_value=self.db)
        self.save_all_patch = patch.object(main.store, "save_all")
        self.get_all_patch.start()
        self.save_all_patch.start()
        self.addCleanup(self.get_all_patch.stop)
        self.addCleanup(self.save_all_patch.stop)
        with main._CUSTOMER_PUSH_RATE_LOCK:
            main._CUSTOMER_PUSH_REQUESTS.clear()

    @staticmethod
    def participant(participant_id, phone):
        compact_phone = main.normalize_phone_key(phone)
        return {
            "id": participant_id,
            "participantName": participant_id,
            "phoneNumber": phone,
            "compactPhone": compact_phone,
            "pinHash": "configured-pin",
            "sessionVersion": 0,
        }

    @staticmethod
    def order(order_id, lottery_id, phone):
        return {
            "id": order_id,
            "lotteryId": lottery_id,
            "status": "PAID",
            "participantName": order_id,
            "phoneNumber": phone,
            "ticketNumbers": ["0001"],
        }

    def authorize_operator(self, email):
        self.client.cookies.set(
            main.SESSION_COOKIE_NAME,
            main._sign_session({"email": email, "exp": 4_102_444_800}),
        )

    def authorize_customer(self, participant_id, phone):
        self.client.cookies.set(
            main.CUSTOMER_SESSION_COOKIE,
            main._sign_customer_session(
                participant_id,
                main.normalize_phone_key(phone),
            ),
        )

    @staticmethod
    def ajax_headers():
        return {
            "X-Requested-With": "XMLHttpRequest",
            "Origin": "http://testserver",
        }

    @staticmethod
    def valid_vapid_values():
        vapid = Vapid()
        vapid.generate_keys()
        public_key = base64.urlsafe_b64encode(
            vapid.public_key.public_bytes(
                encoding=serialization.Encoding.X962,
                format=serialization.PublicFormat.UncompressedPoint,
            )
        ).decode("ascii").rstrip("=")
        private_key = vapid.private_pem().decode("utf-8")
        return public_key, private_key

    def valid_vapid_config(self):
        public_key, private_key = self.valid_vapid_values()
        return patch.object(
            main,
            "_read_vapid_settings",
            return_value={
                "VAPID_PUBLIC_KEY": public_key,
                "VAPID_PRIVATE_KEY": private_key,
                "VAPID_SUBJECT": "mailto:push@example.test",
            },
        )

    @staticmethod
    def subscription_payload(index):
        p256dh = base64.urlsafe_b64encode(b"\x04" + bytes(64)).decode().rstrip("=")
        auth = base64.urlsafe_b64encode(bytes([index % 255]) * 16).decode().rstrip("=")
        return {
            "endpoint": f"https://fcm.googleapis.com/fcm/send/device-{index}",
            "keys": {"p256dh": p256dh, "auth": auth},
            "userAgent": "test browser",
        }

    def test_operator_broadcast_targets_only_its_own_members(self):
        self.authorize_operator("operator-a@example.test")
        self.db["push_subscriptions"] = [
            {
                "id": "push-a",
                "participantId": "customer-a",
                "endpoint": "https://fcm.googleapis.com/fcm/send/customer-a",
                "keys": {"p256dh": "key-a", "auth": "auth-a"},
            },
            {
                "id": "push-b",
                "participantId": "customer-b",
                "endpoint": "https://fcm.googleapis.com/fcm/send/customer-b",
                "keys": {"p256dh": "key-b", "auth": "auth-b"},
            },
        ]
        with self.valid_vapid_config(), patch.object(
            main,
            "_send_web_push_notification",
            return_value={"status": "DELIVERED", "httpStatus": 201, "error": ""},
        ) as send_push:
            response = self.client.post(
                "/api/operator/broadcasts",
                headers=self.ajax_headers(),
                json={
                    "title": "Lottery update",
                    "body": "A message for our members.",
                    "channel": "Push (free)",
                    "url": "/lottery/lottery-a",
                    "audienceType": "ALL",
                    "participantIds": [],
                    "sendMode": "NOW",
                    "scheduledAt": None,
                },
            )

        self.assertEqual(response.status_code, 201, response.text)
        self.assertEqual(send_push.call_count, 1)
        self.assertEqual(
            send_push.call_args.args[0]["endpoint"],
            "https://fcm.googleapis.com/fcm/send/customer-a",
        )
        self.assertEqual(
            {row["recipientParticipantId"] for row in self.db["customer_notifications"]},
            {"customer-a"},
        )
        self.assertEqual(self.db["customer_notifications"][0]["inboxStatus"], "DELIVERED")
        payload = send_push.call_args.args[1]
        self.assertEqual(set(payload), {"title", "body", "icon", "url"})
        self.assertEqual(payload["url"], "/lottery/lottery-a")
        self.assertNotIn("customer-a", str(payload))
        self.assertFalse(any("fee" in key.lower() or "payment" in key.lower() for key in payload))
        self.assertNotIn("private.pem", response.text)
        coverage = self.client.get("/api/operator/broadcasts")
        self.assertEqual(coverage.status_code, 200, coverage.text)
        self.assertEqual(coverage.json()["pushCoverage"], {"enabled": 1, "total": 1})

    def test_operator_broadcast_defaults_to_push_and_inboxes_no_subscription_members(self):
        self.authorize_operator("operator-a@example.test")
        with self.valid_vapid_config():
            response = self.client.post(
                "/api/operator/broadcasts",
                headers=self.ajax_headers(),
                json={
                    "title": "Member update",
                    "body": "A general lottery update.",
                    "audienceType": "ALL",
                    "participantIds": [],
                    "sendMode": "NOW",
                    "scheduledAt": None,
                },
            )

        self.assertEqual(response.status_code, 201, response.text)
        self.assertEqual(response.json()["notification"]["channel"], "Push (free)")
        self.assertNotIn("private.pem", response.text)
        recipient = self.db["customer_notifications"][0]
        self.assertEqual(recipient["pushStatus"], "NO_SUBSCRIPTION")
        self.assertEqual(recipient["inboxStatus"], "DELIVERED")
        self.assertEqual(self.db["admin_notifications"][0]["status"], "SENT")
        audit = next(
            log
            for log in self.db["operator_audit_logs"]
            if log["action"] == "OPERATOR_BROADCAST_CREATED"
        )
        self.assertEqual(audit["action"], "OPERATOR_BROADCAST_CREATED")
        self.assertEqual(audit["actorEmail"], "operator-a@example.test")
        self.assertIn("via Push (free)", audit["summary"])
        self.assertIn("(1)", audit["summary"])
        self.assertTrue(audit["timestampIso"])

        operator_history = self.client.get("/api/operator/broadcasts")
        self.assertEqual(operator_history.status_code, 200, operator_history.text)
        history = operator_history.json()
        self.assertEqual(history["summary"]["pushDelivered"], 0)
        self.assertEqual(history["summary"]["pushNotReachable"], 1)
        self.assertEqual(history["notifications"][0]["metrics"]["pushNotReachable"], 1)

        self.authorize_customer("customer-a", "+251911000001")
        inbox = self.client.get("/api/customer/messages")
        self.assertEqual(inbox.status_code, 200, inbox.text)
        message = next(
            item
            for item in inbox.json()["messages"]
            if item.get("notificationId") == recipient["notificationId"]
        )
        self.assertEqual(message["title"], "Member update")
        self.assertEqual(message["url"], "/dashboard")

    def test_operator_broadcast_rejects_in_app_channels(self):
        self.authorize_operator("operator-a@example.test")
        for channel in ("In-App", "In-App + Push", "Both"):
            response = self.client.post(
                "/api/operator/broadcasts",
                headers=self.ajax_headers(),
                json={
                    "title": "Member update",
                    "body": "A general lottery update.",
                    "channel": channel,
                    "audienceType": "ALL",
                    "participantIds": [],
                    "sendMode": "NOW",
                    "scheduledAt": None,
                },
            )
            self.assertEqual(response.status_code, 422, response.text)
        self.assertFalse(self.db["customer_notifications"])

    def test_operator_b_cannot_send_to_operator_a_members(self):
        self.authorize_operator("operator-b@example.test")
        with self.valid_vapid_config():
            response = self.client.post(
                "/api/operator/broadcasts",
                headers=self.ajax_headers(),
                json={
                    "title": "Wrong audience",
                    "body": "Should not reach operator A members.",
                    "channel": "Push (free)",
                    "audienceType": "SELECTED",
                    "participantIds": ["customer-a"],
                    "sendMode": "NOW",
                    "scheduledAt": None,
                },
            )

        self.assertEqual(response.status_code, 422)
        self.assertFalse(self.db["customer_notifications"])

    def test_customer_cannot_subscribe_more_than_five_devices(self):
        self.authorize_customer("customer-a", "+251911000001")
        with self.valid_vapid_config():
            responses = [
                self.client.post(
                    "/api/customer/push/subscribe",
                    headers=self.ajax_headers(),
                    json=self.subscription_payload(index),
                )
                for index in range(1, 7)
            ]

        self.assertEqual([response.status_code for response in responses], [200] * 5 + [409])
        self.assertEqual(len(self.db["push_subscriptions"]), 5)

    def test_missing_vapid_keys_disable_push_without_crashing(self):
        self.authorize_customer("customer-a", "+251911000001")
        with patch.object(
            main,
            "_read_vapid_settings",
            return_value={name: "" for name in main.VAPID_ENV_NAMES},
        ):
            response = self.client.get("/api/customer/push/public-key")

        self.assertEqual(response.status_code, 200, response.text)
        self.assertFalse(response.json()["enabled"])
        self.assertEqual(response.json()["detail"], "VAPID_PUBLIC_KEY missing")

    def test_quoted_private_key_path_with_spaces_loads(self):
        public_key, private_key = self.valid_vapid_values()
        with tempfile.TemporaryDirectory(prefix="vapid keys ") as temp_dir:
            path = Path(temp_dir) / "private key.pem"
            path.write_text(private_key, encoding="utf-8")
            dotenv_parsed_path = str(path).replace("\\v", "\v")
            vapid, diagnostic = main._load_web_push_vapid(
                {
                    "VAPID_PUBLIC_KEY": public_key,
                    "VAPID_PRIVATE_KEY": f'"{dotenv_parsed_path}"',
                    "VAPID_SUBJECT": "mailto:push@example.test",
                }
            )

        self.assertIsNotNone(vapid)
        self.assertIsNone(diagnostic)

    def test_relative_private_key_path_resolves_from_project_root(self):
        public_key, private_key = self.valid_vapid_values()
        with tempfile.TemporaryDirectory(prefix="vapid root ") as temp_dir:
            root = Path(temp_dir)
            (root / "private keys").mkdir()
            (root / "private keys" / "signing.pem").write_text(
                private_key, encoding="utf-8"
            )
            with patch.object(main, "BASE_DIR", root):
                vapid, diagnostic = main._load_web_push_vapid(
                    {
                        "VAPID_PUBLIC_KEY": public_key,
                        "VAPID_PRIVATE_KEY": "private keys/signing.pem",
                        "VAPID_SUBJECT": "mailto:push@example.test",
                    }
                )

        self.assertIsNotNone(vapid)
        self.assertIsNone(diagnostic)

    def test_missing_private_key_file_reports_only_resolved_path(self):
        public_key, _ = self.valid_vapid_values()
        with tempfile.TemporaryDirectory(prefix="vapid missing ") as temp_dir:
            path = Path(temp_dir) / "missing private.pem"
            vapid, diagnostic = main._load_web_push_vapid(
                {
                    "VAPID_PUBLIC_KEY": public_key,
                    "VAPID_PRIVATE_KEY": f'"{path}"',
                    "VAPID_SUBJECT": "https://example.test",
                }
            )

        self.assertIsNone(vapid)
        self.assertEqual(diagnostic["code"], "VAPID_PRIVATE_KEY_FILE_NOT_FOUND")
        self.assertEqual(
            diagnostic["message"],
            f"VAPID_PRIVATE_KEY file not found at {path.resolve()}",
        )

    def test_mismatched_vapid_key_pair_is_rejected(self):
        public_key, _ = self.valid_vapid_values()
        _, different_private_key = self.valid_vapid_values()
        vapid, diagnostic = main._load_web_push_vapid(
            {
                "VAPID_PUBLIC_KEY": public_key,
                "VAPID_PRIVATE_KEY": different_private_key,
                "VAPID_SUBJECT": "mailto:push@example.test",
            }
        )

        self.assertIsNone(vapid)
        self.assertEqual(diagnostic["message"], "VAPID key pair invalid")

    def test_private_key_content_is_never_returned_or_logged(self):
        secret = "PRIVATE-KEY-CONTENT-MUST-NOT-LEAK"
        self.authorize_customer("customer-a", "+251911000001")
        invalid_settings = {
            "VAPID_PUBLIC_KEY": "not-a-public-key",
            "VAPID_PRIVATE_KEY": secret,
            "VAPID_SUBJECT": "mailto:push@example.test",
        }
        with patch.object(main, "_read_vapid_settings", return_value=invalid_settings):
            response = self.client.get("/api/customer/push/public-key")

        self.assertEqual(response.status_code, 200)
        self.assertNotIn(secret, response.text)
        self.assertEqual(response.json()["detail"], "VAPID_PRIVATE_KEY invalid")
        with patch.object(main, "_read_vapid_settings", return_value=invalid_settings), patch.object(
            main, "_VAPID_DIAGNOSTIC_LOGGED", False
        ), self.assertLogs(level="WARNING") as captured:
            main._log_web_push_configuration_once()
        self.assertNotIn(secret, "\n".join(captured.output))

    def test_push_410_removes_stale_subscription(self):
        subscription = {
            "id": "push-device-a",
            "participantId": "customer-a",
            "endpoint": "https://fcm.googleapis.com/fcm/send/stale",
            "keys": {"auth": "auth", "p256dh": "key"},
            "userAgent": "test",
        }
        campaign = {
            "id": "campaign-a",
            "operatorEmail": "operator-a@example.test",
            "createdBy": "operator-a@example.test",
            "channel": "Push (free)",
            "title": "Draw update",
            "body": "The draw is complete.",
            "status": "QUEUED",
            "scheduledAt": datetime.now(timezone.utc).isoformat(),
        }
        recipient = {
            "id": "recipient-a",
            "notificationId": "campaign-a",
            "recipientParticipantId": "customer-a",
            "pushStatus": "PENDING",
        }
        self.db["push_subscriptions"] = [subscription]
        self.db["admin_notifications"] = [campaign]
        self.db["customer_notifications"] = [recipient]

        with patch.object(
            main,
            "_send_web_push_notification",
            return_value={"status": "GONE", "httpStatus": 410, "error": ""},
        ):
            main._dispatch_admin_notification_campaign("campaign-a")

        self.assertEqual(self.db["push_subscriptions"], [])
        self.assertEqual(self.db["customer_notifications"][0]["pushStatus"], "FAILED")

    def test_unexpected_push_errors_do_not_log_or_persist_the_vapid_key(self):
        private_key = "private-key-that-must-not-leak"
        self.db["push_subscriptions"] = [
            {
                "id": "push-device-a",
                "participantId": "customer-a",
                "endpoint": "https://fcm.googleapis.com/fcm/send/device-a",
                "keys": {"auth": "auth", "p256dh": "key"},
            }
        ]
        self.db["admin_notifications"] = [
            {
                "id": "campaign-secret",
                "operatorEmail": "operator-a@example.test",
                "createdBy": "operator-a@example.test",
                "channel": "Push (free)",
                "title": "Draw update",
                "body": "The draw is complete.",
                "status": "QUEUED",
                "scheduledAt": datetime.now(timezone.utc).isoformat(),
            }
        ]
        self.db["customer_notifications"] = [
            {
                "id": "recipient-secret",
                "notificationId": "campaign-secret",
                "recipientParticipantId": "customer-a",
                "pushStatus": "PENDING",
            }
        ]

        with self.assertLogs(level="ERROR") as captured, patch.object(
            main,
            "_send_web_push_notification",
            side_effect=RuntimeError(private_key),
        ):
            main._dispatch_admin_notification_campaign("campaign-secret")

        self.assertNotIn(private_key, "\n".join(captured.output))
        self.assertNotIn(
            private_key,
            str(self.db["admin_notifications"][0]),
        )


class DotenvLoadingTests(unittest.TestCase):
    def test_exact_vapid_environment_names_are_used(self):
        self.assertEqual(
            main.VAPID_ENV_NAMES,
            ("VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"),
        )

    def test_parser_handles_bom_crlf_quotes_spaces_and_trailing_whitespace(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir) / "python_app"
            app_dir.mkdir()
            dotenv_path = app_dir / ".env"
            dotenv_path.write_bytes(
                (
                    '\ufeffVAPID_PUBLIC_KEY = "public-value"   \r\n'
                    "VAPID_PRIVATE_KEY = 'private-value' \t\r\n"
                    'VAPID_SUBJECT = "mailto:push@example.test"   \r\n'
                ).encode("utf-8")
            )

            loaded_path, values = main._read_dotenv_file(app_dir / "main.py")

        self.assertEqual(loaded_path, dotenv_path)
        self.assertEqual(values["VAPID_PUBLIC_KEY"], "public-value")
        self.assertEqual(values["VAPID_PRIVATE_KEY"], "private-value")
        self.assertEqual(values["VAPID_SUBJECT"], "mailto:push@example.test")

    def test_app_and_project_root_paths_work_from_an_unrelated_cwd(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            project_root = Path(temp_dir) / "project"
            app_dir = project_root / "python_app"
            other_cwd = Path(temp_dir) / "elsewhere"
            app_dir.mkdir(parents=True)
            other_cwd.mkdir()
            app_env = app_dir / ".env"
            root_env = project_root / ".env"
            app_env.write_text("SOURCE=python_app\r\n", encoding="utf-8")
            root_env.write_text("SOURCE=project_root\r\n", encoding="utf-8")

            original_cwd = Path.cwd()
            os.chdir(other_cwd)
            try:
                loaded_path, values = main._read_dotenv_file(app_dir / "main.py")
                self.assertEqual(loaded_path, app_env)
                self.assertEqual(values["SOURCE"], "python_app")

                app_env.unlink()
                loaded_path, values = main._read_dotenv_file(app_dir / "main.py")
                self.assertEqual(loaded_path, root_env)
                self.assertEqual(values["SOURCE"], "project_root")
            finally:
                os.chdir(original_cwd)

    def test_environment_file_is_applied_before_other_settings_are_read(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir) / "python_app"
            app_dir.mkdir()
            dotenv_path = app_dir / ".env"
            dotenv_path.write_text(
                "TEST_STARTUP_SETTING=loaded\r\n"
                "VAPID_PUBLIC_KEY=read-at-request-time\r\n",
                encoding="utf-8",
            )
            with patch.dict(os.environ, {}, clear=True):
                loaded_path = main._load_environment_file(app_dir / "main.py")
                self.assertEqual(os.environ["TEST_STARTUP_SETTING"], "loaded")
                self.assertNotIn("VAPID_PUBLIC_KEY", os.environ)

        self.assertEqual(loaded_path, dotenv_path)

    def test_vapid_settings_are_reread_and_empty_environment_uses_file(self):
        first_values = {
            "VAPID_PUBLIC_KEY": "first-public",
            "VAPID_PRIVATE_KEY": "first-private",
            "VAPID_SUBJECT": "mailto:first@example.test",
        }
        second_values = {
            "VAPID_PUBLIC_KEY": "second-public",
            "VAPID_PRIVATE_KEY": "second-private",
            "VAPID_SUBJECT": "mailto:second@example.test",
        }
        with patch.dict(
            os.environ, {name: "" for name in main.VAPID_ENV_NAMES}
        ), patch.object(
            main,
            "_read_dotenv_file",
            side_effect=[
                (Path("first.env"), first_values),
                (Path("second.env"), second_values),
            ],
        ):
            first = main._read_vapid_settings()
            second = main._read_vapid_settings()

        self.assertEqual(first["VAPID_PUBLIC_KEY"], "first-public")
        self.assertEqual(second["VAPID_PUBLIC_KEY"], "second-public")

    def test_startup_logs_file_and_variable_names_only_once(self):
        secret_settings = {
            "VAPID_PUBLIC_KEY": "public-secret",
            "VAPID_PRIVATE_KEY": "private-secret",
            "VAPID_SUBJECT": "mailto:secret@example.test",
        }
        dotenv_path = Path("python_app") / ".env"
        with patch.object(main, "_read_vapid_settings", return_value=secret_settings), patch.object(
            main,
            "_read_dotenv_file",
            return_value=(dotenv_path, {}),
        ), patch.object(main, "_VAPID_DIAGNOSTIC_LOGGED", False), self.assertLogs(
            level="WARNING"
        ) as captured:
            main._log_web_push_configuration_once()
            main._log_web_push_configuration_once()

        self.assertEqual(len(captured.output), 1)
        message = "\n".join(captured.output)
        self.assertIn(str(dotenv_path), message)
        self.assertIn("VAPID_PUBLIC_KEY", message)
        self.assertIn("VAPID_PRIVATE_KEY", message)
        self.assertIn("VAPID_SUBJECT", message)
        self.assertNotIn("public-secret", message)
        self.assertNotIn("private-secret", message)
        self.assertNotIn("secret@example.test", message)


if __name__ == "__main__":
    unittest.main()
