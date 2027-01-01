import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

import main
from app.store import build_members_by_lottery


class MemberCountryTests(unittest.TestCase):
    def setUp(self):
        self.db = {"participants": [], "orders": [], "operator_notifications": []}
        self.client = TestClient(main.app)
        self.addCleanup(self.client.close)
        self.get_all_patch = patch.object(main.store, "get_all", return_value=self.db)
        self.save_all_patch = patch.object(main.store, "save_all")
        self.get_all_patch.start()
        self.save_all_patch.start()
        self.addCleanup(self.get_all_patch.stop)
        self.addCleanup(self.save_all_patch.stop)

    def test_registration_requires_and_persists_country(self):
        headers = {"Origin": "http://testserver", "X-Requested-With": "XMLHttpRequest"}
        missing_country = self.client.post(
            "/api/customer/register",
            headers=headers,
            json={
                "fullName": "Test Member",
                "phoneNumber": "+251 911 000 111",
                "pin": "1234",
            },
        )
        self.assertEqual(missing_country.status_code, 422)

        response = self.client.post(
            "/api/customer/register",
            headers=headers,
            json={
                "fullName": "Test Member",
                "phoneNumber": "+251 911 000 111",
                "pin": "1234",
                "country": "UAE",
            },
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["customer"]["country"], "UAE")
        self.assertEqual(self.db["participants"][0]["country"], "UAE")

        missing_country = self.client.post(
            "/api/register-phone",
            json={
                "phoneNumber": "+251 911 000 111",
                "participantName": "Test Member",
            },
        )
        self.assertEqual(missing_country.status_code, 422)

        updated = self.client.post(
            "/api/register-phone",
            json={
                "phoneNumber": "+251 911 000 111",
                "participantName": "Test Member",
                "country": "Canada",
            },
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(self.db["participants"][0]["country"], "Canada")

    def test_member_directory_includes_country_and_handles_legacy_accounts(self):
        base_db = {
            "orders": [
                {
                    "id": "ORD-1",
                    "lotteryId": "lot-1",
                    "status": "PAID",
                    "phoneNumber": "+251 911 000 111",
                    "participantName": "Test Member",
                    "ticketNumbers": ["0001"],
                }
            ],
            "lotteries": [{"id": "lot-1", "name": "Test Car", "status": "active"}],
            "draw_results": [],
            "prizes": [],
        }
        with_country = build_members_by_lottery(
            {
                **base_db,
                "participants": [
                    {"compactPhone": "+251 911 000 111", "country": "Kenya"}
                ],
            },
            show_full_phone=True,
        )[0]
        self.assertEqual(with_country["members"][0]["country"], "Kenya")
        self.assertIn("Kenya", with_country["searchText"])

        legacy = build_members_by_lottery(
            {**base_db, "participants": []}
        )[0]
        self.assertEqual(legacy["members"][0]["country"], "")

    def test_member_directory_reads_existing_location_without_assuming_sub_city(self):
        member = build_members_by_lottery(
            {
                "orders": [
                    {
                        "id": "ORD-LOCATION",
                        "lotteryId": "lot-1",
                        "status": "PAID",
                        "phoneNumber": "+251 911 000 111",
                        "participantName": "Test Member",
                        "ticketNumbers": ["0001"],
                        "country": "Ethiopia",
                    }
                ],
                "participants": [
                    {
                        "compactPhone": "+251 911 000 111",
                        "country": "Ethiopia",
                        "location": "Bole, Addis Ababa",
                    }
                ],
                "lotteries": [{"id": "lot-1", "name": "Test Car", "status": "active"}],
                "draw_results": [],
                "prizes": [],
            }
        )[0]["members"][0]

        self.assertEqual(member["country"], "Ethiopia")
        self.assertEqual(member["city"], "Bole, Addis Ababa")
        self.assertEqual(member["subCity"], "")

        structured = build_members_by_lottery(
            {
                "orders": [
                    {
                        "id": "ORD-STRUCTURED",
                        "lotteryId": "lot-1",
                        "status": "PAID",
                        "phoneNumber": "+251 911 000 111",
                        "participantName": "Test Member",
                        "ticketNumbers": ["0001"],
                        "country": "Ethiopia",
                        "city": "Addis Ababa",
                        "subCity": "Bole",
                    }
                ],
                "participants": [],
                "lotteries": [{"id": "lot-1", "name": "Test Car", "status": "active"}],
                "draw_results": [],
                "prizes": [],
            }
        )[0]["members"][0]
        self.assertEqual(structured["city"], "Addis Ababa")
        self.assertEqual(structured["subCity"], "Bole")

    def test_operator_member_location_labels_are_translated_and_phones_stay_masked(self):
        labels = {
            lang: main._template_globals(lang)["operator_i18n"][lang]["portal"]
            for lang in ("en", "am", "om")
        }
        for portal in labels.values():
            self.assertTrue(portal["winnerLocationLabel"])
            self.assertTrue(portal["memberLocationLabel"])

        rounds = main._mask_operator_member_phones(
            build_members_by_lottery(
                {
                    "orders": [
                        {
                            "id": "ORD-MASK",
                            "lotteryId": "lot-1",
                            "status": "PAID",
                            "phoneNumber": "+251 911 000 111",
                            "participantName": "Test Member",
                            "ticketNumbers": ["0001"],
                            "country": "Ethiopia",
                        }
                    ],
                    "participants": [],
                    "lotteries": [{"id": "lot-1", "name": "Test Car", "status": "active"}],
                    "draw_results": [],
                    "prizes": [],
                },
                show_full_phone=True,
            )
        )
        member = rounds[0]["members"][0]
        self.assertEqual(member["phoneNumber"], member["maskedPhone"])
        self.assertNotIn("+251 911 000 111", str(rounds))


if __name__ == "__main__":
    unittest.main()
