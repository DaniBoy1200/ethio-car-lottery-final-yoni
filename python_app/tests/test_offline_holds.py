import csv
import io
import json
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from fastapi.testclient import TestClient

import app.store as store_module
import main
from app.store import default_seed_data, get_pending_ticket_numbers


class OfflineHoldTests(unittest.TestCase):
    def setUp(self):
        self.db = default_seed_data()
        self.db.update(
            {
                "operators": [
                    {"uid": "operator-a", "email": "a@example.test"},
                    {"uid": "operator-b", "email": "b@example.test"},
                ],
                "admins": [],
                "lotteries": [
                    {
                        "id": "lottery-a",
                        "name": "Yuan Up",
                        "trim": "Premium",
                        "operatorEmail": "a@example.test",
                        "operatorUid": "operator-a",
                        "status": "active",
                        "ticketPriceEtb": 3000,
                        "drawDateIso": (datetime.now(timezone.utc) + timedelta(days=20)).isoformat(),
                        "totalTickets": 100,
                        "ticketsSold": 0,
                        "requireFullSoldBeforeDraw": True,
                    }
                ],
                "orders": [],
                "participants": [],
                "operator_audit_logs": [],
                "operator_notifications": [],
                "draw_results": [],
                "prizes": [],
            }
        )
        self.client = TestClient(main.app)
        self.other_client = TestClient(main.app)
        self.admin_client = TestClient(main.app)
        self.addCleanup(self.client.close)
        self.addCleanup(self.other_client.close)
        self.addCleanup(self.admin_client.close)
        self.get_all_patch = patch.object(main.store, "get_all", return_value=self.db)
        self.save_all_patch = patch.object(main.store, "save_all")
        self.get_all_patch.start()
        self.save_all_patch.start()
        self.addCleanup(self.get_all_patch.stop)
        self.addCleanup(self.save_all_patch.stop)
        self.headers = {
            "Origin": "http://testserver",
            "X-Requested-With": "XMLHttpRequest",
        }
        self._login(self.client, "a@example.test")
        self._login(self.other_client, "b@example.test")
        self._login(self.admin_client, main.PRIMARY_ADMIN_EMAIL)

    @staticmethod
    def _login(client, email):
        client.cookies.set(
            main.SESSION_COOKIE_NAME,
            main._sign_session({"email": email, "exp": 4_102_444_800}),
        )

    def _create_hold(self, client=None, numbers=None, phone="+251 911 111 111"):
        client = client or self.client
        return client.post(
            "/api/operator/offline-holds",
            headers=self.headers,
            json={
                "lotteryId": "lottery-a",
                "participantName": "Test Buyer",
                "phoneNumber": phone,
                "country": "Ethiopia",
                "ticketNumbers": numbers or ["0001"],
                "holdDurationHours": 24,
                "note": "will pay Friday",
                "language": "en",
            },
        )

    def test_hold_blocks_available_number_and_paid_or_pending_numbers_cannot_be_held(self):
        response = self._create_hold()
        self.assertEqual(response.status_code, 201, response.text)
        self.assertEqual(get_pending_ticket_numbers(self.db, "lottery-a"), {"0001"})
        self.assertEqual(self.db["lotteries"][0]["ticketsSold"], 0)
        with patch.object(main, "AUTOMATED_DRAW_ENABLED", True):
            draw_lock = self.client.post(
                "/api/draws/lock",
                headers=self.headers,
                json={"lotteryId": "lottery-a", "lockId": "hold-test-lock"},
            )
        self.assertEqual(draw_lock.status_code, 409)
        self.assertIn("Pending", draw_lock.json()["detail"])
        self.assertEqual(self.db["lotteries"][0]["ticketsSold"], 0)

        duplicate = self._create_hold(numbers=["0001"], phone="+251 912 111 111")
        self.assertEqual(duplicate.status_code, 409)

        self.db["orders"].append(
            {
                "id": "paid-order",
                "lotteryId": "lottery-a",
                "status": "PAID",
                "paymentStatus": "PAID",
                "ticketNumbers": ["0002"],
                "ticketPriceEtb": 3000,
                "paymentChannel": "Cash / In-Person",
            }
        )
        self.db["lotteries"][0]["ticketsSold"] = 1
        sold = self._create_hold(numbers=["0002"], phone="+251 913 111 111")
        self.assertEqual(sold.status_code, 409)

    def test_concurrent_holds_for_same_number_allow_only_one(self):
        clients = [TestClient(main.app), TestClient(main.app)]
        for client in clients:
            self._login(client, "a@example.test")

        def create(client):
            return self._create_hold(client, ["0001"])

        try:
            with ThreadPoolExecutor(max_workers=2) as pool:
                responses = list(pool.map(create, clients))
        finally:
            for client in clients:
                client.close()

        self.assertEqual(sorted(response.status_code for response in responses), [201, 409])
        self.assertEqual(len([order for order in self.db["orders"] if order.get("offlineHold")]), 1)

    def test_partial_payment_adds_ticket_revenue_and_fee_only_when_paid(self):
        created = self._create_hold(numbers=["0001", "0002"])
        self.assertEqual(created.status_code, 201, created.text)
        hold_id = created.json()["hold"]["id"]
        before = self.client.get("/api/operator/financials").json()["summaries"][0]
        self.assertEqual(before["grandTotalRevenueEtb"], 0)
        self.assertEqual(before["serviceFeesCollectedEtb"], 0)

        with patch.object(main, "SERVICE_FEE_PER_TICKET_ETB", 50), patch.object(
            store_module, "SERVICE_FEE_PER_TICKET_ETB", 50
        ):
            paid = self.client.post(
                f"/api/operator/offline-holds/{hold_id}/pay",
                headers=self.headers,
                json={"ticketNumbers": ["0001"], "amountReceivedEtb": 3000},
            )
            summary = self.client.get("/api/operator/financials").json()["summaries"][0]

        self.assertEqual(paid.status_code, 200, paid.text)
        self.assertEqual(paid.json()["order"]["ticketNumbers"], ["0001"])
        self.assertEqual(paid.json()["remainingHold"]["ticketNumbers"], ["0002"])
        self.assertEqual(summary["cashApprovedEtb"], 3000)
        self.assertEqual(summary["grandTotalRevenueEtb"], 3000)
        self.assertEqual(summary["serviceFeesCollectedEtb"], 50)
        self.assertEqual(summary["heldTicketCount"], 1)
        self.assertEqual(summary["heldPotentialEtb"], 3000)
        self.assertEqual(self.db["lotteries"][0]["ticketsSold"], 1)

    def test_release_makes_ticket_available_and_records_reason(self):
        hold_id = self._create_hold().json()["hold"]["id"]
        response = self.client.post(
            f"/api/operator/offline-holds/{hold_id}/release",
            headers=self.headers,
            json={"ticketNumbers": ["0001"], "reason": "did_not_pay"},
        )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(get_pending_ticket_numbers(self.db, "lottery-a"), set())
        self.assertEqual(self.db["orders"][0]["holdReleaseReason"], "did not pay")
        self.assertEqual(self.db["operator_audit_logs"][0]["action"], "OFFLINE_HOLD_RELEASED")

    def test_expired_hold_is_released_during_status_read(self):
        hold_id = self._create_hold().json()["hold"]["id"]
        hold = next(order for order in self.db["orders"] if order["id"] == hold_id)
        hold["holdExpiresAtMs"] = 1

        response = self.client.get("/api/lotteries/lottery-a/availability")

        self.assertEqual(response.status_code, 200, response.text)
        self.assertNotIn("0001", response.json()["pendingTicketNumbers"])
        self.assertEqual(hold["holdStatus"], "EXPIRED")
        self.assertTrue(any(log["action"] == "OFFLINE_HOLD_EXPIRED" for log in self.db["operator_audit_logs"]))

    def test_expiry_cannot_pass_draw_date_and_phone_and_lottery_limits_are_enforced(self):
        created = self._create_hold()
        self.assertEqual(created.status_code, 201, created.text)
        hold_id = created.json()["hold"]["id"]
        self.db["lotteries"][0]["drawDateIso"] = (
            datetime.now(timezone.utc) + timedelta(days=2)
        ).isoformat()
        after_draw = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
        extended = self.client.post(
            f"/api/operator/offline-holds/{hold_id}/extend",
            headers=self.headers,
            json={"holdDurationHours": None, "holdExpiresAtIso": after_draw},
        )
        self.assertEqual(extended.status_code, 400)

        self.db["orders"] = []
        for number in ("0001", "0002"):
            self.assertEqual(
                self._create_hold(numbers=[number]).status_code,
                201,
            )
        phone_limit = self._create_hold(numbers=["0003"])
        self.assertEqual(phone_limit.status_code, 409)

        self.db["orders"] = []
        for index in range(3):
            phone = f"+251 91{index + 1} 111 111"
            numbers = [f"{number:04d}" for number in range(index * 10 + 1, index * 10 + 11)]
            response = self._create_hold(numbers=numbers, phone=phone)
            self.assertEqual(response.status_code, 201, response.text)
        lottery_limit = self._create_hold(numbers=["0031"], phone="+251 914 111 111")
        self.assertEqual(lottery_limit.status_code, 409)

    def test_other_operator_cannot_create_or_change_an_owned_hold(self):
        hold_id = self._create_hold().json()["hold"]["id"]
        create = self._create_hold(self.other_client, ["0002"], "+251 912 111 111")
        self.assertEqual(create.status_code, 403)
        for action, payload in (
            ("pay", {"ticketNumbers": ["0001"], "amountReceivedEtb": 3000}),
            ("extend", {"holdDurationHours": 48}),
            ("release", {"ticketNumbers": ["0001"], "reason": "did_not_pay"}),
        ):
            response = self.other_client.post(
                f"/api/operator/offline-holds/{hold_id}/{action}",
                headers=self.headers,
                json=payload,
            )
            self.assertEqual(response.status_code, 403, response.text)

    def test_customer_responses_hide_hold_details_and_admin_can_force_release(self):
        hold_id = self._create_hold().json()["hold"]["id"]
        availability = self.client.get("/api/lotteries/lottery-a/availability").json()
        state = self.client.get("/api/state").json()
        public_text = str({"availability": availability, "state": state})
        for private_field in ("offlineHold", "holdExpiresAt", "holdNote", "participantName"):
            self.assertNotIn(private_field, public_text)
        self.assertNotIn("serviceFee", json.dumps({"availability": availability, "state": state}))
        self.assertNotIn("service fee", public_text.lower())
        self.assertEqual(
            self.client.get(f"/api/orders/{hold_id}").status_code,
            404,
        )
        admin_page = self.admin_client.get("/admin")
        self.assertEqual(admin_page.status_code, 200, admin_page.text)
        self.assertIn('data-i18n="portal.colOperator"', admin_page.text)
        self.assertIn("a@example.test", admin_page.text)
        self.assertIn('data-i18n="portal.holdForceRelease"', admin_page.text)

        force_release = self.admin_client.post(
            f"/api/admin/orders/{hold_id}/cancel",
            headers=self.headers,
            json={"reason": "Operator requested force release"},
        )
        self.assertEqual(force_release.status_code, 200, force_release.text)
        self.assertEqual(self.db["orders"][0]["holdStatus"], "FORCE_RELEASED")
        self.assertEqual(
            self.db["operator_audit_logs"][0]["action"],
            "OFFLINE_HOLD_FORCE_RELEASED",
        )

    def test_held_member_and_csv_rows_are_not_counted_as_revenue(self):
        self._create_hold().json()["hold"]["id"]
        members = self.client.get("/api/operator/members").json()["rounds"]
        held_tickets = [
            ticket
            for member in members[0]["members"]
            for ticket in member["tickets"]
            if ticket["status"] == "Held"
        ]
        self.assertEqual([ticket["number"] for ticket in held_tickets], ["0001"])

        export = self.client.get("/api/operator/lotteries/lottery-a/export.csv")
        self.assertEqual(export.status_code, 200, export.text)
        rows = list(csv.DictReader(io.StringIO(export.text.lstrip("\ufeff"))))
        held_row = next(row for row in rows if row["Status"] == "Held")
        self.assertEqual(held_row["Base Amount (ETB)"], "0")
        self.assertEqual(held_row["Service Fee (ETB)"], "0")
        self.assertEqual(held_row["Total Amount (ETB)"], "0")
        summary = self.client.get("/api/operator/financials").json()["summaries"][0]
        self.assertEqual(summary["ticketsSold"], 0)
        self.assertEqual(summary["grandTotalRevenueEtb"], 0)


if __name__ == "__main__":
    unittest.main()
