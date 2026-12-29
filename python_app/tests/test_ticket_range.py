import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from app.store import (
    DEFAULT_LOTTERY_TERMS,
    MAX_TICKETS,
    TICKET_GRID_MAX,
    DataStore,
    compute_grid_sold_ticket_numbers,
    default_seed_data,
    format_ticket_number,
    format_ticket_number3,
    parse_ticket_number_001_to_2000,
    ticket_number_width,
)


class TicketRangeTests(unittest.TestCase):
    def test_ticket_widths_for_flexible_totals(self):
        self.assertEqual(ticket_number_width(100), 4)
        self.assertEqual(format_ticket_number(100, 100), "0100")
        self.assertEqual(ticket_number_width(2000), 4)
        self.assertEqual(format_ticket_number(2000, 2000), "2000")
        self.assertEqual(ticket_number_width(100000), 6)
        self.assertEqual(format_ticket_number(100000, 100000), "100000")

    def test_active_lotteries_are_migrated_to_published(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            db_path = Path(temp_dir) / "db.json"
            db_path.write_text(
                json.dumps({
                    "lotteries": [{
                        "id": "yuan-up",
                        "name": "yuan up",
                        "status": "active",
                        "published": False,
                        "operatorEmail": "operator@yonicarekub.com",
                    }]
                }),
                encoding="utf-8",
            )
            loaded = DataStore(db_path).get_all()

        self.assertTrue(loaded["lotteries"][0]["published"])

    def test_operator_emails_are_normalized_when_read_and_written(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            db_path = Path(temp_dir) / "db.json"
            db_path.write_text(
                json.dumps(
                    {
                        "lotteries": [
                            {"id": "owned", "operatorEmail": " Operator@Example.com "}
                        ],
                        "orders": [
                            {"id": "order", "operatorEmail": " OPERATOR@EXAMPLE.COM "}
                        ],
                    }
                ),
                encoding="utf-8",
            )
            data_store = DataStore(db_path)
            loaded = data_store.get_all()
            self.assertEqual(
                loaded["lotteries"][0]["operatorEmail"],
                "operator@example.com",
            )
            self.assertEqual(
                loaded["orders"][0]["operatorEmail"],
                "operator@example.com",
            )

            loaded["orders"][0]["operatorEmail"] = " Another@Example.com "
            data_store.save_all(loaded)
            saved = json.loads(db_path.read_text(encoding="utf-8"))

        self.assertEqual(
            saved["orders"][0]["operatorEmail"],
            "another@example.com",
        )

    def test_ticket_numbers_are_four_digits_and_bounded(self):
        self.assertEqual(MAX_TICKETS, 100000)
        self.assertEqual(TICKET_GRID_MAX, 100000)
        self.assertEqual(format_ticket_number3(1), "0001")
        self.assertEqual(format_ticket_number3(2000), "2000")
        self.assertEqual(parse_ticket_number_001_to_2000("1"), "0001")
        self.assertEqual(parse_ticket_number_001_to_2000("2000"), "2000")
        self.assertIsNone(parse_ticket_number_001_to_2000("0"))
        self.assertEqual(parse_ticket_number_001_to_2000("2001"), "2001")
        self.assertIsNone(parse_ticket_number_001_to_2000("100001"))
        self.assertIsNone(parse_ticket_number_001_to_2000("1-2-3-4"))

    def test_seed_and_loaded_lottery_cap_at_two_thousand(self):
        seed = default_seed_data()
        self.assertEqual(seed["lotteries"], [])
        self.assertTrue(
            all(lottery["totalTickets"] == 2000 for lottery in seed["lotteries"])
        )

        with tempfile.TemporaryDirectory() as temp_dir:
            db_path = Path(temp_dir) / "db.json"
            db_path.write_text(
                json.dumps(
                    {
                        "lotteries": [
                            {
                                "id": "legacy-lottery",
                                "totalTickets": 2400,
                                "startingTicketNumber": "001",
                                "operatorEmail": "operator@example.com",
                            }
                        ]
                    }
                ),
                encoding="utf-8",
            )
            loaded = DataStore(db_path).get_all()

        self.assertEqual(loaded["lotteries"][0]["totalTickets"], 2400)
        self.assertEqual(loaded["lotteries"][0]["startingTicketNumber"], "0001")
        self.assertEqual(loaded["lotteries"][0]["terms"], DEFAULT_LOTTERY_TERMS)
        self.assertEqual(loaded["lotteries"][0]["status"], "active")
        self.assertEqual(loaded["lotteries"][0]["permitNumber"], "")
        self.assertEqual(loaded["lotteries"][0]["inspectionLocation"], "")
        self.assertEqual(loaded["lotteries"][0]["location"], "")

    def test_store_repairs_missing_and_malformed_collections(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            db_path = Path(temp_dir) / "db.json"
            db_path.write_text(
                json.dumps(
                    {
                        "lotteries": [None],
                        "orders": [None],
                        "participants": [None],
                    }
                ),
                encoding="utf-8",
            )
            loaded = DataStore(db_path).get_all()

        self.assertEqual(loaded["lotteries"], [])
        self.assertEqual(loaded["orders"], [])
        self.assertEqual(loaded["participants"], [])
        self.assertIsInstance(loaded["winners"], list)
        self.assertIsInstance(loaded["audit_logs"], list)
        self.assertIsInstance(loaded["draw_locks"], dict)

    def test_full_grid_marks_every_number_sold(self):
        sold = compute_grid_sold_ticket_numbers(
            {"orders": []},
            {"id": "full-lottery", "totalTickets": 2400, "ticketsSold": 2000},
        )
        self.assertEqual(len(sold), 2000)
        self.assertIn("0001", sold)
        self.assertIn("2000", sold)

    def test_operator_can_create_round_without_metadata_or_terms_inputs(self):
        import main

        with tempfile.TemporaryDirectory() as temp_dir:
            temp_store = DataStore(Path(temp_dir) / "db.json")
            db = temp_store.get_all()
            db["operators"] = [
                {"uid": "operator-created-record", "email": "operator@example.com"}
            ]
            payload = main.LotteryCreatePayload(
                name="Example Vehicle",
                trim="Standard Edition",
                category="",
                marketValueEtb=1000000,
                ticketPriceEtb=100,
                totalTickets=2000,
                drawDateLocal="2027-01-20T18:00",
                carModelYear="2027",
            )

            with patch.object(main, "store", temp_store):
                response = main._create_lottery_record(
                    db,
                    {"email": " OPERATOR@EXAMPLE.COM ", "is_admin": False},
                    payload,
                )

        created = json.loads(response.body.decode("utf-8"))
        self.assertEqual(created["terms"], DEFAULT_LOTTERY_TERMS)
        self.assertEqual(created["permitNumber"], "")
        self.assertEqual(created["inspectionLocation"], "")
        self.assertEqual(created["location"], "")
        self.assertEqual(created["specs"], "")
        self.assertEqual(created["category"], "")
        self.assertEqual(created["status"], "active")
        self.assertEqual(created["operatorEmail"], "operator@example.com")
        self.assertEqual(created["operatorUid"], "operator-created-record")
        self.assertTrue(main._is_customer_visible_lottery(created))


if __name__ == "__main__":
    unittest.main()
