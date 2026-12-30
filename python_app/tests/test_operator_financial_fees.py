import unittest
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
                        "ticketPriceEtb": 100,
                        "totalTickets": 10,
                        "ticketsSold": 3,
                    }
                ],
                "orders": [
                    {
                        "id": "paid-order",
                        "lotteryId": "lottery-1",
                        "status": "PAID",
                        "paymentChannel": "Telebirr",
                        "ticketNumbers": ["0001", "0002", "0003"],
                        "ticketIds": ["ticket-1", "ticket-2", "ticket-3"],
                        "serviceFeeEtb": 0,
                        "totalPaidEtb": 300,
                    },
                    {
                        "id": "pending-order",
                        "lotteryId": "lottery-1",
                        "status": "PENDING",
                        "ticketNumbers": ["0004"],
                        "ticketIds": ["ticket-4"],
                        "serviceFeeEtb": 0,
                        "totalPaidEtb": 100,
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
        self.assertEqual(response.json()["summaries"][0]["telebirrApprovedEtb"], 300)


if __name__ == "__main__":
    unittest.main()
