import re
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

import main
from app.store import default_seed_data


class LotteryPrizeConfigurationTests(unittest.TestCase):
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
                        "trim": "Premium",
                        "category": "Car",
                        "image": "/static/images/test-car.jpg",
                        "operatorEmail": "operator-a@example.test",
                        "operatorUid": "operator-a",
                        "status": "active",
                        "totalTickets": 10,
                        "ticketsSold": 1,
                        "ticketPriceEtb": 3000,
                        "marketValueEtb": 100000,
                        "marketValueDisplay": "100,000 ETB",
                        "drawDateIso": "",
                        "drawDateDisplay": "",
                        "serviceFeeEtb": 50,
                    },
                    {
                        "id": "lottery-b",
                        "name": "Red Car",
                        "trim": "Premium",
                        "category": "Car",
                        "image": "/static/images/test-car.jpg",
                        "operatorEmail": "operator-b@example.test",
                        "operatorUid": "operator-b",
                        "status": "active",
                        "totalTickets": 10,
                        "ticketsSold": 0,
                        "ticketPriceEtb": 3000,
                        "marketValueEtb": 100000,
                        "marketValueDisplay": "100,000 ETB",
                        "drawDateIso": "",
                        "drawDateDisplay": "",
                    },
                ],
                "lottery_prize_configurations": [],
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

    def save_config(self, lottery_id, prizes, **extra):
        payload = {
            "prizes": prizes,
            "showSpecialLabel": True,
            "bannerTitle": "",
        }
        payload.update(extra)
        return self.client.put(
            f"/api/operator/lotteries/{lottery_id}/prize-configuration",
            json=payload,
            headers={
                "X-Requested-With": "XMLHttpRequest",
                "Origin": "http://testserver",
            },
        )

    def test_customer_gets_three_ordered_prizes_and_banner_data(self):
        self.authorize("operator-a@example.test")
        response = self.save_config(
            "lottery-a",
            [
                {"rank": 3, "kind": "cash", "name": "Cash Prize", "amountEtb": 50000, "label": "Cash"},
                {"rank": 1, "kind": "car", "name": "Blue Car", "amountEtb": None, "label": "Grand Prize"},
                {"rank": 2, "kind": "cash", "name": "Cash Prize", "amountEtb": 100000, "label": "Cash"},
            ],
        )
        self.assertEqual(response.status_code, 200, response.text)

        state = self.client.get("/api/state")
        self.assertEqual(state.status_code, 200, state.text)
        lottery = next(item for item in state.json()["lotteries"] if item["id"] == "lottery-a")
        self.assertEqual(
            [prize["rank"] for prize in lottery["prizeConfiguration"]["prizes"]],
            [1, 2, 3],
        )
        self.assertEqual(len(lottery["specialDrawBanner"]["prizes"]), 3)
        self.assertTrue(lottery["specialDrawBanner"]["showSpecialLabel"])
        manual_data = self.client.get("/api/operator/manual-winner-data")
        self.assertEqual(manual_data.status_code, 200, manual_data.text)
        manual_lottery = manual_data.json()["lotteries"][0]
        self.assertEqual(manual_lottery["prizes"][1]["name"], "Cash Prize")
        self.assertEqual(manual_lottery["prizes"][1]["amountEtb"], 100000)

    def test_single_prize_has_no_banner_data(self):
        self.authorize("operator-a@example.test")
        response = self.save_config(
            "lottery-a",
            [{"rank": 1, "kind": "car", "name": "Blue Car", "amountEtb": None, "label": "Grand Prize"}],
        )
        self.assertEqual(response.status_code, 200, response.text)

        state = self.client.get("/api/state")
        lottery = next(item for item in state.json()["lotteries"] if item["id"] == "lottery-a")
        self.assertEqual(len(lottery["prizeConfiguration"]["prizes"]), 1)
        self.assertNotIn("specialDrawBanner", lottery)

    def test_other_operator_cannot_edit_prize_configuration(self):
        self.authorize("operator-b@example.test")
        response = self.save_config(
            "lottery-a",
            [{"rank": 1, "kind": "car", "name": "Blue Car", "amountEtb": None, "label": ""}],
        )
        self.assertEqual(response.status_code, 403)
        self.assertEqual(self.db["lottery_prize_configurations"], [])

    def test_backend_rejects_duplicate_ranks_and_zero_cash_amount(self):
        self.authorize("operator-a@example.test")
        response = self.save_config(
            "lottery-a",
            [
                {"rank": 1, "kind": "car", "name": "Blue Car", "amountEtb": None, "label": ""},
                {"rank": 1, "kind": "cash", "name": "Cash Prize", "amountEtb": 0, "label": ""},
            ],
        )
        self.assertEqual(response.status_code, 422)
        self.assertIn("unique", response.json()["detail"])
        self.assertEqual(self.db["lottery_prize_configurations"], [])

        response = self.save_config(
            "lottery-a",
            [{"rank": 2, "kind": "cash", "name": "Cash Prize", "amountEtb": 0, "label": ""}],
        )
        self.assertEqual(response.status_code, 422)
        self.assertIn("greater than zero", response.json()["detail"])

    def test_customer_state_does_not_expose_fee_fields(self):
        self.authorize("operator-a@example.test")
        self.save_config(
            "lottery-a",
            [
                {"rank": 1, "kind": "car", "name": "Blue Car", "amountEtb": None, "label": "Grand Prize"},
                {"rank": 2, "kind": "other", "name": "Gift", "amountEtb": None, "label": ""},
            ],
        )
        response = self.client.get("/api/state")
        def contains_fee_key(value):
            if isinstance(value, dict):
                return any(
                    "fee" in re.sub(r"[^a-z0-9]", "", str(key).lower())
                    or contains_fee_key(item)
                    for key, item in value.items()
                )
            if isinstance(value, list):
                return any(contains_fee_key(item) for item in value)
            return False

        self.assertFalse(contains_fee_key(response.json()))

    def test_operator_and_customer_templates_render_prize_components(self):
        self.authorize("operator-a@example.test")
        operator_page = self.client.get("/company")
        self.assertEqual(operator_page.status_code, 200, operator_page.text)
        self.assertIn('id="prize-config-lottery"', operator_page.text)

        customer_home = self.client.get("/")
        self.assertEqual(customer_home.status_code, 200, customer_home.text)
        self.assertIn("data-special-draw-featured", customer_home.text)

        customer_detail = self.client.get("/lotteries/lottery-a")
        self.assertEqual(customer_detail.status_code, 200, customer_detail.text)
        self.assertIn('id="lottery-special-draw"', customer_detail.text)


if __name__ == "__main__":
    unittest.main()
