import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.store import default_seed_data
import main


class OperatorAccessTests(unittest.TestCase):
    def setUp(self):
        self.db = {
            "operators": [],
            "operator_applications": [],
            "admins": [],
        }
        self.client = TestClient(main.app)
        self.addCleanup(self.client.close)
        self.get_all_patch = patch.object(main.store, "get_all", return_value=self.db)
        self.save_all_patch = patch.object(main.store, "save_all")
        self.passcode_patch = patch.object(main, "PORTAL_PASSCODE", "shared-admin-passcode")
        self.get_all_patch.start()
        self.save_all_patch.start()
        self.passcode_patch.start()
        self.addCleanup(self.get_all_patch.stop)
        self.addCleanup(self.save_all_patch.stop)
        self.addCleanup(self.passcode_patch.stop)
        with main._operator_login_failures_lock:
            main._operator_login_failures.clear()
            main._operator_login_locked_until.clear()

    def _authorize_admin(self):
        token = main._sign_session(
            {
                "email": main.PRIMARY_ADMIN_EMAIL,
                "exp": 4_102_444_800,
            }
        )
        self.client.cookies.set(main.SESSION_COOKIE_NAME, token)

    def test_operator_sections_include_normalized_email_owned_records_with_legacy_uids(self):
        operator_email = "operator@yonicarekub.com"
        operator_uid = "op-current"
        owned_lottery_id = "owned-active-lottery"
        conflicting_lottery_id = "conflicting-owner-lottery"
        self.db.update(
            {
                "operators": [
                    {"uid": operator_uid, "email": f" {operator_email.upper()} "},
                    {"uid": "op-other", "email": "other@example.com"},
                ],
                "lotteries": [
                    {
                        "id": owned_lottery_id,
                        "name": "Owned Active Lottery",
                        "operatorEmail": f" {operator_email.upper()} ",
                        "operatorUid": "removed-operator",
                        "status": "active",
                        "totalTickets": 100,
                        "ticketsSold": 4,
                        "ticketPriceEtb": 250,
                    },
                    {
                        "id": conflicting_lottery_id,
                        "name": "Conflicting Lottery",
                        "operatorEmail": operator_email,
                        "operatorUid": "op-other",
                        "status": "active",
                        "totalTickets": 100,
                        "ticketsSold": 2,
                        "ticketPriceEtb": 250,
                    },
                ],
                "orders": [
                    {"id": "owned-order", "lotteryId": owned_lottery_id, "status": "PAID"},
                    {"id": "conflicting-order", "lotteryId": conflicting_lottery_id, "status": "PAID"},
                ],
                "admin_notifications": [
                    {
                        "id": "owned-broadcast",
                        "createdBy": f" {operator_email.upper()} ",
                        "createdByUid": "removed-operator",
                        "status": "SENT",
                        "createdAt": "2026-12-01T00:00:00+00:00",
                    },
                    {
                        "id": "conflicting-broadcast",
                        "createdBy": operator_email,
                        "createdByUid": "op-other",
                        "status": "SENT",
                        "createdAt": "2026-12-02T00:00:00+00:00",
                    },
                ],
                "operator_notifications": [
                    {
                        "id": "owned-notification",
                        "type": "RECEIPT_SUBMITTED",
                        "operatorEmail": f" {operator_email.upper()} ",
                        "operatorUid": "removed-operator",
                    },
                    {
                        "id": "conflicting-notification",
                        "type": "RECEIPT_SUBMITTED",
                        "operatorEmail": operator_email,
                        "operatorUid": "op-other",
                    },
                    {"id": "unassigned-notification", "type": "CUSTOMER_REGISTERED"},
                ],
                "customer_notifications": [],
                "operator_audit_logs": [],
                "prizes": [
                    {"prizeId": "owned-prize", "lotteryId": owned_lottery_id},
                    {"prizeId": "conflicting-prize", "lotteryId": conflicting_lottery_id},
                ],
                "draw_results": [
                    {"drawId": "owned-result", "lotteryId": owned_lottery_id},
                    {"drawId": "conflicting-result", "lotteryId": conflicting_lottery_id},
                ],
                "draw_locks": {},
            }
        )
        self.client.cookies.set(
            main.SESSION_COOKIE_NAME,
            main._sign_session(
                {"email": operator_email, "exp": 4_102_444_800}
            ),
        )

        draw = self.client.get("/api/operator/lotteries")
        orders = self.client.get("/api/operator/orders")
        notifications = self.client.get("/api/operator/notifications")
        broadcasts = self.client.get("/api/operator/broadcasts")
        financials = self.client.get("/api/operator/financials")
        financial_export = self.client.get("/api/operator/financials/export.csv")
        prizes = self.client.get("/api/operator/prizes")
        results = self.client.get("/api/operator/results")

        self.assertEqual(draw.status_code, 200, draw.text)
        self.assertEqual([item["id"] for item in draw.json()["lotteries"]], [owned_lottery_id])
        self.assertEqual(orders.status_code, 200, orders.text)
        self.assertEqual([item["id"] for item in orders.json()["orders"]], ["owned-order"])
        self.assertEqual(
            [item["id"] for item in notifications.json()["notifications"]],
            ["owned-notification"],
        )
        self.assertEqual(broadcasts.status_code, 200, broadcasts.text)
        self.assertEqual(
            [item["id"] for item in broadcasts.json()["broadcasts"]],
            ["owned-broadcast"],
        )
        self.assertEqual(financials.status_code, 200, financials.text)
        self.assertEqual(
            [item["lotteryId"] for item in financials.json()["summaries"]],
            [owned_lottery_id],
        )
        self.assertEqual(financial_export.status_code, 200, financial_export.text)
        self.assertIn(owned_lottery_id, financial_export.text)
        self.assertNotIn(conflicting_lottery_id, financial_export.text)
        self.assertEqual(prizes.status_code, 200, prizes.text)
        self.assertEqual(
            [item["prizeId"] for item in prizes.json()["prizes"]],
            ["owned-prize"],
        )
        self.assertEqual(results.status_code, 200, results.text)
        self.assertEqual(
            [item["drawId"] for item in results.json()["results"]],
            ["owned-result"],
        )
        self.assertEqual(self.client.get("/api/admin/notifications").status_code, 403)

    def test_customer_cannot_access_operator_or_admin_section_apis(self):
        self.client.cookies.set(
            main.SESSION_COOKIE_NAME,
            main._sign_session(
                {"email": "customer@example.com", "exp": 4_102_444_800}
            ),
        )
        self.assertEqual(self.client.get("/api/operator/lotteries").status_code, 403)
        self.assertEqual(self.client.get("/api/operator/orders").status_code, 403)
        self.assertEqual(self.client.get("/api/operator/broadcasts").status_code, 403)
        self.assertEqual(self.client.get("/api/operator/financials").status_code, 403)
        self.assertEqual(
            self.client.get("/api/operator/financials/export.csv").status_code,
            403,
        )
        self.assertEqual(self.client.get("/api/operator/prizes").status_code, 403)
        self.assertEqual(self.client.get("/api/operator/results").status_code, 403)
        self.assertEqual(self.client.get("/api/admin/notifications").status_code, 403)
        self.assertEqual(
            self.client.post(
                "/api/admin/operators/assign-unassigned",
                headers={"x-requested-with": "XMLHttpRequest"},
            ).status_code,
            403,
        )

    def test_admin_assignment_migrates_only_unassigned_records(self):
        target_email = "operator@yonicarekub.com"
        self.db.update(
            {
                "operators": [
                    {"uid": "op-target", "email": target_email},
                    {"uid": "op-other", "email": "other@example.com"},
                ],
                "lotteries": [
                    {"id": "unassigned-lottery", "name": "Unassigned"},
                    {"id": "unknown-owner-lottery", "operatorUid": "deleted-operator"},
                    {
                        "id": "other-lottery",
                        "operatorEmail": "other@example.com",
                        "operatorUid": "op-other",
                    },
                ],
                "orders": [
                    {"id": "unassigned-order", "lotteryId": "unassigned-lottery"},
                    {"id": "other-order", "lotteryId": "other-lottery"},
                ],
                "admin_notifications": [
                    {"id": "unassigned-broadcast", "createdBy": ""},
                    {
                        "id": "unknown-owner-broadcast",
                        "createdByUid": "deleted-operator",
                    },
                    {
                        "id": "other-broadcast",
                        "operatorEmail": "other@example.com",
                        "createdBy": "other@example.com",
                        "createdByUid": "op-other",
                    },
                ],
                "operator_notifications": [
                    {
                        "id": "unassigned-notification",
                        "type": "RECEIPT_SUBMITTED",
                        "lotteryId": "unassigned-lottery",
                    },
                    {
                        "id": "other-notification",
                        "type": "RECEIPT_SUBMITTED",
                        "lotteryId": "other-lottery",
                    },
                ],
                "prizes": [
                    {"prizeId": "unassigned-prize", "lotteryId": "unassigned-lottery"},
                    {"prizeId": "other-prize", "lotteryId": "other-lottery"},
                ],
                "draw_results": [
                    {"drawId": "unassigned-result", "lotteryId": "unassigned-lottery"},
                    {"drawId": "other-result", "lotteryId": "other-lottery"},
                ],
            }
        )
        self._authorize_admin()

        response = self.client.post(
            "/api/admin/operators/assign-unassigned",
            headers={
                "x-requested-with": "XMLHttpRequest",
                "origin": "http://testserver",
            },
        )

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["operatorEmail"], target_email)
        self.assertEqual(
            response.json()["assigned"],
            {
                "lotteries": 1,
                "orders": 1,
                "broadcasts": 1,
                "notifications": 1,
                "prizes": 1,
                "results": 1,
            },
        )
        self.assertEqual(
            self.db["lotteries"][0]["operatorEmail"],
            target_email,
        )
        self.assertNotIn("operatorEmail", self.db["lotteries"][1])
        self.assertEqual(
            self.db["orders"][0]["operatorUid"],
            "op-target",
        )
        self.assertEqual(
            self.db["operator_notifications"][1].get("operatorEmail"),
            None,
        )
        self.assertEqual(
            self.db["prizes"][1].get("operatorEmail"),
            None,
        )
        self.assertNotIn(
            "operatorEmail",
            self.db["admin_notifications"][1],
        )

    def test_operator_zero_data_sections_keep_manual_winner_skeleton(self):
        self.db.clear()
        self.db.update(default_seed_data())
        self.db["operators"] = [
            {
                "uid": "op-empty",
                "email": "operator@yonicarekub.com",
                "name": "Company Operator",
                "status": "approved",
            }
        ]
        self.client.cookies.set(
            main.SESSION_COOKIE_NAME,
            main._sign_session(
                {"email": "operator@yonicarekub.com", "exp": 4_102_444_800}
            ),
        )

        response = self.client.get("/operator", follow_redirects=True)

        self.assertEqual(response.status_code, 200)
        html = response.text
        self.assertIn('data-portal-section="draw"', html)
        self.assertIn('id="manual-winner-form"', html)
        self.assertIn('id="manual-winner-history-body"', html)
        self.assertNotIn('id="execute-draw-form"', html)
        self.assertNotIn('id="draw-lock-pool-btn"', html)
        for status_tab in ("all", "pending", "confirmed", "declined", "cancelled"):
            self.assertIn(f'data-portal-order-tab="{status_tab}"', html)
        self.assertIn('placeholder="Search order ID, ref, agent, phone..."', html)
        self.assertIn('data-open-offline-booking', html)
        for column in (
            "Order Reference",
            "Vehicle",
            "Tickets",
            "Receipt",
            "Actions",
        ):
            self.assertIn(column, html)
        self.assertIn('id="portal-offline-modal"', html)
        self.assertIn('id="admin-notification-form"', html)
        self.assertIn('id="notification-history-body"', html)
        self.assertIn('data-export-financial-summary disabled', html)
        self.assertIn('data-portal-section="prizes"', html)
        self.assertIn('data-portal-section="results"', html)
        self.assertNotIn('data-portal-result-filter="all"', html)

    def test_company_portal_shows_all_lotteries_and_allows_management(self):
        self.db.clear()
        self.db.update(default_seed_data())
        lottery_id = "test-lottery-001"
        self.db["lotteries"] = [
            {
                "id": lottery_id,
                "name": "test vehicle",
                "trim": "test edition",
                "category": "SUV",
                "image": "/static/images/test-car.jpg",
                "marketValueEtb": 1000000,
                "marketValueDisplay": "1,000,000",
                "ticketPriceEtb": 3000,
                "serviceFeeEtb": 0,
                "permitNumber": "TEST-001",
                "inspectionLocation": "Test Showroom",
                "terms": main.DEFAULT_LOTTERY_TERMS,
                "requireFullSoldBeforeDraw": True,
                "totalTickets": 2000,
                "ticketsSold": 0,
                "drawDateIso": "2027-01-20T18:00:00+03:00",
                "drawDateDisplay": "Jan 20, 2027 · 6:00 PM EAT",
                "specs": "Test vehicle specifications",
                "location": "Test Location",
                "operatorEmail": "danielaklilu35@gmail.com",
                "status": "active",
                "published": True,
                "carModelYear": "2027",
                "startingTicketNumber": "0001",
            }
        ]
        lottery = next(item for item in self.db["lotteries"] if item["id"] == lottery_id)
        assigned_email = "operator@yonicarekub.com"
        operator_email = "operator@yonicarekub.com"
        lottery["operatorEmail"] = assigned_email
        lottery["status"] = "paused"
        self.db["operators"] = [
            {
                "uid": "op-bole-01",
                "email": operator_email,
                "name": "Bole Operator",
                "status": "approved",
            }
        ]
        self.client.cookies.set(
            main.SESSION_COOKIE_NAME,
            main._sign_session(
                {
                    "email": operator_email,
                    "exp": 4_102_444_800,
                }
            ),
        )

        with patch.object(main, "VAPID_PUBLIC_KEY", ""), patch.object(
            main, "VAPID_PRIVATE_KEY", ""
        ), patch.object(main, "VAPID_SUBJECT", ""):
            portal = self.client.get("/operator", follow_redirects=True)
        self.assertEqual(portal.status_code, 200)
        self.assertIn(
            'value="Push (free)" data-broadcast-push-i18n="pushFree" selected',
            portal.text,
        )
        self.assertNotIn('value="In-App"', portal.text)
        self.assertNotIn('value="In-App + Push"', portal.text)
        self.assertIn("SMS costs money per message.", portal.text)
        self.assertIn("Web Push notifications are not configured.", portal.text)
        self.assertIn(
            'data-broadcast-push-diagnostic-code="VAPID_PUBLIC_KEY_MISSING"',
            portal.text,
        )
        self.assertIn(f'data-company-lottery-row="{lottery_id}"', portal.text)
        self.assertIn("test edition", portal.text)
        self.assertIn('id="company-lottery-search"', portal.text)
        self.assertIn(
            'data-i18n-placeholder="portal.lotterySearchPlaceholder"',
            portal.text,
        )
        self.assertIn('data-i18n="portal.lotteryFilterAll"', portal.text)
        self.assertIn('data-i18n="portal.statusArchived"', portal.text)
        self.assertEqual(
            portal.text.count(f'data-company-lottery-row="{lottery_id}"'),
            2,
        )
        self.assertIn('class="space-y-3 md:hidden"', portal.text)
        self.assertIn(
            'class="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-[#11151B] md:block"',
            portal.text,
        )
        self.assertIn(f'data-edit-lottery="{lottery_id}"', portal.text)
        self.assertIn('data-trim="test edition"', portal.text)
        self.assertIn(f'data-clone-lottery="{lottery_id}"', portal.text)
        self.assertIn(f'data-toggle-lottery="{lottery_id}"', portal.text)
        self.assertIn('id="edit-lottery-form"', portal.text)
        self.assertIn('id="edit-trim"', portal.text)
        self.assertIn('type="submit" id="save-edit-lottery-btn"', portal.text)
        self.assertIn('id="edit-lottery-error" role="alert"', portal.text)
        edit_image_input = portal.text.split('id="edit-image"', 1)[1].split("/>", 1)[0]
        self.assertNotIn("required", edit_image_input)
        self.assertIn('class="flex w-full flex-col gap-2 md:w-auto md:flex-row"', portal.text)
        self.assertIn('id="open-offline-booking-btn"', portal.text)
        self.assertIn(assigned_email, portal.text)

        update = self.client.put(
            f"/api/lotteries/{lottery_id}",
            json={
                "name": "test vehicle updated",
                "trim": "updated test edition",
                "drawDateLocal": "2027-01-20T18:00",
                "ticketPriceEtb": 3000,
                "totalTickets": 2000,
                "status": "active",
                "image": "/static/images/test-car.jpg",
            },
        )
        self.assertEqual(update.status_code, 200, update.text)
        self.assertEqual(update.json()["operatorEmail"], assigned_email)
        self.assertEqual(update.json()["status"], "active")
        self.assertEqual(update.json()["image"], "/static/images/test-car.jpg")
        self.assertEqual(update.json()["trim"], "updated test edition")
        self.assertEqual(lottery["trim"], "updated test edition")

        rules_update = self.client.patch(
            f"/api/lotteries/{lottery_id}/rules",
            json={"requireFullSoldBeforeDraw": True},
        )
        self.assertEqual(rules_update.status_code, 200, rules_update.text)
        self.assertTrue(rules_update.json()["lottery"]["requireFullSoldBeforeDraw"])

        customer_home = self.client.get("/")
        self.assertEqual(customer_home.status_code, 200)
        self.assertIn("no-store", customer_home.headers.get("cache-control", ""))
        self.assertIn("test vehicle updated", customer_home.text)
        self.assertIn("updated test edition", customer_home.text)
        state = self.client.get("/api/state")
        self.assertEqual(state.status_code, 200)
        saved_lottery = next(
            item for item in state.json()["lotteries"] if item["id"] == lottery_id
        )
        self.assertEqual(saved_lottery["name"], "test vehicle updated")
        self.assertEqual(saved_lottery["operatorEmail"], assigned_email)

        availability = self.client.get(f"/api/lotteries/{lottery_id}/availability")
        self.assertEqual(availability.status_code, 200)
        self.assertIn("no-store", availability.headers.get("cache-control", ""))

        toggled = self.client.post(f"/api/lotteries/{lottery_id}/toggle")
        self.assertEqual(toggled.status_code, 200)
        self.assertEqual(toggled.json()["status"], "paused")
        self.assertFalse(lottery["published"])

    def test_archived_status_is_translated_in_all_languages(self):
        expected = {
            "en": "Archived",
            "am": "በማህደር የተቀመጡ",
            "om": "Kuufame",
        }
        for lang, archived_label in expected.items():
            with self.subTest(lang=lang):
                portal_i18n = main._template_globals(lang)["operator_i18n"][lang]
                self.assertEqual(
                    portal_i18n["portal"]["statusArchived"], archived_label
                )

    def test_operator_portal_translation_keys_exist_in_all_languages(self):
        translations = main._template_globals("en")["operator_i18n"]
        english = translations["en"]["portal"]
        self.assertEqual(english["ticketBuyers"], "Ticket buyers")
        self.assertEqual(
            translations["am"]["portal"]["ticketBuyers"], "ትኬት የገዙ"
        )
        self.assertEqual(
            translations["om"]["portal"]["ticketBuyers"], "Bitattoota tikeetii"
        )

        def assert_translation_tree(reference, translated, path="portal"):
            self.assertIsInstance(translated, dict, path)
            self.assertEqual(set(translated), set(reference), path)
            for key, value in reference.items():
                translated_value = translated[key]
                key_path = f"{path}.{key}"
                if isinstance(value, dict):
                    assert_translation_tree(value, translated_value, key_path)
                else:
                    self.assertIsInstance(translated_value, str, key_path)
                    self.assertTrue(translated_value.strip(), key_path)

        for language in ("en", "am", "om"):
            with self.subTest(language=language):
                assert_translation_tree(
                    english, translations[language]["portal"]
                )

    def test_admin_console_has_no_car_lottery_management_section(self):
        self.db.clear()
        self.db.update(default_seed_data())
        self._authorize_admin()

        response = self.client.get("/admin")
        self.assertEqual(response.status_code, 200)
        self.assertIn('data-portal-tab="lotteries"', response.text)
        self.assertIn('data-portal-section="lotteries"', response.text)
        self.assertIn('id="open-create-lottery-btn"', response.text)
        company_preview = self.client.get("/company")
        self.assertEqual(company_preview.status_code, 200)

    def test_operator_login_requires_unique_password_not_shared_portal_passcode(self):
        password = "operator-private-pass"
        self.db["operators"].append(
            {
                "uid": "op-test-01",
                "email": "operator@example.com",
                "name": "Test Operator",
                "phoneNumber": "+251 911 123 456",
                "compactPhone": "+251911123456",
                "password_hash": main._hash_operator_password(password),
            }
        )

        shared_passcode = self.client.post(
            "/api/operator/login",
            json={"loginId": "operator@example.com", "password": "shared-admin-passcode"},
        )
        self.assertEqual(shared_passcode.status_code, 401)

        email_login = self.client.post(
            "/api/operator/login",
            json={"loginId": "operator@example.com", "password": password},
        )
        self.assertEqual(email_login.status_code, 200)
        self.assertNotIn("password_hash", email_login.json()["operator"])

        phone_login = self.client.post(
            "/api/operator/login",
            json={"loginId": "+251 911 123 456", "password": password},
        )
        self.assertEqual(phone_login.status_code, 200)

        local_phone_login = self.client.post(
            "/api/operator/login",
            json={"loginId": "0911-123-456", "password": password},
        )
        self.assertEqual(local_phone_login.status_code, 200)
        portal_phone_login = self.client.post(
            "/portal/login",
            data={
                "portal": "company",
                "login_id": " 0911-123-456 ",
                "password": password,
            },
            follow_redirects=False,
        )
        self.assertEqual(portal_phone_login.status_code, 303)
        self.assertTrue(portal_phone_login.headers["location"].startswith("/company?"))

    def test_five_failed_attempts_temporarily_lock_login(self):
        for _ in range(main._OPERATOR_LOGIN_FAILURE_LIMIT):
            response = self.client.post(
                "/api/operator/login",
                json={"loginId": "missing@example.com", "password": "wrong"},
            )
            self.assertEqual(response.status_code, 401)

        locked = self.client.post(
            "/api/operator/login",
            json={"loginId": "missing@example.com", "password": "wrong"},
        )
        self.assertEqual(locked.status_code, 429)

    def test_failed_attempts_for_another_login_do_not_lock_operator(self):
        password = "operator-private-pass"
        self.db["operators"].append(
            {
                "uid": "op-test-03",
                "email": "operator@example.com",
                "name": "Test Operator",
                "password_hash": main._hash_operator_password(password),
            }
        )
        for _ in range(main._OPERATOR_LOGIN_FAILURE_LIMIT):
            failed = self.client.post(
                "/api/operator/login",
                json={"loginId": "unknown@example.com", "password": "wrong"},
            )
            self.assertEqual(failed.status_code, 401)

        valid = self.client.post(
            "/api/operator/login",
            json={"loginId": "operator@example.com", "password": password},
        )
        self.assertEqual(valid.status_code, 200)

    def test_successful_login_resets_that_login_rate_limit(self):
        password = "operator-private-pass"
        self.db["operators"].append(
            {
                "uid": "op-test-04",
                "email": "operator@example.com",
                "name": "Test Operator",
                "password_hash": main._hash_operator_password(password),
            }
        )
        for _ in range(main._OPERATOR_LOGIN_FAILURE_LIMIT - 1):
            failed = self.client.post(
                "/api/operator/login",
                json={"loginId": "operator@example.com", "password": "wrong"},
            )
            self.assertEqual(failed.status_code, 401)

        valid = self.client.post(
            "/api/operator/login",
            json={"loginId": "operator@example.com", "password": password},
        )
        self.assertEqual(valid.status_code, 200)

        for _ in range(main._OPERATOR_LOGIN_FAILURE_LIMIT):
            failed = self.client.post(
                "/api/operator/login",
                json={"loginId": "operator@example.com", "password": "wrong"},
            )
            self.assertEqual(failed.status_code, 401)
        locked = self.client.post(
            "/api/operator/login",
            json={"loginId": "operator@example.com", "password": password},
        )
        self.assertEqual(locked.status_code, 429)

    def test_missing_operator_password_is_logged_without_password_values(self):
        self.db["operators"].append(
            {
                "uid": "op-test-05",
                "email": "operator@example.com",
                "name": "Test Operator",
            }
        )
        supplied_password = "must-not-appear-in-logs"
        with self.assertLogs(level="WARNING") as captured:
            response = self.client.post(
                "/api/operator/login",
                json={"loginId": "operator@example.com", "password": supplied_password},
            )

        self.assertEqual(response.status_code, 401)
        self.assertIn("no password set", " ".join(captured.output))
        self.assertNotIn(supplied_password, " ".join(captured.output))

    def test_portal_login_logs_missing_password_without_logging_submitted_password(self):
        self.db["operators"].append(
            {
                "uid": "op-test-06",
                "email": "operator@example.com",
                "name": "Test Operator",
            }
        )
        supplied_password = "must-not-appear-in-portal-logs"
        with self.assertLogs(level="WARNING") as captured:
            response = self.client.post(
                "/portal/login",
                data={
                    "portal": "company",
                    "login_id": "operator@example.com",
                    "password": supplied_password,
                },
                follow_redirects=False,
            )

        self.assertEqual(response.status_code, 303)
        self.assertIn("Operator login failed: no password set", " ".join(captured.output))
        self.assertNotIn(supplied_password, " ".join(captured.output))

    def test_password_reset_persists_to_the_store_read_by_portal_login(self):
        password = "persisted-operator-password"
        with tempfile.TemporaryDirectory() as temp_dir:
            db_path = Path(temp_dir) / "db.json"
            persistent_store = main.store.__class__(db_path)
            data = persistent_store.get_all()
            data["operators"] = [
                {
                    "uid": "op-persisted",
                    "email": " Operator@Example.com ",
                    "name": "Persistent Operator",
                    "status": "approved",
                }
            ]
            persistent_store.save_all(data)

            with patch.object(main, "store", persistent_store):
                self._authorize_admin()
                reset = self.client.post(
                    "/api/operators/op-persisted/reset-password",
                    json={"newPassword": password},
                )
                self.assertEqual(reset.status_code, 200)

                reloaded_store = main.store.__class__(db_path)
                with patch.object(main, "store", reloaded_store):
                    admin_page = self.client.get("/admin")
                    stored_hash = reloaded_store.get_all()["operators"][0]["password_hash"]
                    self.assertEqual(admin_page.status_code, 200)
                    self.assertIn('data-has-password="true"', admin_page.text)
                    self.assertNotIn(stored_hash, admin_page.text)
                    login = self.client.post(
                        "/portal/login",
                        data={
                            "portal": "company",
                            "login_id": " operator@example.COM ",
                            "password": password,
                        },
                        follow_redirects=False,
                    )

        self.assertEqual(login.status_code, 303)
        self.assertTrue(login.headers["location"].startswith("/company?"))

    def test_admin_session_secret_persists_in_configured_data_directory(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            data_dir = Path(temp_dir) / "persistent"
            legacy_base_dir = Path(temp_dir) / "application"
            with patch.object(main, "DATA_DIR", data_dir), patch.object(
                main, "BASE_DIR", legacy_base_dir
            ), patch.dict("os.environ", {"SESSION_SECRET": ""}):
                first_secret = main._load_or_create_session_secret()
                restarted_secret = main._load_or_create_session_secret()

            self.assertEqual(first_secret, restarted_secret)
            self.assertTrue((data_dir / ".session_secret").exists())

    def test_existing_admin_session_secret_is_migrated_to_persistent_directory(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            data_dir = Path(temp_dir) / "persistent"
            legacy_base_dir = Path(temp_dir) / "application"
            legacy_secret = "a" * 64
            legacy_secret_file = legacy_base_dir / "data" / ".session_secret"
            legacy_secret_file.parent.mkdir(parents=True)
            legacy_secret_file.write_text(legacy_secret, encoding="utf-8")

            with patch.object(main, "DATA_DIR", data_dir), patch.object(
                main, "BASE_DIR", legacy_base_dir
            ), patch.dict("os.environ", {"SESSION_SECRET": ""}):
                loaded_secret = main._load_or_create_session_secret()

            self.assertEqual(loaded_secret, legacy_secret)
            self.assertEqual(
                (data_dir / ".session_secret").read_text(encoding="utf-8"),
                legacy_secret,
            )

    def test_legacy_password_hash_field_is_migrated_to_canonical_field(self):
        password = "legacy-field-operator-password"
        legacy_hash = main._hash_operator_password(password)
        self.db["operators"].append(
            {
                "uid": "op-legacy-field",
                "email": "legacy@example.com",
                "passwordHash": legacy_hash,
            }
        )
        with patch.object(main.store, "save_all") as save_all:
            main._migrate_operator_password_storage()

        operator = self.db["operators"][0]
        self.assertEqual(operator["password_hash"], legacy_hash)
        self.assertNotIn("passwordHash", operator)
        self.assertTrue(main._verify_operator_password(password, operator["password_hash"]))
        save_all.assert_called_once_with(self.db)

    def test_default_operator_password_only_fills_missing_hashes(self):
        default_password = "render-default-operator-password"
        saved_hash = main._hash_operator_password("already-assigned-password")
        self.db["operators"] = [
            {"uid": "op-missing"},
            {"uid": "op-empty", "password_hash": ""},
            {"uid": "op-none", "password_hash": None},
            {"uid": "op-existing", "password_hash": saved_hash},
        ]

        with patch.object(main, "DEFAULT_OPERATOR_PASSWORD", default_password), patch.object(
            main.store, "save_all"
        ) as save_all:
            main._migrate_operator_password_storage()

        for operator in self.db["operators"][:3]:
            stored_hash = operator["password_hash"]
            self.assertNotEqual(stored_hash, default_password)
            self.assertTrue(main._verify_operator_password(default_password, stored_hash))
        self.assertEqual(self.db["operators"][3]["password_hash"], saved_hash)
        save_all.assert_called_once_with(self.db)

    def test_default_operator_password_does_not_add_hash_when_unconfigured(self):
        self.db["operators"] = [{"uid": "op-no-default", "email": "no-default@example.com"}]

        with patch.object(main, "DEFAULT_OPERATOR_PASSWORD", ""), patch.object(
            main.store, "save_all"
        ) as save_all:
            main._migrate_operator_password_storage()

        self.assertNotIn("password_hash", self.db["operators"][0])
        save_all.assert_not_called()

    def test_admin_creates_and_resets_hashed_operator_credentials(self):
        self._authorize_admin()
        password = "a-private-operator-password"
        created = self.client.post(
            "/api/operators",
            json={
                "uid": "op-test-02",
                "email": " New-Operator@Example.com ",
                "label": "New Operator",
                "phoneNumber": "+251 911 222 333",
                "password": password,
            },
        )
        self.assertEqual(created.status_code, 200)
        self.assertEqual(self.db["operators"][0]["email"], "new-operator@example.com")
        self.assertNotIn("password", created.json())
        self.assertNotIn("password_hash", created.json())
        self.assertTrue(main._verify_operator_password(password, self.db["operators"][0]["password_hash"]))
        with TestClient(main.app) as operator_client:
            portal_login = operator_client.post(
                "/portal/login",
                data={
                    "portal": "company",
                    "login_id": " NEW-operator@example.com ",
                    "password": password,
                },
                follow_redirects=False,
            )
        self.assertEqual(portal_login.status_code, 303)
        self.assertTrue(portal_login.headers["location"].startswith("/company?"))

        reauthorized = self.client.post(
            "/api/operators",
            json={
                "uid": "different-submitted-uid",
                "email": "new-operator@example.com",
                "label": "Updated Operator",
                "password": "replacement-operator-password",
            },
        )
        self.assertEqual(reauthorized.status_code, 200)
        self.assertEqual(self.db["operators"][0]["uid"], "op-test-02")
        self.assertTrue(
            main._verify_operator_password(
                "replacement-operator-password",
                self.db["operators"][0]["password_hash"],
            )
        )

        duplicate_phone = self.client.post(
            "/api/operators",
            json={
                "uid": "op-test-03",
                "email": "another-operator@example.com",
                "label": "Another Operator",
                "phoneNumber": "+251 911 222 333",
                "password": password,
            },
        )
        self.assertEqual(duplicate_phone.status_code, 409)

        with TestClient(main.app) as operator_client:
            updated_login = operator_client.post(
                "/portal/login",
                data={
                    "portal": "company",
                    "login_id": "new-operator@example.com",
                    "password": "replacement-operator-password",
                },
                follow_redirects=False,
            )
        self.assertEqual(updated_login.status_code, 303)
        reset_password = "new-reset-operator-password"
        reset = self.client.post(
            "/api/operators/op-test-02/reset-password",
            json={"newPassword": reset_password},
        )
        self.assertEqual(reset.status_code, 200)
        self.assertTrue(
            main._verify_operator_password(
                reset_password,
                self.db["operators"][0]["password_hash"],
            )
        )
        self.assertNotIn("password_hash", reset.json()["operator"])
        with TestClient(main.app) as operator_client:
            reset_login = operator_client.post(
                "/portal/login",
                data={
                    "portal": "company",
                    "login_id": "new-operator@example.com",
                    "password": reset_password,
                },
                follow_redirects=False,
            )
        self.assertEqual(reset_login.status_code, 303)
        self.assertTrue(reset_login.headers["location"].startswith("/company?"))

    def test_operator_admin_routes_accept_verified_admin_bearer(self):
        self.db["operators"].append(
            {
                "uid": "op-bole-01",
                "email": "operator@yonicarekub.com",
                "name": "Bole Showroom Operator",
            }
        )
        new_password = "strong-bole-password"
        reset_password = "replacement-bole-password"
        headers = {"Authorization": "Bearer verified-test-token"}
        with TestClient(main.app) as bearer_client, patch.object(
            main,
            "_verify_firebase_id_token",
            return_value={"email": main.PRIMARY_ADMIN_EMAIL, "uid": "admin-uid"},
        ):
            updated = bearer_client.post(
                "/api/operators",
                headers=headers,
                json={
                    "uid": "op-bole-01",
                    "email": "operator@yonicarekub.com",
                    "label": "Bole Showroom Operator",
                    "password": new_password,
                },
            )
            response = bearer_client.post(
                "/api/operators/op-bole-01/reset-password",
                headers=headers,
                json={"newPassword": reset_password},
            )

        self.assertEqual(updated.status_code, 200)
        self.assertEqual(response.status_code, 200)
        self.assertTrue(
            main._verify_operator_password(
                reset_password,
                self.db["operators"][0]["password_hash"],
            )
        )
        self.assertNotEqual(self.db["operators"][0]["password_hash"], reset_password)
        self.assertNotIn("password_hash", response.json()["operator"])

    def test_resubmitting_existing_login_sets_missing_password_hash(self):
        self._authorize_admin()
        self.db["operators"].append(
            {
                "uid": "op-existing",
                "email": "existing-operator@example.com",
                "name": "Existing Operator",
                "phoneNumber": "",
            }
        )
        new_password = "new-operator-password"

        updated = self.client.post(
            "/api/operators",
            json={
                "uid": "op-existing",
                "email": "existing-operator@example.com",
                "label": "Existing Operator",
                "password": new_password,
            },
        )

        self.assertEqual(updated.status_code, 200)
        self.assertEqual(len(self.db["operators"]), 1)
        stored_hash = self.db["operators"][0]["password_hash"]
        self.assertNotEqual(stored_hash, new_password)
        self.assertTrue(main._verify_operator_password(new_password, stored_hash))
        portal_login = self.client.post(
            "/portal/login",
            data={
                "portal": "company",
                "login_id": "existing-operator@example.com",
                "password": new_password,
            },
            follow_redirects=False,
        )
        self.assertEqual(portal_login.status_code, 303)
        self.assertTrue(portal_login.headers["location"].startswith("/company?"))

    def test_legacy_plaintext_password_is_migrated_to_a_hash(self):
        legacy_password = "legacy-operator-password"
        legacy_db = {
            "operators": [
                {
                    "uid": "legacy-op",
                    "email": "legacy@example.com",
                    "password": legacy_password,
                }
            ],
            "operator_applications": [],
        }
        with patch.object(main.store, "get_all", return_value=legacy_db), patch.object(
            main.store, "save_all"
        ) as save_all:
            main._migrate_operator_password_storage()

        migrated = legacy_db["operators"][0]
        self.assertNotIn("password", migrated)
        self.assertNotEqual(migrated.get("password_hash"), legacy_password)
        self.assertTrue(
            main._verify_operator_password(legacy_password, migrated["password_hash"])
        )
        save_all.assert_called_once_with(legacy_db)

    def test_registration_routes_are_not_available_and_admin_passcode_remains(self):
        self.assertEqual(self.client.post("/portal/register-operator").status_code, 404)
        self.assertEqual(self.client.post("/api/operator/register").status_code, 404)

        operator_page = self.client.get("/portal/login?portal=company&lang=en")
        self.assertEqual(operator_page.status_code, 200)
        operator_html = operator_page.text
        self.assertIn("Sign in with the credentials given to you by the platform admin.", operator_html)
        self.assertIn("Login ID (Email or +251 Phone Number)", operator_html)
        self.assertIn('placeholder="Password"', operator_html)
        self.assertIn("Sign In to Operator Portal", operator_html)
        self.assertIn("Return to Customer Page", operator_html)
        self.assertNotIn("Request Operator Access", operator_html)

        admin_login = self.client.post(
            "/portal/login",
            data={
                "portal": "admin",
                "email": main.PRIMARY_ADMIN_EMAIL,
                "passcode": "shared-admin-passcode",
            },
            follow_redirects=False,
        )
        self.assertEqual(admin_login.status_code, 303)
        self.assertTrue(admin_login.headers["location"].startswith("/admin?"))


if __name__ == "__main__":
    unittest.main()
