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


if __name__ == "__main__":
    unittest.main()
