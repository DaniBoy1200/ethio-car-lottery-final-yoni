import base64
import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from fastapi.testclient import TestClient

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
        with patch.object(main, "VAPID_PUBLIC_KEY", "public"), patch.object(
            main, "VAPID_PRIVATE_KEY", "private.pem"
        ), patch.object(main, "VAPID_SUBJECT", "mailto:push@example.test"), patch.object(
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
        with patch.object(main, "VAPID_PUBLIC_KEY", "public"), patch.object(
            main, "VAPID_PRIVATE_KEY", "private.pem"
        ), patch.object(main, "VAPID_SUBJECT", "mailto:push@example.test"):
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
        with patch.object(main, "VAPID_PUBLIC_KEY", "public"), patch.object(
            main, "VAPID_PRIVATE_KEY", "private.pem"
        ), patch.object(main, "VAPID_SUBJECT", "mailto:push@example.test"):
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
        with patch.object(main, "VAPID_PUBLIC_KEY", "public"), patch.object(
            main, "VAPID_PRIVATE_KEY", "private.pem"
        ), patch.object(main, "VAPID_SUBJECT", "mailto:push@example.test"):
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
        with patch.object(main, "VAPID_PUBLIC_KEY", ""), patch.object(
            main, "VAPID_PRIVATE_KEY", ""
        ), patch.object(main, "VAPID_SUBJECT", ""):
            response = self.client.get("/api/customer/push/public-key")

        self.assertEqual(response.status_code, 200, response.text)
        self.assertFalse(response.json()["enabled"])
        self.assertIn("not configured", response.json()["detail"])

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


if __name__ == "__main__":
    unittest.main()
