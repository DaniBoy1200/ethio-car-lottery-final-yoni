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

    def test_all_section_routes_render(self):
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
                page_resp = main.customer_section_route(
                    self._make_request(path, "lang=am&ref=AGENT1"),
                    ethio_car_lottery_lang=None,
                )
                self.assertEqual(page_resp.status_code, 200)
                self.assertIn(expected_marker, page_resp.body.decode("utf-8"))

    def test_homepage_renders_active_lotteries_without_hero(self):
        self.db["lotteries"] = [
            {
                "id": "future-draw",
                "name": "Future Car",
                "status": "active",
                "published": True,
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
                "published": True,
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
        self.assertIn("Active Car Lotteries", html)
        self.assertIn('id="lottery-cards-grid"', html)
        self.assertIn('data-toggle-lang="en"', html)
        self.assertIn('data-open-auth="login"', html)
        self.assertIn('data-open-checkout="future-draw"', html)
        self.assertIn('data-open-live-draw', html)
        self.assertIn("Live Car Draw — Watch on Twitch", html)
        self.assertIn('title="Twitch live draw"', html)
        self.assertIn("channel=yonicarekub", html)
        self.assertIn("parent=ethio-car-lottery-final-yoni.onrender.com", html)
        self.assertIn("parent=localhost", html)
        self.assertIn("muted=false", html)
        self.assertIn("Watch on Twitch", html)
        self.assertNotIn('data-home-hero', html)
        self.assertNotIn('data-home-language', html)
        self.assertNotIn('>Home<', html)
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

    def test_ticket_picker_uses_paginated_layout_and_translations(self):
        responses = [
            (
                main.customer_home(
                    self._make_request("/", "lang=en"),
                    ethio_car_lottery_lang=None,
                ),
                "Choose Your Numbers",
                "⚡ Pick one random ticket",
            ),
            (
                main.customer_section_route(
                    self._make_request("/how-it-works", "lang=am"),
                    ethio_car_lottery_lang=None,
                ),
                "የዕድል ትኬቶችዎን ይምረጡ",
                "⚡ ዘፈቀደ አንድ ትኬት ምረጥ",
            ),
            (
                main.customer_section_route(
                    self._make_request("/how-it-works", "lang=om"),
                    ethio_car_lottery_lang=None,
                ),
                "Lakkoofsota Keessan Filadhaa",
                "⚡ Tikeetii tokko tasaa filadhu",
            ),
        ]

        for response, title, random_label in responses:
            with self.subTest(title=title):
                self.assertEqual(response.status_code, 200)
                html = response.body.decode("utf-8")
                self.assertIn(title, html)
                self.assertIn(random_label, html)
                self.assertIn('"pageRangeStatus"', html)
                self.assertIn('id="grid-pagination"', html)
                self.assertIn('id="grid-page-info"', html)
                self.assertIn('id="step1-selected-count"', html)
                self.assertIn('class="grid grid-cols-8 gap-1.5"', html)
                self.assertNotIn("max-h-[420px] overflow-y-auto", html)

    def test_lottery_detail_route_renders_real_lottery(self):
        self.db["lotteries"] = [
            {
                "id": "detail-car",
                "name": "Detail Car",
                "status": "active",
                "published": True,
                "operatorEmail": "operator@example.com",
                "drawDateIso": "2099-12-15T18:00:00+03:00",
                "drawDateDisplay": "Dec 15, 2099 · 6:00 PM EAT",
                "ticketPriceEtb": 2000,
                "trim": "Luxury SUV",
                "category": "SUV",
                "image": "/static/images/test-car.jpg",
                "totalTickets": 500,
                "ticketsSold": 125,
                "marketValueEtb": 10_000_000,
                "marketValueDisplay": "10,000,000 ETB",
                "specs": "Premium interior and all-wheel drive.",
                "terms": "Verified draw terms.",
            }
        ]
        response = main.customer_lottery_detail_route(
            "detail-car",
            self._make_request("/lotteries/detail-car", "lang=en"),
            ethio_car_lottery_lang=None,
        )
        self.assertEqual(response.status_code, 200)
        html = response.body.decode("utf-8")
        self.assertIn("Detail Car", html)
        self.assertIn("Premium interior and all-wheel drive.", html)
        self.assertIn('data-open-checkout="detail-car"', html)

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
