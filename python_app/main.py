from __future__ import annotations

import asyncio
import base64
import hashlib
import hmac
import json
import logging
import os
import random
import re
import secrets
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, AsyncGenerator, Literal

from dotenv import dotenv_values
from fastapi import BackgroundTasks, Cookie, FastAPI, Form, HTTPException, Request, Response
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field, ValidationError
from starlette.datastructures import UploadFile

PYTHON_APP_DIR = Path(__file__).resolve().parent
VAPID_ENV_NAMES = (
    "VAPID_PUBLIC_KEY",
    "VAPID_PRIVATE_KEY",
    "VAPID_SUBJECT",
)


def _strip_env_quotes(value: str) -> str:
    value = value.strip()
    if len(value) >= 2 and value[0] == value[-1] and value[0] in {"'", '"'}:
        value = value[1:-1].strip()
    return value


def _restore_windows_path_escapes(value: str) -> str:
    escaped_controls = {
        "\t": r"\t",
        "\n": r"\n",
        "\r": r"\r",
        "\b": r"\b",
        "\f": r"\f",
        "\v": r"\v",
    }
    return "".join(escaped_controls.get(char, char) for char in value)


def _dotenv_candidates(main_file: str | Path = __file__) -> tuple[Path, Path]:
    app_dir = Path(main_file).resolve().parent
    return app_dir / ".env", app_dir.parent / ".env"


def _read_dotenv_file(
    main_file: str | Path = __file__,
) -> tuple[Path | None, dict[str, str]]:
    for dotenv_path in _dotenv_candidates(main_file):
        if dotenv_path.is_file():
            parsed = dotenv_values(dotenv_path=dotenv_path, encoding="utf-8-sig")
            return dotenv_path, {
                key: value if value is not None else ""
                for key, value in parsed.items()
            }
    return None, {}


def _load_environment_file(main_file: str | Path = __file__) -> Path | None:
    dotenv_path, values = _read_dotenv_file(main_file)
    for name, value in values.items():
        if name not in VAPID_ENV_NAMES:
            os.environ.setdefault(name, value)
    return dotenv_path


DOTENV_FILE_PATH = _load_environment_file()


def _read_vapid_settings() -> dict[str, str]:
    _, dotenv_values_by_name = _read_dotenv_file()
    settings: dict[str, str] = {}
    for name in VAPID_ENV_NAMES:
        environment_value = os.getenv(name, "")
        file_value = dotenv_values_by_name.get(name, "")
        value = environment_value if environment_value.strip() else file_value
        settings[name] = _strip_env_quotes(value)
    return settings


AUTOMATED_DRAW_ENABLED = os.getenv("AUTOMATED_DRAW_ENABLED", "false").strip().lower() in {
    "1",
    "true",
    "yes",
    "on",
}
_CUSTOMER_PUSH_RATE_LOCK = threading.Lock()
_CUSTOMER_PUSH_REQUESTS: dict[str, list[float]] = {}
_VAPID_DIAGNOSTIC_LOGGED = False
_VAPID_DIAGNOSTIC_LOG_LOCK = threading.Lock()


def _vapid_diagnostic(code: str, path: str = "") -> dict[str, str]:
    messages = {
        "VAPID_PUBLIC_KEY_MISSING": "VAPID_PUBLIC_KEY missing",
        "VAPID_PRIVATE_KEY_MISSING": "VAPID_PRIVATE_KEY missing",
        "VAPID_SUBJECT_MISSING": "VAPID_SUBJECT missing",
        "VAPID_SUBJECT_INVALID": "VAPID_SUBJECT must start with mailto: or https:",
        "VAPID_PRIVATE_KEY_FILE_NOT_FOUND": f"VAPID_PRIVATE_KEY file not found at {path}",
        "VAPID_PRIVATE_KEY_FILE_UNREADABLE": f"VAPID_PRIVATE_KEY file is not readable at {path}",
        "VAPID_PRIVATE_KEY_INVALID": "VAPID_PRIVATE_KEY invalid",
        "VAPID_PUBLIC_KEY_INVALID": "VAPID_PUBLIC_KEY invalid",
        "VAPID_KEY_PAIR_INVALID": "VAPID key pair invalid",
        "VAPID_LIBRARY_UNAVAILABLE": "Web Push library unavailable",
    }
    return {"code": code, "path": path, "message": messages[code]}


def _load_web_push_vapid(
    settings: dict[str, str] | None = None,
) -> tuple[Any | None, dict[str, str] | None]:
    settings = settings or _read_vapid_settings()
    public_key = _strip_env_quotes(settings.get("VAPID_PUBLIC_KEY", ""))
    private_key = _strip_env_quotes(settings.get("VAPID_PRIVATE_KEY", ""))
    subject = _strip_env_quotes(settings.get("VAPID_SUBJECT", ""))

    if not public_key:
        return None, _vapid_diagnostic("VAPID_PUBLIC_KEY_MISSING")
    if not private_key:
        return None, _vapid_diagnostic("VAPID_PRIVATE_KEY_MISSING")
    if not subject:
        return None, _vapid_diagnostic("VAPID_SUBJECT_MISSING")
    if not subject.lower().startswith(("mailto:", "https:")):
        return None, _vapid_diagnostic("VAPID_SUBJECT_INVALID")

    try:
        from py_vapid import Vapid
    except ImportError:
        return None, _vapid_diagnostic("VAPID_LIBRARY_UNAVAILABLE")

    looks_like_path = (
        Path(private_key).suffix.lower() in {".pem", ".key", ".der"}
        or private_key.startswith((".", "~"))
        or bool(re.match(r"^[A-Za-z]:[\\/]", private_key))
        or private_key.startswith("\\\\")
    )
    private_key_path: Path | None = None
    if looks_like_path and "-----BEGIN" not in private_key:
        private_key = _restore_windows_path_escapes(private_key)
        private_key_path = Path(private_key).expanduser()
        if not private_key_path.is_absolute():
            private_key_path = (BASE_DIR / private_key_path).resolve()
        else:
            private_key_path = private_key_path.resolve()
        try:
            private_key_text = private_key_path.read_text(encoding="utf-8")
        except FileNotFoundError:
            return None, _vapid_diagnostic(
                "VAPID_PRIVATE_KEY_FILE_NOT_FOUND", str(private_key_path)
            )
        except (OSError, UnicodeError):
            return None, _vapid_diagnostic(
                "VAPID_PRIVATE_KEY_FILE_UNREADABLE", str(private_key_path)
            )
    else:
        private_key_text = private_key

    try:
        if "-----BEGIN" in private_key_text:
            vapid = Vapid.from_pem(private_key_text.encode("utf-8"))
        else:
            vapid = Vapid.from_string(private_key_text)
    except Exception:
        return None, _vapid_diagnostic("VAPID_PRIVATE_KEY_INVALID")

    try:
        from cryptography.hazmat.primitives import serialization

        derived_public_key = vapid.public_key.public_bytes(
            encoding=serialization.Encoding.X962,
            format=serialization.PublicFormat.UncompressedPoint,
        )
        decoded_public_key = base64.urlsafe_b64decode(
            public_key + "=" * (-len(public_key) % 4)
        )
        if len(decoded_public_key) != 65 or decoded_public_key[0] != 4:
            raise ValueError("Invalid VAPID public key format")
    except Exception:
        return None, _vapid_diagnostic("VAPID_PUBLIC_KEY_INVALID")

    if not hmac.compare_digest(decoded_public_key, derived_public_key):
        return None, _vapid_diagnostic("VAPID_KEY_PAIR_INVALID")
    return vapid, None


def _web_push_configuration_diagnostic(
    settings: dict[str, str] | None = None,
) -> dict[str, str] | None:
    _, diagnostic = _load_web_push_vapid(settings)
    return diagnostic


def _web_push_is_configured() -> bool:
    vapid, diagnostic = _load_web_push_vapid()
    return vapid is not None and diagnostic is None


def _log_web_push_configuration_once() -> None:
    global _VAPID_DIAGNOSTIC_LOGGED
    with _VAPID_DIAGNOSTIC_LOG_LOCK:
        if _VAPID_DIAGNOSTIC_LOGGED:
            return
        settings = _read_vapid_settings()
        dotenv_path, _ = _read_dotenv_file()
        found = [name for name in VAPID_ENV_NAMES if settings.get(name)]
        missing = [name for name in VAPID_ENV_NAMES if not settings.get(name)]
        diagnostic = _web_push_configuration_diagnostic(settings)
        level = logging.WARNING if diagnostic else logging.INFO
        logging.log(
            level,
            "Environment file loaded: %s; VAPID variables found: %s; missing: %s; "
            "Web Push diagnostic: %s",
            str(dotenv_path) if dotenv_path else "none (no candidate file found)",
            ", ".join(found) if found else "none",
            ", ".join(missing) if missing else "none",
            diagnostic["code"] if diagnostic else "none",
        )
        _VAPID_DIAGNOSTIC_LOGGED = True


def _require_automated_draw_enabled() -> None:
    if not AUTOMATED_DRAW_ENABLED:
        raise HTTPException(status_code=403, detail="Automatic draw is disabled.")


from app.lottery_engine import (
    draw_digit_by_digit_winners,
    get_eligible_registered_tickets,
    get_real_draw_winners,
    pick_unregistered_combination,
)
from app.store import (
    DATA_DIR,
    DEFAULT_LOTTERY_TERMS,
    HERO_BANNER_IMAGE,
    MAX_TICKETS,
    MAX_PARTICIPANTS_PER_LOTTERY,
    OFFLINE_HOLD_MAX_HOURS,
    OFFLINE_HOLD_MAX_PER_PHONE_PER_LOTTERY,
    OFFLINE_HOLD_MAX_TICKETS,
    OFFLINE_HOLD_MAX_TICKETS_PER_LOTTERY,
    MAX_PICK_DIGIT,
    MIN_PICK_DIGIT,
    MIN_TICKETS,
    PRIMARY_ADMIN_EMAIL,
    SERVICE_FEE_PER_TICKET_ETB,
    SHOWROOM_IMAGE_PRESETS,
    TICKET_GRID_MAX,
    TOTAL_POSSIBLE_COMBINATIONS,
    DataStore,
    append_customer_message,
    append_operator_audit_log,
    format_ticket_number,
    append_operator_notification,
    build_financial_summaries,
    build_members_by_lottery,
    build_verified_participants,
    calculate_paid_ticket_service_fees_etb,
    calculate_order_ticket_revenue_etb,
    count_active_offline_hold_tickets,
    cleanup_expired_pending_orders,
    compute_grid_sold_ticket_numbers,
    display_combination,
    escape_csv_cell,
    format_combination,
    format_eat_draw_display,
    format_ticket_number3,
    get_blocked_draw_combinations,
    get_lottery_registered_tickets,
    get_lottery_service_fee_etb,
    get_pending_combinations,
    get_pending_ticket_numbers,
    get_taken_combinations,
    get_taken_ticket_numbers,
    is_offline_hold_order,
    is_duplicate_active_transaction_ref,
    is_paid_order,
    is_payment_collected_order,
    is_pending_order,
    mask_phone_number,
    normalize_ethio_phone,
    normalize_operator_email,
    normalize_phone_key,
    normalize_transaction_ref,
    parse_ticket_number_001_to_2000,
    resolve_operator_notifications_for_order,
)
from app.translations import LANG_COOKIE_NAME, LANG_OPTIONS, Language, TRANSLATIONS, format_currency
from app.winner_engine import (
    record_digit_by_digit_draw,
    record_one_spin_winner,
    verify_combination_against_pool,
)

BASE_DIR = Path(__file__).resolve().parent
SESSION_COOKIE_NAME = "ethio_portal_session"
CUSTOMER_SESSION_COOKIE = "yoni_customer_session"
CUSTOMER_SESSION_TTL_SEC = 7 * 24 * 60 * 60


def _load_firebase_client_config() -> dict[str, Any]:
    config_path = BASE_DIR.parent / "firebase-applet-config.json"
    try:
        with config_path.open("r", encoding="utf-8") as config_file:
            config = json.load(config_file)
    except FileNotFoundError:
        config = {}
    except OSError as error:
        logging.warning("Firebase client configuration could not be read (%s).", type(error).__name__)
        config = {}
    except json.JSONDecodeError:
        logging.error("Firebase client configuration is not valid JSON.")
        config = {}
    return config if isinstance(config, dict) else {}


_FIREBASE_CLIENT_CONFIG = _load_firebase_client_config()
FIREBASE_PROJECT_ID = os.getenv("FIREBASE_PROJECT_ID", "").strip() or str(
    _FIREBASE_CLIENT_CONFIG.get("projectId") or ""
).strip()
FIREBASE_API_KEY = os.getenv("FIREBASE_API_KEY", "").strip() or str(
    _FIREBASE_CLIENT_CONFIG.get("apiKey") or ""
).strip()
FIREBASE_DATABASE_ID = os.getenv("FIREBASE_DATABASE_ID", "").strip() or str(
    _FIREBASE_CLIENT_CONFIG.get("firestoreDatabaseId") or "(default)"
).strip()


def _load_or_create_session_secret() -> str:
    env_secret = os.getenv("SESSION_SECRET", "").strip()
    if env_secret:
        return env_secret
    secret_file = DATA_DIR / ".session_secret"
    legacy_secret_file = BASE_DIR / "data" / ".session_secret"
    try:
        if secret_file.exists():
            stored = secret_file.read_text(encoding="utf-8").strip()
            if len(stored) >= 32:
                return stored
        elif legacy_secret_file != secret_file and legacy_secret_file.exists():
            stored = legacy_secret_file.read_text(encoding="utf-8").strip()
            if len(stored) >= 32:
                secret_file.parent.mkdir(parents=True, exist_ok=True)
                secret_file.write_text(stored, encoding="utf-8")
                return stored
        secret_file.parent.mkdir(parents=True, exist_ok=True)
        generated = secrets.token_hex(32)
        secret_file.write_text(generated, encoding="utf-8")
        return generated
    except OSError as error:
        raise RuntimeError(
            "Unable to persist the Admin session secret. Set SESSION_SECRET or provide a writable YONI_DATA_DIR."
        ) from error


SESSION_SECRET = _load_or_create_session_secret()
OTP_SIGNING_SECRET = os.getenv("OTP_SIGNING_SECRET", "").strip() or SESSION_SECRET
PORTAL_PASSCODE = os.getenv("PORTAL_PASSCODE", "").strip()
DEFAULT_OPERATOR_PASSWORD = os.environ.get("DEFAULT_OPERATOR_PASSWORD", "").strip()
DEFAULT_TWITCH_CHANNEL = "yonicarekub"


def _is_https_request(request: Request) -> bool:
    forwarded_proto = str(request.headers.get("x-forwarded-proto") or "").split(",")[0].strip().lower()
    return request.url.scheme == "https" or forwarded_proto == "https"


# Telebirr H5 Web Checkout & +251 SMS Gateway config (server-side only)
TELEBIRR_SANDBOX_MODE = os.getenv("TELEBIRR_SANDBOX_MODE", "true").strip().lower() != "false"
TELEBIRR_BASE_URL = os.getenv("TELEBIRR_BASE_URL", "https://developerportal.ethiotelebirr.et:38443/apiaccess/payment/gateway").strip()
TELEBIRR_FABRIC_APP_ID = os.getenv("TELEBIRR_FABRIC_APP_ID", "").strip()
TELEBIRR_APP_SECRET = os.getenv("TELEBIRR_APP_SECRET", "").strip()
TELEBIRR_MERCHANT_APP_ID = os.getenv("TELEBIRR_MERCHANT_APP_ID", "").strip()
TELEBIRR_MERCHANT_CODE = os.getenv("TELEBIRR_MERCHANT_CODE", "").strip()
TELEBIRR_PRIVATE_KEY = os.getenv("TELEBIRR_PRIVATE_KEY", "").strip()
TELEBIRR_WEBHOOK_SECRET = os.getenv("TELEBIRR_WEBHOOK_SECRET", "").strip()
ETHIO_SMS_GATEWAY_URL = os.getenv("ETHIO_SMS_GATEWAY_URL", "").strip()
ETHIO_SMS_API_KEY = os.getenv("ETHIO_SMS_API_KEY", "").strip()
ETHIO_SMS_SENDER_ID = os.getenv("ETHIO_SMS_SENDER_ID", "YoniCarEkub").strip()

# Receiving payment account details displayed in Step 2 (Manual Transfer + Receipt Upload)
PAYMENT_RECIPIENT_NAME = os.getenv("PAYMENT_RECIPIENT_NAME", "ተስፋዬ ጎርፉ").strip()
TELEBIRR_MERCHANT_PHONE = os.getenv("TELEBIRR_ACCOUNT_NUMBER", "0901658287").strip()
CBE_ACCOUNT_NUMBER = os.getenv("CBE_ACCOUNT_NUMBER", "1000697687778").strip()
ABYSSINIA_ACCOUNT_NUMBER = os.getenv("ABYSSINIA_ACCOUNT_NUMBER", "246611057").strip()
AWASH_ACCOUNT_NUMBER = os.getenv("AWASH_ACCOUNT_NUMBER", "013201651026500").strip()

RECEIPTS_DIR = (BASE_DIR / "uploads" / "receipts").resolve()
MAX_RECEIPT_SIZE_BYTES = 10 * 1024 * 1024
RECEIPT_FILENAME_RE = re.compile(r"^receipt-[a-f0-9-]+\.(png|jpg|jpeg)$", re.IGNORECASE)
CAR_IMAGES_DIR = (BASE_DIR / "uploads" / "cars").resolve()
MAX_CAR_IMAGE_SIZE_BYTES = 10 * 1024 * 1024
CAR_IMAGE_FILENAME_RE = re.compile(
    r"^car-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:png|jpg)$"
)
NEUTRAL_CAR_IMAGE = "data:image/svg+xml," + urllib.parse.quote(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400">'
    '<rect width="800" height="400" fill="#e5e7eb"/>'
    '<path d="M170 250h460l-36-92a36 36 0 0 0-34-24H260a36 36 0 0 0-34 24z" fill="#9ca3af"/>'
    '<path d="M145 250h510v58H145z" fill="#6b7280"/>'
    '<circle cx="250" cy="310" r="38" fill="#4b5563"/>'
    '<circle cx="550" cy="310" r="38" fill="#4b5563"/>'
    '</svg>',
    safe="",
)
CAR_IMAGE_MESSAGES: dict[Language, dict[str, str]] = {
    "en": {
        "choose": "Choose a PNG or JPG image to upload.",
        "too_large": "Vehicle image must be 10 MB or smaller.",
        "invalid": "Vehicle image must be a valid PNG or JPG image.",
        "remove_failed": "Could not remove the previous vehicle image.",
        "store_failed": "Could not store the vehicle image.",
    },
    "am": {
        "choose": "ለመጫን PNG ወይም JPG ምስል ይምረጡ።",
        "too_large": "የመኪና ምስል 10 MB ወይም ከዚያ በታች መሆን አለበት።",
        "invalid": "የመኪና ምስሉ ትክክለኛ PNG ወይም JPG መሆን አለበት።",
        "remove_failed": "የቀድሞውን የመኪና ምስል ማስወገድ አልተቻለም።",
        "store_failed": "የመኪና ምስሉን ማስቀመጥ አልተቻለም።",
    },
    "om": {
        "choose": "Suuraa PNG ykn JPG olkaa'uuf filadhu.",
        "too_large": "Suuraan konkolaataa 10 MB ykn isaa gadi ta'uu qaba.",
        "invalid": "Suuraan konkolaataa PNG ykn JPG sirrii ta'uu qaba.",
        "remove_failed": "Suuraa konkolaataa duraanii haquun hin danda'amne.",
        "store_failed": "Suuraa konkolaataa olkaa'uun hin danda'amne.",
    },
}

ORDER_TX_LOCK = threading.Lock()
NOTIFICATION_DISPATCH_LOCK = threading.Lock()
REG_TOKEN_TTL_SECONDS = 3600
NOTIFICATION_SCHEDULER_TASK: asyncio.Task[None] | None = None

SECTION_ALIASES = {
    "draw-rules": "rules",
}

VALID_SECTIONS = {
    "lotteries",
    "how-it-works",
    "rules",
    "winners",
    "live-draw",
    "dashboard",
    "faq",
    "contact",
}

PUBLIC_SECTION_TEMPLATES = {
    "lotteries": "lotteries.html",
    "how-it-works": "how_it_works.html",
    "rules": "rules.html",
    "winners": "winners.html",
    "live-draw": "winners.html",
    "dashboard": "customer.html",
}


@asynccontextmanager
async def notification_lifespan(_: FastAPI) -> AsyncGenerator[None, None]:
    global NOTIFICATION_SCHEDULER_TASK
    _log_web_push_configuration_once()
    _recover_interrupted_admin_notifications()
    if NOTIFICATION_SCHEDULER_TASK is None or NOTIFICATION_SCHEDULER_TASK.done():
        NOTIFICATION_SCHEDULER_TASK = asyncio.create_task(_admin_notification_scheduler_loop())
    try:
        yield
    finally:
        if NOTIFICATION_SCHEDULER_TASK and not NOTIFICATION_SCHEDULER_TASK.done():
            NOTIFICATION_SCHEDULER_TASK.cancel()
            try:
                await NOTIFICATION_SCHEDULER_TASK
            except asyncio.CancelledError:
                pass
        NOTIFICATION_SCHEDULER_TASK = None


app = FastAPI(title="Yoni Car Ekub", version="1.0.0", lifespan=notification_lifespan)
app.mount("/static", StaticFiles(directory=str(BASE_DIR / "static")), name="static")
CAR_IMAGES_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads/cars", StaticFiles(directory=str(CAR_IMAGES_DIR)), name="car_images")
templates = Jinja2Templates(directory=str(BASE_DIR / "templates"))
store = DataStore()


@app.get("/sw.js")
def serve_service_worker():
    return FileResponse(
        BASE_DIR / "static" / "sw.js",
        media_type="application/javascript",
        headers={"Cache-Control": "no-cache"},
    )


@app.get("/manifest.webmanifest")
def serve_web_manifest():
    return FileResponse(
        BASE_DIR / "static" / "manifest.webmanifest",
        media_type="application/manifest+json",
        headers={"Cache-Control": "no-cache"},
    )


def _is_telebirr_sandbox_effective() -> bool:
    has_live_creds = bool(
        TELEBIRR_FABRIC_APP_ID and TELEBIRR_APP_SECRET and TELEBIRR_MERCHANT_APP_ID and TELEBIRR_MERCHANT_CODE
    )
    return TELEBIRR_SANDBOX_MODE or not has_live_creds


def _build_telebirr_checkout_url(order_id: str, prepay_id: str, lang: str) -> str:
    if not _is_telebirr_sandbox_effective():
        base = TELEBIRR_BASE_URL.rstrip("/")
        return f"{base}/h5/pay?prepay_id={prepay_id}&merch_order_id={order_id}&app_id={TELEBIRR_MERCHANT_APP_ID}"
    return f"/telebirr/checkout/{order_id}?lang={lang}"


def _verify_telebirr_webhook_signature(request: Request, raw_body: bytes, payload_dict: dict[str, Any]) -> bool:
    sig = (
        request.headers.get("x-telebirr-signature")
        or request.headers.get("X-Telebirr-Signature")
        or str(payload_dict.get("sign") or "")
    ).strip()
    if _is_telebirr_sandbox_effective():
        if not TELEBIRR_WEBHOOK_SECRET or not sig:
            return True
    elif not TELEBIRR_WEBHOOK_SECRET or not sig:
        return False

    expected = hmac.new(
        TELEBIRR_WEBHOOK_SECRET.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(sig.lower(), expected.lower())


def _dispatch_ethio_sms_receipt(order: dict[str, Any]) -> dict[str, Any]:
    phone = normalize_ethio_phone(str(order.get("phoneNumber", "")))
    ticket_ids = list(order.get("ticketIds") or [])
    combos = [display_combination(c) for c in (order.get("ticketNumbers") or [])]
    telebirr_ref = str(order.get("telebirrRef", ""))
    car_name = str(order.get("carName", ""))
    total_paid = calculate_order_ticket_revenue_etb(order)
    message_text = _payment_receipt_message(order, total_paid)

    provider = "SANDBOX_SMS_GATEWAY" if _is_telebirr_sandbox_effective() else "ETHIO_SMS_GATEWAY"
    delivery_status = "DELIVERED"

    if ETHIO_SMS_GATEWAY_URL and ETHIO_SMS_API_KEY:
        try:
            body_bytes = json.dumps(
                {
                    "to": phone.replace(" ", ""),
                    "sender_id": ETHIO_SMS_SENDER_ID,
                    "message": message_text,
                }
            ).encode("utf-8")
            req = urllib.request.Request(
                ETHIO_SMS_GATEWAY_URL,
                data=body_bytes,
                method="POST",
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {ETHIO_SMS_API_KEY}",
                },
            )
            with urllib.request.urlopen(req, timeout=4) as resp:
                if 200 <= resp.status < 300:
                    provider = "ETHIO_SMS_GATEWAY"
        except Exception:
            provider = "ETHIO_SMS_GATEWAY_FALLBACK"

    return {
        "id": f"SMS-{int(time.time() * 1000) % 10000000}",
        "orderId": order["id"],
        "lotteryId": order["lotteryId"],
        "carName": car_name,
        "participantName": order.get("participantName", ""),
        "phoneNumber": phone,
        "maskedPhone": order.get("maskedPhone") or mask_phone_number(phone),
        "ticketIds": ticket_ids,
        "combinations": combos,
        "telebirrRef": telebirr_ref,
        "amountPaidEtb": total_paid,
        "message": message_text,
        "provider": provider,
        "status": delivery_status,
        "sentAt": datetime.now().strftime("%b %d, %Y · %H:%M"),
    }


def _sign_session(payload: dict[str, Any]) -> str:
    raw = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii")
    sig = hmac.new(SESSION_SECRET.encode("utf-8"), b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def _verify_session(token: str | None) -> dict[str, Any] | None:
    if not token or "." not in token:
        return None
    b64, sig = token.rsplit(".", 1)
    expected = hmac.new(SESSION_SECRET.encode("utf-8"), b64.encode("ascii"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    try:
        data = json.loads(base64.urlsafe_b64decode(b64.encode("ascii")).decode("utf-8"))
    except Exception:
        return None
    if not isinstance(data, dict) or data.get("exp", 0) < time.time():
        return None
    return data


def _hash_operator_password(password: str) -> str:
    try:
        import bcrypt
        return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(10)).decode("utf-8")
    except Exception:
        salt = secrets.token_hex(16)
        derived = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1).hex()
        return f"scrypt:{salt}:{derived}"


def _normalize_operator_email(value: Any) -> str:
    return normalize_operator_email(value)


def _normalize_operator_login_id(value: Any) -> str:
    cleaned = str(value or "").strip().lower()
    return cleaned if "@" in cleaned else normalize_phone_key(cleaned) or cleaned


def _operator_phone_login_id(operator: dict[str, Any]) -> str:
    return normalize_phone_key(operator.get("compactPhone")) or normalize_phone_key(
        operator.get("phoneNumber")
    )


def _operator_login_id_matches(operator: dict[str, Any], normalized_login_id: str) -> bool:
    return bool(normalized_login_id) and (
        _normalize_operator_email(operator.get("email")) == normalized_login_id
        or _operator_phone_login_id(operator) == normalized_login_id
    )


def _extract_operator_password_hash(operator: dict[str, Any]) -> tuple[str, bool]:
    stored_hash = str(operator.get("password_hash") or "")
    removed_legacy_field = False
    for legacy_field in ("passwordHash", "hashed_password"):
        if legacy_field in operator:
            removed_legacy_field = True
        legacy_value = operator.pop(legacy_field, None)
        if not stored_hash and legacy_value:
            stored_hash = str(legacy_value)
    return stored_hash, removed_legacy_field


def _verify_operator_password(password: str, stored_hash: str) -> bool:
    if not stored_hash or not password:
        return False
    if stored_hash.startswith("scrypt:"):
        parts = stored_hash.split(":")
        if len(parts) == 3:
            _, salt, hash_hex = parts
            computed = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1).hex()
            return hmac.compare_digest(computed, hash_hex)
    try:
        import bcrypt
        if stored_hash.startswith("$2"):
            return bcrypt.checkpw(password.encode("utf-8"), stored_hash.encode("utf-8"))
    except Exception:
        pass
    return False


def _operator_login_failure_reason(
    operator: dict[str, Any] | None,
    matching_count: int,
    password: str,
) -> str | None:
    if not operator or matching_count != 1:
        return "operator not found"
    status = str(operator.get("status") or "approved").strip().lower()
    if status not in {"approved", "active"}:
        return "account revoked"
    stored_hash = str(operator.get("password_hash") or "")
    if not stored_hash:
        return "no password set"
    if not _verify_operator_password(password, stored_hash):
        return "password mismatch"
    return None


_OPERATOR_LOGIN_FAILURE_LIMIT = 5
_OPERATOR_LOGIN_WINDOW_SECONDS = 10 * 60
_OPERATOR_LOGIN_LOCKOUT_SECONDS = 10 * 60
_operator_login_failures: dict[str, list[float]] = {}
_operator_login_locked_until: dict[str, float] = {}
_operator_login_failures_lock = threading.Lock()


def _operator_login_keys(request: Request, login_id: str) -> tuple[str]:
    client_ip = request.client.host if request.client else "unknown"
    normalized_id = _normalize_operator_login_id(login_id)
    return (f"ip-login:{client_ip}:{normalized_id}",)


def _operator_login_is_locked(request: Request, login_id: str) -> bool:
    now = time.monotonic()
    keys = _operator_login_keys(request, login_id)
    with _operator_login_failures_lock:
        locked = False
        for key in keys:
            locked_until = _operator_login_locked_until.get(key, 0)
            if locked_until > now:
                locked = True
                continue
            _operator_login_locked_until.pop(key, None)
            recent = [
                attempt
                for attempt in _operator_login_failures.get(key, [])
                if now - attempt < _OPERATOR_LOGIN_WINDOW_SECONDS
            ]
            _operator_login_failures[key] = recent
            locked = locked or len(recent) >= _OPERATOR_LOGIN_FAILURE_LIMIT
        return locked


def _record_operator_login_failure(request: Request, login_id: str) -> None:
    now = time.monotonic()
    with _operator_login_failures_lock:
        for key in _operator_login_keys(request, login_id):
            recent = [
                attempt
                for attempt in _operator_login_failures.get(key, [])
                if now - attempt < _OPERATOR_LOGIN_WINDOW_SECONDS
            ]
            recent.append(now)
            _operator_login_failures[key] = recent
            if len(recent) >= _OPERATOR_LOGIN_FAILURE_LIMIT:
                _operator_login_locked_until[key] = now + _OPERATOR_LOGIN_LOCKOUT_SECONDS


def _clear_operator_login_failures(request: Request, login_id: str) -> None:
    with _operator_login_failures_lock:
        for key in _operator_login_keys(request, login_id):
            _operator_login_failures.pop(key, None)
            _operator_login_locked_until.pop(key, None)


def _safe_operator_record(operator: dict[str, Any]) -> dict[str, Any]:
    return {
        key: value
        for key, value in operator.items()
        if key not in {"password", "password_hash", "passwordHash", "hashed_password"}
    }


def _admin_operator_record(operator: dict[str, Any]) -> dict[str, Any]:
    return {
        **_safe_operator_record(operator),
        "passwordSet": bool(operator.get("password_hash")),
    }


def _migrate_operator_password_storage() -> None:
    db = store.get_all()
    operators = db.get("operators", [])
    changed = False
    for operator in operators:
        plaintext = operator.pop("password", None)
        changed = changed or plaintext is not None
        stored, removed_legacy_field = _extract_operator_password_hash(operator)
        changed = changed or removed_legacy_field
        if plaintext and not stored:
            stored = str(plaintext)
        if stored and not (stored.startswith("scrypt:") or stored.startswith("$2")):
            stored = _hash_operator_password(stored)
        if stored and operator.get("password_hash") != stored:
            operator["password_hash"] = stored
            changed = True
        if not operator.get("password_hash") and DEFAULT_OPERATOR_PASSWORD:
            operator["password_hash"] = _hash_operator_password(DEFAULT_OPERATOR_PASSWORD)
            changed = True
        normalized_email = _normalize_operator_email(operator.get("email"))
        if operator.get("email") != normalized_email:
            operator["email"] = normalized_email
            changed = True
        phone_number = str(operator.get("phoneNumber") or "").strip()
        phone_key = normalize_phone_key(operator.get("compactPhone")) or normalize_phone_key(
            phone_number
        )
        if phone_key:
            normalized_phone = normalize_ethio_phone(phone_key)
            if operator.get("phoneNumber") != normalized_phone:
                operator["phoneNumber"] = normalized_phone
                changed = True
            if operator.get("compactPhone") != phone_key:
                operator["compactPhone"] = phone_key
                changed = True

    for application in db.get("operator_applications", []):
        legacy_password = application.pop("password", None)
        changed = changed or legacy_password is not None
        legacy_hash, removed_legacy_field = _extract_operator_password_hash(application)
        changed = changed or removed_legacy_field
        if legacy_password and not legacy_hash:
            legacy_hash = str(legacy_password)
        if legacy_hash and not (legacy_hash.startswith("scrypt:") or legacy_hash.startswith("$2")):
            legacy_hash = _hash_operator_password(legacy_hash)
        if legacy_hash and application.get("password_hash") != legacy_hash:
            application["password_hash"] = legacy_hash
            changed = True
        if application.get("status") != "approved":
            continue

        email = _normalize_operator_email(application.get("email"))
        if application.get("email") != email:
            application["email"] = email
            changed = True
        phone_number = str(application.get("phoneNumber") or "").strip()
        phone_key = normalize_phone_key(application.get("compactPhone") or phone_number)
        if phone_key:
            phone_number = normalize_ethio_phone(phone_key)
            if application.get("phoneNumber") != phone_number:
                application["phoneNumber"] = phone_number
                changed = True
            if application.get("compactPhone") != phone_key:
                application["compactPhone"] = phone_key
                changed = True
        existing = next(
            (
                operator
                for operator in operators
                if str(operator.get("uid") or "") == str(application.get("id") or "")
                or str(operator.get("email") or "").strip().lower() == email
                or (phone_key and _operator_phone_login_id(operator) == phone_key)
            ),
            None,
        )
        if existing:
            if legacy_hash and not existing.get("password_hash"):
                existing["password_hash"] = legacy_hash
                existing["mustChangePassword"] = False
                changed = True
            continue

        migrated = {
            "uid": str(application.get("id") or f"OP-{secrets.token_hex(6)}"),
            "email": email,
            "name": str(application.get("companyName") or "Lottery Operator"),
            "phoneNumber": phone_number,
            "compactPhone": phone_key,
            "grantedBy": str(application.get("approvedBy") or "legacy migration"),
            "mustChangePassword": False,
        }
        if legacy_hash:
            migrated["password_hash"] = legacy_hash
        operators.append(migrated)
        changed = True

    if changed:
        db["operators"] = operators
        store.save_all(db)


_migrate_operator_password_storage()


def _resolve_lang(request: Request, lang_cookie: str | None) -> Language:
    q = (request.query_params.get("lang") or "").lower()
    if q in ("en", "am", "om"):
        return q  # type: ignore[return-value]
    if lang_cookie in ("en", "am", "om"):
        return lang_cookie  # type: ignore[return-value]
    return "en"


def _sanitize_prize(prize: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in prize.items() if k != "phoneNumber"}


def _sanitize_prizes(prizes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [_sanitize_prize(p) for p in prizes]


def _get_user_roles(email: str, db: dict[str, Any]) -> tuple[bool, bool]:
    norm = email.strip().lower()
    is_primary = norm == PRIMARY_ADMIN_EMAIL
    is_delegated = any(a.get("email", "").strip().lower() == norm for a in db.get("admins", []))
    is_admin = is_primary or is_delegated
    is_company = any(op.get("email", "").strip().lower() == norm for op in db.get("operators", []))
    return is_admin, is_company


def _current_staff_user(request: Request, db: dict[str, Any]) -> dict[str, Any] | None:
    token = request.cookies.get(SESSION_COOKIE_NAME)
    session = _verify_session(token)
    if not session:
        return None
    email = str(session.get("email", "")).strip().lower()
    if not email:
        return None
    is_admin, is_company = _get_user_roles(email, db)
    if not is_admin and not is_company:
        return None
    return {
        "email": email,
        "is_admin": is_admin,
        "is_company": is_company,
    }


def _require_operator(staff: dict[str, Any] | None) -> dict[str, Any]:
    if not staff or not staff["is_company"] or staff["is_admin"]:
        raise HTTPException(status_code=403, detail="Operator access required.")
    return staff


def _operator_uid_for_staff(db: dict[str, Any], staff: dict[str, Any]) -> str:
    staff_uid = str(staff.get("uid") or "").strip()
    if staff_uid:
        return staff_uid
    email = _normalize_operator_email(staff.get("email"))
    operator = next(
        (
            item for item in db.get("operators", [])
            if _normalize_operator_email(item.get("email")) == email
        ),
        None,
    )
    return str((operator or {}).get("uid") or "").strip()


def _operator_owns_record(
    db: dict[str, Any],
    staff: dict[str, Any],
    owner_email: Any,
    owner_uid: Any,
    operator_uid: str | None = None,
) -> bool:
    record_uid = str(owner_uid or "").strip()
    if operator_uid is None:
        operator_uid = _operator_uid_for_staff(db, staff)
    if record_uid:
        if operator_uid and record_uid == operator_uid:
            return True
        record_operator = next(
            (
                item for item in db.get("operators", [])
                if str(item.get("uid") or "").strip() == record_uid
            ),
            None,
        )
        if record_operator:
            return (
                _normalize_operator_email(record_operator.get("email"))
                == _normalize_operator_email(staff.get("email"))
            )
    normalized_email = _normalize_operator_email(staff.get("email"))
    return bool(
        normalized_email
        and _normalize_operator_email(owner_email) == normalized_email
    )


def _operator_lottery_ids(db: dict[str, Any], staff: dict[str, Any]) -> set[str]:
    operator_uid = _operator_uid_for_staff(db, staff)
    return {
        str(lottery.get("id") or "")
        for lottery in db.get("lotteries", [])
        if str(lottery.get("id") or "")
        and _operator_owns_record(
            db,
            staff,
            lottery.get("operatorEmail"),
            lottery.get("operatorUid"),
            operator_uid,
        )
    }


def _assign_unassigned_records_to_operator(
    db: dict[str, Any],
    operator: dict[str, Any],
) -> dict[str, int]:
    operator_email = _normalize_operator_email(operator.get("email"))
    operator_uid = str(operator.get("uid") or "").strip()
    staff = {
        "email": operator_email,
        "uid": operator_uid,
        "is_admin": False,
        "is_company": True,
    }

    def owner_for_uid(uid: Any) -> dict[str, Any] | None:
        normalized_uid = str(uid or "").strip()
        if not normalized_uid:
            return None
        return next(
            (
                item for item in db.get("operators", [])
                if str(item.get("uid") or "").strip() == normalized_uid
            ),
            None,
        )

    def known_other_owner(uid: Any) -> bool:
        owner = owner_for_uid(uid)
        return bool(
            owner
            and _normalize_operator_email(owner.get("email")) != operator_email
        )

    def set_owner(record: dict[str, Any], uid_field: str) -> bool:
        before = (
            _normalize_operator_email(record.get("operatorEmail")),
            str(record.get(uid_field) or "").strip(),
        )
        record["operatorEmail"] = operator_email
        record[uid_field] = operator_uid
        return before != (operator_email, operator_uid)

    counts = {
        "lotteries": 0,
        "orders": 0,
        "broadcasts": 0,
        "notifications": 0,
        "prizes": 0,
        "results": 0,
    }

    for lottery in db.get("lotteries", []):
        lottery_uid = str(lottery.get("operatorUid") or "").strip()
        lottery_uid_owner = owner_for_uid(lottery_uid)
        if (
            not _normalize_operator_email(lottery.get("operatorEmail"))
            and (
                not lottery_uid
                or lottery_uid == operator_uid
                or (
                    lottery_uid_owner
                    and _normalize_operator_email(lottery_uid_owner.get("email"))
                    == operator_email
                )
            )
            and not known_other_owner(lottery.get("operatorUid"))
            and set_owner(lottery, "operatorUid")
        ):
            counts["lotteries"] += 1

    owned_lottery_ids = _operator_lottery_ids(db, staff)
    for order in db.get("orders", []):
        if (
            not _normalize_operator_email(order.get("operatorEmail"))
            and str(order.get("lotteryId") or "") in owned_lottery_ids
            and not known_other_owner(order.get("operatorUid"))
            and set_owner(order, "operatorUid")
        ):
            counts["orders"] += 1

    for campaign in db.get("admin_notifications", []):
        if _normalize_operator_email(campaign.get("operatorEmail")):
            continue
        creator_email = _normalize_operator_email(campaign.get("createdBy"))
        creator_uid = str(campaign.get("createdByUid") or "").strip()
        if creator_email and creator_email != operator_email:
            continue
        if creator_uid and not creator_email:
            creator = owner_for_uid(creator_uid)
            if not creator or _normalize_operator_email(creator.get("email")) != operator_email:
                continue
        if known_other_owner(creator_uid):
            continue
        before = (
            _normalize_operator_email(campaign.get("operatorEmail")),
            creator_uid,
        )
        campaign["operatorEmail"] = operator_email
        campaign["createdByUid"] = operator_uid
        if before != (operator_email, operator_uid):
            counts["broadcasts"] += 1

    orders_by_id = {
        str(order.get("id") or ""): order
        for order in db.get("orders", [])
    }
    for notification in db.get("operator_notifications", []):
        if (
            notification.get("type") == "CUSTOMER_REGISTERED"
            or _normalize_operator_email(notification.get("operatorEmail"))
            or known_other_owner(notification.get("operatorUid"))
        ):
            continue
        related_order = orders_by_id.get(str(notification.get("orderId") or ""))
        related_lottery_id = str(
            notification.get("lotteryId")
            or (related_order or {}).get("lotteryId")
            or ""
        )
        if related_lottery_id not in owned_lottery_ids:
            continue
        if set_owner(notification, "operatorUid"):
            counts["notifications"] += 1

    for collection, count_key in (("prizes", "prizes"), ("draw_results", "results")):
        for record in db.get(collection, []):
            if (
                not _normalize_operator_email(record.get("operatorEmail"))
                and str(record.get("lotteryId") or "") in owned_lottery_ids
                and not known_other_owner(record.get("operatorUid"))
                and set_owner(record, "operatorUid")
            ):
                counts[count_key] += 1

    return counts


def _require_admin(staff: dict[str, Any] | None) -> dict[str, Any]:
    if not staff or not staff["is_admin"]:
        raise HTTPException(status_code=403, detail="Admin access required.")
    return staff


def _require_operator_lottery(db: dict[str, Any], staff: dict[str, Any], lottery_id: str) -> dict[str, Any]:
    lottery = next((l for l in db.get("lotteries", []) if l.get("id") == lottery_id), None)
    if not lottery:
        raise HTTPException(status_code=404, detail="Lottery not found.")
    if lottery_id not in _operator_lottery_ids(db, staff):
        raise HTTPException(status_code=403, detail="Forbidden for this lottery.")
    return lottery


def _verify_firebase_id_token(token: str) -> dict[str, str] | None:
    if not FIREBASE_API_KEY or not FIREBASE_PROJECT_ID:
        logging.error("Firebase admin authentication is not configured.")
        return None
    endpoint = (
        "https://identitytoolkit.googleapis.com/v1/accounts:lookup?"
        + urllib.parse.urlencode({"key": FIREBASE_API_KEY})
    )
    request = urllib.request.Request(
        endpoint,
        data=json.dumps({"idToken": token}).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=8) as response:
            result = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        logging.warning("Firebase admin token verification rejected (HTTP %s).", error.code)
        return None
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
        logging.error(
            "Firebase admin token verification failed (%s).",
            type(error).__name__,
        )
        return None

    users = result.get("users") if isinstance(result, dict) else None
    if not isinstance(users, list) or not users or not isinstance(users[0], dict):
        return None
    user = users[0]
    email = str(user.get("email") or "").strip().lower()
    uid = str(user.get("localId") or "").strip()
    if not email or not uid or user.get("emailVerified") is not True:
        return None
    return {"email": email, "uid": uid}


def _firebase_admin_document_exists(uid: str, token: str) -> bool:
    if not FIREBASE_PROJECT_ID or not uid:
        return False
    document_url = (
        "https://firestore.googleapis.com/v1/projects/"
        f"{urllib.parse.quote(FIREBASE_PROJECT_ID, safe='')}/databases/"
        f"{urllib.parse.quote(FIREBASE_DATABASE_ID, safe='')}/documents/admins/"
        f"{urllib.parse.quote(uid, safe='')}"
    )
    request = urllib.request.Request(
        document_url,
        headers={"Authorization": f"Bearer {token}"},
    )
    try:
        with urllib.request.urlopen(request, timeout=8):
            return True
    except urllib.error.HTTPError as error:
        if error.code != 404:
            logging.warning("Firebase admin-role lookup failed (HTTP %s).", error.code)
        return False
    except (urllib.error.URLError, TimeoutError) as error:
        logging.error("Firebase admin-role lookup failed (%s).", type(error).__name__)
        return False


def _current_admin_user(request: Request, db: dict[str, Any]) -> dict[str, Any] | None:
    staff = _current_staff_user(request, db)
    if staff and staff["is_admin"]:
        return staff

    auth_header = str(request.headers.get("authorization") or "").strip()
    bearer_match = re.fullmatch(r"Bearer\s+(.+)", auth_header, flags=re.IGNORECASE)
    if not bearer_match:
        return None
    token = bearer_match.group(1).strip()
    identity = _verify_firebase_id_token(token)
    if not identity:
        return None
    email = identity["email"]
    is_admin, is_company = _get_user_roles(email, db)
    if not is_admin and not _firebase_admin_document_exists(identity["uid"], token):
        return None
    return {
        "email": email,
        "uid": identity["uid"],
        "is_admin": True,
        "is_company": is_company,
    }


def _to_local_datetime_input(iso: str) -> str:
    match = re.match(r"^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})", iso or "")
    if match:
        return match.group(1)
    return "2026-12-25T18:00"


def _get_receiving_accounts() -> dict[str, dict[str, str]]:
    return {
        "telebirr": {
            "phone": TELEBIRR_MERCHANT_PHONE,
            "recipientName": PAYMENT_RECIPIENT_NAME,
        },
        "cbe": {
            "accountNumber": CBE_ACCOUNT_NUMBER,
            "recipientName": PAYMENT_RECIPIENT_NAME,
        },
        "abyssinia": {
            "accountNumber": ABYSSINIA_ACCOUNT_NUMBER,
            "recipientName": PAYMENT_RECIPIENT_NAME,
        },
        "awash": {
            "accountNumber": AWASH_ACCOUNT_NUMBER,
            "recipientName": PAYMENT_RECIPIENT_NAME,
        },
    }


def _inspect_receipt_magic_bytes(data: bytes) -> tuple[str, str] | None:
    if not data or len(data) < 4 or len(data) > MAX_RECEIPT_SIZE_BYTES:
        return None
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return (".png", "image/png")
    if data[:3] == b"\xff\xd8\xff":
        return (".jpg", "image/jpeg")
    return None


def _car_image_message(lang: Language, key: str) -> str:
    return CAR_IMAGE_MESSAGES[lang][key]


def _delete_stored_car_image(image_url: str | None, lang: Language) -> None:
    parsed_image_url = urllib.parse.urlparse(str(image_url or ""))
    if parsed_image_url.scheme or parsed_image_url.netloc:
        return
    image_path = parsed_image_url.path
    prefix = "/uploads/cars/"
    if not image_path.startswith(prefix):
        return

    filename = image_path[len(prefix):]
    if not CAR_IMAGE_FILENAME_RE.fullmatch(filename):
        return

    destination = (CAR_IMAGES_DIR / filename).resolve()
    if destination.parent != CAR_IMAGES_DIR:
        return
    try:
        destination.unlink()
    except FileNotFoundError:
        return
    except OSError as exc:
        raise HTTPException(
            status_code=500,
            detail=_car_image_message(lang, "remove_failed"),
        ) from exc


async def _store_car_image(upload: UploadFile, lang: Language) -> str:
    image_data = await upload.read(MAX_CAR_IMAGE_SIZE_BYTES + 1)
    if len(image_data) > MAX_CAR_IMAGE_SIZE_BYTES:
        raise HTTPException(status_code=400, detail=_car_image_message(lang, "too_large"))

    detected = _inspect_receipt_magic_bytes(image_data)
    if not detected:
        raise HTTPException(status_code=400, detail=_car_image_message(lang, "invalid"))

    extension, _ = detected
    filename = f"car-{uuid.uuid4()}{extension}"
    destination = (CAR_IMAGES_DIR / filename).resolve()
    if destination.parent != CAR_IMAGES_DIR:
        raise HTTPException(status_code=500, detail=_car_image_message(lang, "store_failed"))
    try:
        destination.write_bytes(image_data)
    except OSError as exc:
        raise HTTPException(
            status_code=500,
            detail=_car_image_message(lang, "store_failed"),
        ) from exc
    return f"/uploads/cars/{filename}"


def _sanitize_original_filename(raw_name: str | None) -> str:
    base = Path(str(raw_name or "receipt.png")).name
    cleaned = re.sub(r"[^\w.\- ]+", "_", base).strip()
    return (cleaned or "receipt.png")[:120]


# Primary ticket grid operates directly on 0001-2000 identifiers.


def _parse_string_array_field(raw: Any) -> list[str]:
    if isinstance(raw, list):
        return [str(x).strip() for x in raw if str(x).strip()]
    if isinstance(raw, str):
        trimmed = raw.strip()
        if not trimmed:
            return []
        if trimmed.startswith("["):
            try:
                parsed = json.loads(trimmed)
                if isinstance(parsed, list):
                    return [str(x).strip() for x in parsed if str(x).strip()]
            except Exception:
                return []
        return [x.strip() for x in trimmed.split(",") if x.strip()]
    return []


TOTAL_TICKETS = 2000


_ETHIOPIC_MONTHS = (
    "Meskerem", "Tikimt", "Hidar", "Tahsas", "Tir", "Yekatit",
    "Megabit", "Miazia", "Ginbot", "Sene", "Hamle", "Nehasse", "Pagume",
)
_ETHIOPIC_MONTHS_AM = (
    "መስከረም", "ጥቅምት", "ኅዳር", "ታኅሣሥ", "ጥር", "የካቲት",
    "መጋቢት", "ሚያዝያ", "ግንቦት", "ሰኔ", "ሐምሌ", "ነሐሴ", "ጳጉሜ",
)


def _gregorian_jdn(year: int, month: int, day: int) -> int:
    a = (14 - month) // 12
    y = year + 4800 - a
    m = month + 12 * a - 3
    return day + (153 * m + 2) // 5 + 365 * y + y // 4 - y // 100 + y // 400 - 32045


def format_ethiopian_draw_date(raw: Any, lang: Language) -> str:
    try:
        draw = datetime.fromisoformat(str(raw).strip().replace("Z", "+00:00"))
    except (TypeError, ValueError):
        return ""
    if draw.tzinfo is None:
        draw = draw.replace(tzinfo=timezone.utc)
    eth_year = draw.year - 7 if draw.month >= 9 else draw.year - 8
    new_year_gregorian_year = eth_year + 7
    following_is_leap = (
        new_year_gregorian_year + 1
    ) % 4 == 0 and (
        (new_year_gregorian_year + 1) % 100 != 0 or (new_year_gregorian_year + 1) % 400 == 0
    )
    new_year_day = 12 if following_is_leap else 11
    n = _gregorian_jdn(draw.year, draw.month, draw.day) - _gregorian_jdn(
        new_year_gregorian_year, 9, new_year_day
    )
    if eth_year < 1:
        return ""
    if n < 0:
        eth_year -= 1
        new_year_gregorian_year = eth_year + 7
        following_is_leap = (
            new_year_gregorian_year + 1
        ) % 4 == 0 and (
            (new_year_gregorian_year + 1) % 100 != 0 or (new_year_gregorian_year + 1) % 400 == 0
        )
        new_year_day = 12 if following_is_leap else 11
        n = _gregorian_jdn(draw.year, draw.month, draw.day) - _gregorian_jdn(
            new_year_gregorian_year, 9, new_year_day
        )
    eth_month = n // 30 + 1
    eth_day = n % 30 + 1
    time = draw.strftime("%I:%M %p").lstrip("0")
    if lang == "am":
        return f"{_ETHIOPIC_MONTHS_AM[min(12, eth_month - 1)]} {eth_day} ቀን {eth_year} ዓ.ም. · {time}"
    if lang == "om":
        return f"{_ETHIOPIC_MONTHS[min(12, eth_month - 1)]} {eth_day}, Bara {eth_year} · {time}"
    return f"{_ETHIOPIC_MONTHS[min(12, eth_month - 1)]} {eth_day}, {eth_year} EC · {time}"


def _template_globals(lang: Language) -> dict[str, Any]:
    operator_supplement = {
        "en": {
            "publishedTotal": "Published / Total",
            "ticketBuyers": "Ticket buyers",
            "agentCodeCol": "Agent Code",
            "serviceFeeEtbPlaceholder": "0",
            "openNavigation": "Open navigation",
            "languageLabel": "Language",
            "quickTotalTicketAmounts": "Quick total ticket amounts",
            "categoryFlagshipSuv": "Flagship SUV",
            "categoryExecutiveSuv": "Executive SUV",
            "categoryCompactHybrid": "Compact Hybrid",
            "twitchLiveDrawLabel": "Live Draw (Twitch)",
            "notificationStatusQueued": "Queued",
            "notificationStatusDispatching": "Sending",
            "notificationStatusUnknown": "Status unavailable",
            "smsFailedCount": "SMS failed: {count}",
            "cashBookingSaved": "Cash booking saved: {id}",
            "lotteryCreated": "Created new vehicle lottery \"{name}\".",
            "lotteryUpdated": "Updated \"{name}\".",
            "lotteryStatusUpdated": "Lottery status updated to {status}.",
            "lotteryDeleted": "Lottery deleted.",
            "lotteryArchived": "Lottery archived.",
            "deleteLotteryConfirm": "Delete \"{name}\"? This cannot be undone.",
            "archiveLotteryConfirm": "Archive \"{name}\"? It will be removed from the customer page.",
            "hourShort": "h",
            "minuteShort": "m",
            "orderSearchPlaceholder": "Search order ID, ref, agent, phone...",
            "orderSearchAria": "Search ticket orders",
            "sold": "Sold",
            "archive": "Archive",
            "delete": "Delete",
            "statusCompleted": "Completed",
            "membersTicketHistoryTitle": "Members & Ticket History",
            "membersTicketHistorySubtitle": "View confirmed ticket holders for your assigned current and previous rounds.",
            "showTestMembers": "Show test members",
            "hideTestMembers": "Hide test members",
            "tapPhotoViewMembers": "Tap photo to view all members",
            "demoMemberDirectory": "Demo Member Directory",
            "sampleMembersTickets": "3 sample members · 3 sample tickets",
            "testOnly": "TEST ONLY · Not saved or counted in draws",
            "noRoundsOrMembersMatch": "No car rounds or members match your search.",
            "noAssignedRounds": "No assigned car rounds are available yet.",
            "testData": "TEST DATA",
            "noTestMembersMatch": "No test members match your search.",
            "noMembersMatch": "No members match your search.",
            "noConfirmedTicketHolders": "No confirmed ticket holders for this round yet.",
            "memberRoundSearchPlaceholder": "Search members by name, ticket number, or phone...",
            "memberRoundSearchAria": "Search members and rounds",
            "demoMemberSearchPlaceholder": "Search demo name, ticket number, or phone...",
            "demoMemberSearchAria": "Search demo members",
            "memberSearchPlaceholder": "Search by member name, ticket number, country, or location...",
            "memberSearchAria": "Search members",
            "demoMemberDirectoryAria": "Demo member directory",
            "memberDirectoryAria": "Members for {name}",
            "closeDemoDirectory": "Close demo member directory",
            "closeMemberDirectory": "Close member directory",
            "phoneNotRecorded": "Phone not recorded",
            "participatingTicketsCount": "{count} participating tickets",
            "membersCount": "{count} members",
            "memberTicketsCount": "{count} tickets",
            "ticketIdLabel": "Ticket ID",
            "paymentReferenceLabel": "Payment reference",
            "ticketIdsLabel": "Ticket IDs",
            "memberStatusConfirmed": "Confirmed",
            "memberStatusCurrentDraw": "Current Draw",
            "memberStatusWinner": "Winner",
            "memberStatusPreviousDraw": "Previous Draw",
            "memberStatusPreviousRound": "Previous Round",
            "memberStatusSold": "Sold",
            "memberStatusPending": "Pending",
            "memberStatusPaid": "Paid",
            "memberStatusCancelled": "Cancelled",
            "memberStatusRejected": "Rejected",
            "memberStatusFailed": "Failed",
            "memberStatusExpired": "Expired",
            "memberStatusRefunded": "Refunded",
            "memberStatusApproved": "Approved",
            "memberStatusReserved": "Reserved",
            "memberStatusActive": "Active",
            "memberStatusPaused": "Paused",
            "memberStatusCompleted": "Completed",
            "memberStatusDrawn": "Drawn",
            "memberStatusArchived": "Archived",
            "memberStatusUnknown": "Status unavailable",
            "winnerNeighborhoodCity": "Winner Neighborhood / City",
            "winnerLocationLabel": "Winner location",
            "memberLocationLabel": "Location",
            "stepLockTicketPool": "Step 1: Lock Ticket Pool & Show Participant Board",
            "exportLockedList": "Export Locked List (CSV)",
            "ticketId": "Ticket ID",
            "participant": "Participant",
            "phone": "Phone",
            "number": "Number",
            "modelYear": "Model Year",
            "grossRevenue": "Gross Revenue",
            "operatorNet": "Operator Net",
            "estimatedValue": "Estimated Value",
            "twitchHint": "Enter the Twitch channel username only.",
            "liveDrawActive": "Live Draw Active",
            "confirmLotteryAction": "Confirm lottery action",
            "confirm": "Confirm",
            "drawOverdue": "Draw overdue",
            "drawIn": "Draw in",
            "day": "day",
            "days": "days",
            "hour": "hour",
            "hours": "hours",
            "prizeConfigTitle": "Lottery prize setup",
            "prizeConfigHint": "Configure up to five truthful prizes for this lottery. The first prize starts as its car.",
            "prizeConfigLottery": "Choose a lottery",
            "prizeConfigType": "Prize type",
            "prizeConfigName": "Prize name",
            "prizeConfigAmount": "Amount (ETB)",
            "prizeConfigLabel": "Short label",
            "prizeConfigAdd": "Add prize",
            "prizeConfigSave": "Save prizes",
            "prizeConfigSpecialLabel": "Show “Special Draw” label",
            "prizeConfigBannerTitle": "Custom banner title (optional)",
            "prizeConfigPreview": "Live preview",
            "prizeConfigMoveUp": "Move up",
            "prizeConfigMoveDown": "Move down",
            "prizeConfigRemove": "Remove",
            "prizeConfigSaved": "Prize configuration saved.",
            "prizeConfigError": "Prize configuration could not be saved.",
            "prizeConfigMax": "A lottery can have up to 5 prizes.",
            "prizeConfigDuplicateRanks": "Prize ranks must be unique.",
            "prizeConfigInvalidRank": "Prize rank must be from 1 to 5.",
            "prizeConfigInvalidKind": "Choose car, cash, or other for each prize.",
            "prizeConfigNameRequired": "Enter a name for every prize.",
            "prizeConfigNameLength": "Prize names must be 120 characters or fewer.",
            "prizeConfigLabelLength": "Prize labels must be 60 characters or fewer.",
            "prizeConfigTitleLength": "Banner titles must be 120 characters or fewer.",
            "prizeConfigCashAmount": "Cash prizes need an amount greater than zero.",
            "prizeConfigLoadError": "Prize configurations could not be loaded.",
            "prizeConfigFirst": "1st Prize",
            "prizeConfigSecond": "2nd Prize",
            "prizeConfigThird": "3rd Prize",
            "prizeConfigOther": "Other",
            "prizeConfigCar": "Car",
            "prizeConfigCash": "Cash",
            "prizeConfigEmpty": "No configured prize lists yet.",
            "prizeConfigAdminReadonly": "Configured lottery prizes (read-only)",
            "prizeConfigDefaultSubtitle": "Amazing prizes waiting for you",
            "prizeConfigDiscover": "Discover our lucky winners",
            "prizeConfigViewWinners": "VIEW WINNERS",
            "prizeConfigGrandPrize": "Grand prize",
            "prizeConfigSpecialDraw": "SPECIAL DRAW",
            "prizeConfigMedalFirst": "First place medal",
            "prizeConfigMedalSecond": "Second place medal",
            "prizeConfigMedalThird": "Third place medal",
            "prizeConfigRank": "Rank",
            "prizeConfigKind": "Kind",
            "prizeConfigTitleDefault": "LUCKY WINNERS!",
        },
        "am": {
            "publishedTotal": "የታተመ / ጠቅላላ",
            "ticketBuyers": "ትኬት የገዙ",
            "agentCodeCol": "የወኪል ኮድ",
            "serviceFeeEtbPlaceholder": "0",
            "openNavigation": "አሰሳን ክፈት",
            "languageLabel": "ቋንቋ",
            "quickTotalTicketAmounts": "ፈጣን ጠቅላላ የትኬት መጠኖች",
            "categoryFlagshipSuv": "ዋና ደረጃ SUV",
            "categoryExecutiveSuv": "የአስፈጻሚ SUV",
            "categoryCompactHybrid": "ኮምፓክት ሃይብሪድ",
            "twitchLiveDrawLabel": "የቀጥታ ዕጣ (Twitch)",
            "notificationStatusQueued": "በሰልፍ ላይ",
            "notificationStatusDispatching": "በመላክ ላይ",
            "notificationStatusUnknown": "ሁኔታው አልታወቀም",
            "smsFailedCount": "SMS አልተሳካም: {count}",
            "cashBookingSaved": "የጥሬ ገንዘብ ምዝገባ ተቀምጧል: {id}",
            "lotteryCreated": "አዲስ የመኪና ዕጣ \"{name}\" ተፈጥሯል።",
            "lotteryUpdated": "\"{name}\" ተዘምኗል።",
            "lotteryStatusUpdated": "የዕጣው ሁኔታ ወደ {status} ተቀይሯል።",
            "lotteryDeleted": "ዕጣው ተሰርዟል።",
            "lotteryArchived": "ዕጣው በማህደር ተቀምጧል።",
            "deleteLotteryConfirm": "\"{name}\" ይሰረዝ? ይህ መመለስ አይቻልም።",
            "archiveLotteryConfirm": "\"{name}\" በማህደር ይቀመጥ? ከደንበኛ ገጽ ይወገዳል።",
            "hourShort": "ሰ",
            "minuteShort": "ደ",
            "orderSearchPlaceholder": "የትዕዛዝ መለያ፣ ማጣቀሻ፣ ወኪል ወይም ስልክ ይፈልጉ...",
            "orderSearchAria": "የትኬት ትዕዛዞችን ይፈልጉ",
            "sold": "የተሸጡ",
            "archive": "በማህደር አስቀምጥ",
            "delete": "ሰርዝ",
            "statusCompleted": "ተጠናቋል",
            "membersTicketHistoryTitle": "አባላት እና የትኬት ታሪክ",
            "membersTicketHistorySubtitle": "ለተመደቡ የአሁን እና ያለፉ ዙሮች የተረጋገጡ ትኬት ያዥዎችን ይመልከቱ።",
            "showTestMembers": "የሙከራ አባላትን አሳይ",
            "hideTestMembers": "የሙከራ አባላትን ደብቅ",
            "tapPhotoViewMembers": "ሁሉንም አባላት ለማየት ፎቶውን ነካ",
            "demoMemberDirectory": "ምሳሌ የአባላት ማውጫ",
            "sampleMembersTickets": "3 ናሙና አባላት · 3 ናሙና ትኬቶች",
            "testOnly": "ለሙከራ ብቻ · በዕጣ አይቀመጥም ወይም አይቆጠርም",
            "noRoundsOrMembersMatch": "ከፍለጋዎ ጋር የሚዛመዱ የመኪና ዙሮች ወይም አባላት የሉም።",
            "noAssignedRounds": "እስካሁን የተመደቡ የመኪና ዙሮች የሉም።",
            "testData": "የሙከራ መረጃ",
            "noTestMembersMatch": "ከፍለጋዎ ጋር የሚዛመዱ የሙከራ አባላት የሉም።",
            "noMembersMatch": "ከፍለጋዎ ጋር የሚዛመዱ አባላት የሉም።",
            "noConfirmedTicketHolders": "ለዚህ ዙር እስካሁን የተረጋገጡ ትኬት ያዥዎች የሉም።",
            "memberRoundSearchPlaceholder": "አባላትን በስም፣ በቲኬት ቁጥር ወይም በስልክ ይፈልጉ...",
            "memberRoundSearchAria": "አባላትንና ዙሮችን ይፈልጉ",
            "demoMemberSearchPlaceholder": "የሙከራ ስም፣ የቲኬት ቁጥር ወይም ስልክ ይፈልጉ...",
            "demoMemberSearchAria": "የሙከራ አባላትን ይፈልጉ",
            "memberSearchPlaceholder": "በአባል ስም፣ በቲኬት ቁጥር፣ በአገር ወይም በአካባቢ ይፈልጉ...",
            "memberSearchAria": "አባላትን ይፈልጉ",
            "demoMemberDirectoryAria": "የሙከራ አባላት ማውጫ",
            "memberDirectoryAria": "{name} የአባላት ዝርዝር",
            "closeDemoDirectory": "የሙከራ አባላት ማውጫን ዝጋ",
            "closeMemberDirectory": "የአባላት ዝርዝሩን ዝጋ",
            "phoneNotRecorded": "ስልክ አልተመዘገበም",
            "participatingTicketsCount": "{count} የተሳተፉ ትኬቶች",
            "membersCount": "{count} አባላት",
            "memberTicketsCount": "{count} ትኬቶች",
            "ticketIdLabel": "የቲኬት መለያ",
            "paymentReferenceLabel": "የክፍያ ማጣቀሻ",
            "ticketIdsLabel": "የቲኬት መለያዎች",
            "memberStatusConfirmed": "ተረጋግጧል",
            "memberStatusCurrentDraw": "የአሁኑ ዙር",
            "memberStatusWinner": "አሸናፊ",
            "memberStatusPreviousDraw": "ያለፈው ዙር",
            "memberStatusPreviousRound": "ያለፈ ዙር",
            "memberStatusSold": "ተሽጧል",
            "memberStatusPending": "በመጠባበቅ ላይ",
            "memberStatusPaid": "ተከፍሏል",
            "memberStatusCancelled": "ተሰርዟል",
            "memberStatusRejected": "ውድቅ ተደርጓል",
            "memberStatusFailed": "አልተሳካም",
            "memberStatusExpired": "ጊዜው አልፏል",
            "memberStatusRefunded": "ተመላሽ ተደርጓል",
            "memberStatusApproved": "ጸድቋል",
            "memberStatusReserved": "ተይዟል",
            "memberStatusActive": "ንቁ",
            "memberStatusPaused": "ቆሟል",
            "memberStatusCompleted": "ተጠናቋል",
            "memberStatusDrawn": "ዕጣ ወጥቷል",
            "memberStatusArchived": "በማህደር የተቀመጠ",
            "memberStatusUnknown": "ሁኔታው አልታወቀም",
            "winnerNeighborhoodCity": "የአሸናፊ ሰፈር / ከተማ",
            "winnerLocationLabel": "የአሸናፊ አካባቢ",
            "memberLocationLabel": "አካባቢ",
            "stepLockTicketPool": "ደረጃ 1: የትኬት ስብስብ ቆልፍ እና ተሳታፊዎችን አሳይ",
            "exportLockedList": "የተቆለፈ ዝርዝር ላክ (CSV)",
            "ticketId": "የትኬት መለያ",
            "participant": "ተሳታፊ",
            "phone": "ስልክ",
            "number": "ቁጥር",
            "modelYear": "የሞዴል አመት",
            "grossRevenue": "ጠቅላላ ገቢ",
            "operatorNet": "የኦፕሬተር የተጣራ",
            "estimatedValue": "ግምታዊ ዋጋ",
            "twitchHint": "የTwitch ጣቢያ የተጠቃሚ ስም ብቻ ያስገቡ።",
            "liveDrawActive": "የቀጥታ ዕጣ ገቢር",
            "confirmLotteryAction": "የሎተሪ ድርጊቱን ያረጋግጡ",
            "confirm": "አረጋግጥ",
            "drawOverdue": "የዕጣ ጊዜ አልፏል",
            "drawIn": "ዕጣ በ",
            "day": "ቀን",
            "days": "ቀናት",
            "hour": "ሰዓት",
            "hours": "ሰዓታት",
            "prizeConfigTitle": "የሎተሪ ሽልማት ማዋቀሪያ",
            "prizeConfigHint": "ለዚህ ዕጣ እስከ አምስት እውነተኛ ሽልማቶችን ያዋቅሩ። የመጀመሪያው ሽልማት በዚህ ዕጣ መኪና ይጀምራል።",
            "prizeConfigLottery": "ዕጣ ይምረጡ",
            "prizeConfigType": "የሽልማት አይነት",
            "prizeConfigName": "የሽልማት ስም",
            "prizeConfigAmount": "መጠን (ETB)",
            "prizeConfigLabel": "አጭር መግለጫ",
            "prizeConfigAdd": "ሽልማት ጨምር",
            "prizeConfigSave": "ሽልማቶችን አስቀምጥ",
            "prizeConfigSpecialLabel": "“ልዩ ዕጣ” መለያ አሳይ",
            "prizeConfigBannerTitle": "ብጁ የባነር ርዕስ (አማራጭ)",
            "prizeConfigPreview": "ቀጥታ ቅድመ እይታ",
            "prizeConfigMoveUp": "ወደ ላይ አንቀሳቅስ",
            "prizeConfigMoveDown": "ወደ ታች አንቀሳቅስ",
            "prizeConfigRemove": "አስወግድ",
            "prizeConfigSaved": "የሽልማት ማዋቀሪያው ተቀምጧል።",
            "prizeConfigError": "የሽልማት ማዋቀሪያውን ማስቀመጥ አልተቻለም።",
            "prizeConfigMax": "ለአንድ ዕጣ እስከ 5 ሽልማቶች ሊኖሩ ይችላሉ።",
            "prizeConfigDuplicateRanks": "የሽልማት ደረጃዎች ልዩ መሆን አለባቸው።",
            "prizeConfigInvalidRank": "የሽልማት ደረጃ ከ1 እስከ 5 መሆን አለበት።",
            "prizeConfigInvalidKind": "ለእያንዳንዱ ሽልማት መኪና፣ ገንዘብ ወይም ሌላ ይምረጡ።",
            "prizeConfigNameRequired": "ለእያንዳንዱ ሽልማት ስም ያስገቡ።",
            "prizeConfigNameLength": "የሽልማት ስሞች ከ120 ቁምፊዎች መብለጥ የለባቸውም።",
            "prizeConfigLabelLength": "የሽልማት መግለጫዎች ከ60 ቁምፊዎች መብለጥ የለባቸውም።",
            "prizeConfigTitleLength": "የባነር ርዕሶች ከ120 ቁምፊዎች መብለጥ የለባቸውም።",
            "prizeConfigCashAmount": "ለገንዘብ ሽልማት ከዜሮ በላይ መጠን ያስፈልጋል።",
            "prizeConfigLoadError": "የሽልማት ማዋቀሪያዎችን መጫን አልተቻለም።",
            "prizeConfigFirst": "1ኛ ሽልማት",
            "prizeConfigSecond": "2ኛ ሽልማት",
            "prizeConfigThird": "3ኛ ሽልማት",
            "prizeConfigOther": "ሌላ",
            "prizeConfigCar": "መኪና",
            "prizeConfigCash": "ገንዘብ",
            "prizeConfigEmpty": "እስካሁን የተዋቀሩ ሽልማቶች የሉም።",
            "prizeConfigAdminReadonly": "የተዋቀሩ የሎተሪ ሽልማቶች (ለማየት ብቻ)",
            "prizeConfigDefaultSubtitle": "አስደናቂ ሽልማቶች ይጠብቁዎታል",
            "prizeConfigDiscover": "እድለኛ አሸናፊዎቻችንን ያግኙ",
            "prizeConfigViewWinners": "አሸናፊዎችን ይመልከቱ",
            "prizeConfigGrandPrize": "ዋና ሽልማት",
            "prizeConfigSpecialDraw": "ልዩ ዕጣ",
            "prizeConfigMedalFirst": "የመጀመሪያ ደረጃ ሜዳሊያ",
            "prizeConfigMedalSecond": "የሁለተኛ ደረጃ ሜዳሊያ",
            "prizeConfigMedalThird": "የሶስተኛ ደረጃ ሜዳሊያ",
            "prizeConfigRank": "ደረጃ",
            "prizeConfigKind": "አይነት",
            "prizeConfigTitleDefault": "እድለኛ አሸናፊዎች!",
        },
        "om": {
            "publishedTotal": "Maxxansi'ame / Ida'ama",
            "ticketBuyers": "Bitattoota tikeetii",
            "agentCodeCol": "Koodii Ejentii",
            "serviceFeeEtbPlaceholder": "fkn. 50",
            "openNavigation": "Navigeeshinii bani",
            "languageLabel": "Afaan",
            "quickTotalTicketAmounts": "Baay'ina tikeetii waliigalaa saffisaa",
            "categoryFlagshipSuv": "SUV Sadarkaa Olaanaa",
            "categoryExecutiveSuv": "SUV Hogganaa",
            "categoryCompactHybrid": "Compact Hybrid",
            "twitchLiveDrawLabel": "Tirannaa Kallattii (Twitch)",
            "notificationStatusQueued": "Tarree irra jira",
            "notificationStatusDispatching": "Ergamaa jira",
            "notificationStatusUnknown": "Haalli hin beekamne",
            "smsFailedCount": "SMS hin milkoofne: {count}",
            "cashBookingSaved": "Galmeen maallaqa harkaa olkaa'ameera: {id}",
            "lotteryCreated": "Lootoon konkolaataa haaraan \"{name}\" uumameera.",
            "lotteryUpdated": "\"{name}\" haaromfameera.",
            "lotteryStatusUpdated": "Haalli lootoo gara {status} jijjiirameera.",
            "lotteryDeleted": "Lootoon haqameera.",
            "lotteryArchived": "Lootoon kuufameera.",
            "deleteLotteryConfirm": "\"{name}\" haquu? Kun deebisanii argachuun hin danda'amu.",
            "archiveLotteryConfirm": "\"{name}\" kuusuu? Fuula maamilaa irraa ni haqama.",
            "hourShort": "sa",
            "minuteShort": "daq",
            "orderSearchPlaceholder": "ID ajajaa, wabii, ejentii ykn bilbilaan barbaadi...",
            "orderSearchAria": "Ajaja tikeetii barbaadi",
            "sold": "Kan Gurgurame",
            "archive": "Kuusaa",
            "delete": "Haquu",
            "statusCompleted": "Xumurameera",
            "membersTicketHistoryTitle": "Miseensotaa & Seenaa Tikeetii",
            "membersTicketHistorySubtitle": "Naannawa turtii fi darbe irratti ramadamaniif qabattoota tikeetii mirkanaa'an ilaali.",
            "showTestMembers": "Miseensota qorannoo agarsiisi",
            "hideTestMembers": "Miseensota qorannoo dhoksi",
            "tapPhotoViewMembers": "Miseensota hunda ilaaluuf suuraa tuqi",
            "demoMemberDirectory": "Galmee Miseensaa Fakkaataa",
            "sampleMembersTickets": "Miseensota fakkeenyaa 3 · Tikeetii fakkeenyaa 3",
            "testOnly": "QORANNAA QOFA · Carraatti hin olkaa'in yookaan hin lakka'amne",
            "noRoundsOrMembersMatch": "Walgita qorannoo kee wajjin konkolaataa ykn miseensa hin jiru.",
            "noAssignedRounds": "Ammas marsaa konkolaataa ramadame hin jiru.",
            "testData": "ODEEFFANNOO QORANNAA",
            "noTestMembersMatch": "Miseensa qorannoo qorannoo kee waliin wal hin qabne.",
            "noMembersMatch": "Miseensa qorannoo kee waliin wal hin qabne.",
            "noConfirmedTicketHolders": "Ammas marsaa kanaaf qabattoota tikeetii mirkanaa'an hin jiru.",
            "memberRoundSearchPlaceholder": "Miseensota maqaa, lakkoofsa tikeetii ykn bilbilaan barbaadi...",
            "memberRoundSearchAria": "Miseensotaa fi marsaawwan barbaadi",
            "demoMemberSearchPlaceholder": "Maqaa yaalii, lakkoofsa tikeetii ykn bilbila barbaadi...",
            "demoMemberSearchAria": "Miseensota yaalii barbaadi",
            "memberSearchPlaceholder": "Maqaa miseensaa, lakkoofsa tikeetii, biyya ykn bakka barbaadi...",
            "memberSearchAria": "Miseensota barbaadi",
            "demoMemberDirectoryAria": "Galmee miseensota yaalii",
            "memberDirectoryAria": "Galmee miseensota {name}",
            "closeDemoDirectory": "Galmee miseensota yaalii cufi",
            "closeMemberDirectory": "Galmee miseensotaa cufi",
            "phoneNotRecorded": "Lakkoofsi bilbilaa hin galmoofne",
            "participatingTicketsCount": "Tikeetota hirmaatan {count}",
            "membersCount": "Miseensota {count}",
            "memberTicketsCount": "Tikeetota {count}",
            "ticketIdLabel": "ID tikeetii",
            "paymentReferenceLabel": "Wabii kaffaltii",
            "ticketIdsLabel": "IDwwan tikeetii",
            "memberStatusConfirmed": "Mirkanaa'e",
            "memberStatusCurrentDraw": "Marsaa ammaa",
            "memberStatusWinner": "Mo'ataa",
            "memberStatusPreviousDraw": "Marsaa darbe",
            "memberStatusPreviousRound": "Marsaa darbe",
            "memberStatusSold": "Gurgurame",
            "memberStatusPending": "Eegaa jira",
            "memberStatusPaid": "Kaffalame",
            "memberStatusCancelled": "Haqame",
            "memberStatusRejected": "Didame",
            "memberStatusFailed": "Hin milkoofne",
            "memberStatusExpired": "Yeroon isaa darbe",
            "memberStatusRefunded": "Deebi'eera",
            "memberStatusApproved": "Mirkanaa'e",
            "memberStatusReserved": "Qabame",
            "memberStatusActive": "Hojii irra",
            "memberStatusPaused": "Dhaabbate",
            "memberStatusCompleted": "Xumurameera",
            "memberStatusDrawn": "Tirannaan gaggeeffame",
            "memberStatusArchived": "Kuufame",
            "memberStatusUnknown": "Haalli hin beekamne",
            "winnerNeighborhoodCity": "Naannoo / Magaalaa Mo’ataa",
            "winnerLocationLabel": "Bakka mo'ataa",
            "memberLocationLabel": "Bakka",
            "stepLockTicketPool": "Sadarkaa 1: Kuusaa Tikeetii Cufi & Garee Hirmaattotaa Agarsiisi",
            "exportLockedList": "Tarree Cufame Alatti Baasi (CSV)",
            "ticketId": "ID Tikeetii",
            "participant": "Hirmaataa",
            "phone": "Bilbila",
            "number": "Lakkoofsa",
            "modelYear": "Bara Moodeelaa",
            "grossRevenue": "Galii Guutuu",
            "operatorNet": "Bu’aa Ooppireetaraa",
            "estimatedValue": "Gatii Tilmaamame",
            "twitchHint": "Maallaqa Twitch channel qofaa galchi.",
            "liveDrawActive": "Carraa Kallattii Hojii Irra",
            "confirmLotteryAction": "Gocha carraa mirkaneessi",
            "confirm": "Mirkaneessi",
            "drawOverdue": "Yeroon carraa darbe",
            "drawIn": "Carraa keessatti",
            "day": "guyaa",
            "days": "guyaa",
            "hour": "sa’aatii",
            "hours": "sa’aatii",
            "prizeConfigTitle": "Qophii badhaasa lootoo",
            "prizeConfigHint": "Lootoo kanaaf badhaasota dhugaa hanga shan qindeessaa. Badhaasni jalqabaa konkolaataa lootoo kanaan jalqaba.",
            "prizeConfigLottery": "Lootoo filadhaa",
            "prizeConfigType": "Gosa badhaasaa",
            "prizeConfigName": "Maqaa badhaasaa",
            "prizeConfigAmount": "Hamma (ETB)",
            "prizeConfigLabel": "Ibsa gabaabaa",
            "prizeConfigAdd": "Badhaasa dabali",
            "prizeConfigSave": "Badhaasota olkaa’i",
            "prizeConfigSpecialLabel": "Mallattoo “Special Draw” agarsiisi",
            "prizeConfigBannerTitle": "Mata-duree banner filannoo",
            "prizeConfigPreview": "Agarsiisa kallattii",
            "prizeConfigMoveUp": "Ol siqsi",
            "prizeConfigMoveDown": "Gadi siqsi",
            "prizeConfigRemove": "Haqi",
            "prizeConfigSaved": "Qophiin badhaasaa olkaa’ameera.",
            "prizeConfigError": "Qophii badhaasaa olkaa’uun hin danda’amne.",
            "prizeConfigMax": "Lootoon tokko badhaasota hanga 5 qabaachuu danda’a.",
            "prizeConfigDuplicateRanks": "Sadarkaan badhaasaa addaa ta’uu qaba.",
            "prizeConfigInvalidRank": "Sadarkaan badhaasaa 1 hanga 5 ta’uu qaba.",
            "prizeConfigInvalidKind": "Badhaasa hundaaf konkolaataa, maallaqa ykn kan biraa filadhaa.",
            "prizeConfigNameRequired": "Badhaasa hundaaf maqaa galchaa.",
            "prizeConfigNameLength": "Maqaan badhaasaa qubee 120 ol ta’uu hin qabu.",
            "prizeConfigLabelLength": "Ibsi badhaasaa qubee 60 ol ta’uu hin qabu.",
            "prizeConfigTitleLength": "Mata-dureen banner qubee 120 ol ta’uu hin qabu.",
            "prizeConfigCashAmount": "Badhaasni maallaqaa hamma zeeroo ol ta’e qabaachuu qaba.",
            "prizeConfigLoadError": "Qophii badhaasaa fe’uun hin danda’amne.",
            "prizeConfigFirst": "Badhaasa 1ffaa",
            "prizeConfigSecond": "Badhaasa 2ffaa",
            "prizeConfigThird": "Badhaasa 3ffaa",
            "prizeConfigOther": "Kan biraa",
            "prizeConfigCar": "Konkolaataa",
            "prizeConfigCash": "Maallaqa",
            "prizeConfigEmpty": "Qophiin badhaasaa ammaaf hin jiru.",
            "prizeConfigAdminReadonly": "Badhaasota lootoo qindaa’an (ilaaluu qofa)",
            "prizeConfigDefaultSubtitle": "Badhaasni dinqisiisaan isin eeggata",
            "prizeConfigDiscover": "Mo’attoota carraa keenya argadhaa",
            "prizeConfigViewWinners": "MO’ATTOOTA ILAALI",
            "prizeConfigGrandPrize": "Badhaasa guddaa",
            "prizeConfigSpecialDraw": "SPECIAL DRAW",
            "prizeConfigMedalFirst": "Meedaaliyaa sadarkaa jalqabaa",
            "prizeConfigMedalSecond": "Meedaaliyaa sadarkaa lammaffaa",
            "prizeConfigMedalThird": "Meedaaliyaa sadarkaa sadaffaa",
            "prizeConfigRank": "Sadarkaa",
            "prizeConfigKind": "Gosa",
            "prizeConfigTitleDefault": "MO’ATTOOTA CARAA!",
        },
    }
    operator_i18n = {}
    for code in ("en", "am", "om"):
        portal = dict(TRANSLATIONS[code]["portal"])
        portal.update(operator_supplement[code])
        operator_i18n[code] = {**TRANSLATIONS[code], "portal": portal}
    return {
        "lang": lang,
        "automated_draw_enabled": AUTOMATED_DRAW_ENABLED,
        "lang_options": LANG_OPTIONS,
        "t": TRANSLATIONS[lang],
        "TOTAL_TICKETS": TOTAL_TICKETS,
        "format_ethiopian_draw_date": format_ethiopian_draw_date,
        "operator_i18n": operator_i18n,
        "format_currency": lambda amt: format_currency(amt, lang),
        "display_combination": display_combination,
        "format_ticket_number3": format_ticket_number3,
        "service_fee_per_ticket": SERVICE_FEE_PER_TICKET_ETB,
        "max_participants_cap": MAX_TICKETS,
        "total_combinations": TOTAL_POSSIBLE_COMBINATIONS,
        "hero_banner_image": HERO_BANNER_IMAGE,
        "image_presets": SHOWROOM_IMAGE_PRESETS,
        "primary_admin_email": PRIMARY_ADMIN_EMAIL,
        "receiving_accounts": _get_receiving_accounts(),
        "default_lottery_terms": DEFAULT_LOTTERY_TERMS,
    }


def _build_taken_combinations_map(db: dict[str, Any]) -> dict[str, list[str]]:
    return {
        l["id"]: sorted(get_taken_combinations(db, l["id"]))
        for l in db.get("lotteries", [])
    }


def _build_pending_combinations_map(db: dict[str, Any]) -> dict[str, list[str]]:
    return {
        l["id"]: sorted(get_pending_combinations(db, l["id"]))
        for l in db.get("lotteries", [])
    }


def _build_taken_ticket_numbers_map(db: dict[str, Any]) -> dict[str, list[str]]:
    return {
        l["id"]: sorted(get_taken_ticket_numbers(db, l["id"]))
        for l in db.get("lotteries", [])
    }


def _build_pending_ticket_numbers_map(db: dict[str, Any]) -> dict[str, list[str]]:
    return {
        l["id"]: sorted(get_pending_ticket_numbers(db, l["id"]))
        for l in db.get("lotteries", [])
    }


def _all_taken_combinations(db: dict[str, Any]) -> set[str]:
    taken: set[str] = set()
    for lottery in db.get("lotteries", []):
        taken.update(get_blocked_draw_combinations(db, lottery["id"]))
    return taken


def _issue_registration_token(compact_phone: str) -> str:
    payload = {
        "phone": compact_phone,
        "exp": int(time.time()) + REG_TOKEN_TTL_SECONDS,
        "nonce": secrets.token_hex(8),
    }
    raw = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii")
    sig = hmac.new(
        OTP_SIGNING_SECRET.encode("utf-8"),
        b64.encode("ascii"),
        hashlib.sha256,
    ).hexdigest()
    return f"{b64}.{sig}"


def _verify_registration_token(token: str | None, compact_phone: str) -> bool:
    if not token or "." not in token:
        return False
    b64, sig = token.rsplit(".", 1)
    expected = hmac.new(
        OTP_SIGNING_SECRET.encode("utf-8"),
        b64.encode("ascii"),
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return False
    try:
        data = json.loads(base64.urlsafe_b64decode(b64.encode("ascii")).decode("utf-8"))
    except Exception:
        return False
    if not isinstance(data, dict) or data.get("exp", 0) < time.time():
        return False
    return hmac.compare_digest(str(data.get("phone", "")), compact_phone)


def _upsert_registered_participant(
    db: dict[str, Any],
    clean_phone: str,
    compact_phone: str,
    participant_name: str = "",
    country: str = "",
) -> dict[str, Any]:
    participants = db.setdefault("participants", [])
    now_iso = datetime.now().isoformat(timespec="seconds")
    clean_name = participant_name.strip()[:120]
    clean_country = country.strip()[:80]
    existing = next((p for p in participants if p.get("compactPhone") == compact_phone), None)
    if existing:
        existing["phoneNumber"] = clean_phone
        existing["maskedPhone"] = mask_phone_number(clean_phone)
        existing["verified"] = True
        existing["updatedAt"] = now_iso
        if clean_name and len(clean_name) >= 2:
            existing["participantName"] = clean_name
        if clean_country:
            existing["country"] = clean_country
        return existing

    record = {
        "id": f"USR-{secrets.token_hex(4).upper()}",
        "phoneNumber": clean_phone,
        "compactPhone": compact_phone,
        "maskedPhone": mask_phone_number(clean_phone),
        "participantName": clean_name,
        "country": clean_country,
        "verified": True,
        "registeredAt": now_iso,
        "updatedAt": now_iso,
    }
    participants.insert(0, record)
    return record


def _hash_pin(pin: str) -> str:
    salt_hex = secrets.token_hex(16)
    dk = hashlib.scrypt(pin.encode("utf-8"), salt=salt_hex.encode("utf-8"), n=16384, r=8, p=1, dklen=32)
    return f"{salt_hex}:{dk.hex()}"


def _verify_pin(pin: str, stored_hash: str) -> bool:
    parts = str(stored_hash or "").split(":", 1)
    if len(parts) != 2 or not parts[0] or not parts[1]:
        return False
    try:
        dk = hashlib.scrypt(pin.encode("utf-8"), salt=parts[0].encode("utf-8"), n=16384, r=8, p=1, dklen=32)
        expected = bytes.fromhex(parts[1])
        return hmac.compare_digest(dk, expected)
    except Exception:
        return False


def _sign_customer_session(participant_id: str, compact_phone: str, session_version: int = 0) -> str:
    payload = {
        "sub": participant_id,
        "phone": compact_phone,
        "sv": session_version,
        "exp": int(time.time()) + CUSTOMER_SESSION_TTL_SEC,
        "nonce": secrets.token_hex(8),
    }
    raw = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
    sig = base64.urlsafe_b64encode(
        hmac.new(
            OTP_SIGNING_SECRET.encode("utf-8"),
            f"cust:{b64}".encode("utf-8"),
            hashlib.sha256,
        ).digest()
    ).decode("ascii").rstrip("=")
    return f"{b64}.{sig}"


def _verify_customer_session_cookie(
    request: Request,
    db: dict[str, Any] | None = None,
) -> dict[str, Any] | None:
    raw = request.cookies.get(CUSTOMER_SESSION_COOKIE)
    if not raw or "." not in raw:
        return None
    b64, sig = raw.split(".", 1)
    if not b64 or not sig:
        return None
    expected_sig = base64.urlsafe_b64encode(
        hmac.new(
            OTP_SIGNING_SECRET.encode("utf-8"),
            f"cust:{b64}".encode("utf-8"),
            hashlib.sha256,
        ).digest()
    ).decode("ascii").rstrip("=")
    if not hmac.compare_digest(sig, expected_sig):
        return None
    try:
        padded = b64 + "=" * (-len(b64) % 4)
        data = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8"))
        if not isinstance(data, dict):
            return None
        if int(data.get("exp", 0)) < int(time.time()):
            return None
        sub = str(data.get("sub") or "")
        phone = str(data.get("phone") or "")
        session_version = int(data.get("sv", 0))
        if not sub or not phone:
            return None
    except Exception:
        return None

    session_db = db if db is not None else store.get_all()
    participant = next(
        (
            item
            for item in session_db.get("participants", [])
            if item.get("compactPhone") == phone or item.get("id") == sub
        ),
        None,
    )
    if not participant:
        return None
    if participant.get("disabledAt") or participant.get("disabled"):
        return None
    if not participant.get("pinHash"):
        return None
    try:
        if int(participant.get("sessionVersion", 0)) != session_version:
            return None
    except (TypeError, ValueError):
        return None
    return {"sub": sub, "phone": phone, "sessionVersion": session_version}


def _set_customer_session_cookie(response: Response, token: str) -> None:
    response.headers.append(
        "set-cookie",
        f"{CUSTOMER_SESSION_COOKIE}={token}; Path=/; Max-Age={CUSTOMER_SESSION_TTL_SEC}; HttpOnly; Secure; SameSite=None; Partitioned",
    )


def _clear_customer_session_cookie(response: Response) -> None:
    response.headers.append(
        "set-cookie",
        f"{CUSTOMER_SESSION_COOKIE}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=None; Partitioned",
    )


def _verify_same_origin_ajax(request: Request) -> bool:
    xrw = (request.headers.get("x-requested-with") or "").strip().lower()
    if xrw != "xmlhttprequest":
        return False
    origin = (request.headers.get("origin") or "").strip()
    if origin:
        from urllib.parse import urlparse

        origin_host = (urlparse(origin).netloc or "").lower()
        req_host = (
            (request.headers.get("x-forwarded-host") or request.headers.get("host") or "")
            .split(",")[0]
            .strip()
            .lower()
        )
        if req_host and origin_host != req_host:
            return False
    return True


def _verify_origin_host_if_present(request: Request) -> bool:
    origin = (request.headers.get("origin") or "").strip()
    if not origin:
        return True
    from urllib.parse import urlparse

    origin_host = (urlparse(origin).netloc or "").lower()
    req_host = (
        (request.headers.get("x-forwarded-host") or request.headers.get("host") or "")
        .split(",")[0]
        .strip()
        .lower()
    )
    if req_host and origin_host != req_host:
        return False
    return True


def _sanitize_participant(participant: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": participant.get("id", ""),
        "phoneNumber": participant.get("phoneNumber", ""),
        "compactPhone": participant.get("compactPhone", ""),
        "maskedPhone": participant.get("maskedPhone", ""),
        "participantName": participant.get("participantName", ""),
        "country": participant.get("country", ""),
        "hasPin": bool(participant.get("pinHash")),
        "verified": bool(participant.get("verified", True)),
        "registeredAt": participant.get("registeredAt", ""),
        "updatedAt": participant.get("updatedAt", ""),
    }


def _format_customer_message_time(raw: Any) -> str:
    value = _parse_iso_notification_time(raw)
    if not value:
        return str(raw or "")
    eat = value.astimezone(timezone(timedelta(hours=3)))
    return eat.strftime("%b %d, %Y · %I:%M %p").replace(" 0", " ")


def _payment_receipt_message(order: dict[str, Any], amount_etb: int) -> str:
    ticket_ids = list(order.get("ticketIds") or [])
    combos = [display_combination(c) for c in (order.get("ticketNumbers") or [])]
    return (
        f"Yoni Car Ekub: Payment PAID via Telebirr ({order.get('telebirrRef', '')}). "
        f"Ticket ID(s): {', '.join(ticket_ids)} | "
        f"Numbers: {', '.join(combos)} | "
        f"Vehicle: {order.get('carName', '')} | Paid: {amount_etb:,} ETB."
    )


def _customer_public_record(value: Any) -> Any:
    if isinstance(value, dict):
        sanitized = {}
        for key, item in value.items():
            normalized_key = re.sub(r"[^a-z0-9]", "", str(key).lower())
            if "fee" in normalized_key:
                continue
            if isinstance(item, str):
                item = re.sub(r"\bservice\s+fees?\b|\bfees?\b", "ticket price", item, flags=re.IGNORECASE)
            sanitized[key] = _customer_public_record(item)
        return sanitized
    if isinstance(value, list):
        return [_customer_public_record(item) for item in value]
    return value


def _customer_public_location_record(value: Any) -> Any:
    hidden_location_keys = {
        "address",
        "addressline",
        "addressline1",
        "addressline2",
        "city",
        "location",
        "neighborhood",
        "region",
        "street",
        "streetaddress",
        "suburb",
        "subcity",
        "winnerlocation",
        "winnerlocationdisplay",
        "winnercity",
    }
    if isinstance(value, dict):
        return {
            key: _customer_public_location_record(item)
            for key, item in value.items()
            if re.sub(r"[^a-z0-9]", "", str(key).lower()) not in hidden_location_keys
        }
    if isinstance(value, list):
        return [_customer_public_location_record(item) for item in value]
    return value


def _winner_location_display(record: dict[str, Any]) -> str:
    def cleaned(*values: Any) -> str:
        for value in values:
            text = str(value or "").strip()
            if text and text not in {"-", "—"}:
                return text
        return "—"

    country = cleaned(record.get("country"))
    city = cleaned(
        record.get("city"),
        record.get("location"),
        record.get("winnerCity"),
    )
    if city.casefold() == country.casefold():
        city = "—"
    sub_city = cleaned(
        record.get("subCity"),
        record.get("subcity"),
        record.get("sub_city"),
        record.get("neighborhood"),
    )
    return f"{country} · {city} · {sub_city}"


def _with_winner_location_display(record: dict[str, Any]) -> dict[str, Any]:
    return {**record, "winnerLocationDisplay": _winner_location_display(record)}


def _mask_operator_member_phones(
    rounds: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    for round_data in rounds:
        search_terms = [
            str(round_data.get("vehicleName") or ""),
            str(round_data.get("status") or ""),
        ]
        for member in round_data.get("members", []):
            member["phoneNumber"] = str(member.get("maskedPhone") or "")
            search_terms.extend(
                [
                    str(member.get("fullName") or ""),
                    str(member.get("maskedPhone") or ""),
                    str(member.get("country") or ""),
                    str(member.get("city") or ""),
                    str(member.get("subCity") or ""),
                    *[str(reference) for reference in member.get("references", [])],
                    *[str(ticket.get("number") or "") for ticket in member.get("tickets", [])],
                    *[
                        str(ticket.get("ticketId") or "")
                        for ticket in member.get("tickets", [])
                    ],
                ]
            )
        round_data["searchText"] = " ".join(search_terms)
    return rounds


def _customer_member_rounds(db: dict[str, Any]) -> list[dict[str, Any]]:
    rounds = build_members_by_lottery(db)
    for round_data in rounds:
        search_terms = [
            str(round_data.get("vehicleName") or ""),
            str(round_data.get("status") or ""),
        ]
        for member in round_data.get("members", []):
            search_terms.extend(
                [
                    str(member.get("fullName") or ""),
                    str(member.get("maskedPhone") or ""),
                    str(member.get("country") or ""),
                    *[
                        str(ticket.get("number") or "")
                        for ticket in member.get("tickets", [])
                    ],
                ]
            )
        round_data["searchText"] = " ".join(search_terms)
    return _customer_public_location_record(
        _customer_public_record(rounds)
    )


def _prize_configuration(db: dict[str, Any], lottery_id: str) -> dict[str, Any] | None:
    return next(
        (
            configuration
            for configuration in db.get("lottery_prize_configurations", [])
            if isinstance(configuration, dict)
            and str(configuration.get("lotteryId") or "") == lottery_id
        ),
        None,
    )


def _admin_prize_configuration_rows(db: dict[str, Any]) -> list[dict[str, Any]]:
    lotteries_by_id = {
        str(lottery.get("id") or ""): lottery
        for lottery in db.get("lotteries", [])
        if isinstance(lottery, dict)
    }
    rows = []
    for configuration in db.get("lottery_prize_configurations", []):
        if not isinstance(configuration, dict):
            continue
        lottery = lotteries_by_id.get(str(configuration.get("lotteryId") or ""))
        prizes = configuration.get("prizes")
        if not lottery or not isinstance(prizes, list) or not prizes:
            continue
        rows.append(
            {
                "lotteryId": str(lottery.get("id") or ""),
                "lotteryName": str(lottery.get("name") or ""),
                "status": str(lottery.get("status") or ""),
                "prizes": prizes,
                "showSpecialLabel": bool(configuration.get("showSpecialLabel")),
                "bannerTitle": str(configuration.get("bannerTitle") or ""),
            }
        )
    return rows


def _customer_public_lottery(
    db: dict[str, Any], lottery: dict[str, Any]
) -> dict[str, Any]:
    public_lottery = _customer_public_record(lottery)
    if str(lottery.get("status") or "active").lower() != "active":
        return public_lottery

    configuration = _prize_configuration(db, str(lottery.get("id") or ""))
    prizes = configuration.get("prizes") if configuration else None
    if not isinstance(prizes, list) or not prizes:
        return public_lottery

    safe_prizes = [
        {
            "rank": prize["rank"],
            "kind": prize["kind"],
            "name": prize["name"],
            "amountEtb": prize.get("amountEtb"),
            "label": prize.get("label", ""),
        }
        for prize in prizes
        if isinstance(prize, dict)
        and isinstance(prize.get("name"), str)
        and prize.get("kind") in ("car", "cash", "other")
    ]
    if not safe_prizes:
        return public_lottery

    public_lottery["prizeConfiguration"] = {"prizes": safe_prizes}
    if len(safe_prizes) >= 2:
        public_lottery["specialDrawBanner"] = {
            "prizes": safe_prizes,
            "showSpecialLabel": bool(configuration.get("showSpecialLabel")),
            "title": str(configuration.get("bannerTitle") or ""),
        }
    return public_lottery


def _customer_public_order(
    order: dict[str, Any],
    db: dict[str, Any],
) -> dict[str, Any]:
    public_order = _customer_public_location_record(_customer_public_record(order))
    lottery = next(
        (
            item
            for item in db.get("lotteries", [])
            if str(item.get("id") or "") == str(order.get("lotteryId") or "")
        ),
        None,
    )
    public_order["totalPaidEtb"] = calculate_order_ticket_revenue_etb(order, lottery)
    return public_order


def _customer_public_sms_receipt(
    receipt: dict[str, Any],
    db: dict[str, Any],
) -> dict[str, Any]:
    safe_receipt = _customer_public_record(receipt)
    order = next(
        (
            item
            for item in db.get("orders", [])
            if str(item.get("id") or "") == str(receipt.get("orderId") or "")
        ),
        None,
    )
    if not order:
        safe_receipt.pop("amountPaidEtb", None)
        safe_receipt.pop("message", None)
        return safe_receipt
    amount = calculate_order_ticket_revenue_etb(
        order,
        next(
            (
                item
                for item in db.get("lotteries", [])
                if str(item.get("id") or "") == str(order.get("lotteryId") or "")
            ),
            None,
        ),
    )
    safe_receipt["amountPaidEtb"] = amount
    safe_receipt["message"] = _payment_receipt_message(order, amount)
    return safe_receipt


def _customer_messages_for_phone(db: dict[str, Any], compact_phone: str) -> list[dict[str, Any]]:
    messages = [
        {
            **message,
            "kind": message.get("kind") or message.get("type") or "",
            "createdAtDisplay": message.get("createdAtDisplay")
            or _format_customer_message_time(message.get("createdAt")),
        }
        for message in db.get("customer_messages", [])
        if normalize_phone_key(message.get("recipientPhone")) == compact_phone
    ]
    for row in db.get("customer_notifications", []):
        if (
            normalize_phone_key(row.get("recipientPhone")) != compact_phone
            or (
                row.get("inAppStatus") != "DELIVERED"
                and row.get("inboxStatus") != "DELIVERED"
            )
        ):
            continue
        messages.append({
            "id": row.get("id", ""),
            "notificationId": row.get("notificationId", ""),
            "kind": "ADMIN_BROADCAST",
            "type": "ADMIN_BROADCAST",
            "title": row.get("title", ""),
            "body": row.get("body", ""),
            "channel": row.get("channel", ""),
            "url": row.get("url") or "",
            "createdAt": row.get("inboxAt")
            or row.get("deliveredAt")
            or row.get("createdAt", ""),
            "createdAtDisplay": _format_customer_message_time(
                row.get("inboxAt")
                or row.get("deliveredAt")
                or row.get("createdAt")
            ),
            "read": bool(row.get("read")),
        })
    messages.sort(key=lambda message: str(message.get("createdAt") or ""), reverse=True)
    public_messages = []
    orders_by_id = {str(order.get("id") or ""): order for order in db.get("orders", [])}
    for message in messages:
        safe_message = _customer_public_record(message)
        order = orders_by_id.get(str(message.get("orderId") or ""))
        if order:
            lottery = next(
                (
                    item
                    for item in db.get("lotteries", [])
                    if str(item.get("id") or "") == str(order.get("lotteryId") or "")
                ),
                None,
            )
            amount = calculate_order_ticket_revenue_etb(order, lottery)
            if "totalPaidEtb" in safe_message:
                safe_message["totalPaidEtb"] = amount
            if "amountPaidEtb" in safe_message:
                safe_message["amountPaidEtb"] = amount
            body = safe_message.get("body")
            if isinstance(body, str):
                safe_message["body"] = re.sub(
                    r"\b[\d,]+(?=\s*ETB\b)",
                    f"{amount:,}",
                    body,
                    flags=re.IGNORECASE,
                )
        public_messages.append(safe_message)
    return public_messages


def _build_customer_tickets_payload(db: dict[str, Any], compact_phone: str) -> dict[str, Any]:
    matched_orders = [
        o for o in db.get("orders", [])
        if normalize_phone_key(o.get("phoneNumber")) == compact_phone
        and not is_offline_hold_order(o)
    ]
    public_orders = [_customer_public_order(order, db) for order in matched_orders]
    pending_tickets: list[dict[str, Any]] = []
    sold_tickets: list[dict[str, Any]] = []
    rejected_orders: list[dict[str, Any]] = []

    for order in matched_orders:
        nums = list(order.get("ticketNumbers") or [])
        idx_nums = list(order.get("ticketIndexNumbers") or [])
        ticket_ids = list(order.get("ticketIds") or [])
        tx_ref = str(order.get("transactionRef") or order.get("telebirrRef") or "")
        channel = str(order.get("paymentChannel") or "Telebirr")
        lottery = next(
            (
                item
                for item in db.get("lotteries", [])
                if str(item.get("id") or "") == str(order.get("lotteryId") or "")
            ),
            None,
        )
        total_paid = calculate_order_ticket_revenue_etb(order, lottery)

        if str(order.get("status") or "").upper() == "FAILED":
            rejected_orders.append(
                {
                    "orderId": order.get("id", ""),
                    "lotteryId": order.get("lotteryId", ""),
                    "carName": order.get("carName", ""),
                    "ticketNumbers": nums,
                    "totalPaidEtb": total_paid,
                    "paymentChannel": channel,
                    "transactionRef": tx_ref,
                    "purchasedAt": order.get("purchasedAt", ""),
                    "rejectionReason": order.get("rejectionReason") or "Order rejected or expired.",
                }
            )
            continue

        for idx, raw in enumerate(nums):
            idx_raw = idx_nums[idx] if idx < len(idx_nums) else ""
            parsed_num = parse_ticket_number_001_to_2000(raw) or parse_ticket_number_001_to_2000(idx_raw)
            display_ticket = f"#{parsed_num}" if parsed_num else display_combination(raw)
            ticket_num = parsed_num or str(raw)
            ticket_id = (
                str(ticket_ids[idx])
                if idx < len(ticket_ids) and ticket_ids[idx]
                else f"TKT-{str(order.get('id', 'ORD')).replace('ORD-', '')}-{idx + 1}"
            )
            if is_pending_order(order):
                pending_tickets.append(
                    {
                        "orderId": order.get("id", ""),
                        "ticketId": ticket_id,
                        "lotteryId": order.get("lotteryId", ""),
                        "carName": order.get("carName", ""),
                        "drawDateDisplay": order.get("drawDateDisplay", ""),
                        "ticketNumber": ticket_num,
                        "displayTicket": display_ticket,
                        "status": order.get("status", "PENDING"),
                        "totalPaidEtb": total_paid,
                        "purchasedAt": order.get("purchasedAt", ""),
                        "purchasedAtMs": order.get("purchasedAtMs"),
                        "expiresAtIso": order.get("expiresAtIso", ""),
                        "paymentChannel": channel,
                        "transactionRef": tx_ref,
                        "telebirrRef": tx_ref,
                    }
                )
            elif is_paid_order(order):
                sold_tickets.append(
                    {
                        "orderId": order.get("id", ""),
                        "ticketId": ticket_id,
                        "lotteryId": order.get("lotteryId", ""),
                        "carName": order.get("carName", ""),
                        "drawDateDisplay": order.get("drawDateDisplay", ""),
                        "ticketNumber": ticket_num,
                        "displayTicket": display_ticket,
                        "participantName": order.get("participantName", ""),
                        "maskedPhone": order.get("maskedPhone") or mask_phone_number(str(order.get("phoneNumber") or "")),
                        "status": order.get("status", "PAID"),
                        "totalPaidEtb": total_paid,
                        "paidAt": order.get("paidAt") or order.get("purchasedAt", ""),
                        "approvedAt": order.get("approvedAt") or order.get("paidAt") or order.get("purchasedAt", ""),
                        "paymentChannel": channel,
                        "transactionRef": tx_ref,
                        "telebirrRef": tx_ref,
                    }
                )

    messages = _customer_messages_for_phone(db, compact_phone)
    unread_message_count = sum(1 for m in messages if not m.get("read"))

    return {
        "orders": public_orders,
        "pendingTickets": pending_tickets,
        "soldTickets": sold_tickets,
        "rejectedOrders": rejected_orders,
        "messages": messages,
        "unreadMessageCount": unread_message_count,
    }


def _filter_operator_notifications(db: dict[str, Any], staff: dict[str, Any]) -> list[dict[str, Any]]:
    raw = db.get("operator_notifications", [])
    if staff.get("is_admin"):
        return list(raw)
    return [
        item for item in raw
        if _operator_owns_record(
            db,
            staff,
            item.get("operatorEmail"),
            item.get("operatorUid"),
        )
    ]


def _build_notification_members(
    db: dict[str, Any],
    lottery_ids: set[str] | None = None,
) -> list[dict[str, Any]]:
    rounds_by_phone: dict[str, set[str]] = {}
    lotteries_by_id = {str(l.get("id") or ""): l for l in db.get("lotteries", [])}
    for order in db.get("orders", []):
        if not is_paid_order(order):
            continue
        lottery_id = str(order.get("lotteryId") or "")
        if lottery_ids is not None and lottery_id not in lottery_ids:
            continue
        phone_key = normalize_phone_key(order.get("phoneNumber"))
        lottery = lotteries_by_id.get(lottery_id)
        round_name = str((lottery or {}).get("name") or order.get("carName") or "").strip()
        if phone_key and round_name:
            rounds_by_phone.setdefault(phone_key, set()).add(round_name)

    members: list[dict[str, Any]] = []
    for participant in db.get("participants", []):
        if participant.get("disabledAt") or participant.get("disabled"):
            continue
        phone = str(participant.get("phoneNumber") or "")
        phone_key = normalize_phone_key(participant.get("compactPhone") or phone)
        name = str(participant.get("participantName") or "").strip() or "Registered member"
        round_names = sorted(rounds_by_phone.get(phone_key, set()))
        if lottery_ids is not None and not round_names:
            continue
        search_terms = [name, phone, *round_names]
        if any("land cruiser" in value.lower() for value in round_names):
            search_terms.append("land cruser")
        members.append({
            "id": str(participant.get("id") or ""),
            "name": name,
            "phoneNumber": phone,
            "maskedPhone": str(participant.get("maskedPhone") or mask_phone_number(phone)),
            "roundNames": round_names,
            "searchText": " ".join(search_terms).lower(),
        })
    return sorted(members, key=lambda member: (member["name"].lower(), member["phoneNumber"]))


def _notification_metrics(db: dict[str, Any], notification_id: str) -> dict[str, int | float]:
    campaign = next(
        (n for n in db.get("admin_notifications", []) if n.get("id") == notification_id),
        {},
    )
    channel = campaign.get("channel")
    recipients = [
        row for row in db.get("customer_notifications", [])
        if row.get("notificationId") == notification_id
    ]
    total = len(recipients)
    in_app_delivered = sum(1 for row in recipients if row.get("inAppStatus") == "DELIVERED")
    sms_sent = sum(1 for row in recipients if row.get("smsStatus") == "SENT")
    sms_failed = sum(1 for row in recipients if row.get("smsStatus") == "FAILED")
    push_delivered = sum(1 for row in recipients if row.get("pushStatus") == "DELIVERED")
    push_failed = sum(1 for row in recipients if row.get("pushStatus") == "FAILED")
    push_not_reachable = sum(
        1 for row in recipients if row.get("pushStatus") == "NO_SUBSCRIPTION"
    )
    delivered = sum(
        1
        for row in recipients
        if (
            (channel in ("In-App", "Both", "In-App + Push") and row.get("inAppStatus") == "DELIVERED")
            or (channel in ("SMS (+251)", "Both") and row.get("smsStatus") == "SENT")
            or (
                channel in ("Push (free)", "In-App + Push")
                and row.get("pushStatus") == "DELIVERED"
            )
        )
    )
    failed = (
        max(0, total - delivered - push_not_reachable)
        if campaign.get("status") in ("SENT", "FAILED")
        else 0
    )
    read = sum(
        1 for row in recipients
        if row.get("inAppStatus") == "DELIVERED" and bool(row.get("read"))
    )
    return {
        "totalTargeted": total,
        "delivered": delivered,
        "failed": failed,
        "read": read,
        "readPercent": round((read / in_app_delivered) * 100, 1) if in_app_delivered else 0.0,
        "inAppDelivered": in_app_delivered,
        "smsSent": sms_sent,
        "smsFailed": sms_failed,
        "pushDelivered": push_delivered,
        "pushFailed": push_failed,
        "pushNotReachable": push_not_reachable,
    }


def _notification_campaign_for_admin(db: dict[str, Any], campaign: dict[str, Any]) -> dict[str, Any]:
    return {**campaign, "metrics": _notification_metrics(db, str(campaign.get("id") or ""))}


def _notification_campaign_summary(
    campaigns: list[dict[str, Any]],
    serialized: list[dict[str, Any]],
) -> dict[str, int]:
    return {
        "campaigns": len(campaigns),
        "sent": sum(1 for item in campaigns if item.get("status") == "SENT"),
        "scheduled": sum(1 for item in campaigns if item.get("status") == "SCHEDULED"),
        "failed": sum(1 for item in campaigns if item.get("status") == "FAILED"),
        "targeted": sum(int(item["metrics"]["totalTargeted"]) for item in serialized),
        "delivered": sum(int(item["metrics"]["delivered"]) for item in serialized),
        "failedRecipients": sum(int(item["metrics"]["failed"]) for item in serialized),
        "pushDelivered": sum(int(item["metrics"]["pushDelivered"]) for item in serialized),
        "pushFailedRecipients": sum(int(item["metrics"]["pushFailed"]) for item in serialized),
        "pushNotReachable": sum(int(item["metrics"]["pushNotReachable"]) for item in serialized),
        "read": sum(int(item["metrics"]["read"]) for item in serialized),
    }


def _create_notification_campaign(
    db: dict[str, Any],
    staff: dict[str, Any],
    payload: AdminNotificationCreatePayload,
    members: list[dict[str, Any]],
    all_target_description: str,
    audit_action: str,
    lottery_ids: set[str] | None = None,
    inbox_fallback: bool = False,
) -> tuple[str, dict[str, Any]]:
    title = payload.title.strip()
    body = payload.body.strip()
    if not title or not body:
        raise HTTPException(status_code=422, detail="Title and message body are required.")

    scheduled_at = (
        _parse_notification_schedule(payload.scheduledAt)
        if payload.sendMode == "SCHEDULED"
        else datetime.now(timezone.utc)
    )
    member_map = {str(member["id"]): member for member in members}
    if payload.audienceType == "ALL":
        targets = members
    else:
        requested_ids = list(
            dict.fromkeys(
                str(value).strip()
                for value in payload.participantIds
                if str(value).strip()
            )
        )
        if not requested_ids:
            raise HTTPException(status_code=422, detail="Select at least one registered member.")
        if any(member_id not in member_map for member_id in requested_ids):
            raise HTTPException(status_code=422, detail="One or more selected members are no longer active.")
        targets = [member_map[member_id] for member_id in requested_ids]
    if not targets:
        raise HTTPException(status_code=409, detail="There are no active registered members to notify.")

    notification_url = (
        _validated_notification_url(getattr(payload, "url", "") or "")
        if hasattr(payload, "url")
        else "/dashboard"
    )
    now = datetime.now(timezone.utc).isoformat()
    notification_id = f"NTF-{uuid.uuid4().hex[:16].upper()}"
    campaign: dict[str, Any] = {
        "id": notification_id,
        "title": title,
        "body": body,
        "channel": payload.channel,
        "audienceType": payload.audienceType,
        "targetDescription": (
            f"{all_target_description} ({len(targets)})"
            if payload.audienceType == "ALL"
            else f"{len(targets)} selected member{'s' if len(targets) != 1 else ''}"
        ),
        "targetCount": len(targets),
        "status": "QUEUED" if payload.sendMode == "NOW" else "SCHEDULED",
        "sendMode": payload.sendMode,
        "scheduledAt": scheduled_at.isoformat(),
        "createdAt": now,
        "createdBy": _normalize_operator_email(staff["email"]),
    }
    if hasattr(payload, "url"):
        campaign["url"] = notification_url
    if inbox_fallback:
        campaign["saveToInbox"] = True
    if not staff["is_admin"]:
        campaign["operatorEmail"] = _normalize_operator_email(staff["email"])
    operator_uid = _operator_uid_for_staff(db, staff)
    if operator_uid:
        campaign["createdByUid"] = operator_uid
    if lottery_ids is not None:
        campaign["lotteryIds"] = sorted(lottery_ids)

    in_app_status = "PENDING" if payload.channel in ("In-App", "Both", "In-App + Push") else "NONE"
    sms_status = "PENDING" if payload.channel in ("SMS (+251)", "Both") else "NONE"
    push_status = "PENDING" if payload.channel in ("Push (free)", "In-App + Push") else "NONE"
    recipient_rows = [
        {
            "id": f"CNT-{uuid.uuid4().hex[:16].upper()}",
            "notificationId": notification_id,
            "recipientParticipantId": member["id"],
            "recipientPhone": member["phoneNumber"],
            "participantName": member["name"],
            "title": title,
            "body": body,
            "channel": payload.channel,
            "inAppStatus": in_app_status,
            "smsStatus": sms_status,
            "pushStatus": push_status,
            "createdAt": now,
            "read": False,
            **(
                {
                    "inboxStatus": "PENDING",
                    "url": notification_url,
                }
                if inbox_fallback
                else {}
            ),
        }
        for member in targets
    ]
    db.setdefault("admin_notifications", []).insert(0, campaign)
    db.setdefault("customer_notifications", []).extend(recipient_rows)
    append_operator_audit_log(
        db,
        action=audit_action,
        actor_email=staff["email"],
        actor_role="admin" if staff["is_admin"] else "operator",
        summary=f"Created notification {notification_id} for {campaign['targetDescription']} via {payload.channel}.",
    )
    store.save_all(db)
    return notification_id, _notification_campaign_for_admin(db, campaign)


def _validated_notification_url(raw: str) -> str:
    value = str(raw or "").strip()
    if not value:
        return "/dashboard"
    if (
        not value.startswith("/")
        or value.startswith("//")
        or "\\" in value
        or any(ord(char) < 32 for char in value)
        or len(value.encode("utf-8")) > 512
    ):
        raise HTTPException(
            status_code=422,
            detail="Use a site-relative link beginning with /, such as /dashboard.",
        )
    try:
        parsed = urllib.parse.urlsplit(value)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="Broadcast link is invalid.") from exc
    if parsed.scheme or parsed.netloc:
        raise HTTPException(
            status_code=422,
            detail="Broadcast links must stay on this site.",
        )
    return value


def _push_member_coverage(
    db: dict[str, Any],
    members: list[dict[str, Any]],
) -> dict[str, int]:
    member_ids = {
        str(member.get("id") or "")
        for member in members
        if str(member.get("id") or "")
    }
    subscribed_ids = {
        str(subscription.get("participantId") or "")
        for subscription in db.get("push_subscriptions", [])
        if str(subscription.get("participantId") or "")
    }
    return {
        "enabled": len(member_ids & subscribed_ids),
        "total": len(member_ids),
    }


def _parse_notification_schedule(raw: str | None) -> datetime:
    if not raw:
        raise HTTPException(status_code=422, detail="Choose a date and time for the scheduled notification.")
    try:
        scheduled = datetime.fromisoformat(raw.strip().replace("Z", "+00:00"))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="Enter a valid scheduled date and time.") from exc
    if scheduled.tzinfo is None:
        scheduled = scheduled.replace(tzinfo=timezone(timedelta(hours=3)))
    scheduled = scheduled.astimezone(timezone.utc)
    if scheduled <= datetime.now(timezone.utc):
        raise HTTPException(status_code=422, detail="Scheduled time must be in the future.")
    return scheduled


def _send_admin_notification_sms(phone_number: str, message: str) -> dict[str, str]:
    phone = normalize_ethio_phone(phone_number)
    compact_phone = re.sub(r"\s+", "", phone)
    if not re.fullmatch(r"\+251[79]\d{8}", compact_phone):
        return {"status": "FAILED", "provider": "VALIDATION", "error": "Recipient phone number is invalid."}
    if not ETHIO_SMS_GATEWAY_URL or not ETHIO_SMS_API_KEY:
        return {
            "status": "FAILED",
            "provider": "NOT_CONFIGURED",
            "error": "SMS gateway is not configured.",
        }

    body_bytes = json.dumps({
        "to": compact_phone,
        "sender_id": ETHIO_SMS_SENDER_ID,
        "message": message,
    }).encode("utf-8")
    req = urllib.request.Request(
        ETHIO_SMS_GATEWAY_URL,
        data=body_bytes,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {ETHIO_SMS_API_KEY}",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as response:
            if 200 <= response.status < 300:
                return {"status": "SENT", "provider": "ETHIO_SMS_GATEWAY", "error": ""}
            return {
                "status": "FAILED",
                "provider": "ETHIO_SMS_GATEWAY",
                "error": f"SMS gateway returned HTTP {response.status}.",
            }
    except urllib.error.HTTPError as exc:
        return {
            "status": "FAILED",
            "provider": "ETHIO_SMS_GATEWAY",
            "error": f"SMS gateway returned HTTP {exc.code}.",
        }
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        reason = getattr(exc, "reason", None)
        detail = str(reason or exc).strip()[:160]
        return {
            "status": "FAILED",
            "provider": "ETHIO_SMS_GATEWAY",
            "error": f"SMS gateway request failed: {detail or 'network error'}.",
        }


def _send_web_push_notification(
    subscription: dict[str, Any],
    notification_payload: dict[str, str],
) -> dict[str, Any]:
    settings = _read_vapid_settings()
    vapid, diagnostic = _load_web_push_vapid(settings)
    if vapid is None:
        return {
            "status": "FAILED",
            "httpStatus": None,
            "error": diagnostic["message"] if diagnostic else "Web Push is not configured.",
        }
    try:
        from pywebpush import WebPushException, webpush
    except ImportError:
        return {"status": "FAILED", "httpStatus": None, "error": "Web Push library is unavailable."}

    encoded_payload = json.dumps(notification_payload, ensure_ascii=False, separators=(",", ":"))
    if len(encoded_payload.encode("utf-8")) >= 2048:
        return {"status": "FAILED", "httpStatus": None, "error": "Push payload exceeds 2 KB."}

    for attempt in range(2):
        try:
            response = webpush(
                subscription_info={
                    "endpoint": subscription["endpoint"],
                    "keys": subscription["keys"],
                },
                data=encoded_payload,
                vapid_private_key=vapid,
                vapid_claims={"sub": settings["VAPID_SUBJECT"]},
                ttl=60 * 60 * 24,
                timeout=8,
            )
            status_code = int(getattr(response, "status_code", 201) or 201)
            return {"status": "DELIVERED", "httpStatus": status_code, "error": ""}
        except WebPushException as exc:
            response = getattr(exc, "response", None)
            status_code = getattr(response, "status_code", None)
            if status_code in (404, 410):
                return {"status": "GONE", "httpStatus": status_code, "error": ""}
            temporary = status_code in (408, 425, 429) or (
                isinstance(status_code, int) and 500 <= status_code <= 599
            ) or status_code is None
            if temporary and attempt == 0:
                time.sleep(0.25)
                continue
            return {
                "status": "FAILED",
                "httpStatus": status_code,
                "error": "Push service rejected the delivery.",
            }
        except (TimeoutError, OSError, urllib.error.URLError):
            if attempt == 0:
                time.sleep(0.25)
                continue
            return {"status": "FAILED", "httpStatus": None, "error": "Push service is temporarily unavailable."}
    return {"status": "FAILED", "httpStatus": None, "error": "Push service is temporarily unavailable."}


def _notification_push_payload(campaign: dict[str, Any]) -> dict[str, str]:
    body = str(campaign.get("body") or "").strip()
    if len(body) > 120:
        body = body[:117].rstrip() + "..."
    title = str(campaign.get("title") or "").strip()[:120]
    return {
        "title": title or "Yoni Car Ekub",
        "body": body,
        "icon": "/static/images/yoni-car-raffle-logo.png",
        "url": _validated_notification_url(str(campaign.get("url") or "")),
    }


def _dispatch_push_to_campaign_recipients(
    notification_id: str,
    campaign: dict[str, Any],
    recipients: list[dict[str, Any]],
) -> None:
    notification_payload = _notification_push_payload(campaign)
    for recipient_snapshot in recipients:
        recipient_id = str(recipient_snapshot.get("id") or "")
        participant_id = str(recipient_snapshot.get("recipientParticipantId") or "")
        with ORDER_TX_LOCK:
            db = store.get_all()
            subscriptions = [
                dict(item)
                for item in db.get("push_subscriptions", [])
                if str(item.get("participantId") or "") == participant_id
            ]
        if not subscriptions:
            push_status = "NO_SUBSCRIPTION"
        else:
            successful = False
            for subscription in subscriptions:
                result = _send_web_push_notification(subscription, notification_payload)
                if result["status"] == "GONE":
                    with ORDER_TX_LOCK:
                        db = store.get_all()
                        db["push_subscriptions"] = [
                            item
                            for item in db.get("push_subscriptions", [])
                            if not (
                                str(item.get("participantId") or "") == participant_id
                                and str(item.get("endpoint") or "") == str(subscription.get("endpoint") or "")
                            )
                        ]
                        store.save_all(db)
                    continue
                if result["status"] == "DELIVERED":
                    successful = True
            push_status = "DELIVERED" if successful else "FAILED"

        with ORDER_TX_LOCK:
            db = store.get_all()
            recipient = next(
                (
                    row
                    for row in db.get("customer_notifications", [])
                    if str(row.get("id") or "") == recipient_id
                    and row.get("notificationId") == notification_id
                ),
                None,
            )
            if recipient:
                recipient["pushStatus"] = push_status
                recipient["pushAttemptedAt"] = datetime.now(timezone.utc).isoformat()
                if push_status == "FAILED":
                    recipient["pushError"] = "Push service delivery failed."
                store.save_all(db)


def _dispatch_admin_notification_campaign(notification_id: str) -> None:
    with NOTIFICATION_DISPATCH_LOCK:
        try:
            with ORDER_TX_LOCK:
                db = store.get_all()
                campaign = next(
                    (n for n in db.get("admin_notifications", []) if n.get("id") == notification_id),
                    None,
                )
                if not campaign or campaign.get("status") not in ("QUEUED", "SCHEDULED"):
                    return
                scheduled = _parse_iso_notification_time(campaign.get("scheduledAt"))
                if scheduled and scheduled > datetime.now(timezone.utc):
                    return
                campaign["status"] = "DISPATCHING"
                campaign["dispatchStartedAt"] = datetime.now(timezone.utc).isoformat()
                recipients = [
                    dict(row) for row in db.get("customer_notifications", [])
                    if row.get("notificationId") == notification_id
                ]
                channel = str(campaign.get("channel") or "")
                if campaign.get("saveToInbox"):
                    inbox_at = datetime.now(timezone.utc).isoformat()
                    for row in db.get("customer_notifications", []):
                        if row.get("notificationId") == notification_id:
                            row["inboxStatus"] = "DELIVERED"
                            row["inboxAt"] = inbox_at
                if channel in ("In-App", "Both", "In-App + Push"):
                    now = datetime.now(timezone.utc).isoformat()
                    for row in db.get("customer_notifications", []):
                        if row.get("notificationId") == notification_id:
                            row["inAppStatus"] = "DELIVERED"
                            row["deliveredAt"] = now
                store.save_all(db)

            if channel in ("SMS (+251)", "Both"):
                sms_message = f"{campaign.get('title', '').strip()}: {campaign.get('body', '').strip()}"

                def deliver(row: dict[str, Any]) -> tuple[str, dict[str, str]]:
                    result = _send_admin_notification_sms(
                        str(row.get("recipientPhone") or ""),
                        sms_message,
                    )
                    return str(row.get("id") or ""), result

                with ThreadPoolExecutor(max_workers=8) as executor:
                    for recipient_id, result in executor.map(deliver, recipients):
                        with ORDER_TX_LOCK:
                            db = store.get_all()
                            recipient = next(
                                (row for row in db.get("customer_notifications", []) if row.get("id") == recipient_id),
                                None,
                            )
                            if recipient:
                                recipient["smsStatus"] = result["status"]
                                recipient["smsProvider"] = result["provider"]
                                if result["error"]:
                                    recipient["smsError"] = result["error"]
                                recipient["smsAttemptedAt"] = datetime.now(timezone.utc).isoformat()
                                store.save_all(db)

            if channel in ("Push (free)", "In-App + Push"):
                _dispatch_push_to_campaign_recipients(
                    notification_id,
                    campaign,
                    recipients,
                )

            with ORDER_TX_LOCK:
                db = store.get_all()
                campaign = next(
                    (n for n in db.get("admin_notifications", []) if n.get("id") == notification_id),
                    None,
                )
                if not campaign:
                    return
                metrics = _notification_metrics(db, notification_id)
                inbox_delivered = sum(
                    1
                    for row in db.get("customer_notifications", [])
                    if row.get("notificationId") == notification_id
                    and row.get("inboxStatus") == "DELIVERED"
                )
                campaign["status"] = (
                    "SENT"
                    if metrics["delivered"] or inbox_delivered
                    else "FAILED"
                )
                metrics = _notification_metrics(db, notification_id)
                campaign["completedAt"] = datetime.now(timezone.utc).isoformat()
                if metrics["delivered"] == 0 and inbox_delivered == 0:
                    errors = [
                        str(row.get("smsError") or row.get("pushError"))
                        for row in db.get("customer_notifications", [])
                        if row.get("notificationId") == notification_id
                        and (row.get("smsError") or row.get("pushError"))
                    ]
                    campaign["failureReason"] = (errors[0] if errors else "No delivery channel accepted the notification.")[:500]
                is_operator_campaign = bool(campaign.get("operatorEmail"))
                append_operator_audit_log(
                    db,
                    action=(
                        "OPERATOR_BROADCAST_DISPATCHED"
                        if is_operator_campaign
                        else "ADMIN_NOTIFICATION_DISPATCHED"
                    ),
                    actor_email=str(campaign.get("createdBy") or ""),
                    actor_role="operator" if is_operator_campaign else "admin",
                    summary=f"Notification {notification_id} completed: {metrics['delivered']} delivered, {metrics['failed']} failed.",
                )
                store.save_all(db)
        except Exception as exc:
            logging.error(
                "Notification campaign dispatch failed for %s (%s).",
                notification_id,
                type(exc).__name__,
            )
            with ORDER_TX_LOCK:
                db = store.get_all()
                campaign = next(
                    (n for n in db.get("admin_notifications", []) if n.get("id") == notification_id),
                    None,
                )
                if campaign and campaign.get("status") == "DISPATCHING":
                    campaign["status"] = "FAILED"
                    campaign["completedAt"] = datetime.now(timezone.utc).isoformat()
                    campaign["failureReason"] = "Dispatch failed unexpectedly."
                    store.save_all(db)


def _parse_iso_notification_time(raw: Any) -> datetime | None:
    try:
        value = datetime.fromisoformat(str(raw or "").replace("Z", "+00:00"))
    except ValueError:
        return None
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _dispatch_due_admin_notifications() -> None:
    now = datetime.now(timezone.utc)
    db = store.get_all()
    due_ids = [
        str(campaign.get("id") or "")
        for campaign in db.get("admin_notifications", [])
        if campaign.get("status") in ("QUEUED", "SCHEDULED")
        and (scheduled := _parse_iso_notification_time(campaign.get("scheduledAt"))) is not None
        and scheduled <= now
    ]
    for notification_id in due_ids:
        _dispatch_admin_notification_campaign(notification_id)


def _recover_interrupted_admin_notifications() -> None:
    with ORDER_TX_LOCK:
        db = store.get_all()
        changed = False
        for campaign in db.get("admin_notifications", []):
            if campaign.get("status") == "DISPATCHING":
                campaign["status"] = "FAILED"
                campaign["completedAt"] = datetime.now(timezone.utc).isoformat()
                campaign["failureReason"] = "Dispatch was interrupted by a server restart. Review delivery metrics before sending again."
                changed = True
        if changed:
            store.save_all(db)


async def _admin_notification_scheduler_loop() -> None:
    last_hold_maintenance = 0.0
    while True:
        try:
            await asyncio.to_thread(_dispatch_due_admin_notifications)
        except Exception:
            logging.exception("Scheduled notification polling failed.")
        if time.monotonic() - last_hold_maintenance >= 60:
            try:
                await asyncio.to_thread(_process_offline_hold_maintenance)
            except Exception:
                logging.exception("Offline hold maintenance failed.")
            last_hold_maintenance = time.monotonic()
        await asyncio.sleep(10)


def _process_offline_hold_maintenance() -> None:
    with ORDER_TX_LOCK:
        db = store.get_all()
        changed = cleanup_expired_pending_orders(db)
        now_ms = int(time.time() * 1000)
        for order in db.get("orders", []):
            if not is_offline_hold_order(order) or not is_pending_order(order) or order.get("holdReminderSent"):
                continue
            try:
                expires_at_ms = int(order.get("holdExpiresAtMs") or 0)
            except (TypeError, ValueError):
                continue
            if now_ms >= expires_at_ms or expires_at_ms - now_ms > 2 * 60 * 60 * 1000:
                continue
            ticket_numbers = list(order.get("ticketNumbers") or [])
            append_operator_notification(
                db,
                notif_type="OFFLINE_HOLD_EXPIRING",
                title="Offline ticket hold expires soon",
                message=(
                    f"Hold {order.get('id', '')} for {order.get('carName', '')} expires within 2 hours. "
                    f"Tickets: {', '.join(str(ticket) for ticket in ticket_numbers)}."
                ),
                participant_name="",
                phone_number="",
                masked_phone="",
                lottery_id=str(order.get("lotteryId") or ""),
                car_name=str(order.get("carName") or ""),
                order_id=str(order.get("id") or ""),
                ticket_numbers=ticket_numbers,
                operator_email=str(order.get("operatorEmail") or ""),
                operator_uid=str(order.get("operatorUid") or ""),
            )
            order["holdReminderSent"] = True
            changed = True
        if changed:
            store.save_all(db)


def _resolve_customer_session_payload(request: Request, db: dict[str, Any]) -> dict[str, Any]:
    sess = _verify_customer_session_cookie(request, db)
    if not sess:
        return {
            "authenticated": False,
            "customer": None,
            "orders": [],
            "pendingTickets": [],
            "soldTickets": [],
            "rejectedOrders": [],
            "messages": [],
            "unreadMessageCount": 0,
        }
    participant = next(
        (
            p
            for p in db.get("participants", [])
            if p.get("compactPhone") == sess["phone"] or p.get("id") == sess["sub"]
        ),
        None,
    )
    if not participant or participant.get("disabledAt") or participant.get("disabled"):
        return {
            "authenticated": False,
            "customer": None,
            "orders": [],
            "pendingTickets": [],
            "soldTickets": [],
            "rejectedOrders": [],
            "messages": [],
            "unreadMessageCount": 0,
        }
    return {
        "authenticated": True,
        "customer": _sanitize_participant(participant),
        **_build_customer_tickets_payload(db, participant["compactPhone"]),
    }


def _build_live_draw_showcase(db: dict[str, Any]) -> dict[str, Any]:
    if not AUTOMATED_DRAW_ENABLED:
        return {
            "officialDrawAvailable": False,
            "status": "AUTOMATIC_DRAW_DISABLED",
            "latestDraw": None,
        }
    latest = db.get("latest_draw")
    if isinstance(latest, dict) and latest.get("drawType") in ("ONE_SPIN", "DIGIT_BY_DIGIT"):
        lottery_id = str(latest.get("lotteryId") or "")
        sold_by_id = {
            str(entry.get("ticketId") or ""): str(entry.get("ticketNumber") or "")
            for entry in get_lottery_registered_tickets(db, lottery_id)
        }

        def ticket_sequence(raw_number: Any) -> tuple[str, list[int]] | None:
            parsed_number = parse_ticket_number_001_to_2000(raw_number)
            if parsed_number is None:
                return None
            number = int(parsed_number)
            return format_ticket_number3(number), [
                number // 1000,
                number // 100 % 10,
                number // 10 % 10,
                number % 10,
            ]

        if latest.get("drawType") == "ONE_SPIN":
            winner = ticket_sequence(latest.get("winningCombination"))
            ticket_id = str(latest.get("winningTicketId") or "")
            if not winner or not ticket_id or sold_by_id.get(ticket_id) != winner[0]:
                return {
                    "officialDrawAvailable": False,
                    "status": "WAITING_FOR_OPERATOR",
                    "latestDraw": None,
                }
            latest = {
                **latest,
                "round1Sequence": winner[1],
                "round2Sequence": winner[1],
                "round3Sequence": winner[1],
                "winningCombination": winner[0],
            }
        else:
            prize_winners = latest.get("prizeWinners")
            attempts = latest.get("drawAttempts")
            winning_ticket_ids: set[str] = set()
            valid = isinstance(prize_winners, list) and len(prize_winners) == 3
            if valid:
                for prize_winner in prize_winners:
                    if not isinstance(prize_winner, dict):
                        valid = False
                        break
                    winner = ticket_sequence(prize_winner.get("ticketNumber"))
                    ticket_id = str(prize_winner.get("winningTicketId") or "")
                    if (
                        not winner
                        or not ticket_id
                        or sold_by_id.get(ticket_id) != winner[0]
                        or ticket_id in winning_ticket_ids
                    ):
                        valid = False
                        break
                    winning_ticket_ids.add(ticket_id)

            if valid and isinstance(attempts, list) and attempts:
                for attempt in attempts:
                    if not isinstance(attempt, dict):
                        valid = False
                        break
                    rolled = ticket_sequence(attempt.get("ticketNumber"))
                    sequence = attempt.get("sequence")
                    if not rolled or sequence != rolled[1]:
                        valid = False
                        break
                    if attempt.get("outcomeStatus") == "REGISTERED_MATCH":
                        ticket_id = str(attempt.get("winningTicketId") or "")
                        if sold_by_id.get(ticket_id) != rolled[0] or ticket_id not in winning_ticket_ids:
                            valid = False
                            break
            else:
                valid = False

            primary = prize_winners[0] if valid else {}
            primary_ticket = ticket_sequence(primary.get("ticketNumber")) if valid else None
            if (
                not valid
                or not primary_ticket
                or latest.get("round3Sequence") != primary_ticket[1]
                or latest.get("winningTicketId") != primary.get("winningTicketId")
            ):
                return {
                    "officialDrawAvailable": False,
                    "status": "WAITING_FOR_OPERATOR",
                    "latestDraw": None,
                }

    if isinstance(latest, dict) and latest.get("drawType") in ("ONE_SPIN", "DIGIT_BY_DIGIT"):
        return {
            "officialDrawAvailable": True,
            "status": "OFFICIAL_COMPLETE",
            **latest,
            "digitRange": [MIN_PICK_DIGIT, MAX_PICK_DIGIT],
            "participantName": latest.get("participantName") or "Verified Participant",
        }

    return {
        "officialDrawAvailable": False,
        "status": "WAITING_FOR_OPERATOR",
        "latestDraw": None,
    }


def _customer_lottery_exclusion_reason(lottery: dict[str, Any], db: dict[str, Any]) -> str | None:
    status = str(lottery.get("status") or "active").strip().lower()
    if status != "active":
        return f"status={status}"
    if not str(lottery.get("operatorEmail") or "").strip():
        return "missing operatorEmail"
    return None


def _is_customer_visible_lottery(lottery: dict[str, Any]) -> bool:
    return _customer_lottery_exclusion_reason(lottery, store.get_all()) is None


# ---------------------------------------------------------------------------
# Public & Portal HTML Routes
# ---------------------------------------------------------------------------

def _render_customer_page(
    request: Request,
    lang: str,
    active_section: str | None,
    unauthorized: bool,
    template_name: str,
    lottery_detail: dict[str, Any] | None = None,
):
    db = store.get_all()
    if cleanup_expired_pending_orders(db):
        store.save_all(db)
    active_lotteries = []
    for l in db["lotteries"]:
        exclusion_reason = _customer_lottery_exclusion_reason(l, db)
        if exclusion_reason:
            logging.info(
                "Customer lottery excluded: lotteryId=%s reason=%s",
                str(l.get("id") or ""),
                exclusion_reason,
            )
            continue
        active_lotteries.append(_customer_public_lottery(db, l))
    twitch_setting = next(
        (
            lottery
            for lottery in active_lotteries
            if lottery.get("twitchChannel") or "twitchLiveActive" in lottery
        ),
        None,
    )
    twitch_channel = (
        str(twitch_setting.get("twitchChannel") or "").strip().lower().replace("@", "", 1)
        if twitch_setting
        else ""
    )
    if not re.fullmatch(r"[a-z0-9_]{3,25}", twitch_channel):
        twitch_channel = DEFAULT_TWITCH_CHANNEL
    twitch_live_active = (
        bool(twitch_setting.get("twitchLiveActive", True))
        if twitch_setting
        else True
    )
    registered_members_count = len(db.get("participants", []))
    upcoming_draws: list[tuple[datetime, str]] = []
    now_utc = datetime.now(timezone.utc)
    for lottery in active_lotteries:
        raw_draw_date = str(lottery.get("drawDateIso") or "").strip()
        if not raw_draw_date:
            continue
        try:
            draw_date = datetime.fromisoformat(raw_draw_date.replace("Z", "+00:00"))
        except ValueError:
            continue
        if draw_date.tzinfo is None:
            draw_date = draw_date.replace(tzinfo=timezone.utc)
        draw_date = draw_date.astimezone(timezone.utc)
        if draw_date >= now_utc:
            upcoming_draws.append(
                (draw_date, str(lottery.get("drawDateDisplay") or "").strip())
            )
    next_draw_display = min(upcoming_draws)[1] if upcoming_draws else "—"
    starting_ticket_price = min(
        (int(lottery.get("ticketPriceEtb") or 2000) for lottery in active_lotteries),
        default=2000,
    )

    customer_session_payload = _resolve_customer_session_payload(request, db)
    if active_section == "dashboard" and not customer_session_payload.get(
        "authenticated"
    ):
        template_name = "dashboard.html"
    customer = customer_session_payload.get("customer")
    customer_phone = str(customer.get("compactPhone") or "") if customer else ""
    customer_orders = customer_session_payload.get("orders", []) if customer else []
    customer_sms_receipts = [
        receipt
        for receipt in db.get("sms_receipts", [])
        if customer_phone
        and normalize_phone_key(receipt.get("phoneNumber")) == customer_phone
    ]

    public_lottery_detail = (
        _customer_public_lottery(db, lottery_detail) if lottery_detail else None
    )
    context = {
        "request": request,
        **_template_globals(lang),
        "active_section": active_section,
        "unauthorized": unauthorized,
        "lotteries": active_lotteries,
        "twitch_channel": twitch_channel,
        "twitch_live_active": twitch_live_active,
        "lottery_detail": public_lottery_detail,
        "registered_members_count": registered_members_count,
        "cars_awarded_count": 2,
        "total_prize_value_etb": 1_000_000,
        "next_draw_display": next_draw_display,
        "starting_ticket_price": starting_ticket_price,
        "taken_combinations_map": _build_taken_combinations_map(db),
        "pending_combinations_map": _build_pending_combinations_map(db),
        "taken_ticket_numbers_map": _build_taken_ticket_numbers_map(db),
        "pending_ticket_numbers_map": _build_pending_ticket_numbers_map(db),
        "live_draw_showcase": _customer_public_location_record(
            _build_live_draw_showcase(db)
        ),
        "winners": _public_winner_records(db),
        "audit_logs": db["audit_logs"],
        "prizes": _customer_public_location_record(
            _sanitize_prizes(db.get("prizes", []))
        ),
        "draw_results": _customer_public_location_record(db.get("draw_results", [])),
        "verified_participants": _customer_public_location_record(
            build_verified_participants({**db, "orders": customer_orders})
        ),
        "orders": customer_orders,
        "sms_receipts": [
            _customer_public_sms_receipt(receipt, db)
            for receipt in customer_sms_receipts
        ],
        "customer_session": customer_session_payload,
        "members_by_lottery": (
            _customer_member_rounds(db)
            if customer_session_payload.get("authenticated")
            else []
        ),
        "admin_preview": False,
        "mask_winner_name": _mask_winner_name,
    }
    response = templates.TemplateResponse(template_name, context)
    response.headers["Cache-Control"] = "private, no-store"
    response.set_cookie(
        LANG_COOKIE_NAME,
        lang,
        max_age=60 * 60 * 24 * 365,
        samesite="lax",
    )
    return response


def _mask_winner_name(value: Any) -> str:
    name = str(value or "").strip()
    if not name:
        return "Verified Winner"
    if "*" in name:
        return name

    parts = name.split()
    masked = f"{parts[0][0].upper()}*****"
    if len(parts) > 1:
        masked += f" {parts[-1][0].upper()}."
    return masked


@app.get("/", response_class=HTMLResponse)
def customer_home(
    request: Request,
    ethio_car_lottery_lang: str | None = Cookie(default=None),
):
    lang = _resolve_lang(request, ethio_car_lottery_lang)
    portal_param = (
        request.query_params.get("portal") or request.query_params.get("role") or ""
    ).strip().lower()
    if portal_param == "company":
        return RedirectResponse(url=f"/company?lang={lang}", status_code=302)
    if portal_param == "admin":
        return RedirectResponse(url=f"/admin?lang={lang}", status_code=302)

    raw_section = (request.query_params.get("section") or "").strip().lower()
    section = SECTION_ALIASES.get(raw_section, raw_section)
    active_section = section if section in VALID_SECTIONS else None
    unauthorized = request.query_params.get("unauthorized") == "1"

    return _render_customer_page(
        request,
        lang,
        active_section,
        unauthorized,
        "customer.html",
    )


@app.get("/lotteries")
@app.get("/how-it-works")
@app.get("/winners")
@app.get("/live-draw")
@app.get("/rules")
@app.get("/draw-rules")
@app.get("/dashboard")
@app.get("/faq")
@app.get("/contact")
def customer_section_route(
    request: Request,
    ethio_car_lottery_lang: str | None = Cookie(default=None),
):
    lang = _resolve_lang(request, ethio_car_lottery_lang)
    raw_section = request.url.path.strip("/").lower()
    section = SECTION_ALIASES.get(raw_section, raw_section)
    template_name = PUBLIC_SECTION_TEMPLATES.get(section, "customer.html")
    return _render_customer_page(
        request,
        lang,
        section,
        False,
        template_name,
    )


@app.get("/lotteries/{lottery_id}")
def customer_lottery_detail_route(
    lottery_id: str,
    request: Request,
    ethio_car_lottery_lang: str | None = Cookie(default=None),
):
    lang = _resolve_lang(request, ethio_car_lottery_lang)
    db = store.get_all()
    lottery = next(
        (
            item
            for item in db.get("lotteries", [])
            if item.get("id") == lottery_id
            and (item.get("status") or "active") == "active"
            and _is_customer_visible_lottery(item)
        ),
        None,
    )
    if lottery is None:
        return RedirectResponse(url=f"/lotteries?lang={lang}", status_code=302)
    return _render_customer_page(
        request,
        lang,
        None,
        False,
        "lottery_detail.html",
        lottery_detail=lottery,
    )


@app.get("/telebirr/checkout/{order_id}", response_class=HTMLResponse)
def telebirr_checkout_page(
    order_id: str,
    request: Request,
    ethio_car_lottery_lang: str | None = Cookie(default=None),
):
    lang = _resolve_lang(request, ethio_car_lottery_lang)
    db = store.get_all()
    order = next((o for o in db.get("orders", []) if o.get("id") == order_id), None)
    if not order:
        return RedirectResponse(url=f"/?section=dashboard&lang={lang}", status_code=302)
    sms_receipt = next(
        (s for s in db.get("sms_receipts", []) if s.get("orderId") == order_id),
        None,
    )
    response = templates.TemplateResponse(
        "telebirr_checkout.html",
        {
            "request": request,
            **_template_globals(lang),
            "order": _customer_public_order(order, db),
            "is_paid": is_paid_order(order),
            "sms_receipt": (
                _customer_public_sms_receipt(sms_receipt, db)
                if sms_receipt
                else None
            ),
            "sandbox_mode": _is_telebirr_sandbox_effective(),
        },
    )
    response.set_cookie(LANG_COOKIE_NAME, lang, max_age=60 * 60 * 24 * 365, samesite="lax")
    return response


@app.get("/portal/login", response_class=HTMLResponse)
def portal_login_page(
    request: Request,
    ethio_car_lottery_lang: str | None = Cookie(default=None),
):
    lang = _resolve_lang(request, ethio_car_lottery_lang)
    portal = (request.query_params.get("portal") or "company").strip().lower()
    if portal not in ("admin", "company"):
        portal = "company"
    error_msg = request.query_params.get("error", "")
    if portal == "company" and error_msg == "invalid-credentials":
        error_msg = _template_globals(lang)["t"]["portal"]["opInvalidCredentials"]

    response = templates.TemplateResponse(
        "portal_login.html",
        {
            "request": request,
            **_template_globals(lang),
            "portal": portal,
            "error_msg": error_msg,
        },
    )
    response.set_cookie(LANG_COOKIE_NAME, lang, max_age=60 * 60 * 24 * 365, samesite="lax")
    return response


@app.post("/portal/login")
def portal_login_submit(
    request: Request,
    portal: str = Form("company"),
    email: str | None = Form(None),
    passcode: str | None = Form(None),
    login_id: str | None = Form(None),
    password: str | None = Form(None),
    ethio_car_lottery_lang: str | None = Cookie(default=None),
):
    lang = _resolve_lang(request, ethio_car_lottery_lang)
    target_portal = "admin" if portal == "admin" else "company"
    db = store.get_all()

    # Operator password sign-in branch
    if target_portal == "company":
        user_id = (login_id or "").strip()
        pwd = password or ""
        normalized_login_id = _normalize_operator_login_id(user_id)
        if _operator_login_is_locked(request, user_id):
            logging.warning("Operator login failed: locked out (rate limit)")
            return RedirectResponse(
                url=f"/portal/login?portal=company&lang={lang}&error=invalid-credentials",
                status_code=303,
            )

        matching_operators = [
            operator
            for operator in db.get("operators", [])
            if _operator_login_id_matches(operator, normalized_login_id)
        ]
        operator = matching_operators[0] if len(matching_operators) == 1 else None
        failure_reason = _operator_login_failure_reason(
            operator, len(matching_operators), pwd
        )
        if failure_reason:
            _record_operator_login_failure(request, user_id)
            logging.warning("Operator login failed: %s", failure_reason)
            return RedirectResponse(
                url=f"/portal/login?portal=company&lang={lang}&error=invalid-credentials",
                status_code=303,
            )

        _clear_operator_login_failures(request, user_id)
        token = _sign_session(
            {
                "email": operator.get("email", "").strip().lower(),
                "exp": int(time.time()) + 60 * 60 * 12,
            }
        )
        response = RedirectResponse(url=f"/company?lang={lang}", status_code=303)
        response.set_cookie(
            SESSION_COOKIE_NAME,
            token,
            httponly=True,
            secure=_is_https_request(request),
            samesite="lax",
            max_age=60 * 60 * 12,
        )
        return response

    if target_portal == "company":
        return RedirectResponse(
            url=f"/portal/login?portal=company&lang={lang}&error=invalid-credentials",
            status_code=303,
        )

    # Standard Admin / Passcode sign-in branch
    clean_email = (email or "").strip().lower()
    clean_passcode = (passcode or "").strip()
    is_admin, _ = _get_user_roles(clean_email, db)

    if not PORTAL_PASSCODE:
        return RedirectResponse(
            url=f"/portal/login?portal={target_portal}&lang={lang}&error=Missing+server+environment+variable:+PORTAL_PASSCODE.",
            status_code=303,
        )

    if not hmac.compare_digest(clean_passcode.strip(), PORTAL_PASSCODE):
        return RedirectResponse(
            url=f"/portal/login?portal={target_portal}&lang={lang}&error=Invalid+portal+passcode.",
            status_code=303,
        )

    if target_portal == "admin" and not is_admin:
        return RedirectResponse(url=f"/?lang={lang}&unauthorized=1", status_code=303)
    token = _sign_session(
        {
            "email": clean_email,
            "exp": int(time.time()) + 60 * 60 * 12,
        }
    )
    dest = f"/{target_portal}?lang={lang}"
    response = RedirectResponse(url=dest, status_code=303)
    response.set_cookie(
        SESSION_COOKIE_NAME,
        token,
        httponly=True,
        secure=_is_https_request(request),
        samesite="lax",
        max_age=60 * 60 * 12,
    )
    return response


@app.post("/portal/logout")
def portal_logout(
    request: Request,
    ethio_car_lottery_lang: str | None = Cookie(default=None),
):
    lang = _resolve_lang(request, ethio_car_lottery_lang)
    response = RedirectResponse(url=f"/?lang={lang}", status_code=303)
    response.delete_cookie(SESSION_COOKIE_NAME)
    return response


@app.get("/operator", response_class=HTMLResponse)
def operator_portal_alias(
    request: Request,
    ethio_car_lottery_lang: str | None = Cookie(default=None),
):
    lang = _resolve_lang(request, ethio_car_lottery_lang)
    response = RedirectResponse(url=f"/company?lang={lang}", status_code=302)
    response.headers["Cache-Control"] = "private, no-store"
    return response


@app.get("/company", response_class=HTMLResponse)
def company_portal(
    request: Request,
    ethio_car_lottery_lang: str | None = Cookie(default=None),
):
    lang = _resolve_lang(request, ethio_car_lottery_lang)
    db = store.get_all()
    if cleanup_expired_pending_orders(db):
        store.save_all(db)
    staff = _current_staff_user(request, db)
    if not staff:
        return RedirectResponse(url=f"/portal/login?portal=company&lang={lang}", status_code=302)
    if staff["is_admin"]:
        raise HTTPException(status_code=403, detail="Operator access required.")
    if not staff["is_company"]:
        return RedirectResponse(url=f"/?lang={lang}&unauthorized=1", status_code=302)

    all_lotteries = [
        {
            **l,
            "serviceFeeEtb": get_lottery_service_fee_etb(l),
            "requireFullSoldBeforeDraw": bool(l.get("requireFullSoldBeforeDraw", False)),
            "localDrawInput": _to_local_datetime_input(l.get("drawDateIso", "")),
            "pendingOrders": sum(
                1
                for o in db["orders"]
                if o.get("lotteryId") == l.get("id") and is_pending_order(o)
            ),
        }
        for l in db["lotteries"]
    ]
    assigned_lottery_ids = _operator_lottery_ids(db, staff)
    assigned_lotteries = [
        lottery for lottery in all_lotteries
        if str(lottery.get("id") or "") in assigned_lottery_ids
    ]
    lottery_by_id = {
        str(lottery.get("id") or ""): lottery
        for lottery in db.get("lotteries", [])
    }
    assigned_orders = [
        {
            **order,
            "totalPaidEtb": calculate_order_ticket_revenue_etb(
                order,
                lottery_by_id.get(str(order.get("lotteryId") or "")),
            ),
        }
        for order in db.get("orders", [])
        if str(order.get("lotteryId") or "") in assigned_lottery_ids
    ]

    assigned_prizes = _sanitize_prizes(
        [p for p in db.get("prizes", []) if p.get("lotteryId") in assigned_lottery_ids]
    )
    assigned_draw_results = [
        _with_winner_location_display(r)
        for r in db.get("draw_results", [])
        if r.get("lotteryId") in assigned_lottery_ids
    ]
    assigned_ops_logs = [
        log
        for log in db.get("operator_audit_logs", [])
        if log.get("actorEmail", "").strip().lower() == staff["email"]
        or log.get("lotteryId") in assigned_lottery_ids
    ][:200]

    filtered_notifs = _filter_operator_notifications(db, staff)
    unread_notifs_count = sum(1 for n in filtered_notifs if not n.get("read"))
    operator_notification_members = _build_notification_members(
        db,
        lottery_ids=assigned_lottery_ids,
    )
    operator_push_coverage = _push_member_coverage(
        db,
        operator_notification_members,
    )
    taken_ticket_numbers = _build_taken_ticket_numbers_map(db)
    pending_ticket_numbers = _build_pending_ticket_numbers_map(db)
    vapid_settings = _read_vapid_settings()
    vapid, push_configuration_diagnostic = _load_web_push_vapid(vapid_settings)
    web_push_enabled = vapid is not None

    response = templates.TemplateResponse(
        "company.html",
        {
            "request": request,
            **_template_globals(lang),
            "staff": staff,
            "is_admin_preview": False,
            "web_push_enabled": web_push_enabled,
            "push_configuration_diagnostic": push_configuration_diagnostic or {},
            "lotteries": assigned_lotteries if not staff["is_admin"] else all_lotteries,
            "assigned_lotteries": assigned_lotteries,
            "orders": assigned_orders,
            "notification_members": operator_notification_members,
            "push_coverage": operator_push_coverage,
            "push_configured": web_push_enabled,
            "prizes": assigned_prizes,
            "draw_results": assigned_draw_results,
            "financial_summaries": [
                summary
                for summary in _operator_financial_summaries(db, staff)
            ],
            "audit_logs_ops": assigned_ops_logs,
            "notifications": filtered_notifs[:100],
            "unread_notifications_count": unread_notifs_count,
            "taken_ticket_numbers_map": {
                lottery_id: numbers
                for lottery_id, numbers in taken_ticket_numbers.items()
                if lottery_id in assigned_lottery_ids
            },
            "pending_ticket_numbers_map": {
                lottery_id: numbers
                for lottery_id, numbers in pending_ticket_numbers.items()
                if lottery_id in assigned_lottery_ids
            },
            "live_draw_showcase": _build_live_draw_showcase(db),
            "members_by_lottery": _mask_operator_member_phones(
                build_members_by_lottery(
                    db,
                    lottery_ids=assigned_lottery_ids,
                    show_full_phone=True,
                )
            ),
        },
    )
    response.headers["Cache-Control"] = "private, no-store"
    response.set_cookie(LANG_COOKIE_NAME, lang, max_age=60 * 60 * 24 * 365, samesite="lax")
    return response


@app.get("/admin", response_class=HTMLResponse)
def admin_portal(
    request: Request,
    ethio_car_lottery_lang: str | None = Cookie(default=None),
):
    lang = _resolve_lang(request, ethio_car_lottery_lang)
    db = store.get_all()
    if cleanup_expired_pending_orders(db):
        store.save_all(db)
    staff = _current_staff_user(request, db)
    if not staff:
        response = RedirectResponse(url=f"/portal/login?portal=admin&lang={lang}", status_code=302)
        response.headers["Cache-Control"] = "private, no-store"
        return response
    if not staff["is_admin"]:
        return RedirectResponse(url=f"/?lang={lang}&unauthorized=1", status_code=302)

    lotteries_with_inputs = [
        {
            **l,
            "serviceFeeEtb": get_lottery_service_fee_etb(l),
            "requireFullSoldBeforeDraw": bool(l.get("requireFullSoldBeforeDraw", False)),
            "localDrawInput": _to_local_datetime_input(l.get("drawDateIso", "")),
        }
        for l in db["lotteries"]
    ]

    admin_notifs = _filter_operator_notifications(db, staff)
    unread_admin_notifs = sum(1 for n in admin_notifs if not n.get("read"))

    # Default Admin Console View
    total_tickets_sold = sum(l.get("ticketsSold", 0) for l in db["lotteries"])
    gross_revenue = sum(
        l.get("ticketsSold", 0) * l.get("ticketPriceEtb", 0) for l in db["lotteries"]
    )
    total_service_fees = sum(
        o.get("serviceFeeEtb", 0) for o in db["orders"] if is_payment_collected_order(o)
    )
    referrer_totals: dict[str, int] = {}
    for order in db.get("orders", []):
        code = str(order.get("agentCode") or "").strip()
        if code:
            referrer_totals[code] = referrer_totals.get(code, 0) + max(
                1, len(order.get("ticketNumbers") or [])
            )
    top_referrers = [
        {"code": code, "ticketCount": count}
        for code, count in sorted(
            referrer_totals.items(), key=lambda item: (-item[1], item[0])
        )[:10]
    ]

    participants_by_phone = {
        normalize_phone_key(participant.get("compactPhone") or participant.get("phoneNumber")): participant
        for participant in db.get("participants", [])
    }
    lotteries_by_id = {lottery.get("id"): lottery for lottery in db.get("lotteries", [])}
    winning_ticket_ids = {
        str(record.get("winningTicketId") or "")
        for record in [*db.get("winners", []), *db.get("prizes", [])]
        if record.get("winningTicketId")
    }
    admin_orders = []
    for order in db.get("orders", []):
        admin_order = dict(order)
        participant = participants_by_phone.get(normalize_phone_key(order.get("phoneNumber")))
        lottery = lotteries_by_id.get(order.get("lotteryId"))
        ticket_ids = {str(ticket_id) for ticket_id in order.get("ticketIds", []) if ticket_id}
        status = str(order.get("status") or "")
        is_drawn = bool(lottery and lottery.get("status") == "drawn")
        is_winner = status.lower() == "winner" or bool(ticket_ids & winning_ticket_ids)
        admin_order["hasCustomerAccount"] = participant is not None
        admin_order["customerAccountDisabled"] = bool(
            participant and (participant.get("disabledAt") or participant.get("disabled"))
        )
        admin_order["canCancel"] = (
            (is_pending_order(order) or is_paid_order(order))
            and not is_drawn
            and not is_winner
        )
        admin_orders.append(admin_order)

    account_participants = [
        {
            **participant,
            "displayPhone": normalize_ethio_phone(participant.get("phoneNumber") or ""),
        }
        for participant in db.get("participants", [])
    ]

    response = templates.TemplateResponse(
        "admin.html",
        {
            "request": request,
            **_template_globals(lang),
            "staff": staff,
            "lotteries": lotteries_with_inputs,
            "orders": admin_orders,
            "notification_members": _build_notification_members(db),
            "winners": [
                _with_winner_location_display(winner)
                for winner in db["winners"]
            ],
            "audit_logs": db["audit_logs"],
            "prizes": _sanitize_prizes(db.get("prizes", [])),
            "configured_lottery_prizes": _admin_prize_configuration_rows(db),
            "draw_results": [
                _with_winner_location_display(result)
                for result in db.get("draw_results", [])
            ],
            "financial_summaries": build_financial_summaries(db),
            "audit_logs_ops": db.get("operator_audit_logs", [])[:200],
            "notifications": admin_notifs[:100],
            "unread_notifications_count": unread_admin_notifs,
            "taken_ticket_numbers_map": _build_taken_ticket_numbers_map(db),
            "pending_ticket_numbers_map": _build_pending_ticket_numbers_map(db),
            "inquiries": db["inquiries"],
            "operators": [_admin_operator_record(operator) for operator in db["operators"]],
            "admins": db["admins"],
            "participants": account_participants,
            "total_tickets_sold": total_tickets_sold,
            "gross_revenue": gross_revenue,
            "total_service_fees": total_service_fees,
            "top_referrers": top_referrers,
            "live_draw_showcase": _build_live_draw_showcase(db),
        },
    )
    response.set_cookie(LANG_COOKIE_NAME, lang, max_age=60 * 60 * 24 * 365, samesite="lax")
    return response


# ---------------------------------------------------------------------------
# JSON API Endpoints
# ---------------------------------------------------------------------------

class OperatorLoginPayload(BaseModel):
    loginId: str = Field(..., min_length=1, max_length=160)
    password: str = Field(..., min_length=1, max_length=256)


@app.post("/api/operator/login")
def login_operator_api(request: Request, payload: OperatorLoginPayload):
    user_id = _normalize_operator_login_id(payload.loginId)
    password = payload.password
    if not user_id or not password:
        raise HTTPException(status_code=400, detail="Enter your Login ID and password.")

    if _operator_login_is_locked(request, user_id):
        logging.warning("Operator API login failed: locked out (rate limit)")
        return JSONResponse(
            status_code=429,
            content={
                "code": "LOGIN_TEMPORARILY_LOCKED",
                "detail": "Invalid Login ID or password. Contact the platform admin if you need access.",
            },
        )

    db = store.get_all()
    matching_operators = [
        operator
        for operator in db.get("operators", [])
        if _operator_login_id_matches(operator, user_id)
    ]
    operator = matching_operators[0] if len(matching_operators) == 1 else None
    failure_reason = _operator_login_failure_reason(
        operator, len(matching_operators), password
    )
    if not failure_reason and operator:
        _clear_operator_login_failures(request, user_id)
        token = _sign_session(
            {
                "email": operator.get("email", "").strip().lower(),
                "exp": int(time.time()) + 60 * 60 * 12,
            }
        )
        response = JSONResponse(
            {
                "ok": True,
                "authenticated": True,
                "mustChangePassword": bool(operator.get("mustChangePassword")),
                "operator": {
                    "id": operator.get("uid"),
                    "email": operator.get("email", "").strip().lower(),
                    "companyName": operator.get("name", ""),
                    "fullName": operator.get("fullName", ""),
                    "phoneNumber": operator.get("phoneNumber", ""),
                    "status": "approved",
                    "mustChangePassword": bool(operator.get("mustChangePassword")),
                },
            }
        )
        response.set_cookie(
            SESSION_COOKIE_NAME,
            token,
            httponly=True,
            secure=_is_https_request(request),
            samesite="lax",
            max_age=60 * 60 * 12,
        )
        return response

    _record_operator_login_failure(request, user_id)
    logging.warning("Operator API login failed: %s", failure_reason)
    return JSONResponse(
        status_code=401,
        content={
            "code": "INVALID_CREDENTIALS",
            "detail": "Invalid Login ID or password. Contact the platform admin if you need access.",
        },
    )


@app.get("/api/operator/me")
def get_operator_me(request: Request):
    token = request.cookies.get(SESSION_COOKIE_NAME)
    session = _verify_session(token)
    if not session:
        return {"authenticated": False, "operator": None}
    email = str(session.get("email", "")).strip().lower()
    if not email:
        return {"authenticated": False, "operator": None}
    db = store.get_all()
    grant = next(
        (
            operator
            for operator in db.get("operators", [])
            if operator.get("email", "").strip().lower() == email
        ),
        None,
    )
    if not grant:
        return {"authenticated": False, "operator": None}
    return {
        "authenticated": True,
        "mustChangePassword": bool(grant.get("mustChangePassword")),
        "operator": {
            "id": grant.get("uid"),
            "email": email,
            "companyName": grant.get("name", ""),
            "fullName": grant.get("fullName", ""),
            "phoneNumber": grant.get("phoneNumber", ""),
            "status": "approved",
            "mustChangePassword": bool(grant.get("mustChangePassword")),
        },
    }


@app.post("/api/operator/logout")
def logout_operator_api(request: Request):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")
    response = JSONResponse({"ok": True, "authenticated": False})
    response.delete_cookie(SESSION_COOKIE_NAME)
    return response


class PhoneRegisterPayload(BaseModel):
    phoneNumber: str = Field(..., min_length=8, max_length=32)
    participantName: str = Field(default="", max_length=120)
    country: str = Field(..., min_length=2, max_length=80)


class DrawVerifyPayload(BaseModel):
    lotteryId: str
    combination: Any


class OrderCreatePayload(BaseModel):
    lotteryId: str
    participantName: str = Field(..., min_length=2, max_length=120)
    phoneNumber: str = Field(..., min_length=8, max_length=32)
    ticketNumbers: list[str] = Field(..., min_length=1)
    registrationToken: str | None = Field(default=None, max_length=512)
    otpToken: str | None = Field(default=None, max_length=512)


class ContactCreatePayload(BaseModel):
    fullName: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=6, max_length=32)
    email: str = Field(..., min_length=5, max_length=160)
    message: str = Field(..., min_length=2, max_length=2000)


class AdminNotificationCreatePayload(BaseModel):
    title: str = Field(..., min_length=1, max_length=120)
    body: str = Field(..., min_length=1, max_length=1000)
    channel: Literal["In-App", "SMS (+251)", "Both"]
    audienceType: Literal["ALL", "SELECTED"]
    participantIds: list[str] = Field(default_factory=list, max_length=5000)
    sendMode: Literal["NOW", "SCHEDULED"]
    scheduledAt: str | None = Field(default=None, max_length=64)


class OperatorBroadcastCreatePayload(AdminNotificationCreatePayload):
    channel: Literal["Push (free)", "SMS (+251)"] = "Push (free)"
    url: str = Field(default="", max_length=512)


class CustomerPushSubscriptionPayload(BaseModel):
    endpoint: str = Field(..., min_length=32, max_length=2048)
    keys: dict[str, str]
    userAgent: str = Field(default="", max_length=512)


class CustomerPushUnsubscribePayload(BaseModel):
    endpoint: str = Field(..., min_length=32, max_length=2048)


def _parse_market_value_input(raw: int | str) -> int:
    if isinstance(raw, int):
        return raw if raw > 0 else 0
    text = str(raw or "").strip()
    groups = re.findall(r"[\d,]+(?:\.\d+)?", text)
    best = 0
    for grp in groups:
        try:
            val = int(float(grp.replace(",", "")))
            if val > best:
                best = val
        except ValueError:
            continue
    return best


class LotteryCreatePayload(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    trim: str = Field(..., min_length=2, max_length=120)
    category: str = Field("", max_length=60)
    carModelYear: str = Field("", max_length=120)
    startingTicketNumber: str = Field("", max_length=20)
    image: str = NEUTRAL_CAR_IMAGE
    marketValueEtb: int | str
    marketValueDisplay: str = Field("", max_length=120)
    ticketPriceEtb: int = Field(..., gt=0)
    serviceFeeEtb: int = Field(default=SERVICE_FEE_PER_TICKET_ETB, ge=0)
    permitNumber: str = Field("", max_length=120)
    inspectionLocation: str = Field("", max_length=200)
    requireFullSoldBeforeDraw: bool = False
    clonedFromLotteryId: str = Field("", max_length=128)
    totalTickets: int = Field(..., ge=MIN_TICKETS, le=MAX_TICKETS)
    drawDateLocal: str
    specs: str = Field("", max_length=600)
    location: str = Field("", max_length=160)
    operatorEmail: str | None = None
    companyName: str = Field("", max_length=160)


class LotteryUpdatePayload(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    trim: str | None = Field(default=None, max_length=120)
    drawDateLocal: str
    operatorEmail: str | None = Field(default=None, min_length=5, max_length=160)
    image: str | None = Field(default=None, max_length=2048)
    ticketPriceEtb: int = Field(..., gt=0)
    marketValueEtb: int | str | None = None
    serviceFeeEtb: int | None = Field(default=None, ge=0)
    permitNumber: str | None = Field(default=None, max_length=120)
    inspectionLocation: str | None = Field(default=None, max_length=200)
    requireFullSoldBeforeDraw: bool | None = None
    twitchChannel: str = Field("", max_length=25)
    twitchLiveActive: bool = False
    totalTickets: int = Field(..., ge=MIN_TICKETS, le=MAX_TICKETS)
    status: Literal["active", "paused", "drawn"]


class LotteryRulesPayload(BaseModel):
    requireFullSoldBeforeDraw: bool


class AdminLotteryOverridePayload(BaseModel):
    reason: str = Field(..., min_length=3, max_length=500)
    status: Literal["active", "paused"] | None = None
    operatorUid: str | None = Field(default=None, max_length=128)


class AdminOrderCancelPayload(BaseModel):
    reason: str = Field(..., min_length=3, max_length=500)


class OfflineCashBookingPayload(BaseModel):
    lotteryId: str
    participantName: str = Field(..., min_length=2, max_length=120)
    phoneNumber: str = Field(..., min_length=8, max_length=32)
    country: str = Field(..., min_length=2, max_length=80)
    ticketNumbers: list[str] = Field(..., min_length=1)
    agentCode: str | None = Field(default=None, max_length=64)
    cashReceiptRef: str = Field(default="", max_length=64)
    transactionRef: str | None = Field(default=None, max_length=64)


class OfflineHoldCreatePayload(BaseModel):
    lotteryId: str
    participantName: str = Field(..., min_length=2, max_length=120)
    phoneNumber: str = Field(..., min_length=8, max_length=32)
    country: str = Field(default="", max_length=80)
    ticketNumbers: list[str] = Field(..., min_length=1, max_length=OFFLINE_HOLD_MAX_TICKETS)
    holdDurationHours: Literal[6, 24, 48, 72] | None = 24
    holdExpiresAtIso: str | None = Field(default=None, max_length=64)
    note: str = Field(default="", max_length=250)
    language: Literal["en", "am", "om"] = "en"


class OfflineHoldPaymentPayload(BaseModel):
    ticketNumbers: list[str] = Field(..., min_length=1, max_length=OFFLINE_HOLD_MAX_TICKETS)
    transactionRef: str = Field(default="", max_length=64)
    amountReceivedEtb: int | None = Field(default=None, gt=0)
    language: Literal["en", "am", "om"] = "en"


class OfflineHoldExtendPayload(BaseModel):
    holdDurationHours: Literal[6, 24, 48, 72] | None = 24
    holdExpiresAtIso: str | None = Field(default=None, max_length=64)
    language: Literal["en", "am", "om"] = "en"


class OfflineHoldReleasePayload(BaseModel):
    ticketNumbers: list[str] = Field(..., min_length=1, max_length=OFFLINE_HOLD_MAX_TICKETS)
    reason: Literal["did_not_pay", "customer_cancelled", "other"]
    otherReason: str = Field(default="", max_length=200)
    language: Literal["en", "am", "om"] = "en"


class DrawExecutePayload(BaseModel):
    lotteryId: str
    lockId: str
    winnerMaskedName: str = "M***** A."
    winnerCity: str = "Addis Ababa"
    observer: str = "Addis Notary & Audit LLP"


class DrawPoolLockPayload(BaseModel):
    lotteryId: str


class DrawBackupPayload(BaseModel):
    lotteryId: str
    lockId: str


class DrawWinnerSmsPayload(DrawBackupPayload):
    ticketId: str


class ManualExtraWinnerPayload(BaseModel):
    ticketNumber: str = Field(..., min_length=1, max_length=6)
    prizeName: str = Field(..., min_length=1, max_length=160)


class ManualWinnerPayload(BaseModel):
    lotteryId: str = Field(..., min_length=1, max_length=128)
    ticketNumber: str = Field(..., min_length=1, max_length=6)
    drawAt: str = Field(..., min_length=1, max_length=64)
    tiktokUrl: str = Field(..., min_length=1, max_length=500)
    prizeName: str = Field(..., min_length=1, max_length=160)
    winnerCity: str = Field(default="", max_length=160)
    note: str = Field(default="", max_length=500)
    extraWinners: list[ManualExtraWinnerPayload] = Field(default_factory=list)


class ManualWinnerCorrectionPayload(ManualWinnerPayload):
    reason: str = Field(..., min_length=5, max_length=500)


class ManualWinnerVoidPayload(BaseModel):
    reason: str = Field(..., min_length=5, max_length=500)


class InquiryStatusPayload(BaseModel):
    status: Literal["new", "reviewed", "resolved"]


class PrizeClaimStatusPayload(BaseModel):
    claimStatus: Literal["Assigned", "Verification Pending", "Handed Over"] | None = None
    payoutStatus: Literal["Pending", "Paid"] | None = None
    idVerificationStatus: Literal["Pending", "Verified"] | None = None


class StaffGrantPayload(BaseModel):
    uid: str = Field(..., pattern=r"^[a-zA-Z0-9_-]{2,128}$")
    email: str = Field(..., min_length=5, max_length=160)
    label: str = Field(..., min_length=2, max_length=80)
    phoneNumber: str | None = Field(default=None, max_length=32)


class OperatorGrantPayload(StaffGrantPayload):
    password: str = Field(..., min_length=8, max_length=256)


class OperatorPasswordResetPayload(BaseModel):
    newPassword: str = Field(..., min_length=8, max_length=256)


class CustomerRegisterPayload(BaseModel):
    fullName: str | None = None
    participantName: str | None = None
    phoneNumber: str
    pin: str
    country: str = Field(..., min_length=2, max_length=80)
    location: str | None = Field(default=None, max_length=160)


class CustomerLoginPayload(BaseModel):
    phoneNumber: str
    pin: str


class AdminCustomerPinResetPayload(BaseModel):
    phoneNumber: str = Field(..., min_length=8, max_length=32)
    newPin: str = Field(..., min_length=4, max_length=4)
    identityVerified: bool = False


class AdminCustomerDisablePayload(BaseModel):
    phoneNumber: str = Field(..., min_length=8, max_length=32)


@app.get("/api/customer/me")
def get_customer_me(request: Request):
    db = store.get_all()
    if cleanup_expired_pending_orders(db):
        store.save_all(db)
    payload = _resolve_customer_session_payload(request, db)
    resp = JSONResponse(content=payload)
    resp.headers["Cache-Control"] = "private, no-store"
    if request.cookies.get(CUSTOMER_SESSION_COOKIE) and not payload["authenticated"]:
        _clear_customer_session_cookie(resp)
    return resp


@app.get("/api/members-by-lottery")
def get_members_by_lottery(request: Request, response: Response):
    db = store.get_all()
    response.headers["Cache-Control"] = "private, no-store"
    staff = _current_staff_user(request, db)
    if staff:
        assigned_ids = {
            str(lottery.get("id") or "") for lottery in db.get("lotteries", [])
        } if staff["is_admin"] else _operator_lottery_ids(db, staff)
        return {
            "rounds": build_members_by_lottery(
                db,
                lottery_ids=assigned_ids,
                show_full_phone=True,
            )
        }

    customer_session = _resolve_customer_session_payload(request, db)
    if not customer_session.get("authenticated"):
        raise HTTPException(status_code=401, detail="Please sign in to view member ticket history.")
    return {"rounds": _customer_member_rounds(db)}


@app.get("/api/state")
def get_platform_state(request: Request, response: Response):
    db = store.get_all()
    if cleanup_expired_pending_orders(db):
        store.save_all(db)
    response.headers["Cache-Control"] = "private, no-store"
    staff = _current_staff_user(request, db)
    public_lotteries = []
    for lottery in db.get("lotteries", []):
        exclusion_reason = _customer_lottery_exclusion_reason(lottery, db)
        if exclusion_reason:
            logging.info(
                "Customer lottery excluded from /api/state: lotteryId=%s reason=%s",
                str(lottery.get("id") or ""),
                exclusion_reason,
            )
            continue
        public_lotteries.append(lottery)
    if staff:
        public_lotteries = db.get("lotteries", [])
    customer_session = _resolve_customer_session_payload(request, db)
    customer = customer_session.get("customer")
    customer_phone = str(customer.get("compactPhone") or "") if customer else ""
    sms_receipts = [
        _customer_public_sms_receipt(receipt, db)
        for receipt in db.get("sms_receipts", [])
        if customer_phone
        and normalize_phone_key(receipt.get("phoneNumber")) == customer_phone
    ]
    return {
        "lotteries": [
            _customer_public_lottery(
                db,
                {
                    **l,
                    "requireFullSoldBeforeDraw": bool(
                        l.get("requireFullSoldBeforeDraw", False)
                    ),
                },
            )
            for l in public_lotteries
        ],
        "orders": customer_session.get("orders", []),
        "smsReceipts": sms_receipts,
        "winners": _public_winner_records(db),
        "auditLogs": db.get("audit_logs", []),
        "prizes": _customer_public_location_record(
            _sanitize_prizes(db.get("prizes", []))
        ),
        "drawResults": _customer_public_location_record(db.get("draw_results", [])),
        "verifiedParticipants": _customer_public_location_record(
            build_verified_participants(
                {**db, "orders": customer_session.get("orders", [])}
            )
        ),
        "latestDraw": _customer_public_location_record(db.get("latest_draw")),
        "takenCombinations": _build_taken_combinations_map(db),
        "pendingCombinations": _build_pending_combinations_map(db),
        "takenTicketNumbers": _build_taken_ticket_numbers_map(db),
        "pendingTicketNumbers": _build_pending_ticket_numbers_map(db),
    }


@app.post("/api/customer/register")
def register_customer_account(request: Request, payload: CustomerRegisterPayload):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")

    full_name = (payload.fullName or payload.participantName or "").strip()[:120]
    if len(full_name) < 2:
        raise HTTPException(status_code=400, detail="Enter your full name (at least 2 characters).")
    location = (payload.location or "").strip()[:160]
    country = payload.country.strip()
    if not 2 <= len(country) <= 80:
        raise HTTPException(status_code=400, detail="Enter a valid Country / Region.")

    clean_phone = normalize_ethio_phone(payload.phoneNumber)
    compact_phone = re.sub(r"\s+", "", clean_phone)
    if not re.fullmatch(r"\+251[79]\d{8}", compact_phone):
        raise HTTPException(
            status_code=400,
            detail="Enter a valid Ethiopian mobile number (+251 9XX XXX XXX).",
        )

    raw_pin = payload.pin.strip()
    if not re.fullmatch(r"\d{4}", raw_pin):
        raise HTTPException(status_code=400, detail="PIN must be exactly 4 digits.")

    with ORDER_TX_LOCK:
        db = store.get_all()
        participants = db.setdefault("participants", [])
        existing = next((p for p in participants if p.get("compactPhone") == compact_phone), None)
        if existing:
            return JSONResponse(
                status_code=409,
                content={
                    "code": "ALREADY_REGISTERED",
                    "detail": "This phone number is already registered. Please switch to Login.",
                },
            )

        now_iso = datetime.now().isoformat(timespec="seconds")
        participant: dict[str, Any] = {
            "id": f"USR-{secrets.token_hex(4).upper()}",
            "phoneNumber": clean_phone,
            "compactPhone": compact_phone,
            "maskedPhone": mask_phone_number(clean_phone),
            "participantName": full_name,
            "location": location,
            "country": country,
            "pinHash": _hash_pin(raw_pin),
            "verified": True,
            "registeredAt": now_iso,
            "updatedAt": now_iso,
        }
        participants.insert(0, participant)
        append_operator_notification(
            db,
            notif_type="CUSTOMER_REGISTERED",
            title="New Customer Registered",
            message=f"{full_name} ({mask_phone_number(clean_phone)}) created a buyer account.",
            participant_name=full_name,
            phone_number=clean_phone,
            masked_phone=mask_phone_number(clean_phone),
            operator_email="",
        )
        store.save_all(db)

        token = _sign_customer_session(
            participant["id"],
            participant["compactPhone"],
            int(participant.get("sessionVersion", 0)),
        )
        body = {
            "ok": True,
            "authenticated": True,
            "customer": _sanitize_participant(participant),
            **_build_customer_tickets_payload(db, participant["compactPhone"]),
        }
        resp = JSONResponse(status_code=201, content=body)
        _set_customer_session_cookie(resp, token)
        return resp


@app.post("/api/customer/login")
def login_customer_account(request: Request, payload: CustomerLoginPayload):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")

    clean_phone = normalize_ethio_phone(payload.phoneNumber)
    compact_phone = re.sub(r"\s+", "", clean_phone)
    if not re.fullmatch(r"\+251[79]\d{8}", compact_phone):
        raise HTTPException(
            status_code=400,
            detail="Enter a valid Ethiopian mobile number (+251 9XX XXX XXX).",
        )

    raw_pin = payload.pin.strip()
    if not re.fullmatch(r"\d{4}", raw_pin):
        raise HTTPException(status_code=400, detail="PIN must be exactly 4 digits.")

    with ORDER_TX_LOCK:
        db = store.get_all()
        existing = next(
            (p for p in db.get("participants", []) if p.get("compactPhone") == compact_phone),
            None,
        )
        if not existing:
            return JSONResponse(
                status_code=404,
                content={
                    "code": "NOT_REGISTERED",
                    "detail": "No account found for this phone number. Please switch to Register.",
                },
            )

        if existing.get("disabledAt") or existing.get("disabled"):
            return JSONResponse(
                status_code=403,
                content={
                    "code": "ACCOUNT_DISABLED",
                    "detail": "This customer account is disabled. Contact an administrator for assistance.",
                },
            )

        if not existing.get("pinHash"):
            return JSONResponse(
                status_code=401,
                content={
                    "code": "PIN_NOT_SET",
                    "requiresPin": True,
                    "detail": "This account needs a PIN reset before login. Contact an administrator.",
                },
            )
        if not _verify_pin(raw_pin, str(existing["pinHash"])):
            return JSONResponse(
                status_code=401,
                content={
                    "code": "INVALID_PIN",
                    "requiresPin": True,
                    "detail": "Invalid 4-digit PIN for this account.",
                },
            )

        existing["updatedAt"] = datetime.now().isoformat(timespec="seconds")
        store.save_all(db)

        token = _sign_customer_session(
            existing["id"],
            existing["compactPhone"],
            int(existing.get("sessionVersion", 0)),
        )
        body = {
            "ok": True,
            "authenticated": True,
            "customer": _sanitize_participant(existing),
            **_build_customer_tickets_payload(db, existing["compactPhone"]),
        }
        resp = JSONResponse(status_code=200, content=body)
        _set_customer_session_cookie(resp, token)
        return resp


@app.post("/api/admin/customer/reset-pin")
def reset_customer_pin_by_admin(request: Request, payload: AdminCustomerPinResetPayload):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")

    if not payload.identityVerified:
        raise HTTPException(
            status_code=400,
            detail="Confirm that the customer's identity was verified outside the app.",
        )

    clean_phone = normalize_ethio_phone(payload.phoneNumber)
    compact_phone = re.sub(r"\s+", "", clean_phone)
    if not re.fullmatch(r"\+251[79]\d{8}", compact_phone):
        raise HTTPException(
            status_code=400,
            detail="Enter a valid Ethiopian mobile number (+251 9XX XXX XXX).",
        )
    new_pin = payload.newPin.strip()
    if not re.fullmatch(r"\d{4}", new_pin):
        raise HTTPException(status_code=400, detail="PIN must be exactly 4 digits.")

    with ORDER_TX_LOCK:
        db = store.get_all()
        staff = _current_staff_user(request, db)
        if not staff or not staff["is_admin"]:
            raise HTTPException(status_code=403, detail="Admin access required.")

        participant = next(
            (p for p in db.get("participants", []) if p.get("compactPhone") == compact_phone),
            None,
        )
        if not participant:
            raise HTTPException(status_code=404, detail="No customer account found for that phone number.")

        participant["pinHash"] = _hash_pin(new_pin)
        participant["sessionVersion"] = int(participant.get("sessionVersion", 0)) + 1
        participant["updatedAt"] = datetime.now().isoformat(timespec="seconds")
        append_operator_audit_log(
            db,
            action="CUSTOMER_PIN_RESET",
            actor_email=staff["email"],
            actor_role="admin",
            summary=f"Reset customer PIN for {mask_phone_number(clean_phone)} after external identity verification.",
        )
        store.save_all(db)
        return {
            "ok": True,
            "maskedPhone": mask_phone_number(clean_phone),
            "detail": "PIN reset successfully. Existing customer sessions were revoked.",
        }


@app.post("/api/admin/customer/deactivate")
def deactivate_customer_account(request: Request, payload: AdminCustomerDisablePayload):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")

    clean_phone = normalize_ethio_phone(payload.phoneNumber)
    compact_phone = re.sub(r"\s+", "", clean_phone)
    if not re.fullmatch(r"\+251[79]\d{8}", compact_phone):
        raise HTTPException(status_code=400, detail="Enter a valid Ethiopian mobile number.")

    with ORDER_TX_LOCK:
        db = store.get_all()
        staff = _current_staff_user(request, db)
        if not staff or not staff["is_admin"]:
            raise HTTPException(status_code=403, detail="Admin access required.")

        participant = next(
            (p for p in db.get("participants", []) if p.get("compactPhone") == compact_phone),
            None,
        )
        if not participant:
            raise HTTPException(status_code=404, detail="Customer account not found.")
        if participant.get("disabledAt") or participant.get("disabled"):
            return {
                "ok": True,
                "alreadyDisabled": True,
                "maskedPhone": participant.get("maskedPhone") or mask_phone_number(clean_phone),
                "detail": "Customer account is already disabled.",
            }

        now = datetime.now(timezone.utc).isoformat()
        participant["disabledAt"] = now
        participant["sessionVersion"] = int(participant.get("sessionVersion", 0)) + 1
        participant["updatedAt"] = now
        append_operator_audit_log(
            db,
            action="CUSTOMER_ACCOUNT_DISABLED",
            actor_email=staff["email"],
            actor_role="admin",
            summary=f"Disabled customer account for {mask_phone_number(clean_phone)}; ticket orders and payment history were preserved.",
        )
        store.save_all(db)
        return {
            "ok": True,
            "alreadyDisabled": False,
            "maskedPhone": participant.get("maskedPhone") or mask_phone_number(clean_phone),
            "detail": "Customer account disabled. Existing ticket orders and payment history were preserved.",
        }


@app.post("/api/customer/logout")
def logout_customer_account(request: Request):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")
    resp = JSONResponse(content={"ok": True, "authenticated": False})
    _clear_customer_session_cookie(resp)
    return resp


def _customer_push_context(request: Request) -> tuple[dict[str, Any], dict[str, Any]]:
    db = store.get_all()
    session = _verify_customer_session_cookie(request, db)
    if not session:
        raise HTTPException(status_code=401, detail="Please sign in to manage push notifications.")
    participant = next(
        (
            item
            for item in db.get("participants", [])
            if str(item.get("id") or "") == str(session.get("sub") or "")
            or str(item.get("compactPhone") or "") == str(session.get("phone") or "")
        ),
        None,
    )
    if not participant or participant.get("disabledAt") or participant.get("disabled"):
        raise HTTPException(status_code=401, detail="Please sign in to manage push notifications.")
    return db, participant


def _enforce_customer_push_rate_limit(participant_id: str) -> None:
    now = time.time()
    cutoff = now - 600
    with _CUSTOMER_PUSH_RATE_LOCK:
        recent = [item for item in _CUSTOMER_PUSH_REQUESTS.get(participant_id, []) if item > cutoff]
        if len(recent) >= 20:
            _CUSTOMER_PUSH_REQUESTS[participant_id] = recent
            raise HTTPException(
                status_code=429,
                detail="Too many push-notification requests. Please try again later.",
            )
        recent.append(now)
        _CUSTOMER_PUSH_REQUESTS[participant_id] = recent


def _validate_push_subscription_payload(payload: CustomerPushSubscriptionPayload) -> None:
    try:
        parsed = urllib.parse.urlsplit(payload.endpoint)
        host = (parsed.hostname or "").lower()
        port = parsed.port
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="Push endpoint is invalid.") from exc
    allowed_host = (
        host == "fcm.googleapis.com"
        or host.endswith(".push.services.mozilla.com")
        or host.endswith(".push.apple.com")
        or host.endswith(".notify.windows.com")
    )
    if (
        parsed.scheme != "https"
        or not allowed_host
        or port not in (None, 443)
        or parsed.username
        or parsed.password
        or not parsed.path
    ):
        raise HTTPException(status_code=422, detail="Push endpoint is not a supported HTTPS push service.")
    if not {"p256dh", "auth"}.issubset(payload.keys):
        raise HTTPException(status_code=422, detail="Push subscription keys are incomplete.")
    for key_name, expected_length in (("p256dh", 65), ("auth", 16)):
        encoded = payload.keys.get(key_name, "")
        if len(encoded) > 120 or not re.fullmatch(r"[A-Za-z0-9_-]+", encoded):
            raise HTTPException(status_code=422, detail="Push subscription keys are invalid.")
        try:
            decoded = base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4))
        except (ValueError, base64.binascii.Error) as exc:
            raise HTTPException(status_code=422, detail="Push subscription keys are invalid.") from exc
        if len(decoded) != expected_length:
            raise HTTPException(status_code=422, detail="Push subscription keys are invalid.")


@app.get("/api/customer/push/public-key")
def get_customer_push_public_key(request: Request):
    _, participant = _customer_push_context(request)
    _enforce_customer_push_rate_limit(str(participant.get("id") or ""))
    settings = _read_vapid_settings()
    _, diagnostic = _load_web_push_vapid(settings)
    return {
        "enabled": diagnostic is None,
        "publicKey": settings["VAPID_PUBLIC_KEY"] if diagnostic is None else "",
        "detail": "" if diagnostic is None else diagnostic["message"],
    }


@app.post("/api/customer/push/subscribe")
def subscribe_customer_push(
    payload: CustomerPushSubscriptionPayload,
    request: Request,
):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")
    _, diagnostic = _load_web_push_vapid()
    if diagnostic:
        raise HTTPException(status_code=503, detail=diagnostic["message"])
    _validate_push_subscription_payload(payload)
    _, participant = _customer_push_context(request)
    participant_id = str(participant.get("id") or "")
    _enforce_customer_push_rate_limit(participant_id)

    with ORDER_TX_LOCK:
        db = store.get_all()
        subscriptions = db.setdefault("push_subscriptions", [])
        matching = next(
            (
                item
                for item in subscriptions
                if str(item.get("participantId") or "") == participant_id
                and str(item.get("endpoint") or "") == payload.endpoint
            ),
            None,
        )
        if matching:
            matching["keys"] = dict(payload.keys)
            matching["userAgent"] = payload.userAgent.strip()
            matching["updatedAt"] = datetime.now(timezone.utc).isoformat()
            subscription_id = str(matching["id"])
        else:
            count = sum(
                1
                for item in subscriptions
                if str(item.get("participantId") or "") == participant_id
            )
            if count >= 5:
                raise HTTPException(
                    status_code=409,
                    detail="A maximum of 5 devices can receive push notifications.",
                )
            subscription_id = f"PUSH-{uuid.uuid4().hex[:16].upper()}"
            subscriptions.append(
                {
                    "id": subscription_id,
                    "participantId": participant_id,
                    "endpoint": payload.endpoint,
                    "keys": dict(payload.keys),
                    "userAgent": payload.userAgent.strip(),
                    "createdAt": datetime.now(timezone.utc).isoformat(),
                }
            )
        store.save_all(db)
    return {"ok": True, "subscriptionId": subscription_id}


@app.post("/api/customer/push/unsubscribe")
def unsubscribe_customer_push(
    payload: CustomerPushUnsubscribePayload,
    request: Request,
):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")
    _, participant = _customer_push_context(request)
    participant_id = str(participant.get("id") or "")
    _enforce_customer_push_rate_limit(participant_id)
    with ORDER_TX_LOCK:
        db = store.get_all()
        subscriptions = db.get("push_subscriptions", [])
        remaining = [
            item
            for item in subscriptions
            if not (
                str(item.get("participantId") or "") == participant_id
                and str(item.get("endpoint") or "") == payload.endpoint
            )
        ]
        removed = len(remaining) != len(subscriptions)
        if removed:
            db["push_subscriptions"] = remaining
            store.save_all(db)
    return {"ok": True, "removed": removed}


@app.get("/api/customer/messages")
def get_customer_messages(request: Request):
    sess = _verify_customer_session_cookie(request)
    if not sess:
        return JSONResponse(
            status_code=401,
            content={"code": "AUTH_REQUIRED", "detail": "Please login or register to view your messages."},
        )
    db = store.get_all()
    participant = next(
        (
            p
            for p in db.get("participants", [])
            if p.get("compactPhone") == sess["phone"] or p.get("id") == sess["sub"]
        ),
        None,
    )
    if not participant:
        resp = JSONResponse(
            status_code=401,
            content={"code": "AUTH_REQUIRED", "detail": "Please login or register to view your messages."},
        )
        _clear_customer_session_cookie(resp)
        return resp
    messages = _customer_messages_for_phone(db, participant["compactPhone"])
    return {"messages": messages, "unreadCount": sum(1 for m in messages if not m.get("read"))}


@app.post("/api/customer/messages/read")
async def mark_customer_messages_read(request: Request):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")
    sess = _verify_customer_session_cookie(request)
    if not sess:
        return JSONResponse(
            status_code=401,
            content={"code": "AUTH_REQUIRED", "detail": "Please login or register first."},
        )
    try:
        body = await request.json()
    except Exception:
        body = {}
    if not isinstance(body, dict):
        body = {}
    message_id = str(body.get("messageId") or "").strip()
    mark_all = bool(body.get("markAll") or body.get("all"))

    with ORDER_TX_LOCK:
        db = store.get_all()
        participant = next(
            (
                p
                for p in db.get("participants", [])
                if p.get("compactPhone") == sess["phone"] or p.get("id") == sess["sub"]
            ),
            None,
        )
        if not participant:
            resp = JSONResponse(
                status_code=401,
                content={"code": "AUTH_REQUIRED", "detail": "Please login or register first."},
            )
            _clear_customer_session_cookie(resp)
            return resp
        changed = False
        for msg in db.get("customer_messages", []):
            if normalize_phone_key(msg.get("recipientPhone")) != participant["compactPhone"]:
                continue
            if mark_all or (message_id and msg.get("id") == message_id):
                if not msg.get("read"):
                    msg["read"] = True
                    changed = True
        for notification in db.get("customer_notifications", []):
            if normalize_phone_key(notification.get("recipientPhone")) != participant["compactPhone"]:
                continue
            if (
                notification.get("inAppStatus") != "DELIVERED"
                and notification.get("inboxStatus") != "DELIVERED"
            ):
                continue
            if mark_all or (message_id and notification.get("id") == message_id):
                if not notification.get("read"):
                    notification["read"] = True
                    notification["readAt"] = datetime.now(timezone.utc).isoformat()
                    changed = True
        if changed:
            store.save_all(db)
        messages = _customer_messages_for_phone(db, participant["compactPhone"])
        return {
            "ok": True,
            "messages": messages,
            "unreadCount": sum(1 for m in messages if not m.get("read")),
        }


@app.get("/api/admin/notifications")
def list_admin_notifications(request: Request):
    db = store.get_all()
    _require_admin(_current_staff_user(request, db))
    campaigns = sorted(
        db.get("admin_notifications", []),
        key=lambda item: str(item.get("createdAt") or ""),
        reverse=True,
    )
    serialized = [
        _notification_campaign_for_admin(db, campaign)
        for campaign in campaigns
    ]
    return {
        "notifications": serialized,
        "summary": _notification_campaign_summary(campaigns, serialized),
        "deliveryNote": "SMS delivery counts reflect gateway acceptance; carrier delivery receipts are not connected.",
    }


@app.post("/api/admin/operators/assign-unassigned")
def assign_unassigned_operator_records(request: Request):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")

    with ORDER_TX_LOCK:
        db = store.get_all()
        _require_admin(_current_staff_user(request, db))
        operator = next(
            (
                item for item in db.get("operators", [])
                if _normalize_operator_email(item.get("email"))
                == "operator@yonicarekub.com"
            ),
            None,
        )
        if not operator:
            raise HTTPException(status_code=404, detail="Target operator was not found.")
        counts = _assign_unassigned_records_to_operator(db, operator)
        if any(counts.values()):
            store.save_all(db)
    return {
        "ok": True,
        "operatorEmail": _normalize_operator_email(operator.get("email")),
        "assigned": counts,
    }


@app.post("/api/admin/notifications")
def create_admin_notification(
    payload: AdminNotificationCreatePayload,
    request: Request,
    background_tasks: BackgroundTasks,
):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")

    with ORDER_TX_LOCK:
        db = store.get_all()
        staff = _require_admin(_current_staff_user(request, db))
        notification_id, result = _create_notification_campaign(
            db,
            staff,
            payload,
            _build_notification_members(db),
            "All active registered members",
            "ADMIN_NOTIFICATION_CREATED",
        )

    if payload.sendMode == "NOW":
        background_tasks.add_task(_dispatch_admin_notification_campaign, notification_id)
    return JSONResponse(status_code=201, content={"ok": True, "notification": result})


@app.delete("/api/admin/notifications/{notification_id}")
def cancel_scheduled_admin_notification(notification_id: str, request: Request):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")
    with ORDER_TX_LOCK:
        db = store.get_all()
        staff = _require_admin(_current_staff_user(request, db))
        campaign = next(
            (item for item in db.get("admin_notifications", []) if item.get("id") == notification_id),
            None,
        )
        if not campaign:
            raise HTTPException(status_code=404, detail="Notification campaign not found.")
        if campaign.get("status") != "SCHEDULED":
            raise HTTPException(status_code=409, detail="Only a scheduled notification can be cancelled before dispatch.")
        campaign["status"] = "CANCELLED"
        campaign["cancelledAt"] = datetime.now(timezone.utc).isoformat()
        append_operator_audit_log(
            db,
            action="ADMIN_NOTIFICATION_CANCELLED",
            actor_email=staff["email"],
            actor_role="admin" if staff["is_admin"] else "operator",
            summary=f"Cancelled scheduled notification {notification_id} before dispatch.",
        )
        store.save_all(db)
        return {"ok": True, "notification": _notification_campaign_for_admin(db, campaign)}


@app.get("/api/operator/notifications")
def get_operator_notifications(request: Request):
    db = store.get_all()
    if cleanup_expired_pending_orders(db):
        store.save_all(db)
    staff = _current_staff_user(request, db)
    if not staff:
        raise HTTPException(status_code=401, detail="Unauthorized.")
    filtered = _filter_operator_notifications(db, staff)
    return {
        "notifications": filtered[:100],
        "unreadCount": sum(1 for n in filtered if not n.get("read")),
    }


@app.get("/api/operator/members")
def list_operator_members(request: Request):
    db = store.get_all()
    if cleanup_expired_pending_orders(db):
        store.save_all(db)
    staff = _require_operator(_current_staff_user(request, db))
    return {
        "rounds": _mask_operator_member_phones(
            build_members_by_lottery(
                db,
                lottery_ids=_operator_lottery_ids(db, staff),
                show_full_phone=True,
            )
        )
    }


@app.get("/api/operator/lotteries")
def list_operator_lotteries(request: Request):
    db = store.get_all()
    staff = _require_operator(_current_staff_user(request, db))
    owned_ids = _operator_lottery_ids(db, staff)
    return {
        "lotteries": [
            {
                "id": str(lottery.get("id") or ""),
                "name": str(lottery.get("name") or ""),
                "status": str(lottery.get("status") or ""),
                "ticketsSold": int(lottery.get("ticketsSold", 0) or 0),
                "totalTickets": int(lottery.get("totalTickets", 0) or 0),
                "requireFullSoldBeforeDraw": bool(lottery.get("requireFullSoldBeforeDraw", False)),
            }
            for lottery in db.get("lotteries", [])
            if str(lottery.get("id") or "") in owned_ids
            and lottery.get("status") == "active"
        ]
    }


@app.get("/api/operator/orders")
def list_operator_orders(request: Request):
    db = store.get_all()
    if cleanup_expired_pending_orders(db):
        store.save_all(db)
    staff = _require_operator(_current_staff_user(request, db))
    owned_ids = _operator_lottery_ids(db, staff)
    return {
        "orders": [
            {
                **order,
                "totalPaidEtb": calculate_order_ticket_revenue_etb(
                    order,
                    next(
                        (
                            item
                            for item in db.get("lotteries", [])
                            if str(item.get("id") or "") == str(order.get("lotteryId") or "")
                        ),
                        None,
                    ),
                ),
            }
            for order in db.get("orders", [])
            if str(order.get("lotteryId") or "") in owned_ids
        ]
    }


@app.get("/api/operator/broadcasts")
def list_operator_broadcasts(request: Request):
    db = store.get_all()
    staff = _require_operator(_current_staff_user(request, db))
    owned_ids = _operator_lottery_ids(db, staff)
    notification_members = _build_notification_members(
        db,
        lottery_ids=owned_ids,
    )
    campaigns = sorted(
        [
            campaign
            for campaign in db.get("admin_notifications", [])
            if _operator_owns_record(
                db,
                staff,
                campaign.get("createdBy"),
                campaign.get("createdByUid"),
            )
        ],
        key=lambda item: str(item.get("createdAt") or ""),
        reverse=True,
    )
    serialized = [
        _notification_campaign_for_admin(db, campaign)
        for campaign in campaigns[:100]
    ]
    return {
        "broadcasts": serialized,
        "notifications": serialized,
        "summary": _notification_campaign_summary(campaigns[:100], serialized),
        "pushCoverage": _push_member_coverage(db, notification_members),
        "pushConfigured": _web_push_is_configured(),
    }


@app.post("/api/operator/broadcasts")
def create_operator_broadcast(
    payload: OperatorBroadcastCreatePayload,
    request: Request,
    background_tasks: BackgroundTasks,
):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")
    _, diagnostic = _load_web_push_vapid()
    if payload.channel in ("Push (free)", "In-App + Push") and diagnostic:
        raise HTTPException(status_code=503, detail=diagnostic["message"])

    with ORDER_TX_LOCK:
        db = store.get_all()
        staff = _require_operator(_current_staff_user(request, db))
        owned_ids = _operator_lottery_ids(db, staff)
        notification_id, notification = _create_notification_campaign(
            db,
            staff,
            payload,
            _build_notification_members(db, lottery_ids=owned_ids),
            "Members with tickets in your lotteries",
            "OPERATOR_BROADCAST_CREATED",
            lottery_ids=owned_ids,
            inbox_fallback=True,
        )

    if payload.sendMode == "NOW":
        background_tasks.add_task(_dispatch_admin_notification_campaign, notification_id)
    return JSONResponse(
        status_code=201,
        content={"ok": True, "notification": notification},
    )


@app.delete("/api/operator/broadcasts/{notification_id}")
def cancel_operator_broadcast(notification_id: str, request: Request):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")
    with ORDER_TX_LOCK:
        db = store.get_all()
        staff = _require_operator(_current_staff_user(request, db))
        campaign = next(
            (
                item
                for item in db.get("admin_notifications", [])
                if item.get("id") == notification_id
            ),
            None,
        )
        if not campaign:
            raise HTTPException(status_code=404, detail="Notification campaign not found.")
        is_owner = _operator_owns_record(
            db,
            staff,
            campaign.get("createdBy"),
            campaign.get("createdByUid"),
        )
        if not is_owner:
            raise HTTPException(status_code=403, detail="Forbidden for this broadcast.")
        if campaign.get("status") != "SCHEDULED":
            raise HTTPException(status_code=409, detail="Only a scheduled notification can be cancelled before dispatch.")
        campaign["status"] = "CANCELLED"
        campaign["cancelledAt"] = datetime.now(timezone.utc).isoformat()
        append_operator_audit_log(
            db,
            action="OPERATOR_BROADCAST_CANCELLED",
            actor_email=staff["email"],
            actor_role="operator",
            summary=f"Cancelled scheduled notification {notification_id} before dispatch.",
        )
        store.save_all(db)
        return {"ok": True, "notification": _notification_campaign_for_admin(db, campaign)}


class OperatorInquiryReplyPayload(BaseModel):
    reply: str = Field(..., min_length=1, max_length=2000)


@app.get("/api/operator/inquiries")
def list_operator_inquiries(request: Request):
    db = store.get_all()
    staff = _current_staff_user(request, db)
    if not staff or not (staff["is_admin"] or staff["is_company"]):
        raise HTTPException(status_code=403, detail="Operator access required.")
    return {"inquiries": db.get("inquiries", [])}


@app.post("/api/operator/inquiries/{inquiry_id}/reply")
def reply_to_operator_inquiry(
    inquiry_id: str,
    request: Request,
    payload: OperatorInquiryReplyPayload,
):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")
    db = store.get_all()
    staff = _current_staff_user(request, db)
    if not staff or not (staff["is_admin"] or staff["is_company"]):
        raise HTTPException(status_code=403, detail="Operator access required.")
    inquiry = next(
        (item for item in db.get("inquiries", []) if item.get("id") == inquiry_id),
        None,
    )
    if not inquiry:
        raise HTTPException(status_code=404, detail="Inquiry not found.")
    inquiry["operatorReply"] = payload.reply.strip()
    inquiry["repliedAt"] = datetime.now(timezone.utc).isoformat()
    inquiry["repliedBy"] = staff["email"]
    inquiry["status"] = "reviewed"
    append_operator_audit_log(
        db,
        action="INQUIRY_REPLIED",
        actor_email=staff["email"],
        actor_role="admin" if staff["is_admin"] else "operator",
        summary=f"Replied to customer inquiry {inquiry_id}.",
    )
    store.save_all(db)
    return {"inquiry": inquiry}


@app.post("/api/operator/notifications/read")
async def mark_operator_notifications_read(request: Request):
    try:
        body = await request.json()
    except Exception:
        body = {}
    if not isinstance(body, dict):
        body = {}
    notification_id = str(body.get("notificationId") or "").strip()
    mark_all = bool(body.get("markAll"))

    with ORDER_TX_LOCK:
        db = store.get_all()
        staff = _current_staff_user(request, db)
        if not staff:
            raise HTTPException(status_code=401, detail="Unauthorized.")
        email = str(staff.get("email") or "").strip().lower()
        changed = False
        for n in db.get("operator_notifications", []):
            op_email = str(n.get("operatorEmail") or "").strip().lower()
            allowed = (
                staff.get("is_admin")
                or n.get("type") == "CUSTOMER_REGISTERED"
                or not op_email
                or op_email == email
            )
            if not allowed:
                continue
            if mark_all or (notification_id and n.get("id") == notification_id):
                if not n.get("read"):
                    n["read"] = True
                    changed = True
        if changed:
            store.save_all(db)
        filtered = _filter_operator_notifications(db, staff)
        return {
            "ok": True,
            "notifications": filtered[:100],
            "unreadCount": sum(1 for n in filtered if not n.get("read")),
        }


@app.post("/api/register-phone")
def register_phone_direct(payload: PhoneRegisterPayload):
    clean_phone = normalize_ethio_phone(payload.phoneNumber)
    compact_phone = re.sub(r"\s+", "", clean_phone)
    country = payload.country.strip()
    if not 2 <= len(country) <= 80:
        raise HTTPException(status_code=400, detail="Enter a valid Country / Region.")
    if not re.fullmatch(r"\+251[79]\d{8}", compact_phone):
        raise HTTPException(
            status_code=400,
            detail="Enter a valid Ethiopian mobile number (+251 9XX XXX XXX).",
        )

    with ORDER_TX_LOCK:
        db = store.get_all()
        participant = _upsert_registered_participant(
            db,
            clean_phone=clean_phone,
            compact_phone=compact_phone,
            participant_name=payload.participantName or "",
            country=country,
        )
        store.save_all(db)

    return {
        "ok": True,
        "registered": True,
        "verified": True,
        "phoneNumber": clean_phone,
        "maskedPhone": participant["maskedPhone"],
        "participantName": participant.get("participantName", ""),
        "registrationToken": _issue_registration_token(compact_phone),
    }


@app.get("/api/lotteries/{lottery_id}/availability")
def get_lottery_availability(lottery_id: str, response: Response):
    response.headers["Cache-Control"] = "private, no-store"
    db = store.get_all()
    if cleanup_expired_pending_orders(db):
        store.save_all(db)
    lottery = next((l for l in db["lotteries"] if l["id"] == lottery_id), None)
    if (
        not lottery
        or lottery.get("status", "active") != "active"
        or not _is_customer_visible_lottery(lottery)
    ):
        raise HTTPException(status_code=404, detail="Lottery not found.")
    cap = min(int(lottery.get("totalTickets", MAX_PARTICIPANTS_PER_LOTTERY)), MAX_PARTICIPANTS_PER_LOTTERY)
    grid_total = min(cap, TICKET_GRID_MAX)
    sold = int(lottery.get("ticketsSold", 0))
    pending_nums = get_pending_ticket_numbers(db, lottery_id)
    return {
        "lotteryId": lottery_id,
        "totalTickets": cap,
        "gridTotal": grid_total,
        "ticketsSold": sold,
        "pendingCount": len(pending_nums),
        "remaining": max(0, cap - sold),
        "requireFullSoldBeforeDraw": bool(lottery.get("requireFullSoldBeforeDraw", False)),
        "permitNumber": lottery.get("permitNumber", ""),
        "inspectionLocation": lottery.get("inspectionLocation") or lottery.get("location", ""),
        "takenCombinations": sorted(get_taken_combinations(db, lottery_id)),
        "pendingCombinations": sorted(get_pending_combinations(db, lottery_id)),
        "takenTicketNumbers": sorted(get_taken_ticket_numbers(db, lottery_id)),
        "pendingTicketNumbers": sorted(pending_nums),
    }


@app.get("/api/live-draw/showcase")
def get_live_draw_showcase():
    _require_automated_draw_enabled()
    db = store.get_all()
    return _customer_public_location_record(_build_live_draw_showcase(db))


@app.post("/api/draws/verify")
def verify_draw_combination(payload: DrawVerifyPayload):
    _require_automated_draw_enabled()
    db = store.get_all()
    try:
        return verify_combination_against_pool(db, payload.lotteryId, payload.combination)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/draws/lock")
def lock_draw_pool(request: Request, payload: DrawPoolLockPayload):
    _require_automated_draw_enabled()
    with ORDER_TX_LOCK:
        db = store.get_all()
        expired_cleaned = cleanup_expired_pending_orders(db)
        if expired_cleaned:
            store.save_all(db)
        staff = _current_staff_user(request, db)
        if not staff:
            raise HTTPException(status_code=401, detail="Unauthorized.")
        lottery = next((l for l in db["lotteries"] if l["id"] == payload.lotteryId), None)
        if not lottery:
            raise HTTPException(status_code=404, detail="Lottery not found.")
        if not staff["is_admin"] and lottery["id"] not in _operator_lottery_ids(db, staff):
            raise HTTPException(status_code=403, detail="Forbidden.")
        if lottery.get("status") == "drawn":
            raise HTTPException(status_code=409, detail="Draw already completed for this lottery.")
        if _manual_draw_for_lottery(db, str(lottery.get("id") or "")):
            raise HTTPException(status_code=409, detail="This lottery already has a manual winner.")

        pending_count = sum(
            1 for order in db.get("orders", [])
            if order.get("lotteryId") == lottery["id"] and is_pending_order(order)
        )
        if pending_count:
            raise HTTPException(
                status_code=409,
                detail=f"Cannot lock ticket pool: {pending_count} unreviewed Pending order(s) remain. Approve or reject them first.",
            )
        cap = min(max(1, int(lottery.get("totalTickets", MAX_PARTICIPANTS_PER_LOTTERY))), MAX_PARTICIPANTS_PER_LOTTERY)
        sold = int(lottery.get("ticketsSold", 0) or 0)
        if bool(lottery.get("requireFullSoldBeforeDraw", False)) and sold < cap:
            raise HTTPException(
                status_code=409,
                detail=f"Draw locked: {sold:,} / {cap:,} tickets sold. All {cap:,} tickets must be sold first.",
            )

        existing_lock = db.setdefault("draw_locks", {}).get(lottery["id"])
        if existing_lock and existing_lock.get("status") == "locked":
            return {
                "lockId": existing_lock["lockId"],
                "lotteryId": lottery["id"],
                "vehicle": lottery["name"],
                "lockedAt": existing_lock["lockedAt"],
                "lockedParticipantCount": len(existing_lock.get("entries", [])),
                "participants": [
                    {
                        "ticketId": item["ticketId"],
                        "combination": item["combination"],
                        "ticketNumber": item.get("ticketNumber", ""),
                        "participantName": item["participantName"],
                        "maskedPhone": item["maskedPhone"],
                        "country": item.get("country", ""),
                    }
                    for item in existing_lock.get("entries", [])
                ],
            }

        entries = get_eligible_registered_tickets(db, lottery["id"])
        if not entries:
            raise HTTPException(status_code=400, detail="No eligible confirmed paid tickets remain for this draw.")
        locked_at = datetime.now(timezone.utc).isoformat()
        lock_record = {
            "lockId": secrets.token_urlsafe(24),
            "lotteryId": lottery["id"],
            "lockedAt": locked_at,
            "actorEmail": staff["email"],
            "status": "locked",
            "entries": entries,
            "usedTicketIds": [],
        }
        db["draw_locks"][lottery["id"]] = lock_record
        append_operator_audit_log(
            db,
            action="DRAW_POOL_LOCKED",
            actor_email=staff["email"],
            actor_role="admin" if staff["is_admin"] else "operator",
            lottery_id=lottery["id"],
            summary=f"Locked {len(entries):,} confirmed paid tickets for {lottery['name']}.",
            details=f"lockedAt={locked_at}",
        )
        store.save_all(db)
        return {
            "lockId": lock_record["lockId"],
            "lotteryId": lottery["id"],
            "vehicle": lottery["name"],
            "lockedAt": locked_at,
            "lockedParticipantCount": len(entries),
            "participants": [
                {
                    "ticketId": item["ticketId"],
                    "combination": item["combination"],
                    "ticketNumber": item.get("ticketNumber", ""),
                    "participantName": item["participantName"],
                    "maskedPhone": item["maskedPhone"],
                    "country": item.get("country", ""),
                }
                for item in entries
            ],
        }


@app.get("/api/telebirr/config")
def get_telebirr_config():
    return {
        "sandboxMode": _is_telebirr_sandbox_effective(),
        "merchantName": "Yoni Car Ekub PLC",
        "gatewayMode": "SANDBOX" if _is_telebirr_sandbox_effective() else "LIVE",
        "receivingAccounts": _get_receiving_accounts(),
    }


@app.get("/api/receipts/{filename}")
def get_uploaded_receipt(filename: str):
    clean_name = (filename or "").strip()
    if not RECEIPT_FILENAME_RE.fullmatch(clean_name) or ".." in clean_name or "/" in clean_name or "\\" in clean_name:
        raise HTTPException(status_code=400, detail="Invalid receipt filename.")
    resolved = (RECEIPTS_DIR / clean_name).resolve()
    if resolved.parent != RECEIPTS_DIR:
        raise HTTPException(status_code=400, detail="Invalid receipt path.")
    if not resolved.is_file():
        raise HTTPException(status_code=404, detail="Receipt file not found.")
    data = resolved.read_bytes()
    detected = _inspect_receipt_magic_bytes(data)
    if not detected:
        raise HTTPException(status_code=415, detail="Unsupported receipt image format.")
    _, mime_type = detected
    return Response(
        content=data,
        media_type=mime_type,
        headers={
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, max-age=3600",
        },
    )


@app.post("/api/orders")
async def create_ticket_order(
    request: Request,
    ethio_car_lottery_lang: str | None = Cookie(default=None),
):
    if not _verify_origin_host_if_present(request):
        raise HTTPException(status_code=403, detail="Invalid request origin.")

    sess = _verify_customer_session_cookie(request)
    if not sess:
        return JSONResponse(
            status_code=401,
            content={
                "code": "AUTH_REQUIRED",
                "detail": "Please login or register to select and buy tickets.",
            },
        )
    db_auth = store.get_all()
    auth_participant = next(
        (
            p
            for p in db_auth.get("participants", [])
            if p.get("compactPhone") == sess["phone"] or p.get("id") == sess["sub"]
        ),
        None,
    )
    if not auth_participant:
        resp = JSONResponse(
            status_code=401,
            content={
                "code": "AUTH_REQUIRED",
                "detail": "Please login or register to select and buy tickets.",
            },
        )
        _clear_customer_session_cookie(resp)
        return resp

    lang = _resolve_lang(request, ethio_car_lottery_lang)
    content_type = (request.headers.get("content-type") or "").lower()

    validated_receipt: tuple[bytes, str, str, str, int] | None = None
    if "multipart/form-data" in content_type:
        form = await request.form()
        lottery_id = str(form.get("lotteryId") or "").strip()
        participant_name = str(form.get("participantName") or auth_participant.get("participantName") or "").strip()
        raw_phone = str(form.get("phoneNumber") or auth_participant.get("phoneNumber") or "").strip()
        raw_tickets = _parse_string_array_field(form.get("ticketNumbers"))
        sender_account = str(form.get("senderAccountNumber") or "").strip()[:80]
        raw_channel = str(form.get("paymentChannel") or "Telebirr").strip()
        payment_channel = "CBE" if raw_channel == "CBE" else "Telebirr"
        raw_tx_ref = (
            form.get("transaction_reference")
            or form.get("reference_id")
            or form.get("tx_ref")
            or form.get("transactionRef")
            or form.get("telebirrRef")
            or ""
        )
        normalized_tx_ref = normalize_transaction_ref(raw_tx_ref)
        agent_code = re.sub(r"[^A-Za-z0-9_\-]", "", str(form.get("agentCode") or "").strip())[:64]
        uploaded = form.get("paymentReceipt")
        if uploaded is not None and hasattr(uploaded, "read"):
            raw_bytes = await uploaded.read()
            if len(raw_bytes) > 0:
                if len(raw_bytes) > MAX_RECEIPT_SIZE_BYTES:
                    raise HTTPException(
                        status_code=400,
                        detail="Payment receipt image must be 10MB or smaller.",
                    )
                detected = _inspect_receipt_magic_bytes(raw_bytes)
                if not detected:
                    raise HTTPException(
                        status_code=400,
                        detail="Invalid proof of payment file. Only PNG or JPG/JPEG images up to 10MB are accepted.",
                    )
                ext, mime_type = detected
                orig_name = _sanitize_original_filename(getattr(uploaded, "filename", "receipt" + ext))
                validated_receipt = (raw_bytes, ext, mime_type, orig_name, len(raw_bytes))
    else:
        try:
            body = await request.json()
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Invalid order JSON payload.") from exc
        if not isinstance(body, dict):
            raise HTTPException(status_code=400, detail="Invalid order payload.")
        lottery_id = str(body.get("lotteryId") or "").strip()
        participant_name = str(body.get("participantName") or auth_participant.get("participantName") or "").strip()
        raw_phone = str(body.get("phoneNumber") or auth_participant.get("phoneNumber") or "").strip()
        raw_tickets = _parse_string_array_field(body.get("ticketNumbers"))
        sender_account = str(body.get("senderAccountNumber") or "").strip()[:80]
        raw_channel = str(body.get("paymentChannel") or "Telebirr").strip()
        payment_channel = "CBE" if raw_channel == "CBE" else "Telebirr"
        raw_tx_ref = (
            body.get("transaction_reference")
            or body.get("reference_id")
            or body.get("tx_ref")
            or body.get("transactionRef")
            or body.get("telebirrRef")
            or ""
        )
        normalized_tx_ref = normalize_transaction_ref(raw_tx_ref)
        agent_code = re.sub(r"[^A-Za-z0-9_\-]", "", str(body.get("agentCode") or "").strip())[:64]

    if normalized_tx_ref and not re.fullmatch(r"[A-Z0-9_\-./]{3,64}", normalized_tx_ref):
        raise HTTPException(
            status_code=400,
            detail="Invalid Transaction Reference / ID.",
        )

    with ORDER_TX_LOCK:
        db = store.get_all()
        if cleanup_expired_pending_orders(db):
            store.save_all(db)

        if normalized_tx_ref and is_duplicate_active_transaction_ref(db, normalized_tx_ref):
            return JSONResponse(
                status_code=409,
                content={
                    "code": "DUPLICATE_TRANSACTION_REF",
                    "detail": f'Transaction Reference "{normalized_tx_ref}" has already been submitted for an active Pending or confirmed Sold order.',
                },
            )

        lottery = next((l for l in db["lotteries"] if l["id"] == lottery_id), None)
        if (
            not lottery
            or lottery.get("status", "active") != "active"
            or not _is_customer_visible_lottery(lottery)
        ):
            raise HTTPException(status_code=404, detail="Active lottery not found.")

        clean_participant_name = participant_name.strip()
        if len(clean_participant_name) < 2:
            raise HTTPException(
                status_code=400,
                detail="Participant full name is required (at least 2 characters).",
            )

        clean_phone = normalize_ethio_phone(raw_phone)
        compact_phone = re.sub(r"\s+", "", clean_phone)
        if not re.fullmatch(r"\+251[79]\d{8}", compact_phone):
            raise HTTPException(
                status_code=400,
                detail="Enter a valid Ethiopian mobile number (+251 9XX XXX XXX).",
            )
        if compact_phone != auth_participant["compactPhone"]:
            raise HTTPException(
                status_code=403,
                detail="Submitted phone number must match your signed-in account.",
            )

        _upsert_registered_participant(
            db,
            clean_phone=clean_phone,
            compact_phone=compact_phone,
            participant_name=clean_participant_name,
        )

        qty = len(raw_tickets)
        if qty < 1:
            raise HTTPException(status_code=400, detail="Select at least 1 ticket number.")

        cap = min(int(lottery.get("totalTickets", MAX_PARTICIPANTS_PER_LOTTERY)), MAX_PARTICIPANTS_PER_LOTTERY)
        grid_total = min(cap, TICKET_GRID_MAX)
        canonical_tickets: list[str] = []
        resolved_index_numbers: list[str] = []
        seen_in_order: set[str] = set()
        sold_ticket_nums = compute_grid_sold_ticket_numbers(db, lottery)
        pending_ticket_nums = get_pending_ticket_numbers(db, lottery["id"])

        for raw_entry in raw_tickets:
            ticket_num = parse_ticket_number_001_to_2000(raw_entry)
            if not ticket_num or int(ticket_num) > grid_total:
                raise HTTPException(
                    status_code=400,
                    detail=f"Select valid ticket numbers between {format_ticket_number(1, grid_total)} and {format_ticket_number(grid_total, grid_total)}.",
                )
            if ticket_num in seen_in_order:
                raise HTTPException(
                    status_code=400,
                    detail=f"Duplicate ticket number in your order: #{ticket_num}.",
                )
            if ticket_num in sold_ticket_nums:
                raise HTTPException(
                    status_code=400,
                    detail=f"Ticket #{ticket_num} is already sold. Please select another.",
                )
            if ticket_num in pending_ticket_nums:
                raise HTTPException(
                    status_code=400,
                    detail=f"Ticket #{ticket_num} is currently pending payment. Please select another.",
                )
            seen_in_order.add(ticket_num)
            canonical_tickets.append(ticket_num)
            resolved_index_numbers.append(ticket_num)

        remaining = max(0, cap - int(lottery.get("ticketsSold", 0)))
        if qty > remaining:
            raise HTTPException(
                status_code=400,
                detail=f"Participant cap ({cap:,}) exceeded. Only {remaining} participant slot(s) remaining.",
            )

        receipt_fields: dict[str, Any] = {}
        if validated_receipt is not None:
            raw_bytes, ext, mime_type, orig_name, size_bytes = validated_receipt
            receipt_sha256 = hashlib.sha256(raw_bytes).hexdigest()
            duplicate_order_ids = [
                o["id"]
                for o in db.get("orders", [])
                if o.get("receiptSha256") and o.get("receiptSha256") == receipt_sha256
            ]
            RECEIPTS_DIR.mkdir(parents=True, exist_ok=True)
            stored_filename = f"receipt-{uuid.uuid4()}{ext}"
            dest_path = (RECEIPTS_DIR / stored_filename).resolve()
            if dest_path.parent != RECEIPTS_DIR:
                raise HTTPException(status_code=500, detail="Failed to store payment receipt safely.")
            dest_path.write_bytes(raw_bytes)
            receipt_fields = {
                "receiptUrl": f"/api/receipts/{stored_filename}",
                "receiptFilename": orig_name,
                "receiptMimeType": mime_type,
                "receiptSizeBytes": size_bytes,
                "receiptSha256": receipt_sha256,
                "duplicateReceiptImage": len(duplicate_order_ids) > 0,
            }
            if duplicate_order_ids:
                receipt_fields["duplicateReceiptOrderIds"] = duplicate_order_ids[:10]

        service_fee = qty * SERVICE_FEE_PER_TICKET_ETB
        total_paid = qty * int(lottery["ticketPriceEtb"])

        order_num = random.randint(10000, 99999)
        order_id = f"ORD-{order_num}"
        prepay_id = f"TB-PREPAY-{order_num}-{random.randint(1000, 9999)}"
        ticket_ids = [f"TKT-{order_num}-{idx + 1}" for idx in range(qty)]
        purchased_at = datetime.now().strftime("%b %d, %Y · %H:%M")
        now_ms = int(time.time() * 1000)

        record: dict[str, Any] = {
            "id": order_id,
            "lotteryId": lottery["id"],
            "operatorEmail": _normalize_operator_email(lottery.get("operatorEmail")),
            "operatorUid": str(lottery.get("operatorUid") or "").strip(),
            "participantName": clean_participant_name,
            "carName": lottery["name"],
            "drawDateDisplay": lottery["drawDateDisplay"],
            "ticketNumbers": canonical_tickets,
            "ticketIds": ticket_ids,
            "ticketPriceEtb": lottery["ticketPriceEtb"],
            "serviceFeeEtb": service_fee,
            "totalPaidEtb": total_paid,
            "phoneNumber": clean_phone,
            "maskedPhone": mask_phone_number(clean_phone),
            "prepayId": prepay_id,
            "telebirrRef": normalized_tx_ref,
            "transactionRef": normalized_tx_ref,
            "paymentChannel": payment_channel,
            "purchasedAtMs": now_ms,
            "checkoutUrl": _build_telebirr_checkout_url(order_id, prepay_id, lang),
            "sandboxMode": _is_telebirr_sandbox_effective(),
            "purchasedAt": purchased_at,
            "paymentStatus": "PENDING",
            "status": "PENDING",
        }
        if agent_code:
            record["agentCode"] = agent_code
        if len(resolved_index_numbers) == qty:
            record["ticketIndexNumbers"] = resolved_index_numbers
        if sender_account:
            record["senderAccountNumber"] = sender_account
        record.update(receipt_fields)

        # Note: ticketsSold is NOT incremented until payment is confirmed.
        db["orders"].insert(0, record)
        append_operator_notification(
            db,
            notif_type="RECEIPT_SUBMITTED",
            title="New Ticket Receipt Submitted",
            message=(
                f"{clean_participant_name} submitted {payment_channel} Ref {normalized_tx_ref} for "
                + ", ".join(f"#{t}" for t in canonical_tickets)
                + f" ({total_paid:,} ETB)."
            ),
            participant_name=clean_participant_name,
            phone_number=clean_phone,
            masked_phone=mask_phone_number(clean_phone),
            lottery_id=lottery["id"],
            car_name=lottery["name"],
            order_id=order_id,
            ticket_numbers=canonical_tickets,
            total_paid_etb=total_paid,
            transaction_ref=normalized_tx_ref,
            payment_channel=payment_channel,
            operator_email=_normalize_operator_email(lottery.get("operatorEmail")),
            operator_uid=str(lottery.get("operatorUid") or "").strip(),
        )
        store.save_all(db)
        return JSONResponse(
            status_code=201,
            content=_customer_public_order(record, db),
        )


@app.post("/api/orders/{order_id}/approve")
def approve_ticket_order(order_id: str, request: Request):
    with ORDER_TX_LOCK:
        db = store.get_all()
        expired_cleaned = cleanup_expired_pending_orders(db)
        if expired_cleaned:
            store.save_all(db)
        staff = _current_staff_user(request, db)
        if not staff:
            if expired_cleaned:
                store.save_all(db)
            raise HTTPException(status_code=401, detail="Unauthorized.")
        if staff["is_admin"]:
            raise HTTPException(status_code=403, detail="Operator access required.")

        order = next((o for o in db.get("orders", []) if o.get("id") == order_id), None)
        if not order:
            if expired_cleaned:
                store.save_all(db)
            raise HTTPException(status_code=404, detail="Order not found.")
        if is_offline_hold_order(order):
            if expired_cleaned:
                store.save_all(db)
            raise HTTPException(status_code=409, detail="Offline holds must be marked paid from the Held tickets list.")

        if not staff["is_admin"] and str(order.get("lotteryId") or "") not in _operator_lottery_ids(db, staff):
            if expired_cleaned:
                store.save_all(db)
            raise HTTPException(status_code=403, detail="Forbidden for this order.")

        lottery = next((l for l in db["lotteries"] if l["id"] == order["lotteryId"]), None)
        if not lottery:
            raise HTTPException(status_code=404, detail="Lottery not found for order.")

        if str(order.get("status") or "").upper() == "CANCELLED":
            raise HTTPException(status_code=409, detail="Cancelled orders cannot be approved.")

        if is_paid_order(order):
            return {
                "ok": True,
                "idempotent": True,
                "alreadyPaid": True,
                "order": {
                    **order,
                    "totalPaidEtb": calculate_order_ticket_revenue_etb(order, lottery),
                },
                "smsReceipt": None,
            }

        if str(order.get("status", "")).upper() == "FAILED":
            if expired_cleaned:
                store.save_all(db)
            raise HTTPException(
                status_code=409,
                detail=order.get("rejectionReason") or "Rejected or expired orders cannot be approved.",
            )

        qty = len(order.get("ticketNumbers") or [])
        cap = min(int(lottery.get("totalTickets", MAX_PARTICIPANTS_PER_LOTTERY)), MAX_PARTICIPANTS_PER_LOTTERY)
        sold = int(lottery.get("ticketsSold", 0))
        if sold + qty > cap:
            raise HTTPException(
                status_code=409,
                detail=f"Participant cap ({cap:,}) reached before approval.",
            )

        taken_combos = get_taken_combinations(db, lottery["id"])
        taken_nums = get_taken_ticket_numbers(db, lottery["id"])
        for item in order.get("ticketNumbers") or []:
            ticket_num = parse_ticket_number_001_to_2000(item)
            if (ticket_num in taken_nums) if ticket_num else (item in taken_combos):
                raise HTTPException(
                    status_code=409,
                    detail=f"Ticket {display_combination(item)} was claimed by another paid order.",
                )

        if not order.get("telebirrRef") or str(order.get("telebirrRef")).startswith("TB-PEND-"):
            order["telebirrRef"] = f"TB-APR-{order['id'].removeprefix('ORD-')}"
        if not order.get("transactionRef"):
            order["transactionRef"] = order["telebirrRef"]
        order["paymentStatus"] = "PAID"
        order["status"] = "PAID"
        order["paidAt"] = datetime.now().strftime("%b %d, %Y · %H:%M")
        order["approvedAt"] = datetime.now(timezone.utc).isoformat()

        lottery["ticketsSold"] = min(cap, sold + qty)

        # Automatic SMS notifications are NOT sent on manual receipt approval.
        resolve_operator_notifications_for_order(db, order["id"])
        approved_labels = ", ".join(
            f"#{parse_ticket_number_001_to_2000(t)}"
            if parse_ticket_number_001_to_2000(t)
            else display_combination(t)
            for t in (order.get("ticketNumbers") or [])
        )
        append_customer_message(
            db,
            msg_type="ORDER_APPROVED",
            recipient_phone=str(order.get("phoneNumber") or ""),
            participant_name=str(order.get("participantName") or "Buyer"),
            lottery_id=str(order.get("lotteryId") or ""),
            car_name=str(order.get("carName") or ""),
            order_id=str(order.get("id") or ""),
            ticket_numbers=list(order.get("ticketNumbers") or []),
            total_paid_etb=calculate_order_ticket_revenue_etb(order, lottery),
            title=f"Payment Approved · {order.get('carName', '')}",
            body=(
                f"Your payment ({order.get('paymentChannel', 'Telebirr')} · "
                f"{order.get('transactionRef') or order.get('telebirrRef')}) for "
                f"{calculate_order_ticket_revenue_etb(order, lottery):,} ETB was approved. "
                f"Your ticket(s) {approved_labels} are now confirmed in the Ticket Order List."
            ),
        )
        append_operator_audit_log(
            db,
            action="ORDER_APPROVED",
            actor_email=staff["email"],
            actor_role="admin" if staff["is_admin"] else "operator",
            lottery_id=lottery["id"],
            order_id=order["id"],
            summary=(
                f"Approved {order['id']} ({order.get('paymentChannel', 'Telebirr')} · "
                f"{order.get('transactionRef') or order.get('telebirrRef')}) for "
                f"{order.get('participantName', '')} — {calculate_order_ticket_revenue_etb(order, lottery):,} ETB."
            ),
            details="Tickets: " + ", ".join(display_combination(c) for c in (order.get("ticketNumbers") or [])),
        )

        store.save_all(db)
        return {
            "ok": True,
            "idempotent": False,
            "alreadyPaid": False,
            "order": {
                **order,
                "totalPaidEtb": calculate_order_ticket_revenue_etb(order, lottery),
            },
            "smsReceipt": None,
            "ticketsSold": lottery["ticketsSold"],
        }


@app.post("/api/orders/{order_id}/reject")
async def reject_ticket_order(order_id: str, request: Request):
    rejection_reason = "Payment not received or incomplete — please pay the full ticket amount and resubmit."
    try:
        raw_body = await request.body()
        if raw_body:
            parsed = json.loads(raw_body.decode("utf-8"))
            if isinstance(parsed, dict) and str(parsed.get("rejectionReason") or "").strip():
                rejection_reason = str(parsed.get("rejectionReason")).strip()[:500]
    except Exception:
        pass

    with ORDER_TX_LOCK:
        db = store.get_all()
        if cleanup_expired_pending_orders(db):
            store.save_all(db)
        staff = _current_staff_user(request, db)
        if not staff:
            raise HTTPException(status_code=401, detail="Unauthorized.")
        if staff["is_admin"]:
            raise HTTPException(status_code=403, detail="Operator access required.")

        order = next((o for o in db.get("orders", []) if o.get("id") == order_id), None)
        if not order:
            raise HTTPException(status_code=404, detail="Order not found.")
        if is_offline_hold_order(order):
            raise HTTPException(status_code=409, detail="Offline holds must be released from the Held tickets list.")

        if not staff["is_admin"] and str(order.get("lotteryId") or "") not in _operator_lottery_ids(db, staff):
            raise HTTPException(status_code=403, detail="Forbidden for this order.")

        lottery = next(
            (item for item in db.get("lotteries", []) if item.get("id") == order.get("lotteryId")),
            None,
        )
        if str(order.get("status") or "").upper() == "CANCELLED":
            raise HTTPException(status_code=409, detail="Cancelled orders cannot be declined.")

        if is_paid_order(order):
            raise HTTPException(status_code=409, detail="Confirmed/paid orders cannot be rejected.")

        order["paymentStatus"] = "FAILED"
        order["status"] = "FAILED"
        order["rejectionReason"] = rejection_reason

        # Automatic SMS notifications are NOT sent on manual receipt decline.
        resolve_operator_notifications_for_order(db, order["id"])
        declined_labels = ", ".join(
            f"#{parse_ticket_number_001_to_2000(t)}"
            if parse_ticket_number_001_to_2000(t)
            else display_combination(t)
            for t in (order.get("ticketNumbers") or [])
        )
        append_customer_message(
            db,
            msg_type="ORDER_DECLINED",
            recipient_phone=str(order.get("phoneNumber") or ""),
            participant_name=str(order.get("participantName") or "Buyer"),
            lottery_id=str(order.get("lotteryId") or ""),
            car_name=str(order.get("carName") or ""),
            order_id=str(order.get("id") or ""),
            ticket_numbers=list(order.get("ticketNumbers") or []),
            total_paid_etb=calculate_order_ticket_revenue_etb(order, lottery),
            title=f"Order Declined · {order.get('carName', '')}",
            reason=rejection_reason,
            body=(
                f"Your order {order.get('id', '')} for {declined_labels} was declined and "
                f"not added to the Ticket Order List. Reason: {rejection_reason}"
            ),
        )
        append_operator_audit_log(
            db,
            action="ORDER_REJECTED",
            actor_email=staff["email"],
            actor_role="admin" if staff["is_admin"] else "operator",
            lottery_id=order.get("lotteryId"),
            order_id=order.get("id"),
            summary=f"Declined {order.get('id')} ({order.get('participantName', '')}) — Reason: {rejection_reason}",
            details="Released tickets: " + ", ".join(display_combination(c) for c in (order.get("ticketNumbers") or [])),
        )
        store.save_all(db)
        return {
            "ok": True,
            "order": {
                **order,
                "totalPaidEtb": calculate_order_ticket_revenue_etb(order, lottery),
            },
        }


@app.post("/api/admin/orders/{order_id}/cancel")
def cancel_ticket_order(order_id: str, request: Request, payload: AdminOrderCancelPayload):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")

    with ORDER_TX_LOCK:
        db = store.get_all()
        staff = _current_staff_user(request, db)
        if not staff or not staff["is_admin"]:
            raise HTTPException(status_code=403, detail="Admin access required.")
        reason = payload.reason.strip()

        order = next((o for o in db.get("orders", []) if o.get("id") == order_id), None)
        if not order:
            raise HTTPException(status_code=404, detail="Order not found.")
        if str(order.get("status") or "").upper() == "CANCELLED":
            return {"ok": True, "idempotent": True, "order": order}

        was_hold = is_offline_hold_order(order)
        was_paid = is_paid_order(order)
        if not was_paid and not is_pending_order(order):
            raise HTTPException(
                status_code=409,
                detail="Only pending or confirmed ticket orders can be cancelled.",
            )

        lottery = next(
            (item for item in db.get("lotteries", []) if item.get("id") == order.get("lotteryId")),
            None,
        )
        order_ticket_ids = {str(ticket_id) for ticket_id in order.get("ticketIds", []) if ticket_id}
        winning_ticket_ids = {
            str(record.get("winningTicketId") or "")
            for record in [*db.get("winners", []), *db.get("prizes", [])]
            if record.get("winningTicketId")
        }
        if (
            str(order.get("status") or "").lower() == "winner"
            or bool(order_ticket_ids & winning_ticket_ids)
            or bool(lottery and lottery.get("status") == "drawn")
        ):
            raise HTTPException(status_code=409, detail="Orders from completed draws cannot be cancelled.")

        previous_status = str(order.get("status") or "")
        quantity = len(order.get("ticketNumbers") or [])
        if was_paid and lottery:
            lottery["ticketsSold"] = max(0, int(lottery.get("ticketsSold", 0) or 0) - quantity)

        now = datetime.now(timezone.utc).isoformat()
        order["cancelledFromStatus"] = previous_status
        order["cancelledAt"] = now
        order["cancellationReason"] = (
            "Cancelled by administrator; tickets released. This action does not process a refund."
        )
        order["cancellationReason"] = reason
        order["status"] = "CANCELLED"
        order["paymentStatus"] = "PAID" if was_paid else "CANCELLED"
        if was_hold:
            order["holdStatus"] = "FORCE_RELEASED"
            order["holdReleasedAtIso"] = now
            order["holdReleaseReason"] = reason

        resolve_operator_notifications_for_order(db, order["id"])
        append_operator_audit_log(
            db,
            action="OFFLINE_HOLD_FORCE_RELEASED" if was_hold else "ORDER_CANCELLED",
            actor_email=staff["email"],
            actor_role="admin",
            lottery_id=order.get("lotteryId"),
            order_id=order.get("id"),
            summary=(
                f"Force-released offline hold {order['id']} and released {quantity} ticket(s). Reason: {reason}"
                if was_hold
                else (
                f"Cancelled order {order['id']} and released {quantity} ticket(s); "
                f"payment history retained and no refund processed. Reason: {reason}"
                )
            ),
            details=(
                "Released tickets: "
                + ", ".join(display_combination(ticket) for ticket in (order.get("ticketNumbers") or []))
                + f" · Reason: {reason}"
            ),
        )
        store.save_all(db)
        return {
            "ok": True,
            "idempotent": False,
            "order": order,
            "ticketsSold": lottery.get("ticketsSold") if lottery else None,
            "paymentRefunded": False,
        }


@app.post("/api/operator/offline-bookings")
def create_offline_cash_booking(request: Request, payload: OfflineCashBookingPayload):
    with ORDER_TX_LOCK:
        db = store.get_all()
        if cleanup_expired_pending_orders(db):
            store.save_all(db)
        staff = _current_staff_user(request, db)
        staff = _require_operator(staff)

        lottery = next((l for l in db["lotteries"] if l["id"] == payload.lotteryId), None)
        if not lottery or lottery.get("status", "active") != "active":
            raise HTTPException(status_code=404, detail="Active lottery not found.")

        if not staff["is_admin"] and lottery["id"] not in _operator_lottery_ids(db, staff):
            raise HTTPException(status_code=403, detail="Forbidden for this lottery.")

        clean_name = payload.participantName.strip()[:120]
        if len(clean_name) < 2:
            raise HTTPException(status_code=400, detail="Buyer full name is required (at least 2 characters).")
        clean_country = payload.country.strip()
        if not 2 <= len(clean_country) <= 80:
            raise HTTPException(status_code=400, detail="Enter a valid Country / Region.")

        raw_phone_digits = re.sub(r"\D", "", payload.phoneNumber or "")
        if raw_phone_digits.startswith("251") and len(raw_phone_digits) == 12:
            local_digits = raw_phone_digits[3:]
        elif raw_phone_digits.startswith("0") and len(raw_phone_digits) == 10:
            local_digits = raw_phone_digits[1:]
        elif len(raw_phone_digits) == 9:
            local_digits = raw_phone_digits
        else:
            local_digits = ""
        if len(local_digits) != 9 or local_digits[0] not in {"7", "9"}:
            raise HTTPException(status_code=400, detail="Enter a valid Ethiopian mobile number (+251 9XX XXX XXX).")
        clean_phone = "+251 " + local_digits[:3] + " " + local_digits[3:6] + " " + local_digits[6:]
        compact_phone = "+251" + local_digits

        raw_cash_ref = normalize_transaction_ref(payload.transactionRef or payload.cashReceiptRef or "")
        if raw_cash_ref and is_duplicate_active_transaction_ref(db, raw_cash_ref):
            raise HTTPException(
                status_code=409,
                detail=f'Reference "{raw_cash_ref}" is already used by another active or confirmed order.',
            )

        agent_code = re.sub(r"[^A-Za-z0-9_\-]", "", (payload.agentCode or "").strip())[:64]

        cap = min(int(lottery.get("totalTickets", MAX_PARTICIPANTS_PER_LOTTERY)), MAX_PARTICIPANTS_PER_LOTTERY)
        grid_total = min(cap, TICKET_GRID_MAX)
        sold_nums = compute_grid_sold_ticket_numbers(db, lottery)
        pending_nums = get_pending_ticket_numbers(db, lottery["id"])

        canonical_tickets: list[str] = []
        seen: set[str] = set()
        for raw_entry in payload.ticketNumbers:
            t_num = parse_ticket_number_001_to_2000(raw_entry)
            if not t_num or int(t_num) > grid_total:
                raise HTTPException(
                    status_code=400,
                    detail=f"Select valid ticket numbers between {format_ticket_number(1, grid_total)} and {format_ticket_number(grid_total, grid_total)}.",
                )
            if t_num in seen:
                raise HTTPException(status_code=400, detail=f"Duplicate ticket number: #{t_num}.")
            if t_num in sold_nums:
                raise HTTPException(status_code=400, detail=f"Ticket #{t_num} is already sold.")
            if t_num in pending_nums:
                raise HTTPException(status_code=400, detail=f"Ticket #{t_num} is currently pending payment.")
            seen.add(t_num)
            canonical_tickets.append(t_num)

        qty = len(canonical_tickets)
        sold_now = int(lottery.get("ticketsSold", 0) or 0)
        if sold_now + qty > cap:
            raise HTTPException(status_code=409, detail=f"Participant cap ({cap:,}) exceeded.")

        _upsert_registered_participant(
            db,
            clean_phone=clean_phone,
            compact_phone=compact_phone,
            participant_name=clean_name,
            country=clean_country,
        )

        service_fee = qty * SERVICE_FEE_PER_TICKET_ETB
        total_paid = qty * int(lottery["ticketPriceEtb"])
        order_num = random.randint(10000, 99999)
        order_id = f"ORD-CASH-{order_num}"
        cash_ref = raw_cash_ref or f"CASH-{order_num}"
        ticket_ids = [f"TKT-{order_num}-{idx + 1}" for idx in range(qty)]
        now_display = datetime.now().strftime("%b %d, %Y · %H:%M")
        now_iso = datetime.now(timezone.utc).isoformat()

        record: dict[str, Any] = {
            "id": order_id,
            "lotteryId": lottery["id"],
            "operatorEmail": _normalize_operator_email(staff["email"]),
            "operatorUid": _operator_uid_for_staff(db, staff),
            "participantName": clean_name,
            "country": clean_country,
            "carName": lottery["name"],
            "drawDateDisplay": lottery["drawDateDisplay"],
            "ticketNumbers": canonical_tickets,
            "ticketIds": ticket_ids,
            "ticketIndexNumbers": canonical_tickets,
            "ticketPriceEtb": lottery["ticketPriceEtb"],
            "serviceFeeEtb": service_fee,
            "totalPaidEtb": total_paid,
            "phoneNumber": clean_phone,
            "maskedPhone": mask_phone_number(clean_phone),
            "prepayId": cash_ref,
            "telebirrRef": cash_ref,
            "transactionRef": cash_ref,
            "paymentChannel": "Cash / In-Person",
            "purchasedAtMs": int(time.time() * 1000),
            "checkoutUrl": f"/telebirr/checkout/{order_id}",
            "sandboxMode": False,
            "purchasedAt": now_display,
            "paidAt": now_display,
            "approvedAt": now_iso,
            "paymentStatus": "PAID",
            "status": "PAID",
        }
        if agent_code:
            record["agentCode"] = agent_code

        lottery["ticketsSold"] = min(cap, sold_now + qty)
        db["orders"].insert(0, record)

        append_operator_audit_log(
            db,
            action="OFFLINE_CASH_BOOKING",
            actor_email=staff["email"],
            actor_role="admin" if staff["is_admin"] else "operator",
            lottery_id=lottery["id"],
            order_id=record["id"],
            summary=(
                f"Booked offline Cash / In-Person order {record['id']} for {clean_name} "
                f"({qty} ticket(s) · {total_paid:,} ETB)."
            ),
            details=(
                "Tickets: "
                + ", ".join(display_combination(c) for c in canonical_tickets)
                + (f" · Agent: {agent_code}" if agent_code else "")
            ),
        )
        store.save_all(db)
        return JSONResponse(status_code=201, content={"ok": True, "order": record, "ticketsSold": lottery["ticketsSold"]})


def _offline_hold_error(
    language: str,
    key: str,
    status_code: int = 400,
    **values: Any,
) -> HTTPException:
    lang = language if language in ("en", "am", "om") else "en"
    message = str(TRANSLATIONS[lang]["portal"].get(key) or TRANSLATIONS["en"]["portal"][key])
    try:
        message = message.format(**values)
    except (KeyError, ValueError):
        pass
    return HTTPException(status_code=status_code, detail=message)


def _offline_hold_expiry(
    lottery: dict[str, Any],
    language: str,
    duration_hours: int | None,
    custom_expiry_iso: str | None,
) -> datetime:
    now = datetime.now(timezone.utc)
    raw_draw_date = str(lottery.get("drawDateIso") or "").strip()
    try:
        draw_date = datetime.fromisoformat(raw_draw_date.replace("Z", "+00:00"))
    except ValueError:
        raise _offline_hold_error(language, "holdExpiryError")
    if draw_date.tzinfo is None:
        draw_date = draw_date.replace(tzinfo=timezone(timedelta(hours=3), "EAT"))
    draw_date = draw_date.astimezone(timezone.utc)

    if custom_expiry_iso:
        try:
            expiry = datetime.fromisoformat(custom_expiry_iso.strip().replace("Z", "+00:00"))
        except ValueError:
            raise _offline_hold_error(language, "holdExpiryError")
        if expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone(timedelta(hours=3), "EAT"))
        expiry = expiry.astimezone(timezone.utc)
    else:
        if duration_hours not in (6, 24, 48, 72):
            raise _offline_hold_error(language, "holdExpiryError")
        expiry = now + timedelta(hours=duration_hours)

    if expiry <= now or expiry > now + timedelta(hours=OFFLINE_HOLD_MAX_HOURS) or expiry > draw_date:
        raise _offline_hold_error(language, "holdExpiryError")
    return expiry


def _operator_hold_view(
    order: dict[str, Any],
    lottery: dict[str, Any] | None,
) -> dict[str, Any]:
    return {
        "id": str(order.get("id") or ""),
        "lotteryId": str(order.get("lotteryId") or ""),
        "lotteryName": str(order.get("carName") or (lottery or {}).get("name") or ""),
        "ticketNumbers": list(order.get("ticketNumbers") or []),
        "participantName": str(order.get("participantName") or ""),
        "maskedPhone": str(order.get("maskedPhone") or mask_phone_number(str(order.get("phoneNumber") or ""))),
        "country": str(order.get("country") or ""),
        "createdAtIso": str(order.get("createdAtIso") or ""),
        "holdExpiresAtIso": str(order.get("holdExpiresAtIso") or ""),
        "note": str(order.get("holdNote") or ""),
        "ticketPriceEtb": int(order.get("ticketPriceEtb") or (lottery or {}).get("ticketPriceEtb") or 0),
        "holdStatus": str(order.get("holdStatus") or "ACTIVE"),
    }


def _normalize_hold_ticket_selection(
    order: dict[str, Any],
    submitted_numbers: list[str],
    language: str,
) -> list[str]:
    held_numbers = [
        parse_ticket_number_001_to_2000(number) or ""
        for number in (order.get("ticketNumbers") or [])
    ]
    selected: list[str] = []
    seen: set[str] = set()
    for raw in submitted_numbers:
        ticket_number = parse_ticket_number_001_to_2000(raw)
        if not ticket_number or ticket_number not in held_numbers or ticket_number in seen:
            raise _offline_hold_error(language, "holdSelectionError")
        seen.add(ticket_number)
        selected.append(ticket_number)
    if not selected:
        raise _offline_hold_error(language, "holdSelectionError")
    return selected


def _retain_unselected_hold_tickets(
    order: dict[str, Any],
    selected_numbers: set[str],
) -> list[str]:
    old_numbers = list(order.get("ticketNumbers") or [])
    old_indices = list(order.get("ticketIndexNumbers") or [])
    old_ids = list(order.get("ticketIds") or [])
    keep_indexes = [
        index
        for index, raw_number in enumerate(old_numbers)
        if (parse_ticket_number_001_to_2000(raw_number) or str(raw_number)) not in selected_numbers
    ]
    remaining = [old_numbers[index] for index in keep_indexes]
    order["ticketNumbers"] = remaining
    order["ticketIndexNumbers"] = [
        old_indices[index] if index < len(old_indices) else old_numbers[index]
        for index in keep_indexes
    ]
    order["ticketIds"] = [
        old_ids[index] for index in keep_indexes if index < len(old_ids)
    ]
    return remaining


def _require_operator_hold(
    db: dict[str, Any],
    staff: dict[str, Any],
    order_id: str,
    language: str,
) -> tuple[dict[str, Any], dict[str, Any]]:
    order = next((item for item in db.get("orders", []) if str(item.get("id") or "") == order_id), None)
    if not order or not is_offline_hold_order(order):
        raise _offline_hold_error(language, "holdNotActiveError", 404)
    lottery_id = str(order.get("lotteryId") or "")
    if (
        lottery_id not in _operator_lottery_ids(db, staff)
        or not _operator_owns_record(
            db,
            staff,
            order.get("operatorEmail"),
            order.get("operatorUid"),
        )
    ):
        raise _offline_hold_error(language, "holdForbiddenError", 403)
    lottery = next(
        (item for item in db.get("lotteries", []) if str(item.get("id") or "") == lottery_id),
        None,
    )
    if not lottery:
        raise _offline_hold_error(language, "holdNotActiveError", 404)
    if not is_pending_order(order):
        raise _offline_hold_error(language, "holdNotActiveError", 409)
    return order, lottery


@app.post("/api/operator/offline-holds")
def create_operator_offline_hold(request: Request, payload: OfflineHoldCreatePayload):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")
    with ORDER_TX_LOCK:
        db = store.get_all()
        expired_cleaned = cleanup_expired_pending_orders(db)
        if expired_cleaned:
            store.save_all(db)
        staff = _require_operator(_current_staff_user(request, db))
        lottery = _require_operator_lottery(db, staff, payload.lotteryId)
        if lottery.get("status", "active") != "active":
            raise _offline_hold_error(payload.language, "holdLotteryUnavailableError", 404)

        participant_name = payload.participantName.strip()
        if len(participant_name) < 2:
            raise _offline_hold_error(payload.language, "holdNameError")
        phone_number = normalize_ethio_phone(payload.phoneNumber)
        phone_key = normalize_phone_key(phone_number)
        if not phone_key:
            raise _offline_hold_error(payload.language, "holdPhoneError")
        clean_phone = phone_number

        cap = min(int(lottery.get("totalTickets", MAX_PARTICIPANTS_PER_LOTTERY)), MAX_PARTICIPANTS_PER_LOTTERY)
        grid_total = min(cap, TICKET_GRID_MAX)
        sold_numbers = compute_grid_sold_ticket_numbers(db, lottery)
        pending_numbers = get_pending_ticket_numbers(db, lottery["id"])
        canonical_numbers: list[str] = []
        seen: set[str] = set()
        for raw_number in payload.ticketNumbers:
            ticket_number = parse_ticket_number_001_to_2000(raw_number)
            if not ticket_number or int(ticket_number) > grid_total:
                raise _offline_hold_error(payload.language, "holdSelectionError")
            if ticket_number in seen:
                raise _offline_hold_error(payload.language, "holdSelectionError")
            if ticket_number in sold_numbers or ticket_number in pending_numbers:
                raise _offline_hold_error(payload.language, "holdUnavailableError", 409, ticket=ticket_number)
            seen.add(ticket_number)
            canonical_numbers.append(ticket_number)

        quantity = len(canonical_numbers)
        if quantity > OFFLINE_HOLD_MAX_TICKETS:
            raise _offline_hold_error(
                payload.language,
                "holdMaxSelectionError",
                400,
                limit=OFFLINE_HOLD_MAX_TICKETS,
            )
        phone_holds = sum(
            1
            for order in db.get("orders", [])
            if str(order.get("lotteryId") or "") == lottery["id"]
            and is_offline_hold_order(order)
            and is_pending_order(order)
            and normalize_phone_key(str(order.get("phoneNumber") or "")) == phone_key
        )
        if phone_holds >= OFFLINE_HOLD_MAX_PER_PHONE_PER_LOTTERY:
            raise _offline_hold_error(
                payload.language,
                "holdPhoneLimitError",
                409,
                limit=OFFLINE_HOLD_MAX_PER_PHONE_PER_LOTTERY,
            )
        if count_active_offline_hold_tickets(db, lottery["id"]) + quantity > OFFLINE_HOLD_MAX_TICKETS_PER_LOTTERY:
            raise _offline_hold_error(
                payload.language,
                "holdLotteryLimitError",
                409,
                limit=OFFLINE_HOLD_MAX_TICKETS_PER_LOTTERY,
            )
        sold_now = int(lottery.get("ticketsSold", 0) or 0)
        if sold_now + quantity > cap:
            raise _offline_hold_error(payload.language, "holdLotteryLimitError", 409, limit=cap)

        expires_at = _offline_hold_expiry(
            lottery,
            payload.language,
            payload.holdDurationHours,
            payload.holdExpiresAtIso,
        )
        now = datetime.now(timezone.utc)
        order_id = f"ORD-HOLD-{secrets.token_hex(5).upper()}"
        record: dict[str, Any] = {
            "id": order_id,
            "lotteryId": lottery["id"],
            "operatorEmail": _normalize_operator_email(staff.get("email")),
            "operatorUid": _operator_uid_for_staff(db, staff),
            "participantName": participant_name,
            "country": payload.country.strip(),
            "carName": lottery["name"],
            "drawDateDisplay": lottery.get("drawDateDisplay", ""),
            "ticketNumbers": canonical_numbers,
            "ticketIndexNumbers": canonical_numbers.copy(),
            "ticketIds": [],
            "ticketPriceEtb": int(lottery["ticketPriceEtb"]),
            "serviceFeeEtb": 0,
            "totalPaidEtb": 0,
            "phoneNumber": clean_phone,
            "maskedPhone": mask_phone_number(clean_phone),
            "paymentChannel": "Cash / In-Person",
            "transactionRef": "",
            "telebirrRef": "",
            "purchasedAtMs": int(now.timestamp() * 1000),
            "purchasedAt": now.strftime("%b %d, %Y · %H:%M"),
            "createdAtIso": now.isoformat(),
            "offlineHold": True,
            "holdStatus": "ACTIVE",
            "holdExpiresAtMs": int(expires_at.timestamp() * 1000),
            "holdExpiresAtIso": expires_at.isoformat(),
            "expiresAtIso": expires_at.isoformat(),
            "holdNote": payload.note.strip(),
            "paymentStatus": "PENDING",
            "status": "PENDING",
        }
        db.setdefault("orders", []).insert(0, record)
        append_operator_audit_log(
            db,
            action="OFFLINE_HOLD_CREATED",
            actor_email=staff["email"],
            actor_role="operator",
            lottery_id=lottery["id"],
            order_id=order_id,
            summary=f"Placed offline hold {order_id} for {participant_name}.",
            details=(
                "Tickets: " + ", ".join(canonical_numbers)
                + f" · Expires: {expires_at.isoformat()} · Note: {payload.note.strip()}"
            ),
        )
        store.save_all(db)
        return JSONResponse(
            status_code=201,
            content={"ok": True, "hold": _operator_hold_view(record, lottery)},
        )


@app.get("/api/operator/offline-holds")
def list_operator_offline_holds(request: Request):
    db = store.get_all()
    if cleanup_expired_pending_orders(db):
        store.save_all(db)
    staff = _require_operator(_current_staff_user(request, db))
    owned_ids = _operator_lottery_ids(db, staff)
    lotteries = {
        str(lottery.get("id") or ""): lottery
        for lottery in db.get("lotteries", [])
    }
    holds = [
        _operator_hold_view(order, lotteries.get(str(order.get("lotteryId") or "")))
        for order in db.get("orders", [])
        if is_offline_hold_order(order)
        and is_pending_order(order)
        and str(order.get("lotteryId") or "") in owned_ids
        and _operator_owns_record(
            db,
            staff,
            order.get("operatorEmail"),
            order.get("operatorUid"),
        )
    ]
    holds.sort(key=lambda hold: str(hold.get("holdExpiresAtIso") or ""))
    return {"holds": holds}


@app.post("/api/operator/offline-holds/{order_id}/pay")
def pay_operator_offline_hold(
    order_id: str,
    request: Request,
    payload: OfflineHoldPaymentPayload,
):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")
    with ORDER_TX_LOCK:
        db = store.get_all()
        if cleanup_expired_pending_orders(db):
            store.save_all(db)
        staff = _require_operator(_current_staff_user(request, db))
        hold, lottery = _require_operator_hold(db, staff, order_id, payload.language)
        selected = _normalize_hold_ticket_selection(hold, payload.ticketNumbers, payload.language)
        selected_set = set(selected)
        taken = get_taken_ticket_numbers(db, str(lottery["id"]))
        if selected_set & taken:
            raise _offline_hold_error(payload.language, "holdSelectionError", 409)

        ticket_price = int(lottery.get("ticketPriceEtb") or 0)
        expected_amount = len(selected) * ticket_price
        amount_received = payload.amountReceivedEtb or expected_amount
        if amount_received != expected_amount:
            raise _offline_hold_error(
                payload.language,
                "holdAmountError",
                400,
                amount=f"{expected_amount:,}",
            )
        cash_ref = normalize_transaction_ref(payload.transactionRef)
        if cash_ref and is_duplicate_active_transaction_ref(db, cash_ref):
            raise _offline_hold_error(
                payload.language,
                "holdDuplicateRefError",
                409,
                reference=cash_ref,
            )
        if not cash_ref:
            cash_ref = f"CASH-{secrets.token_hex(5).upper()}"

        sold = int(lottery.get("ticketsSold", 0) or 0)
        cap = min(int(lottery.get("totalTickets", MAX_PARTICIPANTS_PER_LOTTERY)), MAX_PARTICIPANTS_PER_LOTTERY)
        if sold + len(selected) > cap:
            raise _offline_hold_error(payload.language, "holdSelectionError", 409)
        clean_phone = str(hold.get("phoneNumber") or "")
        _upsert_registered_participant(
            db,
            clean_phone=clean_phone,
            compact_phone=normalize_phone_key(clean_phone),
            participant_name=str(hold.get("participantName") or ""),
            country=str(hold.get("country") or ""),
        )
        now = datetime.now(timezone.utc)
        order_num = secrets.token_hex(4).upper()
        paid_order: dict[str, Any] = {
            "id": f"ORD-CASH-{order_num}",
            "lotteryId": lottery["id"],
            "operatorEmail": _normalize_operator_email(staff.get("email")),
            "operatorUid": _operator_uid_for_staff(db, staff),
            "participantName": hold.get("participantName", ""),
            "country": hold.get("country", ""),
            "carName": lottery["name"],
            "drawDateDisplay": lottery.get("drawDateDisplay", ""),
            "ticketNumbers": selected,
            "ticketIndexNumbers": selected.copy(),
            "ticketIds": [f"TKT-{order_num}-{index + 1}" for index in range(len(selected))],
            "ticketPriceEtb": ticket_price,
            "serviceFeeEtb": len(selected) * SERVICE_FEE_PER_TICKET_ETB,
            "totalPaidEtb": expected_amount,
            "amountReceivedEtb": amount_received,
            "phoneNumber": clean_phone,
            "maskedPhone": hold.get("maskedPhone") or mask_phone_number(clean_phone),
            "prepayId": cash_ref,
            "telebirrRef": cash_ref,
            "transactionRef": cash_ref,
            "paymentChannel": "Cash / In-Person",
            "purchasedAtMs": int(now.timestamp() * 1000),
            "purchasedAt": now.strftime("%b %d, %Y · %H:%M"),
            "paidAt": now.strftime("%b %d, %Y · %H:%M"),
            "approvedAt": now.isoformat(),
            "paymentStatus": "PAID",
            "status": "PAID",
        }
        remaining = _retain_unselected_hold_tickets(hold, selected_set)
        hold.setdefault("holdPaidOrderIds", []).append(paid_order["id"])
        hold["holdLastActionAtIso"] = now.isoformat()
        if remaining:
            hold["holdStatus"] = "PARTIALLY_PAID"
        else:
            hold["status"] = "CANCELLED"
            hold["paymentStatus"] = "CANCELLED"
            hold["holdStatus"] = "PAID"
            hold["holdReleasedAtIso"] = now.isoformat()
        lottery["ticketsSold"] = min(cap, sold + len(selected))
        db["orders"].insert(0, paid_order)
        append_operator_audit_log(
            db,
            action="OFFLINE_HOLD_PAID",
            actor_email=staff["email"],
            actor_role="operator",
            lottery_id=lottery["id"],
            order_id=hold["id"],
            summary=f"Marked {len(selected)} held ticket(s) as paid for {hold.get('participantName', '')}.",
            details=(
                "Tickets: " + ", ".join(selected)
                + f" · Paid order: {paid_order['id']} · Amount: {expected_amount:,} ETB · Ref: {cash_ref}"
            ),
        )
        store.save_all(db)
        return {
            "ok": True,
            "order": paid_order,
            "remainingHold": _operator_hold_view(hold, lottery) if remaining else None,
            "ticketsSold": lottery["ticketsSold"],
        }


@app.post("/api/operator/offline-holds/{order_id}/extend")
def extend_operator_offline_hold(
    order_id: str,
    request: Request,
    payload: OfflineHoldExtendPayload,
):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")
    with ORDER_TX_LOCK:
        db = store.get_all()
        if cleanup_expired_pending_orders(db):
            store.save_all(db)
        staff = _require_operator(_current_staff_user(request, db))
        hold, lottery = _require_operator_hold(db, staff, order_id, payload.language)
        expires_at = _offline_hold_expiry(
            lottery,
            payload.language,
            payload.holdDurationHours,
            payload.holdExpiresAtIso,
        )
        if int(expires_at.timestamp() * 1000) <= int(hold.get("holdExpiresAtMs") or 0):
            raise _offline_hold_error(payload.language, "holdExpiryError")
        old_expiry = str(hold.get("holdExpiresAtIso") or "")
        hold["holdExpiresAtMs"] = int(expires_at.timestamp() * 1000)
        hold["holdExpiresAtIso"] = expires_at.isoformat()
        hold["expiresAtIso"] = expires_at.isoformat()
        hold["holdReminderSent"] = False
        append_operator_audit_log(
            db,
            action="OFFLINE_HOLD_EXTENDED",
            actor_email=staff["email"],
            actor_role="operator",
            lottery_id=lottery["id"],
            order_id=hold["id"],
            summary=f"Extended offline hold {hold['id']}.",
            details=(
                "Tickets: " + ", ".join(str(ticket) for ticket in hold.get("ticketNumbers") or [])
                + f" · Old expiry: {old_expiry} · New expiry: {expires_at.isoformat()}"
            ),
        )
        store.save_all(db)
        return {"ok": True, "hold": _operator_hold_view(hold, lottery)}


@app.post("/api/operator/offline-holds/{order_id}/release")
def release_operator_offline_hold(
    order_id: str,
    request: Request,
    payload: OfflineHoldReleasePayload,
):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin or missing AJAX header.")
    with ORDER_TX_LOCK:
        db = store.get_all()
        if cleanup_expired_pending_orders(db):
            store.save_all(db)
        staff = _require_operator(_current_staff_user(request, db))
        hold, lottery = _require_operator_hold(db, staff, order_id, payload.language)
        if payload.reason == "other" and len(payload.otherReason.strip()) < 3:
            raise _offline_hold_error(payload.language, "holdReasonRequired")
        selected = _normalize_hold_ticket_selection(hold, payload.ticketNumbers, payload.language)
        reason_labels = {
            "did_not_pay": "did not pay",
            "customer_cancelled": "cancelled by customer",
            "other": payload.otherReason.strip(),
        }
        reason = reason_labels[payload.reason]
        remaining = _retain_unselected_hold_tickets(hold, set(selected))
        now = datetime.now(timezone.utc)
        hold["holdLastActionAtIso"] = now.isoformat()
        hold["holdReleaseReason"] = reason
        if remaining:
            hold["holdStatus"] = "PARTIALLY_RELEASED"
        else:
            hold["status"] = "CANCELLED"
            hold["paymentStatus"] = "CANCELLED"
            hold["holdStatus"] = "RELEASED"
            hold["holdReleasedAtIso"] = now.isoformat()
        append_operator_audit_log(
            db,
            action="OFFLINE_HOLD_RELEASED",
            actor_email=staff["email"],
            actor_role="operator",
            lottery_id=lottery["id"],
            order_id=hold["id"],
            summary=f"Released {len(selected)} held ticket(s) for {hold.get('participantName', '')}.",
            details="Tickets: " + ", ".join(selected) + f" · Reason: {reason}",
        )
        store.save_all(db)
        return {
            "ok": True,
            "remainingHold": _operator_hold_view(hold, lottery) if remaining else None,
        }


@app.get("/api/operator/audit-logs")
def list_operator_audit_logs(request: Request):
    db = store.get_all()
    if cleanup_expired_pending_orders(db):
        store.save_all(db)
    staff = _require_operator(_current_staff_user(request, db))
    all_logs = db.get("operator_audit_logs", [])
    assigned_ids = _operator_lottery_ids(db, staff)
    filtered = [
        log
        for log in all_logs
        if str(log.get("actorEmail") or "").strip().lower() == staff["email"]
        or log.get("lotteryId") in assigned_ids
    ]
    return {"logs": filtered[:200]}


@app.get("/api/operator/financials")
def list_operator_financials(request: Request):
    db = store.get_all()
    if cleanup_expired_pending_orders(db):
        store.save_all(db)
    staff = _require_operator(_current_staff_user(request, db))
    assigned_ids = _operator_lottery_ids(db, staff)
    logs = db.get("operator_audit_logs", [])
    assigned_logs = [
        log
        for log in logs
        if str(log.get("actorEmail") or "").strip().lower() == staff["email"]
        or str(log.get("lotteryId") or "") in assigned_ids
    ]
    return {
        "summaries": _operator_financial_summaries(db, staff),
        "logs": assigned_logs[:200],
    }


def _operator_financial_summaries(
    db: dict[str, Any],
    staff: dict[str, Any],
) -> list[dict[str, Any]]:
    owned_ids = _operator_lottery_ids(db, staff)
    summaries = []
    for summary in build_financial_summaries(db):
        lottery_id = str(summary.get("lotteryId") or "")
        if lottery_id not in owned_ids:
            continue
        summaries.append(
            {
                **summary,
                "serviceFeesCollectedEtb": calculate_paid_ticket_service_fees_etb(db, lottery_id),
            }
        )
    return summaries


@app.get("/api/operator/financials/export.csv")
def export_operator_financials_csv(request: Request):
    db = store.get_all()
    staff = _require_operator(_current_staff_user(request, db))
    if cleanup_expired_pending_orders(db):
        store.save_all(db)
    summaries = _operator_financial_summaries(db, staff)
    header = [
        "Lottery ID",
        "Vehicle",
        "Tickets Sold",
        "Telebirr Approved (ETB)",
        "CBE Approved (ETB)",
        "Cash Approved (ETB)",
        "Service Fees Collected (ETB)",
        "Grand Total Revenue (ETB)",
    ]
    lines = [",".join(escape_csv_cell(value) for value in header)]
    for summary in summaries:
        lines.append(
            ",".join(
                escape_csv_cell(value)
                for value in (
                    summary.get("lotteryId", ""),
                    summary.get("vehicleName", ""),
                    summary.get("ticketsSold", 0),
                    summary.get("telebirrApprovedEtb", 0),
                    summary.get("cbeApprovedEtb", 0),
                    summary.get("cashApprovedEtb", 0),
                    summary.get("serviceFeesCollectedEtb", 0),
                    summary.get("grandTotalRevenueEtb", 0),
                )
            )
        )
    return Response(
        content=("\ufeff" + "\r\n".join(lines)).encode("utf-8"),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="operator-financial-summary.csv"',
        },
    )


@app.get("/api/operator/lotteries/{lottery_id}/export.csv")
def export_lottery_participants_csv(lottery_id: str, request: Request):
    db = store.get_all()
    if cleanup_expired_pending_orders(db):
        store.save_all(db)
    staff = _require_operator(_current_staff_user(request, db))
    lottery = next((l for l in db["lotteries"] if l["id"] == lottery_id), None)
    if not lottery:
        raise HTTPException(status_code=404, detail="Lottery not found.")
    if lottery_id not in _operator_lottery_ids(db, staff):
        raise HTTPException(status_code=403, detail="Forbidden for this lottery.")

    header = [
        "Order ID",
        "Ticket Number",
        "Ticket ID",
        "Buyer Name",
        "Country / Region",
        "City / Location",
        "Sub-city / Neighborhood",
        "Phone Number",
        "Payment Channel",
        "Transaction Ref",
        "Agent Referral Code",
        "Base Amount (ETB)",
        "Service Fee (ETB)",
        "Total Amount (ETB)",
        "Status",
        "Rejection Reason",
        "Submitted At",
        "Approved At",
    ]
    lines = [",".join(escape_csv_cell(col) for col in header)]
    participants_by_phone = {
        normalize_phone_key(
            participant.get("compactPhone") or participant.get("phoneNumber")
        ): participant
        for participant in db.get("participants", [])
    }
    for order in db.get("orders", []):
        if order.get("lotteryId") != lottery["id"]:
            continue
        participant = participants_by_phone.get(
            normalize_phone_key(order.get("phoneNumber"))
        ) or {}
        nums = list(order.get("ticketNumbers") or [])
        ticket_ids = list(order.get("ticketIds") or [])
        qty = max(1, len(nums))
        is_held = is_offline_hold_order(order) and is_pending_order(order)
        per_base = 0 if is_held else int(order.get("ticketPriceEtb") or lottery["ticketPriceEtb"])
        per_fee = 0 if is_held else round(int(order.get("serviceFeeEtb") or 0) / qty)
        per_total = 0 if is_held else per_base
        exported_status = (
            "Held"
            if is_held
            else "Sold"
            if is_payment_collected_order(order)
            else str(order.get("status") or "")
        )
        for idx, raw in enumerate(nums):
            t_num = parse_ticket_number_001_to_2000(raw) or str(raw)
            t_id = str(ticket_ids[idx]) if idx < len(ticket_ids) and ticket_ids[idx] else f"{order['id']}-{idx + 1}"
            row = [
                order.get("id", ""),
                t_num,
                t_id,
                order.get("participantName", ""),
                order.get("country") or participant.get("country") or "—",
                order.get("city")
                or order.get("location")
                or participant.get("city")
                or participant.get("location")
                or "—",
                order.get("subCity")
                or order.get("subcity")
                or order.get("sub_city")
                or order.get("neighborhood")
                or participant.get("subCity")
                or participant.get("subcity")
                or participant.get("sub_city")
                or participant.get("neighborhood")
                or "—",
                mask_phone_number(order.get("phoneNumber") or ""),
                order.get("paymentChannel") or "Telebirr",
                order.get("transactionRef") or order.get("telebirrRef") or "",
                order.get("agentCode") or "",
                per_base,
                per_fee,
                per_total,
                exported_status,
                order.get("rejectionReason") or "",
                order.get("purchasedAt", ""),
                order.get("approvedAt") or order.get("paidAt") or "",
            ]
            lines.append(",".join(escape_csv_cell(c) for c in row))

    safe_slug = re.sub(r"[^a-zA-Z0-9_\-]", "-", lottery["id"])
    csv_body = "\ufeff" + "\r\n".join(lines)
    return Response(
        content=csv_body.encode("utf-8"),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="yoni-car-ekub-{safe_slug}-participants.csv"',
        },
    )


@app.get("/api/orders/{order_id}")
def get_order_detail(order_id: str):
    db = store.get_all()
    if cleanup_expired_pending_orders(db):
        store.save_all(db)
    order = next((o for o in db.get("orders", []) if o.get("id") == order_id), None)
    if not order or is_offline_hold_order(order):
        raise HTTPException(status_code=404, detail="Order not found.")
    sms_receipt = next(
        (s for s in db.get("sms_receipts", []) if s.get("orderId") == order_id),
        None,
    )
    return {
        "order": _customer_public_order(order, db),
        "smsReceipt": (
            _customer_public_sms_receipt(sms_receipt, db)
            if sms_receipt
            else None
        ),
    }


@app.get("/api/sms-receipts")
def list_sms_receipts():
    db = store.get_all()
    return {
        "receipts": [
            _customer_public_sms_receipt(receipt, db)
            for receipt in db.get("sms_receipts", [])
        ]
    }


@app.post("/api/payments/telebirr/notify")
async def telebirr_payment_notify(request: Request):
    raw_body = await request.body()
    try:
        body = json.loads(raw_body.decode("utf-8") or "{}")
    except Exception:
        body = {}
    if not isinstance(body, dict):
        raise HTTPException(status_code=400, detail="Invalid JSON webhook payload.")

    if not _verify_telebirr_webhook_signature(request, raw_body, body):
        raise HTTPException(status_code=401, detail="Invalid Telebirr webhook signature.")

    order_id = str(body.get("merch_order_id") or body.get("orderId") or "").strip()
    if not order_id:
        raise HTTPException(status_code=400, detail="merch_order_id or orderId is required.")

    trade_status = str(body.get("trade_status") or body.get("status") or "Completed").strip().upper()
    if trade_status in ("FAILED", "CANCELLED", "EXPIRED"):
        with ORDER_TX_LOCK:
            db = store.get_all()
            order = next((o for o in db.get("orders", []) if o.get("id") == order_id), None)
            if not order:
                raise HTTPException(status_code=404, detail="Order not found.")
            if str(order.get("status") or "").upper() == "CANCELLED":
                return {
                    "ok": True,
                    "idempotent": True,
                    "cancelled": True,
                    "order": _customer_public_order(order, db),
                    "smsReceipt": None,
                }
            if not is_paid_order(order):
                order["status"] = "FAILED"
                order["paymentStatus"] = "FAILED"
                store.save_all(db)
            return {
                "ok": True,
                "idempotent": False,
                "alreadyPaid": False,
                "order": _customer_public_order(order, db),
                "smsReceipt": None,
            }

    with ORDER_TX_LOCK:
        db = store.get_all()
        order = next((o for o in db.get("orders", []) if o.get("id") == order_id), None)
        if not order:
            raise HTTPException(status_code=404, detail="Order not found.")

        if str(order.get("status") or "").upper() == "CANCELLED":
            if str(order.get("paymentStatus") or "").upper() != "PAID":
                final_ref = str(
                    body.get("trans_id")
                    or body.get("payment_order_id")
                    or body.get("telebirrRef")
                    or f"TB-{random.randint(100000000, 999999999)}"
                ).strip()
                order["telebirrRef"] = final_ref
                order["transactionRef"] = final_ref
                order["paymentStatus"] = "PAID"
                order["paidAt"] = datetime.now().strftime("%b %d, %Y · %H:%M")
                append_operator_audit_log(
                    db,
                    action="CANCELLED_ORDER_PAYMENT_SETTLED",
                    actor_email="system@yonicarekub.com",
                    actor_role="system",
                    lottery_id=order.get("lotteryId"),
                    order_id=order.get("id"),
                    summary=f"Payment settled for cancelled order {order.get('id')}; no tickets were reissued.",
                )
                store.save_all(db)
            return {
                "ok": True,
                "idempotent": True,
                "cancelled": True,
                "order": _customer_public_order(order, db),
                "smsReceipt": None,
            }

        existing_sms = next(
            (s for s in db.get("sms_receipts", []) if s.get("orderId") == order_id),
            None,
        )

        # Idempotent: already PAID orders return 200 without double-counting or duplicate SMS
        if is_paid_order(order):
            return {
                "ok": True,
                "idempotent": True,
                "alreadyPaid": True,
                "order": _customer_public_order(order, db),
                "smsReceipt": (
                    _customer_public_sms_receipt(existing_sms, db)
                    if existing_sms
                    else None
                ),
            }

        lottery = next((l for l in db["lotteries"] if l["id"] == order["lotteryId"]), None)
        if not lottery:
            raise HTTPException(status_code=404, detail="Lottery not found for order.")

        qty = len(order.get("ticketNumbers") or [])
        cap = min(int(lottery.get("totalTickets", MAX_PARTICIPANTS_PER_LOTTERY)), MAX_PARTICIPANTS_PER_LOTTERY)
        sold = int(lottery.get("ticketsSold", 0))
        if sold + qty > cap:
            raise HTTPException(
                status_code=409,
                detail=f"Participant cap ({cap:,}) reached before payment completed.",
            )

        taken_combos = get_taken_combinations(db, lottery["id"])
        taken_nums = get_taken_ticket_numbers(db, lottery["id"])
        for item in order.get("ticketNumbers") or []:
            ticket_num = parse_ticket_number_001_to_2000(item)
            if (ticket_num in taken_nums) if ticket_num else (item in taken_combos):
                raise HTTPException(
                    status_code=409,
                    detail=f"Ticket {display_combination(item)} was claimed by another paid order.",
                )

        final_ref = str(
            body.get("trans_id")
            or body.get("payment_order_id")
            or body.get("telebirrRef")
            or f"TB-{random.randint(100000000, 999999999)}"
        ).strip()

        order["telebirrRef"] = final_ref
        order["paymentStatus"] = "PAID"
        order["status"] = "PAID"
        order["paidAt"] = datetime.now().strftime("%b %d, %Y · %H:%M")

        lottery["ticketsSold"] = min(cap, sold + qty)

        sms_receipt = existing_sms or _dispatch_ethio_sms_receipt(order)
        if not existing_sms:
            db.setdefault("sms_receipts", []).insert(0, sms_receipt)

        store.save_all(db)

        return {
            "ok": True,
            "idempotent": False,
            "alreadyPaid": False,
            "order": _customer_public_order(order, db),
            "smsReceipt": _customer_public_sms_receipt(sms_receipt, db),
            "ticketsSold": lottery["ticketsSold"],
        }


@app.post("/api/contact")
def submit_contact(payload: ContactCreatePayload):
    if "@" not in payload.email or "." not in payload.email:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    db = store.get_all()
    msg_id = f"MSG-{int(time.time() * 1000)}"
    record = {
        "id": msg_id,
        "fullName": payload.fullName.strip(),
        "phone": payload.phone.strip(),
        "email": payload.email.strip(),
        "message": payload.message.strip(),
        "status": "new",
        "createdAt": datetime.now().strftime("%b %d, %Y · %H:%M"),
    }
    db["inquiries"].insert(0, record)
    store.save_all(db)
    return JSONResponse(status_code=201, content=record)


@app.post("/api/lotteries")
def create_lottery(request: Request, payload: LotteryCreatePayload):
    db = store.get_all()
    staff = _current_staff_user(request, db)
    staff = _require_operator(staff)
    return _create_lottery_record(db, staff, payload)


@app.post("/api/lotteries/with-image")
async def create_lottery_with_image(request: Request):
    db = store.get_all()
    staff = _current_staff_user(request, db)
    staff = _require_operator(staff)
    lang = _resolve_lang(request, request.cookies.get(LANG_COOKIE_NAME))

    form = await request.form()
    image_values = form.getlist("image")
    image_upload = image_values[0] if image_values else None
    if not isinstance(image_upload, UploadFile) or not image_upload.filename:
        raise HTTPException(status_code=400, detail=_car_image_message(lang, "choose"))

    form_data = {key: value for key, value in form.items() if key != "image"}
    try:
        payload = LotteryCreatePayload.model_validate(form_data)
    except ValidationError as exc:
        raise HTTPException(status_code=422, detail=exc.errors()) from exc

    payload.image = await _store_car_image(image_upload, lang)
    try:
        return _create_lottery_record(db, staff, payload)
    except Exception:
        _delete_stored_car_image(payload.image, lang)
        raise


@app.post("/api/lotteries/{lottery_id}/image")
async def update_lottery_image(lottery_id: str, request: Request):
    db = store.get_all()
    staff = _current_staff_user(request, db)
    staff = _require_operator(staff)
    lottery = _require_operator_lottery(db, staff, lottery_id)
    lang = _resolve_lang(request, request.cookies.get(LANG_COOKIE_NAME))
    form = await request.form()
    image_values = form.getlist("image")
    image_upload = image_values[0] if image_values else None
    if not isinstance(image_upload, UploadFile) or not image_upload.filename:
        raise HTTPException(status_code=400, detail=_car_image_message(lang, "choose"))

    old_image = lottery.get("image")
    new_image = await _store_car_image(image_upload, lang)
    lottery["image"] = new_image
    try:
        store.save_all(db)
    except Exception:
        lottery["image"] = old_image
        _delete_stored_car_image(new_image, lang)
        raise
    _delete_stored_car_image(old_image, lang)
    return {"ok": True, "image": lottery["image"]}


@app.delete("/api/lotteries/{lottery_id}/image")
def remove_lottery_image(lottery_id: str, request: Request):
    db = store.get_all()
    staff = _current_staff_user(request, db)
    staff = _require_operator(staff)
    lottery = _require_operator_lottery(db, staff, lottery_id)
    lang = _resolve_lang(request, request.cookies.get(LANG_COOKIE_NAME))

    old_image = lottery.get("image")
    lottery["image"] = NEUTRAL_CAR_IMAGE
    try:
        store.save_all(db)
    except Exception:
        lottery["image"] = old_image
        raise
    _delete_stored_car_image(old_image, lang)
    return {"ok": True, "image": NEUTRAL_CAR_IMAGE}


def _create_lottery_record(
    db: dict[str, Any],
    staff: dict[str, Any],
    payload: LotteryCreatePayload,
) -> JSONResponse:
    if not re.fullmatch(r"\d{4}", payload.carModelYear.strip()):
        raise HTTPException(status_code=400, detail="Model Year must be a 4-digit year.")
    model_year = int(payload.carModelYear)
    if model_year < 1990 or model_year > datetime.now().year + 1:
        raise HTTPException(status_code=400, detail="Model Year is outside the allowed range.")
    try:
        draw_date = datetime.fromisoformat(payload.drawDateLocal)
        if draw_date.tzinfo is None:
            draw_date = draw_date.replace(tzinfo=timezone(timedelta(hours=3)))
        if draw_date.astimezone(timezone.utc) < datetime.now(timezone.utc) + timedelta(hours=1):
            raise HTTPException(status_code=400, detail="Scheduled draw date and time must be at least 1 hour in the future.")
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail="Enter a valid scheduled draw date and time.") from exc
    parsed_market_value = _parse_market_value_input(payload.marketValueEtb)
    if parsed_market_value <= 0:
        raise HTTPException(
            status_code=400,
            detail="Enter a valid estimated market value (e.g. 3,500,000 ETB · Code 2).",
        )

    market_value_display = (
        payload.marketValueDisplay.strip()
        or (str(payload.marketValueEtb).strip() if isinstance(payload.marketValueEtb, str) else "")
    )
    slug_base = re.sub(r"[^a-z0-9]+", "-", payload.name.strip().lower()).strip("-") or "vehicle"
    slug = f"{slug_base}-{str(int(time.time() * 1000))[-4:]}"
    operator_email = _normalize_operator_email(
        payload.operatorEmail if staff["is_admin"] else staff["email"]
    )

    new_item: dict[str, Any] = {
        "id": slug,
        "name": payload.name.strip(),
        "trim": payload.trim.strip(),
        "category": payload.category.strip(),
        "image": (payload.image or "").strip() or NEUTRAL_CAR_IMAGE,
        "marketValueEtb": parsed_market_value,
        "ticketPriceEtb": payload.ticketPriceEtb,
        "serviceFeeEtb": (
            max(0, int(payload.serviceFeeEtb))
            if staff["is_admin"]
            else SERVICE_FEE_PER_TICKET_ETB
        ),
        "permitNumber": payload.permitNumber.strip()[:120] if staff["is_admin"] else "",
        "inspectionLocation": payload.inspectionLocation.strip()[:200] if staff["is_admin"] else "",
        "terms": DEFAULT_LOTTERY_TERMS,
        "requireFullSoldBeforeDraw": bool(payload.requireFullSoldBeforeDraw),
        "totalTickets": payload.totalTickets,
        "ticketsSold": 0,
        "drawDateIso": f"{payload.drawDateLocal}:00+03:00",
        "drawDateDisplay": format_eat_draw_display(payload.drawDateLocal),
        "specs": payload.specs.strip(),
        "location": payload.location.strip() if staff["is_admin"] else "",
        "operatorEmail": operator_email,
        "companyName": payload.companyName.strip() or operator_email,
        "status": "active",
        "published": True,
    }
    operator = next(
        (
            item for item in db.get("operators", [])
            if _normalize_operator_email(item.get("email")) == operator_email
        ),
        None,
    )
    if operator:
        new_item["operatorUid"] = str(operator.get("uid") or "").strip()
    if payload.carModelYear.strip():
        new_item["carModelYear"] = payload.carModelYear.strip()
    new_item["startingTicketNumber"] = format_ticket_number(1, payload.totalTickets)
    if market_value_display:
        new_item["marketValueDisplay"] = market_value_display
    db["lotteries"].insert(0, new_item)
    cloned_from = payload.clonedFromLotteryId.strip()
    append_operator_audit_log(
        db,
        action="LOTTERY_CLONED" if cloned_from else "LOTTERY_CREATED",
        actor_email=staff["email"],
        actor_role="admin" if staff["is_admin"] else "operator",
        lottery_id=new_item["id"],
        summary=(
            f"Cloned {new_item['name']} ({new_item['id']}) from {cloned_from} with {new_item['serviceFeeEtb']} ETB service fee."
            if cloned_from
            else f"Created lottery {new_item['name']} ({new_item['id']}) · Fee {new_item['serviceFeeEtb']} ETB."
        ),
    )
    store.save_all(db)
    return JSONResponse(status_code=201, content=new_item)


@app.put("/api/lotteries/{lottery_id}")
def update_lottery(lottery_id: str, request: Request, payload: LotteryUpdatePayload):
    db = store.get_all()
    staff = _current_staff_user(request, db)
    staff = _require_operator(staff)
    lottery = _require_operator_lottery(db, staff, lottery_id)
    lang = _resolve_lang(request, request.cookies.get(LANG_COOKIE_NAME))
    old_image_to_delete = None
    updated_image = None

    sold = int(lottery.get("ticketsSold", 0))
    pending = sum(
        1
        for order in db.get("orders", [])
        if order.get("lotteryId") == lottery_id and is_pending_order(order)
    )
    minimum_total = min(max(MIN_TICKETS, sold + pending), MAX_TICKETS)
    if payload.totalTickets < minimum_total:
        raise HTTPException(
            status_code=400,
            detail=f"Total ticket limit cannot be lower than sold + pending tickets ({minimum_total:,}) for this lottery.",
        )

    operator_email = _normalize_operator_email(payload.operatorEmail)
    if staff["is_admin"] and "@" not in operator_email:
        raise HTTPException(status_code=400, detail="Invalid operator email.")

    updated_trim = None
    if payload.trim is not None:
        updated_trim = payload.trim.strip()
        if len(updated_trim) < 2:
            raise HTTPException(status_code=400, detail="Vehicle model must be at least 2 characters.")

    if payload.image is not None:
        image_url = payload.image.strip()
        parsed_image_url = urllib.parse.urlparse(image_url)
        is_local_image_path = image_url.startswith("/") and not image_url.startswith("//")
        is_remote_image_url = parsed_image_url.scheme in {"http", "https"} and bool(
            parsed_image_url.netloc
        )
        if image_url and not (is_local_image_path or is_remote_image_url):
            raise HTTPException(status_code=400, detail="Invalid vehicle image URL.")
        if image_url != lottery.get("image"):
            old_image_to_delete = lottery.get("image")
            updated_image = image_url or NEUTRAL_CAR_IMAGE

    lottery["name"] = payload.name.strip()
    lottery["drawDateIso"] = f"{payload.drawDateLocal}:00+03:00"
    lottery["drawDateDisplay"] = format_eat_draw_display(payload.drawDateLocal)
    if staff["is_admin"]:
        lottery["operatorEmail"] = operator_email
        operator = next(
            (
                item for item in db.get("operators", [])
                if _normalize_operator_email(item.get("email")) == operator_email
            ),
            None,
        )
        if operator:
            lottery["operatorUid"] = str(operator.get("uid") or "").strip()
        else:
            lottery.pop("operatorUid", None)
    else:
        lottery["operatorEmail"] = _normalize_operator_email(staff["email"])
        lottery["operatorUid"] = _operator_uid_for_staff(db, staff)
    lottery["ticketPriceEtb"] = payload.ticketPriceEtb
    if payload.marketValueEtb is not None:
        parsed_market_value = _parse_market_value_input(payload.marketValueEtb)
        if parsed_market_value <= 0:
            raise HTTPException(status_code=400, detail="Estimated value must be a positive number.")
        lottery["marketValueEtb"] = parsed_market_value
        lottery["marketValueDisplay"] = str(parsed_market_value)
    if staff["is_admin"] and payload.serviceFeeEtb is not None:
        lottery["serviceFeeEtb"] = max(0, int(payload.serviceFeeEtb))
    if payload.permitNumber is not None:
        lottery["permitNumber"] = payload.permitNumber.strip()[:120]
    if payload.inspectionLocation is not None:
        lottery["inspectionLocation"] = payload.inspectionLocation.strip()[:200]
    if payload.requireFullSoldBeforeDraw is not None:
        lottery["requireFullSoldBeforeDraw"] = bool(payload.requireFullSoldBeforeDraw)
    twitch_channel = payload.twitchChannel.strip().lower().replace("@", "", 1)
    if twitch_channel and not re.fullmatch(r"[a-z0-9_]{3,25}", twitch_channel):
        raise HTTPException(
            status_code=400,
            detail="Twitch channel username must be 3-25 letters, numbers, or underscores.",
        )
    if payload.twitchLiveActive and not twitch_channel:
        raise HTTPException(
            status_code=400,
            detail="Enter a Twitch channel username before activating Live Draw.",
        )
    if updated_trim is not None:
        lottery["trim"] = updated_trim
    lottery["twitchChannel"] = twitch_channel
    lottery["twitchLiveActive"] = bool(payload.twitchLiveActive)
    lottery["totalTickets"] = payload.totalTickets
    if _manual_draw_for_lottery(db, lottery_id):
        lottery["status"] = "completed"
        lottery["published"] = False
    else:
        lottery["status"] = payload.status
        lottery["published"] = payload.status == "active"
    if updated_image is not None:
        lottery["image"] = updated_image

    append_operator_audit_log(
        db,
        action="LOTTERY_UPDATED",
        actor_email=staff["email"],
        actor_role="admin" if staff["is_admin"] else "operator",
        lottery_id=lottery["id"],
        summary=(
            f"Updated {lottery['name']} ({lottery['id']}) · Price {lottery['ticketPriceEtb']} ETB · "
            f"Fee {get_lottery_service_fee_etb(lottery)} ETB."
        ),
    )
    store.save_all(db)
    if old_image_to_delete:
        _delete_stored_car_image(old_image_to_delete, lang)
    return lottery


@app.patch("/api/lotteries/{lottery_id}/rules")
def update_lottery_draw_rules(lottery_id: str, request: Request, payload: LotteryRulesPayload):
    db = store.get_all()
    staff = _current_staff_user(request, db)
    staff = _require_operator(staff)
    lottery = _require_operator_lottery(db, staff, lottery_id)

    lottery["requireFullSoldBeforeDraw"] = bool(payload.requireFullSoldBeforeDraw)
    append_operator_audit_log(
        db,
        action="DRAW_LOCK_TOGGLED",
        actor_email=staff["email"],
        actor_role="admin" if staff["is_admin"] else "operator",
        lottery_id=lottery["id"],
        summary=(
            f"{'Enabled' if lottery['requireFullSoldBeforeDraw'] else 'Disabled'} "
            f"full-sold draw lock on {lottery['name']} ({lottery['id']})."
        ),
    )
    store.save_all(db)
    return {"ok": True, "lottery": lottery}


@app.post("/api/lotteries/{lottery_id}/toggle")
def toggle_lottery_status(lottery_id: str, request: Request):
    db = store.get_all()
    staff = _current_staff_user(request, db)
    staff = _require_operator(staff)
    lottery = _require_operator_lottery(db, staff, lottery_id)

    if (
        str(lottery.get("status") or "").lower() in ("drawn", "completed")
        or _manual_draw_for_lottery(db, lottery_id)
    ):
        raise HTTPException(
            status_code=400,
            detail="Completed lotteries cannot be toggled.",
        )

    lottery["status"] = "active" if lottery.get("status") == "paused" else "paused"
    lottery["published"] = lottery["status"] == "active"
    append_operator_audit_log(
        db,
        action="LOTTERY_STATUS_CHANGED",
        actor_email=staff["email"],
        actor_role="admin",
        lottery_id=lottery_id,
        summary=f"Changed lottery {lottery.get('name', '')} ({lottery_id}) status to {lottery['status']}.",
    )
    store.save_all(db)
    return {"id": lottery_id, "status": lottery["status"]}


@app.delete("/api/lotteries/{lottery_id}")
def delete_lottery(lottery_id: str, request: Request):
    db = store.get_all()
    staff = _current_staff_user(request, db)
    staff = _require_operator(staff)
    lottery = _require_operator_lottery(db, staff, lottery_id)
    if int(lottery.get("ticketsSold", 0) or 0) > 0:
        raise HTTPException(status_code=409, detail="Cannot delete: tickets have been sold.")
    if any(
        o.get("lotteryId") == lottery_id and is_pending_order(o)
        for o in db.get("orders", [])
    ):
        raise HTTPException(status_code=409, detail="Cannot delete: pending orders exist.")
    lang = _resolve_lang(request, request.cookies.get(LANG_COOKIE_NAME))
    old_image = lottery.get("image")

    append_operator_audit_log(
        db,
        action="LOTTERY_DELETED",
        actor_email=staff["email"],
        actor_role="admin" if staff["is_admin"] else "operator",
        lottery_id=lottery_id,
        summary=f"Deleted lottery {lottery.get('name', '')} ({lottery_id}).",
    )
    db["lotteries"] = [l for l in db["lotteries"] if l["id"] != lottery_id]
    store.save_all(db)
    _delete_stored_car_image(old_image, lang)
    return {"deleted": lottery_id}


@app.post("/api/lotteries/{lottery_id}/archive")
def archive_lottery(lottery_id: str, request: Request):
    db = store.get_all()
    staff = _current_staff_user(request, db)
    staff = _require_operator(staff)
    lottery = _require_operator_lottery(db, staff, lottery_id)
    lottery["status"] = "archived"
    lottery["published"] = False
    append_operator_audit_log(
        db,
        action="LOTTERY_ARCHIVED",
        actor_email=staff["email"],
        actor_role="admin" if staff["is_admin"] else "operator",
        lottery_id=lottery_id,
        summary=f"Archived lottery {lottery.get('name', '')} ({lottery_id}).",
    )
    store.save_all(db)
    return {"id": lottery_id, "status": "archived"}


@app.post("/api/admin/lotteries/{lottery_id}/override")
def admin_lottery_override(lottery_id: str, request: Request, payload: AdminLotteryOverridePayload):
    db = store.get_all()
    staff = _require_admin(_current_staff_user(request, db))
    lottery = next((l for l in db.get("lotteries", []) if l.get("id") == lottery_id), None)
    if not lottery:
        raise HTTPException(status_code=404, detail="Lottery not found.")
    reason = payload.reason.strip()
    if payload.status:
        lottery["status"] = payload.status
        lottery["published"] = payload.status == "active"
    if payload.operatorUid:
        operator = next((o for o in db.get("operators", []) if o.get("uid") == payload.operatorUid), None)
        if not operator:
            raise HTTPException(status_code=404, detail="Operator not found.")
        lottery["operatorEmail"] = _normalize_operator_email(operator.get("email"))
        lottery["operatorUid"] = str(operator.get("uid") or "").strip()
    append_operator_audit_log(
        db,
        action="ADMIN_LOTTERY_OVERRIDE",
        actor_email=staff["email"],
        actor_role="admin",
        lottery_id=lottery_id,
        summary=f"Admin override: {reason}",
    )
    store.save_all(db)
    return {"ok": True, "lottery": lottery}


@app.post("/api/admin/lotteries/{lottery_id}/archive")
def admin_archive_lottery(lottery_id: str, request: Request, payload: AdminLotteryOverridePayload):
    db = store.get_all()
    staff = _require_admin(_current_staff_user(request, db))
    lottery = next((l for l in db.get("lotteries", []) if l.get("id") == lottery_id), None)
    if not lottery:
        raise HTTPException(status_code=404, detail="Lottery not found.")
    reason = payload.reason.strip()
    lottery["status"] = "archived"
    lottery["published"] = False
    append_operator_audit_log(
        db,
        action="ADMIN_LOTTERY_ARCHIVED",
        actor_email=staff["email"],
        actor_role="admin",
        lottery_id=lottery_id,
        summary=f"Admin archived lottery: {reason}",
    )
    store.save_all(db)
    return {"ok": True, "lottery": lottery}


@app.get("/api/prizes")
def list_prizes(request: Request):
    db = store.get_all()
    staff = _current_staff_user(request, db)
    prizes = db.get("prizes", [])
    if staff and not staff["is_admin"]:
        owned_ids = _operator_lottery_ids(db, staff)
        prizes = [
            prize
            for prize in prizes
            if str(prize.get("lotteryId") or "") in owned_ids
        ]
    return {"prizes": _sanitize_prizes(prizes)}


def _validate_lottery_prize_configuration(
    payload: dict[str, Any],
) -> dict[str, Any]:
    raw_prizes = payload.get("prizes")
    if not isinstance(raw_prizes, list):
        raise HTTPException(status_code=422, detail="Provide a prize list.")
    if len(raw_prizes) > 5:
        raise HTTPException(status_code=422, detail="A lottery can have up to 5 prizes.")

    prizes = []
    seen_ranks: set[int] = set()
    for item in raw_prizes:
        if not isinstance(item, dict):
            raise HTTPException(status_code=422, detail="Each prize must be an object.")
        rank = item.get("rank")
        if type(rank) is not int or rank < 1 or rank > 5:
            raise HTTPException(status_code=422, detail="Prize rank must be from 1 to 5.")
        if rank in seen_ranks:
            raise HTTPException(status_code=422, detail="Prize ranks must be unique.")
        seen_ranks.add(rank)

        kind = item.get("kind")
        if kind not in ("car", "cash", "other"):
            raise HTTPException(status_code=422, detail="Prize kind must be car, cash, or other.")
        name = item.get("name")
        if not isinstance(name, str) or not name.strip():
            raise HTTPException(status_code=422, detail="Enter a name for every prize.")
        name = name.strip()
        if len(name) > 120:
            raise HTTPException(status_code=422, detail="Prize names must be 120 characters or fewer.")

        label = item.get("label", "")
        if not isinstance(label, str):
            raise HTTPException(status_code=422, detail="Prize labels must be text.")
        label = label.strip()
        if len(label) > 60:
            raise HTTPException(status_code=422, detail="Prize labels must be 60 characters or fewer.")

        amount = item.get("amountEtb")
        if kind == "cash":
            if type(amount) is not int or amount <= 0:
                raise HTTPException(
                    status_code=422,
                    detail="Cash prizes need an amount greater than zero.",
                )
        else:
            amount = None

        prizes.append(
            {
                "rank": rank,
                "kind": kind,
                "name": name,
                "amountEtb": amount,
                "label": label,
            }
        )

    banner_title = payload.get("bannerTitle", "")
    if not isinstance(banner_title, str):
        raise HTTPException(status_code=422, detail="Banner title must be text.")
    banner_title = banner_title.strip()
    if len(banner_title) > 120:
        raise HTTPException(status_code=422, detail="Banner titles must be 120 characters or fewer.")

    show_special_label = payload.get("showSpecialLabel", False)
    if not isinstance(show_special_label, bool):
        raise HTTPException(status_code=422, detail="Show Special Draw label must be true or false.")

    return {
        "prizes": sorted(prizes, key=lambda prize: prize["rank"]),
        "showSpecialLabel": show_special_label,
        "bannerTitle": banner_title,
    }


@app.get("/api/operator/prize-configurations")
def list_operator_prize_configurations(request: Request):
    db = store.get_all()
    staff = _require_operator(_current_staff_user(request, db))
    owned_ids = _operator_lottery_ids(db, staff)
    return {
        "configurations": [
            {
                "lotteryId": str(configuration.get("lotteryId") or ""),
                "prizes": configuration.get("prizes", []),
                "showSpecialLabel": bool(configuration.get("showSpecialLabel")),
                "bannerTitle": str(configuration.get("bannerTitle") or ""),
            }
            for configuration in db.get("lottery_prize_configurations", [])
            if isinstance(configuration, dict)
            and str(configuration.get("lotteryId") or "") in owned_ids
        ]
    }


@app.put("/api/operator/lotteries/{lottery_id}/prize-configuration")
def save_operator_prize_configuration(
    lottery_id: str,
    request: Request,
    payload: dict[str, Any],
):
    db = store.get_all()
    staff = _require_operator(_current_staff_user(request, db))
    lottery = _require_operator_lottery(db, staff, lottery_id)
    configuration_values = _validate_lottery_prize_configuration(payload)
    configuration = _prize_configuration(db, lottery_id)
    if configuration is None:
        configuration = {
            "lotteryId": lottery_id,
            "operatorEmail": _normalize_operator_email(staff.get("email")),
            "operatorUid": _operator_uid_for_staff(db, staff),
        }
        db.setdefault("lottery_prize_configurations", []).append(configuration)
    configuration.update(configuration_values)
    configuration["updatedAt"] = datetime.now(timezone.utc).isoformat()
    configuration["operatorEmail"] = _normalize_operator_email(staff.get("email"))
    configuration["operatorUid"] = _operator_uid_for_staff(db, staff)

    append_operator_audit_log(
        db,
        action="LOTTERY_PRIZES_UPDATED",
        actor_email=staff["email"],
        actor_role="operator",
        lottery_id=lottery_id,
        summary=f"Updated configured prizes for lottery {lottery.get('name') or lottery_id}.",
    )
    store.save_all(db)
    return {
        "configuration": {
            "lotteryId": lottery_id,
            **configuration_values,
            "updatedAt": configuration["updatedAt"],
        }
    }


@app.get("/api/operator/prizes")
def list_operator_prizes(request: Request):
    db = store.get_all()
    staff = _require_operator(_current_staff_user(request, db))
    owned_ids = _operator_lottery_ids(db, staff)
    return {
        "prizes": _sanitize_prizes(
            [
                prize
                for prize in db.get("prizes", [])
                if str(prize.get("lotteryId") or "") in owned_ids
            ]
        )
    }


@app.get("/api/operator/results")
def list_operator_results(request: Request):
    db = store.get_all()
    staff = _require_operator(_current_staff_user(request, db))
    owned_ids = _operator_lottery_ids(db, staff)
    return {
        "results": [
            result
            for result in db.get("draw_results", [])
            if str(result.get("lotteryId") or "") in owned_ids
        ]
    }


def _manual_draw_id(record: dict[str, Any]) -> str:
    return str(record.get("id") or record.get("drawId") or "").strip()


def _manual_draw_for_lottery(
    db: dict[str, Any],
    lottery_id: str,
) -> dict[str, Any] | None:
    return next(
        (
            record
            for record in db.get("manual_draws", [])
            if isinstance(record, dict)
            and str(record.get("lotteryId") or "") == lottery_id
        ),
        None,
    )


def _manual_draw_has_winner(
    db: dict[str, Any],
    lottery_id: str,
    exclude_draw_id: str = "",
) -> bool:
    if any(
        str(record.get("lotteryId") or "") == lottery_id
        and _manual_draw_id(record) != exclude_draw_id
        for record in db.get("manual_draws", [])
        if isinstance(record, dict)
    ):
        return True
    for collection in ("winners", "prizes", "draw_results"):
        for record in db.get(collection, []):
            if not isinstance(record, dict) or str(record.get("lotteryId") or "") != lottery_id:
                continue
            draw_id = str(record.get("auditRef") or record.get("drawId") or "").strip()
            if draw_id != exclude_draw_id and (
                collection != "draw_results"
                or str(record.get("outcomeStatus") or "").upper() == "REGISTERED_MATCH"
            ):
                return True
    return False


def _operator_display_name(db: dict[str, Any], email: str) -> str:
    normalized_email = normalize_operator_email(email)
    operator = next(
        (
            item
            for item in db.get("operators", [])
            if normalize_operator_email(item.get("email")) == normalized_email
        ),
        {},
    )
    return str(operator.get("name") or normalized_email)


def _resolve_manual_winner_ticket(
    db: dict[str, Any],
    lottery: dict[str, Any],
    raw_number: str,
) -> dict[str, Any]:
    ticket_number = parse_ticket_number_001_to_2000(raw_number)
    if not ticket_number:
        raise HTTPException(
            status_code=422,
            detail="Enter a valid ticket number from 0001 to 2000.",
        )
    if int(ticket_number) > int(lottery.get("totalTickets") or TICKET_GRID_MAX):
        raise HTTPException(
            status_code=422,
            detail="That ticket number is outside this lottery's ticket range.",
        )
    canonical_number = format_ticket_number3(int(ticket_number))
    ticket = next(
        (
            item
            for item in get_lottery_registered_tickets(db, str(lottery.get("id") or ""))
            if str(item.get("ticketNumber") or "") == canonical_number
        ),
        None,
    )
    if not ticket:
        raise HTTPException(
            status_code=422,
            detail=f"Ticket #{canonical_number} is not sold and paid in this lottery.",
        )
    return ticket


def _parse_manual_draw_time(raw_value: str) -> datetime:
    try:
        draw_at = datetime.fromisoformat(str(raw_value).strip().replace("Z", "+00:00"))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="Enter a valid draw date and time.") from exc
    if draw_at.tzinfo is None:
        raise HTTPException(
            status_code=422,
            detail="Draw date and time must include a timezone.",
        )
    draw_at = draw_at.astimezone(timezone.utc)
    if draw_at > datetime.now(timezone.utc):
        raise HTTPException(
            status_code=422,
            detail="Draw date and time cannot be in the future.",
        )
    return draw_at


def _validate_manual_tiktok_url(raw_value: str) -> str:
    clean_url = str(raw_value or "").strip()
    parsed = urllib.parse.urlparse(clean_url)
    host = (parsed.hostname or "").lower()
    if (
        parsed.scheme != "https"
        or not host
        or not (host == "tiktok.com" or host.endswith(".tiktok.com"))
        or parsed.username
        or parsed.password
    ):
        raise HTTPException(
            status_code=422,
            detail="Enter a valid HTTPS TikTok link.",
        )
    return clean_url


def _public_winner_name(full_name: str) -> tuple[str, str]:
    parts = [part for part in str(full_name or "").strip().split() if part]
    if not parts:
        return "Verified Buyer", "VB"
    public_name = parts[0] + (f" {parts[-1][0].upper()}." if len(parts) > 1 else "")
    initials = (parts[0][0] + (parts[-1][0] if len(parts) > 1 else "")).upper()
    return public_name, initials


def _manual_winner_inputs(
    db: dict[str, Any],
    lottery: dict[str, Any],
    payload: ManualWinnerPayload,
    *,
    exclude_draw_id: str = "",
) -> tuple[datetime, str, list[tuple[dict[str, Any], str, int]]]:
    draw_at = _parse_manual_draw_time(payload.drawAt)
    tiktok_url = _validate_manual_tiktok_url(payload.tiktokUrl)
    prize_name = payload.prizeName.strip()
    if len(prize_name) < 2:
        raise HTTPException(status_code=422, detail="Enter a prize or car name.")
    if len(payload.extraWinners) > 2:
        raise HTTPException(status_code=422, detail="Only second and third prize winners are allowed.")

    raw_winners = [(payload.ticketNumber, prize_name, 1)]
    for index, extra in enumerate(payload.extraWinners, start=2):
        if not extra.ticketNumber.strip() or len(extra.prizeName.strip()) < 2:
            raise HTTPException(
                status_code=422,
                detail=f"Enter both a ticket number and prize name for prize {index}.",
            )
        raw_winners.append((extra.ticketNumber, extra.prizeName.strip(), index))

    resolved: list[tuple[dict[str, Any], str, int]] = []
    seen_ticket_ids: set[str] = set()
    for raw_number, name, tier in raw_winners:
        ticket = _resolve_manual_winner_ticket(db, lottery, raw_number)
        ticket_id = str(ticket.get("ticketId") or "")
        if not ticket_id or ticket_id in seen_ticket_ids:
            raise HTTPException(status_code=409, detail="A ticket cannot be used more than once.")
        seen_ticket_ids.add(ticket_id)
        resolved.append((ticket, name, tier))

    for collection in ("winners", "prizes", "draw_results"):
        for existing in db.get(collection, []):
            if not isinstance(existing, dict):
                continue
            existing_draw_id = str(
                existing.get("auditRef") or existing.get("drawId") or ""
            ).strip()
            if existing_draw_id == exclude_draw_id:
                continue
            existing_ticket_id = str(existing.get("winningTicketId") or "").strip()
            if existing_ticket_id in seen_ticket_ids:
                raise HTTPException(
                    status_code=409,
                    detail="That ticket has already been used for a winner.",
                )
    return draw_at, tiktok_url, resolved


def _build_manual_winner_rows(
    *,
    lottery: dict[str, Any],
    draw_id: str,
    draw_at: datetime,
    tiktok_url: str,
    operator_name: str,
    winners: list[tuple[dict[str, Any], str, int]],
    note: str,
    winner_city: str = "",
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    draw_at_eat = draw_at.astimezone(timezone(timedelta(hours=3)))
    draw_at_local = draw_at_eat.strftime("%Y-%m-%dT%H:%M")
    draw_display = format_eat_draw_display(draw_at_local)
    winner_rows: list[dict[str, Any]] = []
    result_rows: list[dict[str, Any]] = []
    prize_rows: list[dict[str, Any]] = []
    for ticket, prize_name, tier in winners:
        ticket_number = str(ticket.get("ticketNumber") or "")
        public_name, initials = _public_winner_name(
            str(ticket.get("participantName") or "")
        )
        city = str(
            (winner_city if tier == 1 else "")
            or ticket.get("city")
            or ticket.get("location")
            or ""
        )
        sub_city = str(ticket.get("subCity") or ticket.get("neighborhood") or "")
        common = {
            "drawId": draw_id,
            "lotteryId": str(lottery.get("id") or ""),
            "vehicle": str(lottery.get("name") or ""),
            "carWon": prize_name,
            "prizeName": prize_name,
            "prizeTier": tier,
            "ticketNumber": ticket_number,
            "winningTicketId": str(ticket.get("ticketId") or ""),
            "orderId": str(ticket.get("orderId") or ""),
            "participantName": public_name,
            "maskedName": public_name,
            "initials": initials,
            "maskedPhone": str(ticket.get("maskedPhone") or ""),
            "country": str(ticket.get("country") or ""),
            "location": city,
            "city": city,
            "region": city or str(ticket.get("country") or ""),
            "drawDate": draw_display,
            "timestampDisplay": draw_display,
            "drawAt": draw_at.isoformat(),
            "prizeValueEtb": int(lottery.get("marketValueEtb") or 0),
            "tiktokUrl": tiktok_url,
            "source": "manual",
            "operatorName": operator_name,
            "note": note.strip(),
            "claimStatus": "Assigned",
            "status": "PUBLISHED",
            "outcomeStatus": "REGISTERED_MATCH",
            "combination": ticket_number,
            "displayCombination": f"#{ticket_number}",
        }
        if sub_city:
            common["subCity"] = sub_city
        winner_rows.append({"auditRef": draw_id, **common})
        result_rows.append(
            {
                **common,
                "roundNumber": tier,
                "prizeTierAm": "",
                "attemptNumber": 0,
            }
        )
        prize_rows.append(
            {
                **common,
                "prizeId": f"{draw_id}-{tier}",
                "winningCombination": ticket_number,
                "awardedAt": draw_display,
            }
        )
    if winner_rows:
        winner_rows[0]["extraWinners"] = [
            {"ticketNumber": row["ticketNumber"], "prizeName": row["prizeName"]}
            for row in winner_rows[1:]
        ]
    return winner_rows, result_rows, prize_rows


def _replace_manual_draw_records(
    db: dict[str, Any],
    record: dict[str, Any],
    winner_rows: list[dict[str, Any]],
    result_rows: list[dict[str, Any]],
    prize_rows: list[dict[str, Any]],
) -> None:
    draw_id = _manual_draw_id(record)
    db["winners"] = [
        item
        for item in db.get("winners", [])
        if str(item.get("auditRef") or item.get("drawId") or "") != draw_id
    ]
    db["draw_results"] = [
        item
        for item in db.get("draw_results", [])
        if str(item.get("drawId") or "") != draw_id
    ]
    db["prizes"] = [
        item
        for item in db.get("prizes", [])
        if str(item.get("drawId") or "") != draw_id
    ]
    db.setdefault("winners", []).extend(winner_rows)
    db.setdefault("draw_results", []).extend(result_rows)
    db.setdefault("prizes", []).extend(prize_rows)
    record["winners"] = winner_rows


def _manual_winner_notification(
    db: dict[str, Any],
    *,
    title: str,
    message: str,
    created_by: str,
    lottery_id: str,
    draw_id: str,
) -> None:
    notifications = db.setdefault("admin_notifications", [])
    notifications.insert(
        0,
        {
            "id": f"MANUAL-{secrets.token_hex(8).upper()}",
            "type": "MANUAL_WINNER_UPDATE",
            "title": title,
            "message": message,
            "status": "SENT",
            "createdAt": datetime.now(timezone.utc).isoformat(),
            "createdBy": created_by,
            "lotteryId": lottery_id,
            "drawId": draw_id,
        },
    )


def _public_winner_records(db: dict[str, Any]) -> list[dict[str, Any]]:
    voided_draw_ids = {
        _manual_draw_id(record)
        for record in db.get("manual_draws", [])
        if isinstance(record, dict) and str(record.get("status") or "").upper() == "VOID"
    }
    return _customer_public_location_record(
        [
            winner
            for winner in get_real_draw_winners(db)
            if str(winner.get("auditRef") or winner.get("drawId") or "")
            not in voided_draw_ids
        ]
    )


@app.get("/api/operator/manual-winner-data")
def get_operator_manual_winner_data(request: Request):
    db = store.get_all()
    staff = _require_operator(_current_staff_user(request, db))
    owned_ids = _operator_lottery_ids(db, staff)
    eligible_lotteries = []
    for lottery in db.get("lotteries", []):
        lottery_id = str(lottery.get("id") or "")
        if (
            lottery_id not in owned_ids
            or str(lottery.get("status") or "").lower() not in ("active", "paused")
            or _manual_draw_has_winner(db, lottery_id)
        ):
            continue
        sold_count = len(get_lottery_registered_tickets(db, lottery_id))
        eligible_lotteries.append(
            {
                "id": lottery_id,
                "name": str(lottery.get("name") or ""),
                "status": str(lottery.get("status") or ""),
                "soldCount": sold_count,
                "totalTickets": int(lottery.get("totalTickets") or 0),
                "prizeName": str(lottery.get("name") or ""),
                "prizes": (
                    list(_prize_configuration(db, lottery_id).get("prizes") or [])
                    if _prize_configuration(db, lottery_id)
                    else []
                ),
                "progressPercent": round(
                    sold_count * 100 / max(1, int(lottery.get("totalTickets") or 1))
                ),
            }
        )
    manual_draws = [
        record
        for record in db.get("manual_draws", [])
        if isinstance(record, dict) and str(record.get("lotteryId") or "") in owned_ids
    ]
    return {"lotteries": eligible_lotteries, "winners": manual_draws}


@app.get("/api/operator/lotteries/{lottery_id}/manual-winner-preview")
def preview_operator_manual_winner(
    lottery_id: str,
    request: Request,
    ticketNumber: str,
    correctionDrawId: str | None = None,
):
    db = store.get_all()
    staff = _require_operator(_current_staff_user(request, db))
    if lottery_id not in _operator_lottery_ids(db, staff):
        raise HTTPException(status_code=403, detail="Forbidden for this lottery.")
    lottery = next(
        (item for item in db.get("lotteries", []) if str(item.get("id") or "") == lottery_id),
        None,
    )
    if not lottery:
        raise HTTPException(status_code=404, detail="Lottery not found.")
    if correctionDrawId:
        record = next(
            (
                item
                for item in db.get("manual_draws", [])
                if isinstance(item, dict) and _manual_draw_id(item) == correctionDrawId
            ),
            None,
        )
        if (
            not record
            or str(record.get("lotteryId") or "") != lottery_id
            or not _operator_owns_record(
                db,
                staff,
                record.get("operatorEmail"),
                record.get("operatorUid"),
            )
        ):
            raise HTTPException(status_code=403, detail="Forbidden for this winner.")
        try:
            created_at = datetime.fromisoformat(
                str(record.get("createdAt") or "").replace("Z", "+00:00")
            ).astimezone(timezone.utc)
        except ValueError:
            raise HTTPException(
                status_code=403,
                detail="Only admins can correct winners after 24 hours.",
            )
        if datetime.now(timezone.utc) - created_at > timedelta(hours=24):
            raise HTTPException(
                status_code=403,
                detail="Only admins can correct winners after 24 hours.",
            )
    elif _manual_draw_has_winner(db, lottery_id):
        raise HTTPException(status_code=409, detail="This lottery already has a winner.")
    ticket = _resolve_manual_winner_ticket(db, lottery, ticketNumber)
    return {
        "lottery": {"id": lottery_id, "name": str(lottery.get("name") or "")},
        "ticket": {
            "ticketNumber": ticket["ticketNumber"],
            "ticketId": ticket["ticketId"],
            "participantName": ticket["participantName"],
            "maskedPhone": ticket["maskedPhone"],
            "country": ticket.get("country") or "",
            "city": ticket.get("city") or ticket.get("location") or "",
            "subCity": ticket.get("subCity") or "",
            "location": ticket.get("location") or "",
            "region": _winner_location_display(ticket),
            "orderReference": ticket["orderId"],
        },
    }


def _record_manual_winner(
    db: dict[str, Any],
    lottery: dict[str, Any],
    staff: dict[str, Any],
    request: Request,
    payload: ManualWinnerPayload,
) -> dict[str, Any]:
    draw_at, tiktok_url, resolved = _manual_winner_inputs(db, lottery, payload)
    draw_id = f"MAN-{uuid.uuid4().hex[:12].upper()}"
    operator_email = normalize_operator_email(staff.get("email"))
    operator_name = _operator_display_name(db, operator_email)
    winner_rows, result_rows, prize_rows = _build_manual_winner_rows(
        lottery=lottery,
        draw_id=draw_id,
        draw_at=draw_at,
        tiktok_url=tiktok_url,
        operator_name=operator_name,
        winners=resolved,
        note=payload.note,
        winner_city=payload.winnerCity.strip(),
    )
    now = datetime.now(timezone.utc).isoformat()
    record = {
        "id": draw_id,
        "drawId": draw_id,
        "lotteryId": str(lottery.get("id") or ""),
        "vehicle": str(lottery.get("name") or ""),
        "operatorEmail": operator_email,
        "operatorUid": _operator_uid_for_staff(db, staff),
        "operatorName": operator_name,
        "source": "manual",
        "status": "PUBLISHED",
        "drawAt": draw_at.isoformat(),
        "tiktokUrl": tiktok_url,
        "note": payload.note.strip(),
        "createdAt": now,
        "winners": winner_rows,
    }
    lottery["status"] = "completed"
    lottery["winnerDrawId"] = draw_id
    db.setdefault("manual_draws", []).insert(0, record)
    _replace_manual_draw_records(db, record, winner_rows, result_rows, prize_rows)
    client_ip = request.client.host if request.client else ""
    append_operator_audit_log(
        db,
        action="MANUAL_WINNER_RECORDED",
        actor_email=operator_email,
        actor_role="operator",
        lottery_id=str(lottery.get("id") or ""),
        draw_id=draw_id,
        summary=f"Recorded manual winner for {lottery.get('name')}: ticket #{resolved[0][0]['ticketNumber']}.",
        details=json.dumps(
            {"ip": client_ip, "tiktokUrl": tiktok_url, "source": "manual"},
            ensure_ascii=False,
        ),
    )
    for ticket, prize_name, _tier in resolved:
        append_customer_message(
            db,
            msg_type="MANUAL_WINNER_RECORDED",
            recipient_phone=str(ticket.get("phoneNumber") or ""),
            participant_name=str(ticket.get("participantName") or ""),
            lottery_id=str(lottery.get("id") or ""),
            car_name=prize_name,
            order_id=str(ticket.get("orderId") or ""),
            ticket_numbers=[str(ticket.get("ticketNumber") or "")],
            title="Congratulations, you are a winner!",
            body=(
                f"Congratulations, your ticket #{ticket.get('ticketNumber')} won "
                f"{prize_name}. Watch the live draw: {tiktok_url}"
            ),
        )
    store.save_all(db)
    return {"winner": winner_rows[0], "draw": record, "results": result_rows}


@app.post("/api/operator/manual-winners")
def create_operator_manual_winner(
    request: Request,
    payload: ManualWinnerPayload,
):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin.")
    with ORDER_TX_LOCK:
        db = store.get_all()
        staff = _require_operator(_current_staff_user(request, db))
        lottery_id = payload.lotteryId.strip()
        if lottery_id not in _operator_lottery_ids(db, staff):
            raise HTTPException(status_code=403, detail="Forbidden for this lottery.")
        lottery = next(
            (item for item in db.get("lotteries", []) if str(item.get("id") or "") == lottery_id),
            None,
        )
        if not lottery:
            raise HTTPException(status_code=404, detail="Lottery not found.")
        if _manual_draw_has_winner(db, lottery_id):
            raise HTTPException(status_code=409, detail="This lottery already has a winner.")
        if str(lottery.get("status") or "").lower() not in ("active", "paused"):
            raise HTTPException(status_code=409, detail="This lottery cannot accept a winner.")
        return _record_manual_winner(db, lottery, staff, request, payload)


def _apply_manual_winner_correction(
    db: dict[str, Any],
    record: dict[str, Any],
    lottery: dict[str, Any],
    staff: dict[str, Any],
    request: Request,
    payload: ManualWinnerCorrectionPayload,
) -> dict[str, Any]:
    draw_id = _manual_draw_id(record)
    if str(record.get("status") or "").upper() == "VOID":
        raise HTTPException(status_code=409, detail="A voided winner cannot be corrected.")
    draw_at, tiktok_url, resolved = _manual_winner_inputs(
        db,
        lottery,
        payload,
        exclude_draw_id=draw_id,
    )
    if _manual_draw_has_winner(db, str(lottery.get("id") or ""), exclude_draw_id=draw_id):
        raise HTTPException(status_code=409, detail="This lottery already has another winner.")
    previous_record = json.dumps(record, ensure_ascii=False, sort_keys=True, default=str)
    operator_name = str(record.get("operatorName") or _operator_display_name(db, record.get("operatorEmail", "")))
    winner_rows, result_rows, prize_rows = _build_manual_winner_rows(
        lottery=lottery,
        draw_id=draw_id,
        draw_at=draw_at,
        tiktok_url=tiktok_url,
        operator_name=operator_name,
        winners=resolved,
        note=payload.note,
        winner_city=payload.winnerCity.strip(),
    )
    record.update(
        {
            "drawAt": draw_at.isoformat(),
            "tiktokUrl": tiktok_url,
            "note": payload.note.strip(),
            "status": "PUBLISHED",
            "correctedAt": datetime.now(timezone.utc).isoformat(),
            "correctionReason": payload.reason.strip(),
            "winners": winner_rows,
        }
    )
    _replace_manual_draw_records(db, record, winner_rows, result_rows, prize_rows)
    client_ip = request.client.host if request.client else ""
    append_operator_audit_log(
        db,
        action="MANUAL_WINNER_CORRECTED",
        actor_email=staff["email"],
        actor_role="admin" if staff["is_admin"] else "operator",
        lottery_id=str(lottery.get("id") or ""),
        draw_id=draw_id,
        summary=f"Corrected manual winner for {lottery.get('name')}; reason: {payload.reason.strip()}",
        details=json.dumps(
            {
                "ip": client_ip,
                "previousRecord": json.loads(previous_record),
                "tiktokUrl": tiktok_url,
                "reason": payload.reason.strip(),
            },
            ensure_ascii=False,
            default=str,
        ),
    )
    if not staff["is_admin"]:
        _manual_winner_notification(
            db,
            title="Operator corrected a manual winner",
            message=(
                f"{staff['email']} corrected winner {draw_id} for {lottery.get('name')}. "
                f"Reason: {payload.reason.strip()}"
            ),
            created_by=staff["email"],
            lottery_id=str(lottery.get("id") or ""),
            draw_id=draw_id,
        )
    store.save_all(db)
    return {"winner": winner_rows[0], "draw": record, "results": result_rows}


@app.patch("/api/operator/manual-winners/{draw_id}")
def correct_operator_manual_winner(
    draw_id: str,
    request: Request,
    payload: ManualWinnerCorrectionPayload,
):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin.")
    with ORDER_TX_LOCK:
        db = store.get_all()
        staff = _require_operator(_current_staff_user(request, db))
        record = next(
            (
                item
                for item in db.get("manual_draws", [])
                if isinstance(item, dict) and _manual_draw_id(item) == draw_id
            ),
            None,
        )
        if not record:
            raise HTTPException(status_code=404, detail="Manual winner not found.")
        owned_ids = _operator_lottery_ids(db, staff)
        if (
            str(record.get("lotteryId") or "") not in owned_ids
            or not _operator_owns_record(
                db,
                staff,
                record.get("operatorEmail"),
                record.get("operatorUid"),
            )
        ):
            raise HTTPException(status_code=403, detail="Forbidden for this winner.")
        try:
            created_at = datetime.fromisoformat(
                str(record.get("createdAt") or "").replace("Z", "+00:00")
            ).astimezone(timezone.utc)
        except ValueError:
            raise HTTPException(
                status_code=403,
                detail="Only admins can correct winners after 24 hours.",
            )
        if datetime.now(timezone.utc) - created_at > timedelta(hours=24):
            raise HTTPException(
                status_code=403,
                detail="Only admins can correct winners after 24 hours.",
            )
        lottery = next(
            (
                item
                for item in db.get("lotteries", [])
                if str(item.get("id") or "") == str(record.get("lotteryId") or "")
            ),
            None,
        )
        if not lottery:
            raise HTTPException(status_code=404, detail="Lottery not found.")
        return _apply_manual_winner_correction(db, record, lottery, staff, request, payload)


@app.patch("/api/admin/manual-winners/{draw_id}")
def correct_admin_manual_winner(
    draw_id: str,
    request: Request,
    payload: ManualWinnerCorrectionPayload,
):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin.")
    with ORDER_TX_LOCK:
        db = store.get_all()
        staff = _require_admin(_current_staff_user(request, db))
        record = next(
            (
                item
                for item in db.get("manual_draws", [])
                if isinstance(item, dict) and _manual_draw_id(item) == draw_id
            ),
            None,
        )
        if not record:
            raise HTTPException(status_code=404, detail="Manual winner not found.")
        lottery = next(
            (
                item
                for item in db.get("lotteries", [])
                if str(item.get("id") or "") == str(record.get("lotteryId") or "")
            ),
            None,
        )
        if not lottery:
            raise HTTPException(status_code=404, detail="Lottery not found.")
        return _apply_manual_winner_correction(db, record, lottery, staff, request, payload)


@app.post("/api/admin/manual-winners/{draw_id}/void")
def void_admin_manual_winner(
    draw_id: str,
    request: Request,
    payload: ManualWinnerVoidPayload,
):
    if not _verify_same_origin_ajax(request):
        raise HTTPException(status_code=403, detail="Invalid request origin.")
    with ORDER_TX_LOCK:
        db = store.get_all()
        staff = _require_admin(_current_staff_user(request, db))
        record = next(
            (
                item
                for item in db.get("manual_draws", [])
                if isinstance(item, dict) and _manual_draw_id(item) == draw_id
            ),
            None,
        )
        if not record:
            raise HTTPException(status_code=404, detail="Manual winner not found.")
        record["status"] = "VOID"
        record["voidedAt"] = datetime.now(timezone.utc).isoformat()
        record["voidReason"] = payload.reason.strip()
        for collection in ("winners", "prizes", "draw_results"):
            for item in db.get(collection, []):
                if str(item.get("auditRef") or item.get("drawId") or "") == draw_id:
                    item["status"] = "VOID"
                    item["voidReason"] = payload.reason.strip()
        append_operator_audit_log(
            db,
            action="MANUAL_WINNER_VOIDED",
            actor_email=staff["email"],
            actor_role="admin",
            lottery_id=str(record.get("lotteryId") or ""),
            draw_id=draw_id,
            summary=f"Voided manual winner {draw_id}; reason: {payload.reason.strip()}",
            details=json.dumps(
                {
                    "ip": request.client.host if request.client else "",
                    "reason": payload.reason.strip(),
                },
                ensure_ascii=False,
            ),
        )
        store.save_all(db)
    return {"success": True, "drawId": draw_id, "status": "VOID"}


def _set_prize_claim_status(
    db: dict[str, Any],
    staff: dict[str, Any],
    prize_id: str,
    payload: PrizeClaimStatusPayload,
) -> dict[str, Any]:
    prize = next((p for p in db.get("prizes", []) if p.get("prizeId") == prize_id), None)
    if not prize:
        raise HTTPException(status_code=404, detail="Prize record not found.")

    if not staff["is_admin"] and str(prize.get("lotteryId") or "") not in _operator_lottery_ids(db, staff):
        raise HTTPException(status_code=403, detail="Forbidden for this prize.")

    updates = payload.model_dump(exclude_none=True)
    if not updates:
        raise HTTPException(status_code=422, detail="Provide a prize status update.")
    prize.update(updates)
    append_operator_audit_log(
        db,
        action="PRIZE_STATUS_UPDATED",
        actor_email=staff["email"],
        actor_role="admin" if staff["is_admin"] else "operator",
        lottery_id=prize.get("lotteryId"),
        draw_id=prize.get("drawId"),
        summary=(
            f"Updated prize {prize.get('prizeId')} ({prize.get('vehicle')}) status: "
            + ", ".join(f"{key}={value}" for key, value in updates.items())
            + "."
        ),
    )
    store.save_all(db)
    return {"prize": _sanitize_prize(prize)}


@app.patch("/api/prizes/{prize_id}")
def update_prize_claim_status(
    prize_id: str,
    request: Request,
    payload: PrizeClaimStatusPayload,
):
    db = store.get_all()
    staff = _current_staff_user(request, db)
    if not staff:
        raise HTTPException(status_code=401, detail="Unauthorized.")
    return _set_prize_claim_status(db, staff, prize_id, payload)


@app.patch("/api/operator/prizes/{prize_id}")
def update_operator_prize_claim_status(
    prize_id: str,
    request: Request,
    payload: PrizeClaimStatusPayload,
):
    db = store.get_all()
    staff = _require_operator(_current_staff_user(request, db))
    return _set_prize_claim_status(db, staff, prize_id, payload)


@app.get("/api/results")
def list_draw_results(
    request: Request,
    lotteryId: str | None = None,
    outcomeStatus: str | None = None,
):
    db = store.get_all()
    results = db.get("draw_results", [])
    staff = _current_staff_user(request, db)
    if staff and not staff["is_admin"]:
        owned_ids = _operator_lottery_ids(db, staff)
        results = [
            result
            for result in results
            if str(result.get("lotteryId") or "") in owned_ids
        ]
    if lotteryId:
        results = [r for r in results if r.get("lotteryId") == lotteryId]
    if outcomeStatus:
        results = [r for r in results if r.get("outcomeStatus") == outcomeStatus]
    return {"results": results}


@app.post("/api/draws")
def execute_draw(request: Request, payload: DrawExecutePayload):
    _require_automated_draw_enabled()
    with ORDER_TX_LOCK:
        db = store.get_all()
        expired_cleaned = cleanup_expired_pending_orders(db)
        staff = _current_staff_user(request, db)
        if not staff:
            if expired_cleaned:
                store.save_all(db)
            raise HTTPException(status_code=401, detail="Unauthorized.")

        lottery = next((l for l in db["lotteries"] if l["id"] == payload.lotteryId), None)
        if not lottery:
            if expired_cleaned:
                store.save_all(db)
            raise HTTPException(status_code=404, detail="Lottery not found.")
        if not staff["is_admin"] and lottery["id"] not in _operator_lottery_ids(db, staff):
            if expired_cleaned:
                store.save_all(db)
            raise HTTPException(status_code=403, detail="Forbidden.")

        if lottery.get("status") == "drawn":
            if expired_cleaned:
                store.save_all(db)
            raise HTTPException(status_code=409, detail="Draw already completed for this lottery.")
        if _manual_draw_has_winner(db, str(lottery.get("id") or "")):
            if expired_cleaned:
                store.save_all(db)
            raise HTTPException(status_code=409, detail="This lottery already has a winner.")

        draw_lock = db.get("draw_locks", {}).get(lottery["id"])
        if not draw_lock or draw_lock.get("lockId") != payload.lockId or draw_lock.get("status") != "locked":
            if expired_cleaned:
                store.save_all(db)
            raise HTTPException(status_code=409, detail="Lock the confirmed ticket pool before spinning.")
        locked_entries = draw_lock.get("entries", [])
        if not locked_entries:
            if expired_cleaned:
                store.save_all(db)
            raise HTTPException(
                status_code=400,
                detail="The locked ticket pool is empty.",
            )

        used_ticket_ids = set(draw_lock.get("usedTicketIds", []))
        available_entries = [
            item for item in locked_entries
            if str(item.get("ticketId") or "") not in used_ticket_ids
        ]
        if not available_entries:
            if expired_cleaned:
                store.save_all(db)
            raise HTTPException(status_code=409, detail="No unused tickets remain in the locked pool.")

        clean_observer = payload.observer.strip() or "Addis Notary & Audit LLP"
        clean_city = payload.winnerCity.strip() or "Addis Ababa"
        try:
            draw = draw_digit_by_digit_winners(available_entries)
        except ValueError as exc:
            if expired_cleaned:
                store.save_all(db)
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except RuntimeError as exc:
            if expired_cleaned:
                store.save_all(db)
            raise HTTPException(status_code=503, detail=str(exc)) from exc

        outcome = record_digit_by_digit_draw(
            db,
            lottery,
            draw,
            locked_count=len(locked_entries),
            actor_email=staff["email"],
            operator_email=_normalize_operator_email(
                staff["email"] if not staff["is_admin"] else lottery.get("operatorEmail")
            ),
            observer_name=clean_observer,
            winner_city=clean_city,
        )
        draw_lock.setdefault("usedTicketIds", []).extend(
            str(winner["winningTicketId"]) for winner in outcome["prizeWinners"]
        )
        draw_lock["status"] = "completed"
        draw_lock["result"] = outcome
        latest_draw = outcome["latestDraw"]
        append_operator_audit_log(
            db,
            action="OFFICIAL_DRAW_EXECUTED",
            actor_email=staff["email"],
            actor_role="admin" if staff["is_admin"] else "operator",
            lottery_id=lottery["id"],
            draw_id=latest_draw["drawId"],
            summary=(
                f"Executed digit-by-digit three-prize draw {latest_draw['drawId']} for {lottery['name']}. "
                f"Locked pool: {len(locked_entries):,}; attempts: {len(outcome['drawAttempts']):,}; "
                f"winners: {', '.join(winner['ticketNumber'] for winner in outcome['prizeWinners'])}."
            ),
            details=f"drawTimestamp={latest_draw['drawTimestamp']}; lockedParticipantCount={len(locked_entries)}",
        )
        store.save_all(db)

        return {
            **outcome,
            "lockedAt": draw_lock["lockedAt"],
            "winnerCity": clean_city,
            "observer": clean_observer,
            "prizeRecord": _sanitize_prize(outcome["prizeRecord"]),
            "prizeRecords": _sanitize_prizes(outcome["prizeRecords"]),
        }


@app.post("/api/draws/backup")
def draw_backup_winner(request: Request, payload: DrawBackupPayload):
    _require_automated_draw_enabled()
    with ORDER_TX_LOCK:
        db = store.get_all()
        staff = _current_staff_user(request, db)
        if not staff:
            raise HTTPException(status_code=401, detail="Unauthorized.")
        lottery = next((l for l in db["lotteries"] if l["id"] == payload.lotteryId), None)
        if not lottery:
            raise HTTPException(status_code=404, detail="Lottery not found.")
        if not staff["is_admin"] and lottery["id"] not in _operator_lottery_ids(db, staff):
            raise HTTPException(status_code=403, detail="Forbidden.")
        if _manual_draw_for_lottery(db, str(lottery.get("id") or "")):
            raise HTTPException(status_code=409, detail="This lottery has a manually recorded winner.")
        draw_lock = db.get("draw_locks", {}).get(lottery["id"])
        if not draw_lock or draw_lock.get("lockId") != payload.lockId or draw_lock.get("status") != "completed":
            raise HTTPException(status_code=409, detail="Complete the official draw before selecting a backup winner.")
        used_ticket_ids = set(draw_lock.get("usedTicketIds", []))
        available_entries = [
            item for item in draw_lock.get("entries", [])
            if str(item.get("ticketId") or "") not in used_ticket_ids
        ]
        if not available_entries:
            raise HTTPException(status_code=409, detail="No unused tickets remain in the locked pool.")
        selected = available_entries[secrets.randbelow(len(available_entries))]
        latest = db.get("latest_draw") or {}
        outcome = record_one_spin_winner(
            db,
            lottery,
            selected,
            locked_count=len(draw_lock.get("entries", [])),
            actor_email=staff["email"],
            operator_email=_normalize_operator_email(
                staff["email"] if not staff["is_admin"] else lottery.get("operatorEmail")
            ),
            observer_name=str(latest.get("observer") or "Addis Notary & Audit LLP"),
            winner_city=str(selected.get("location") or latest.get("winnerCity") or "Location pending confirmation"),
            backup=True,
        )
        draw_lock.setdefault("usedTicketIds", []).append(str(selected["ticketId"]))
        draw_lock["backupResults"] = [outcome] + draw_lock.get("backupResults", [])
        append_operator_audit_log(
            db,
            action="BACKUP_WINNER_SELECTED",
            actor_email=staff["email"],
            actor_role="admin" if staff["is_admin"] else "operator",
            lottery_id=lottery["id"],
            draw_id=outcome["drawId"],
            summary=f"Selected backup winner {outcome['winningTicketId']} for {lottery['name']}.",
            details=f"lockedParticipantCount={len(draw_lock.get('entries', []))}",
        )
        store.save_all(db)
        return {
            **outcome,
            "lockedAt": draw_lock["lockedAt"],
            "winnerRecord": outcome["winnerRecord"],
            "auditRecord": outcome["auditRecord"],
            "prizeRecord": _sanitize_prize(outcome["prizeRecord"]),
        }


@app.post("/api/draws/winner-sms")
def send_draw_winner_sms(request: Request, payload: DrawWinnerSmsPayload):
    _require_automated_draw_enabled()
    db = store.get_all()
    staff = _current_staff_user(request, db)
    if not staff:
        raise HTTPException(status_code=401, detail="Unauthorized.")
    lottery = next((l for l in db["lotteries"] if l["id"] == payload.lotteryId), None)
    if not lottery:
        raise HTTPException(status_code=404, detail="Lottery not found.")
    if not staff["is_admin"] and lottery["id"] not in _operator_lottery_ids(db, staff):
        raise HTTPException(status_code=403, detail="Forbidden.")
    if _manual_draw_for_lottery(db, str(lottery.get("id") or "")):
        raise HTTPException(status_code=409, detail="Winner SMS is not available for a manual winner.")
    draw_lock = db.get("draw_locks", {}).get(lottery["id"])
    if not draw_lock or draw_lock.get("lockId") != payload.lockId:
        raise HTTPException(status_code=404, detail="Draw record not found.")
    all_results = [draw_lock.get("result"), *draw_lock.get("backupResults", [])]
    winner = None
    for result in all_results:
        if not result:
            continue
        prize_winners = result.get("prizeWinners", [])
        matched_prize = next(
            (
                item
                for item in prize_winners
                if item.get("winningTicketId") == payload.ticketId
            ),
            None,
        )
        if matched_prize:
            locked_entry = next(
                (
                    item
                    for item in draw_lock.get("entries", [])
                    if str(item.get("ticketId") or "") == payload.ticketId
                ),
                {},
            )
            winner = {
                **matched_prize,
                "drawId": result.get("drawId"),
                "phoneNumber": locked_entry.get("phoneNumber", ""),
            }
            break
        if result.get("winningTicketId") == payload.ticketId:
            winner = result
            break
    if not winner:
        raise HTTPException(status_code=404, detail="Winner ticket not found in this locked draw.")
    sms_body = (
        f"Congratulations {winner.get('participantName') or 'Winner'}! "
        f"Ticket {winner.get('winningTicketId')} won the {lottery['name']}. "
        "Our team will contact you shortly."
    )
    delivery = _send_admin_notification_sms(str(winner.get("phoneNumber") or ""), sms_body)
    if delivery["status"] != "SENT":
        raise HTTPException(status_code=503, detail=delivery["error"] or "Unable to send winner SMS.")
    audit_db = store.get_all()
    append_operator_audit_log(
        audit_db,
        action="WINNER_SMS_SENT",
        actor_email=staff["email"],
        actor_role="admin" if staff["is_admin"] else "operator",
        lottery_id=lottery["id"],
        draw_id=str(winner.get("drawId") or ""),
        summary=f"Sent winner notification SMS for ticket {payload.ticketId}.",
        details=f"provider={delivery['provider']}",
    )
    store.save_all(audit_db)
    return {"sent": True, "provider": delivery["provider"]}


@app.patch("/api/inquiries/{inquiry_id}")
def update_inquiry_status(inquiry_id: str, request: Request, payload: InquiryStatusPayload):
    db = store.get_all()
    staff = _current_staff_user(request, db)
    if not staff or not staff["is_admin"]:
        raise HTTPException(status_code=403, detail="Admin access required.")

    inq = next((i for i in db["inquiries"] if i["id"] == inquiry_id), None)
    if not inq:
        raise HTTPException(status_code=404, detail="Inquiry not found.")
    inq["status"] = payload.status
    store.save_all(db)
    return inq


@app.post("/api/operators")
def add_operator(request: Request, payload: OperatorGrantPayload):
    db = store.get_all()
    staff = _current_admin_user(request, db)
    if not staff or not staff["is_admin"]:
        raise HTTPException(status_code=403, detail="Admin access required.")
    clean_email = _normalize_operator_email(payload.email)
    clean_phone = normalize_phone_key(payload.phoneNumber or "")
    matching_email_operators = [
        operator
        for operator in db.get("operators", [])
        if _normalize_operator_email(operator.get("email")) == clean_email
    ]
    matching_phone_operators = [
        operator
        for operator in db.get("operators", [])
        if (
            clean_phone
            and normalize_phone_key(
                operator.get("compactPhone")
                or operator.get("phoneNumber")
                or ""
            ) == clean_phone
        )
    ]
    matching_operators = matching_email_operators + [
        operator
        for operator in matching_phone_operators
        if not any(operator is email_operator for email_operator in matching_email_operators)
    ]
    if len(matching_operators) > 1:
        raise HTTPException(
            status_code=409,
            detail="More than one operator matches this login ID. Resolve the duplicate before changing its password.",
        )
    if matching_email_operators:
        operator = matching_email_operators[0]
        operator["email"] = clean_email
        if clean_phone:
            operator["phoneNumber"] = normalize_ethio_phone(payload.phoneNumber or "")
            operator["compactPhone"] = clean_phone
        operator["password_hash"] = _hash_operator_password(payload.password)
        operator["mustChangePassword"] = False
        operator["passwordResetAt"] = datetime.now(timezone.utc).isoformat()
        store.save_all(db)
        return {
            **_safe_operator_record(operator),
            "loginId": operator.get("email") or operator.get("phoneNumber", ""),
        }
    if matching_phone_operators:
        raise HTTPException(
            status_code=409,
            detail="An operator with this phone number already exists.",
        )

    duplicate_email = next(
        (
            operator
            for operator in db.get("operators", [])
            if _normalize_operator_email(operator.get("email")) == clean_email
            and operator.get("uid") != payload.uid.strip()
        ),
        None,
    )
    if not duplicate_email:
        duplicate_email = next(
            (
                application
                for application in db.get("operator_applications", [])
                if _normalize_operator_email(application.get("email")) == clean_email
                and application.get("id") != payload.uid.strip()
            ),
            None,
        )
    if duplicate_email:
        raise HTTPException(
            status_code=409,
            detail="An operator with this email address already exists.",
        )

    duplicate_phone = None
    if clean_phone:
        existing_applications = [
            a
            for a in db.get("operator_applications", [])
            if (
                normalize_phone_key(a.get("compactPhone"))
                or normalize_phone_key(a.get("phoneNumber"))
            ) == clean_phone
        ]
        duplicate_phone = next(
            (
                record
                for record in existing_applications
                if record
            ),
            None,
        )
    if duplicate_phone:
        raise HTTPException(
            status_code=409,
            detail="An operator with this phone number already exists.",
        )
    if payload.phoneNumber and not clean_phone:
        raise HTTPException(status_code=400, detail="Enter a valid Ethiopian phone number.")

    phone_number = normalize_ethio_phone(payload.phoneNumber or "") if payload.phoneNumber else ""
    compact_phone = normalize_phone_key(phone_number) if phone_number else ""
    record = {
        "uid": payload.uid.strip(),
        "email": clean_email,
        "name": payload.label.strip(),
        "phoneNumber": phone_number,
        "compactPhone": compact_phone,
        "grantedBy": staff["email"],
        "password_hash": _hash_operator_password(payload.password),
        "mustChangePassword": False,
    }
    db["operators"] = [o for o in db["operators"] if o["uid"] != record["uid"]]
    db["operators"].insert(0, record)
    store.save_all(db)
    return {
        **_safe_operator_record(record),
        "loginId": clean_email,
    }


@app.post("/api/operators/{uid}/reset-password")
def reset_operator_password(
    uid: str,
    request: Request,
    payload: OperatorPasswordResetPayload,
):
    db = store.get_all()
    staff = _current_admin_user(request, db)
    if not staff or not staff["is_admin"]:
        raise HTTPException(status_code=403, detail="Admin access required.")

    operator = next(
        (item for item in db.get("operators", []) if str(item.get("uid") or "") == uid),
        None,
    )
    if not operator:
        raise HTTPException(status_code=404, detail="Operator not found.")

    operator["email"] = _normalize_operator_email(operator.get("email"))
    phone_number = str(operator.get("phoneNumber") or "").strip()
    phone_key = normalize_phone_key(operator.get("compactPhone")) or normalize_phone_key(phone_number)
    if phone_key:
        operator["phoneNumber"] = normalize_ethio_phone(phone_key)
        operator["compactPhone"] = phone_key
    operator["password_hash"] = _hash_operator_password(payload.newPassword)
    operator["mustChangePassword"] = False
    operator["passwordResetAt"] = datetime.now(timezone.utc).isoformat()
    store.save_all(db)

    return {
        "operator": _safe_operator_record(operator),
        "loginId": operator.get("email", ""),
    }


@app.delete("/api/operators/{uid}")
def remove_operator(uid: str, request: Request):
    db = store.get_all()
    staff = _current_staff_user(request, db)
    if not staff or not staff["is_admin"]:
        raise HTTPException(status_code=403, detail="Admin access required.")
    db["operators"] = [o for o in db["operators"] if o["uid"] != uid]
    store.save_all(db)
    return {"deleted": uid}


@app.post("/api/admins")
def add_admin(request: Request, payload: StaffGrantPayload):
    db = store.get_all()
    staff = _current_staff_user(request, db)
    if not staff or not staff["is_admin"]:
        raise HTTPException(status_code=403, detail="Admin access required.")
    record = {
        "uid": payload.uid.strip(),
        "email": payload.email.strip().lower(),
        "label": payload.label.strip(),
        "grantedBy": staff["email"],
    }
    db["admins"] = [a for a in db["admins"] if a["uid"] != record["uid"]]
    db["admins"].insert(0, record)
    store.save_all(db)
    return record


@app.delete("/api/admins/{uid}")
def remove_admin(uid: str, request: Request):
    db = store.get_all()
    staff = _current_staff_user(request, db)
    if not staff or not staff["is_admin"]:
        raise HTTPException(status_code=403, detail="Admin access required.")
    db["admins"] = [a for a in db["admins"] if a["uid"] != uid]
    store.save_all(db)
    return {"deleted": uid}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host=os.getenv("APP_HOST", "0.0.0.0"),
        port=int(os.getenv("APP_PORT", "8000")),
        reload=True,
    )
