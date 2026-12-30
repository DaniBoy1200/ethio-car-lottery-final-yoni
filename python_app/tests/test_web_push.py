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
                    },
                    {
                        "id": "lottery-b",
                        "name": "Red Car",
                        "operatorEmail": "operator-b@example.test",
                        "operatorUid": "operator-b",
                        "status": "active",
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

    def test_operator_b_cannot_send_to_operator_a_members(self):
        self.authorize_operator("operator-b@example.test")
        response = self.client.post(
            "/api/operator/broadcasts",
            headers=self.ajax_headers(),
            json={
                "title": "Wrong audience",
                "body": "Should not reach operator A members.",
                "channel": "In-App",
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


if __name__ == "__main__":
    unittest.main()
