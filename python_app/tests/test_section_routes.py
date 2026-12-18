import unittest
from unittest.mock import patch

from starlette.requests import Request

import main


class SectionRouteTests(unittest.TestCase):
    def setUp(self):
        self.db = {
            "lotteries": [],
            "participants": [],
            "orders": [],
            "sms_receipts": [],
            "winners": [],
            "audit_logs": [],
            "prizes": [],
            "draw_results": [],
            "draw_locks": [],
            "customer_messages": [],
            "operator_notifications": [],
        }
        self.get_all_patch = patch.object(main.store, "get_all", return_value=self.db)
        self.save_all_patch = patch.object(main.store, "save_all")
        self.get_all_patch.start()
        self.save_all_patch.start()
        self.addCleanup(self.get_all_patch.stop)
        self.addCleanup(self.save_all_patch.stop)

    @staticmethod
    def _make_request(path: str, query_string: str = "") -> Request:
        return Request(
            {
                "type": "http",
                "method": "GET",
                "path": path,
                "query_string": query_string.encode("utf-8"),
                "headers": [],
            }
        )

    def test_all_section_routes_redirect_and_render(self):
        expected_sections = {
            "/lotteries": ("lotteries", 'id="lotteries"'),
            "/how-it-works": ("how-it-works", 'id="how-it-works"'),
            "/winners": ("winners", 'id="winners"'),
            "/live-draw": ("live-draw", 'id="live-draw-stage"'),
            "/rules": ("rules", 'id="rules"'),
            "/draw-rules": ("rules", 'id="rules"'),
            "/dashboard": ("dashboard", 'id="dashboard"'),
            "/faq": ("faq", 'id="faq"'),
            "/contact": ("contact", 'id="contact"'),
        }

        for path, (expected_section, expected_marker) in expected_sections.items():
            with self.subTest(path=path):
                redirect_resp = main.customer_section_route(
                    self._make_request(path, "lang=am&ref=AGENT1"),
                    ethio_car_lottery_lang=None,
                )
                self.assertEqual(redirect_resp.status_code, 302)
                location = redirect_resp.headers["location"]
                self.assertIn(f"section={expected_section}", location)
                self.assertIn("lang=am", location)
                self.assertIn("ref=AGENT1", location)

                _, qs = location.split("?", 1)
                page_resp = main.customer_home(
                    self._make_request("/", qs),
                    ethio_car_lottery_lang=None,
                )
                self.assertEqual(page_resp.status_code, 200)
                self.assertIn(expected_marker, page_resp.body.decode("utf-8"))

    def test_homepage_renders_active_lotteries_without_footer(self):
        self.db["lotteries"] = [
            {
                "id": "future-draw",
                "name": "Future Car",
                "status": "active",
                "operatorEmail": "operator@example.com",
                "drawDateIso": "2099-12-15T18:00:00+03:00",
                "drawDateDisplay": "Dec 15, 2099 · 6:00 PM EAT",
                "ticketPriceEtb": 2000,
                "trim": "Limited",
                "category": "Flagship SUV",
                "image": "/static/images/test-car.jpg",
                "totalTickets": 500,
                "ticketsSold": 125,
                "carModelYear": 2024,
            },
            {
                "id": "later-draw",
                "name": "Later Car",
                "status": "active",
                "operatorEmail": "operator@example.com",
                "drawDateIso": "2099-12-20T18:00:00+03:00",
                "drawDateDisplay": "Dec 20, 2099 · 6:00 PM EAT",
                "ticketPriceEtb": 2000,
                "trim": "Premium",
                "category": "SUV",
                "image": "/static/images/test-car.jpg",
                "totalTickets": 500,
                "ticketsSold": 300,
                "carModelYear": 2024,
            },
        ]
        response = main.customer_home(
            self._make_request("/", "lang=en"),
            ethio_car_lottery_lang=None,
        )

        self.assertEqual(response.status_code, 200)
        html = response.body.decode("utf-8")
        self.assertIn("Could you be our next car winner?", html)
        self.assertIn('data-home-hero', html)
        self.assertIn('data-toggle-lang="en"', html)
        self.assertIn('data-open-auth="login"', html)
        self.assertIn('src="/static/images/car_land_cruiser_2024_1795673879265.jpg"', html)
        self.assertIn('src="/static/images/car_hyundai_tucson_2024_1795673880237.jpg"', html)
        self.assertIn('src="/static/images/car_mercedes_gle_2024_1795673880580.jpg"', html)
        self.assertNotIn('id="lottery-cards-grid"', html)
        self.assertNotIn('data-open-checkout="future-draw"', html)
        self.assertNotIn("<footer", html)
        self.assertNotIn('href="#"', html)

        listing_response = main.customer_section_route(
            self._make_request("/lotteries", "lang=en"),
            ethio_car_lottery_lang=None,
        )
        self.assertEqual(listing_response.status_code, 200)
        listing_html = listing_response.body.decode("utf-8")
        self.assertIn("Future Car", listing_html)
        self.assertIn("Buy Ticket", listing_html)
        self.assertIn("Flagship SUV", listing_html)
        self.assertIn("Closing Soon", listing_html)
        self.assertIn('id="lottery-filter-tabs"', listing_html)
        self.assertIn('data-open-checkout="future-draw"', listing_html)
        self.assertNotIn("<footer", listing_html)

        customer_response = main.customer_section_route(
            self._make_request("/how-it-works", "lang=en"),
            ethio_car_lottery_lang=None,
        )
        self.assertEqual(customer_response.status_code, 200)
        customer_html = customer_response.body.decode("utf-8")
        self.assertIn("How It Works", customer_html)
        self.assertNotIn("<footer", customer_html)
        self.assertNotIn('href="#"', customer_html)

    def test_winners_page_renders_only_real_draw_winners(self):
        self.db["winners"] = [
            {
                "auditRef": "ECL-SEED",
                "winningTicketId": "TKT-SEED",
                "participantName": "Seed Winner",
                "maskedName": "Seed Winner",
                "ticketNumber": "0001",
                "drawDate": "Jan 1, 2026",
                "carWon": "Seed Car",
                "prizeValueEtb": 1000,
            }
        ]
        response = main.customer_section_route(
            self._make_request("/winners", "lang=en"),
            ethio_car_lottery_lang=None,
        )
        html = response.body.decode("utf-8")
        self.assertIn('id="winners-empty"', html)
        self.assertNotIn("Seed Winner", html)
        self.assertNotIn("results-history", html)
        self.assertNotIn("data-customer-result-filter", html)

        self.db["draw_results"] = [
            {
                "drawId": "ECL-REAL",
                "winningTicketId": "TKT-REAL",
                "outcomeStatus": "REGISTERED_MATCH",
            }
        ]
        self.db["winners"].append(
            {
                "auditRef": "ECL-REAL",
                "winningTicketId": "TKT-REAL",
                "participantName": "Real Winner",
                "maskedName": "Real Winner",
                "ticketNumber": "0042",
                "drawDate": "Dec 18, 2026",
                "carWon": "Real Car",
                "prizeValueEtb": 25000000,
            }
        )
        response = main.customer_section_route(
            self._make_request("/winners", "lang=en"),
            ethio_car_lottery_lang=None,
        )
        html = response.body.decode("utf-8")
        self.assertIn("R***** W.", html)
        self.assertNotIn("Seed Winner", html)
        self.assertNotIn('id="winners-empty"', html)


if __name__ == "__main__":
    unittest.main()
