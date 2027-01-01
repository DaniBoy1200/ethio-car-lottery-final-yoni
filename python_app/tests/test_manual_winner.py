import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from fastapi.testclient import TestClient

import main
from app.store import default_seed_data


class ManualWinnerRouteTests(unittest.TestCase):
    def setUp(self):
        self.db = default_seed_data()
        self.db.update(
            {
                "operators": [
                    {"uid": "operator-a", "email": "operator-a@example.test", "name": "Operator A"},
                    {"uid": "operator-b", "email": "operator-b@example.test", "name": "Operator B"},
                ],
                "lotteries": [
                    {
                        "id": "lottery-a",
                        "name": "Blue Car",
                        "operatorEmail": "operator-a@example.test",
                        "operatorUid": "operator-a",
                        "status": "active",
                        "totalTickets": 10,
                        "ticketsSold": 1,
                        "marketValueEtb": 100000,
                    },
                    {
                        "id": "lottery-b",
                        "name": "Red Car",
                        "operatorEmail": "operator-b@example.test",
                        "operatorUid": "operator-b",
                        "status": "active",
                        "totalTickets": 10,
                        "ticketsSold": 1,
                        "marketValueEtb": 100000,
                    },
                ],
                "orders": [
                    {
                        "id": "ORD-A-1",
                        "lotteryId": "lottery-a",
                        "status": "PAID",
                        "participantName": "Alice Example",
                        "phoneNumber": "+251911222333",
                        "ticketNumbers": ["0001"],
                        "ticketIds": ["TKT-A-1"],
                        "country": "Ethiopia",
                        "location": "Bole",
                    },
                    {
                        "id": "ORD-A-PENDING",
                        "lotteryId": "lottery-a",
                        "status": "PENDING",
                        "participantName": "Pending Member",
                        "phoneNumber": "+251911222334",
                        "ticketNumbers": ["0002"],
                        "ticketIds": ["TKT-A-2"],
                    },
                    {
                        "id": "ORD-B-5",
                        "lotteryId": "lottery-b",
                        "status": "PAID",
                        "participantName": "Bob Buyer",
                        "phoneNumber": "+251911333444",
                        "ticketNumbers": ["0005"],
                        "ticketIds": ["TKT-B-5"],
                    },
                ],
                "participants": [],
                "winners": [],
                "prizes": [],
                "draw_results": [],
                "manual_draws": [],
                "operator_audit_logs": [],
                "customer_messages": [],
                "admin_notifications": [],
                "draw_locks": {},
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

    def authorize(self, email):
        self.client.cookies.set(
            main.SESSION_COOKIE_NAME,
            main._sign_session({"email": email, "exp": 4_102_444_800}),
        )

    def authorize_admin(self):
        self.authorize(main.PRIMARY_ADMIN_EMAIL)

    def payload(self, ticket_number="0001"):
        return {
            "lotteryId": "lottery-a",
            "ticketNumber": ticket_number,
            "drawAt": (datetime.now(timezone.utc) - timedelta(minutes=2)).isoformat(),
            "tiktokUrl": "https://www.tiktok.com/@yonicarekub/live",
            "prizeName": "Blue Car",
            "note": "",
            "extraWinners": [],
        }

    def post_winner(self, payload):
        return self.client.post(
            "/api/operator/manual-winners",
            json=payload,
            headers={
                "X-Requested-With": "XMLHttpRequest",
                "Origin": "http://testserver",
            },
        )

    def test_unpaid_or_unsold_ticket_is_rejected(self):
        self.authorize("operator-a@example.test")
        response = self.post_winner(self.payload("0002"))
        self.assertEqual(response.status_code, 422)
        self.assertIn("not sold and paid", response.json()["detail"])

        response = self.post_winner(self.payload("0003"))
        self.assertEqual(response.status_code, 422)
        self.assertIn("not sold and paid", response.json()["detail"])

    def test_ticket_sold_for_another_lottery_is_rejected(self):
        self.authorize("operator-a@example.test")
        response = self.post_winner(self.payload("0005"))
        self.assertEqual(response.status_code, 422)
        self.assertIn("not sold and paid", response.json()["detail"])

    def test_only_one_winner_can_be_recorded_for_a_lottery(self):
        self.authorize("operator-a@example.test")
        first = self.post_winner(self.payload())
        self.assertEqual(first.status_code, 200, first.text)
        self.assertEqual(first.json()["winner"]["source"], "manual")
        self.assertEqual(first.json()["winner"]["participantName"], "Alice E.")
        self.assertEqual(self.db["winners"][0]["country"], "Ethiopia")
        self.assertEqual(self.db["winners"][0]["city"], "Bole")
        self.assertEqual(self.db["lotteries"][0]["status"], "completed")
        self.assertEqual(len(self.db["customer_messages"]), 1)
        self.assertIn("ip", self.db["operator_audit_logs"][0]["details"])

        second = self.post_winner(self.payload())
        self.assertEqual(second.status_code, 409)
        self.assertIn("already has a winner", second.json()["detail"])

    def test_manual_winner_stores_corrected_ticket_holder_location(self):
        self.authorize("operator-a@example.test")
        payload = self.payload()
        payload["winnerCity"] = "Addis Ababa"

        response = self.post_winner(payload)

        self.assertEqual(response.status_code, 200, response.text)
        winner = self.db["winners"][0]
        self.assertEqual(winner["country"], "Ethiopia")
        self.assertEqual(winner["city"], "Addis Ababa")
        self.assertEqual(winner["location"], "Addis Ababa")
        self.assertNotIn("subCity", winner)
        self.assertEqual(
            main._winner_location_display(winner),
            "Ethiopia · Addis Ababa · —",
        )

    def test_legacy_winner_location_displays_dashes_for_missing_parts(self):
        self.assertEqual(
            main._winner_location_display({"country": "Ethiopia"}),
            "Ethiopia · — · —",
        )

    def test_customer_apis_do_not_return_winner_city_or_sub_city(self):
        private_location = {
            "city": "Private City",
            "subCity": "Private Sub-city",
            "country": "Ethiopia",
            "location": "Private Location",
        }
        self.db["winners"] = [
            {
                "auditRef": "DRAW-PRIVATE",
                "drawId": "DRAW-PRIVATE",
                "winningTicketId": "TKT-PRIVATE",
                **private_location,
            }
        ]
        self.db["draw_results"] = [
            {
                "drawId": "DRAW-PRIVATE",
                "winningTicketId": "TKT-PRIVATE",
                "outcomeStatus": "REGISTERED_MATCH",
                **private_location,
            }
        ]
        self.db["prizes"] = [{"prizeId": "PRIZE-PRIVATE", **private_location}]

        state = self.client.get("/api/state")
        self.assertEqual(state.status_code, 200, state.text)
        response_text = state.text
        self.assertNotIn("Private City", response_text)
        self.assertNotIn("Private Sub-city", response_text)
        self.assertNotIn("Private Location", response_text)
        self.assertNotIn('"city"', response_text)
        self.assertNotIn('"subCity"', response_text)

        self.db["participants"] = [
            {
                "id": "customer-private",
                "compactPhone": "+251911222333",
                "phoneNumber": "+251 911 222 333",
                "maskedPhone": "+251 9** *** 333",
                "participantName": "Customer",
                "country": "Ethiopia",
                "location": "Private Location",
                "pinHash": "existing-hash",
                "verified": True,
            }
        ]
        self.client.cookies.set(
            main.CUSTOMER_SESSION_COOKIE,
            main._sign_customer_session("customer-private", "+251911222333"),
        )
        self.db["orders"][0].update(private_location)
        member_history = self.client.get("/api/members-by-lottery")
        self.assertEqual(member_history.status_code, 200, member_history.text)
        self.assertNotIn("Private City", member_history.text)
        self.assertNotIn("Private Sub-city", member_history.text)
        self.assertNotIn("Private Location", member_history.text)

        customer = self.client.get("/api/customer/me")
        self.assertEqual(customer.status_code, 200, customer.text)
        self.assertNotIn("location", customer.json()["customer"])
        self.assertNotIn("Private Location", customer.text)

    def test_operator_cannot_record_a_winner_for_another_operators_lottery(self):
        self.authorize("operator-b@example.test")
        response = self.post_winner(self.payload())
        self.assertEqual(response.status_code, 403)
        self.assertFalse(self.db["winners"])

    def test_only_admin_can_correct_after_24_hours(self):
        self.authorize("operator-a@example.test")
        created = self.post_winner(self.payload())
        self.assertEqual(created.status_code, 200, created.text)
        draw_id = created.json()["draw"]["id"]
        self.db["manual_draws"][0]["createdAt"] = (
            datetime.now(timezone.utc) - timedelta(days=2)
        ).isoformat()
        correction = self.payload()
        correction["reason"] = "Verified the original live replay."
        headers = {
            "X-Requested-With": "XMLHttpRequest",
            "Origin": "http://testserver",
        }

        operator_response = self.client.patch(
            f"/api/operator/manual-winners/{draw_id}",
            json=correction,
            headers=headers,
        )
        self.assertEqual(operator_response.status_code, 403)
        self.assertIn("Only admins can correct", operator_response.json()["detail"])

        self.authorize_admin()
        admin_response = self.client.patch(
            f"/api/admin/manual-winners/{draw_id}",
            json=correction,
            headers=headers,
        )
        self.assertEqual(admin_response.status_code, 200, admin_response.text)
        self.assertEqual(self.db["operator_audit_logs"][0]["action"], "MANUAL_WINNER_CORRECTED")

    def test_admin_void_removes_manual_winner_from_public_winners(self):
        self.authorize("operator-a@example.test")
        created = self.post_winner(self.payload())
        self.assertEqual(created.status_code, 200, created.text)
        draw_id = created.json()["draw"]["id"]
        headers = {
            "X-Requested-With": "XMLHttpRequest",
            "Origin": "http://testserver",
        }
        operator_response = self.client.post(
            f"/api/admin/manual-winners/{draw_id}/void",
            json={"reason": "Audit review confirmed a recording error."},
            headers=headers,
        )
        self.assertEqual(operator_response.status_code, 403)

        self.authorize_admin()
        response = self.client.post(
            f"/api/admin/manual-winners/{draw_id}/void",
            json={"reason": "Audit review confirmed a recording error."},
            headers=headers,
        )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(self.db["manual_draws"][0]["status"], "VOID")
        self.assertEqual(main._public_winner_records(self.db), [])

    def test_automatic_draw_endpoints_return_403_when_disabled(self):
        self.client.cookies.clear()
        with patch.object(main, "AUTOMATED_DRAW_ENABLED", False):
            requests = [
                self.client.get("/api/live-draw/showcase"),
                self.client.post(
                    "/api/draws/verify",
                    json={"lotteryId": "lottery-a", "combination": "0001"},
                ),
                self.client.post("/api/draws/lock", json={"lotteryId": "lottery-a"}),
                self.client.post(
                    "/api/draws",
                    json={"lotteryId": "lottery-a", "lockId": "LOCK-1"},
                ),
                self.client.post(
                    "/api/draws/backup",
                    json={"lotteryId": "lottery-a", "lockId": "LOCK-1"},
                ),
                self.client.post(
                    "/api/draws/winner-sms",
                    json={
                        "lotteryId": "lottery-a",
                        "lockId": "LOCK-1",
                        "ticketId": "TKT-A-1",
                    },
                ),
            ]
        for response in requests:
            with self.subTest(path=response.request.url.path):
                self.assertEqual(response.status_code, 403, response.text)
                self.assertEqual(response.json()["detail"], "Automatic draw is disabled.")

    def test_manual_winner_cannot_be_reopened_or_automatically_drawn(self):
        self.authorize("operator-a@example.test")
        created = self.post_winner(self.payload())
        self.assertEqual(created.status_code, 200, created.text)

        toggle = self.client.post("/api/lotteries/lottery-a/toggle")
        self.assertEqual(toggle.status_code, 400)
        self.assertIn("cannot be toggled", toggle.json()["detail"])

        with patch.object(main, "AUTOMATED_DRAW_ENABLED", True):
            lock = self.client.post(
                "/api/draws/lock",
                json={"lotteryId": "lottery-a"},
            )
        self.assertEqual(lock.status_code, 409)
        self.assertIn("manual winner", lock.json()["detail"])


if __name__ == "__main__":
    unittest.main()
