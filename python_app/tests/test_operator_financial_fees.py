import re
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from fastapi.testclient import TestClient

import app.store as store_module
import main
from app.store import default_seed_data


class OperatorFinancialFeeTests(unittest.TestCase):
    def setUp(self):
        self.db = default_seed_data()
        self.db.update(
            {
                "operators": [
                    {"uid": "operator-1", "email": "operator@example.test"},
                ],
                "lotteries": [
                    {
                        "id": "lottery-1",
                        "name": "Yuan Up",
                        "operatorEmail": "operator@example.test",
                        "operatorUid": "operator-1",
                        "status": "active",
                        "ticketPriceEtb": 3000,
                        "drawDateDisplay": "Jan 01, 2027",
                        "totalTickets": 10,
                        "ticketsSold": 3,
                    }
                ],
                "orders": [
                    {
                        "id": "paid-order",
                        "lotteryId": "lottery-1",
                        "status": "PAID",
                        "paymentChannel": "Cash / In-Person",
                        "ticketNumbers": ["0001", "0002", "0003"],
                        "ticketIds": ["ticket-1", "ticket-2", "ticket-3"],
                        "approvedAt": datetime.now(
                            timezone(timedelta(hours=3))
                        ).isoformat(),
                        "serviceFeeEtb": 150,
                        "totalPaidEtb": 9150,
                    },
                    {
                        "id": "pending-order",
                        "lotteryId": "lottery-1",
                        "status": "PENDING",
                        "ticketNumbers": ["0004"],
                        "ticketIds": ["ticket-4"],
                        "ticketPriceEtb": 3000,
                        "serviceFeeEtb": 150,
                        "totalPaidEtb": 3150,
                    },
                ],
            }
        )
        self.client = TestClient(main.app)
        self.addCleanup(self.client.close)
        self.get_all_patch = patch.object(main.store, "get_all", return_value=self.db)
        self.get_all_patch.start()
        self.addCleanup(self.get_all_patch.stop)

    def test_three_paid_tickets_and_one_pending_ticket_collect_150_etb(self):
        token = main._sign_session(
            {"email": "operator@example.test", "exp": 4_102_444_800}
        )
        self.client.cookies.set(main.SESSION_COOKIE_NAME, token)

        with patch.object(store_module, "SERVICE_FEE_PER_TICKET_ETB", 50):
            response = self.client.get("/api/operator/financials")

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(
            response.json()["summaries"][0]["serviceFeesCollectedEtb"],
            150,
        )
        summary = response.json()["summaries"][0]
        self.assertEqual(summary["cashApprovedEtb"], 9000)
        self.assertEqual(summary["grandTotalRevenueEtb"], 9000)
        self.assertEqual(summary["platformServiceFeeThisMonthEtb"], 150)

    def test_customer_order_charges_ticket_price_only_and_public_responses_hide_fee(self):
        self.db["orders"] = []
        self.db["lotteries"][0]["ticketsSold"] = 0
        self.db["participants"] = [
            {
                "id": "customer-1",
                "compactPhone": "+251911482910",
                "phoneNumber": "+251 911 482 910",
                "participantName": "Test Buyer",
                "pinHash": "configured",
                "sessionVersion": 0,
            }
        ]
        token = main._sign_customer_session("customer-1", "+251911482910")
        self.client.cookies.set(main.CUSTOMER_SESSION_COOKIE, token)

        with patch.object(main, "SERVICE_FEE_PER_TICKET_ETB", 50):
            response = self.client.post(
                "/api/orders",
                json={
                    "lotteryId": "lottery-1",
                    "participantName": "Test Buyer",
                    "phoneNumber": "+251 911 482 910",
                    "ticketNumbers": ["0001", "0002", "0003"],
                    "transactionRef": "TEST-REF-003",
                },
            )

        self.assertEqual(response.status_code, 201, response.text)
        order = response.json()
        self.assertEqual(order["totalPaidEtb"], 9000)
        self.assertNotIn("serviceFeeEtb", order)
        stored_order = self.db["orders"][0]
        stored_order["serviceFeeEtb"] = 150
        stored_order["totalPaidEtb"] = 9150
        self.db["sms_receipts"] = [
            {
                "id": "sms-1",
                "orderId": stored_order["id"],
                "phoneNumber": stored_order["phoneNumber"],
                "amountPaidEtb": 9150,
                "message": "Paid 9,150 ETB including service fee.",
            }
        ]
        detail = self.client.get("/api/orders/" + order["id"])
        state = self.client.get("/api/state")
        customer = self.client.get("/api/customer/me")
        receipts = self.client.get("/api/sms-receipts")
        customer_page = self.client.get("/")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(state.status_code, 200)
        self.assertEqual(customer.status_code, 200)
        self.assertEqual(receipts.status_code, 200)
        self.assertEqual(customer_page.status_code, 200)
        for payload in (
            order,
            detail.json(),
            state.json(),
            customer.json(),
            receipts.json(),
        ):
            self.assertFalse(_contains_fee_field_or_label(payload))
        receipt = receipts.json()["receipts"][0]
        self.assertEqual(receipt["amountPaidEtb"], 9000)
        self.assertNotRegex(customer_page.text, r"(?i)\b\w*fee\w*\b")


def _contains_fee_field_or_label(value):
    if isinstance(value, dict):
        return any(
            re.search(r"fee", str(key), re.IGNORECASE)
            or _contains_fee_field_or_label(item)
            for key, item in value.items()
        )
    if isinstance(value, list):
        return any(_contains_fee_field_or_label(item) for item in value)
    if isinstance(value, str):
        return bool(re.search(r"\bfees?\b", value, re.IGNORECASE))
    return False


if __name__ == "__main__":
    unittest.main()
