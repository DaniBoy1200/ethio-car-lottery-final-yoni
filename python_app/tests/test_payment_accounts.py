import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

import main


class ReceivingPaymentAccountTests(unittest.TestCase):
    def test_public_payment_config_contains_only_the_current_receiving_accounts(self):
        with (
            patch.object(main, "TELEBIRR_MERCHANT_PHONE", "0901658287"),
            patch.object(main, "CBE_ACCOUNT_NUMBER", "1000697687778"),
            patch.object(main, "ABYSSINIA_ACCOUNT_NUMBER", "246611057"),
            patch.object(main, "AWASH_ACCOUNT_NUMBER", "013201651026500"),
            patch.object(main, "PAYMENT_RECIPIENT_NAME", "ተስፋዬ ጎርፉ"),
        ):
            with TestClient(main.app) as client:
                response = client.get("/api/telebirr/config")

        self.assertEqual(response.status_code, 200)
        accounts = response.json()["receivingAccounts"]
        self.assertEqual(
            accounts,
            {
                "telebirr": {
                    "phone": "0901658287",
                    "recipientName": "ተስፋዬ ጎርፉ",
                },
                "cbe": {
                    "accountNumber": "1000697687778",
                    "recipientName": "ተስፋዬ ጎርፉ",
                },
                "abyssinia": {
                    "accountNumber": "246611057",
                    "recipientName": "ተስፋዬ ጎርፉ",
                },
                "awash": {
                    "accountNumber": "013201651026500",
                    "recipientName": "ተስፋዬ ጎርፉ",
                },
            },
        )


if __name__ == "__main__":
    unittest.main()
