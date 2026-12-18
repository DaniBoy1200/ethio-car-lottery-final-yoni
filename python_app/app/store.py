from __future__ import annotations

import json
import os
import re
import secrets
from datetime import datetime, timezone
from pathlib import Path
from threading import Lock
from typing import Any

SERVICE_FEE_PER_TICKET_ETB = 0
PENDING_HOLD_TTL_SECONDS = 24 * 60 * 60
MAX_PARTICIPANTS_PER_LOTTERY = 2000
TICKET_GRID_MAX = 2000
TOTAL_POSSIBLE_COMBINATIONS = 5040
MIN_PICK_DIGIT = 0
MAX_PICK_DIGIT = 9
DEFAULT_LOTTERY_TERMS = (
    "Participation is limited to eligible members, and only tickets with payments confirmed "
    "by the operator are included in the draw. Telebirr and bank transfer payments remain "
    "pending until the receipt or reference is verified; unconfirmed, duplicate, or rejected "
    "payments are not eligible. Each ticket has a number from 0001 to 2000, and winners are "
    "selected through the published transparent random draw from confirmed tickets. Draw "
    "records are retained for audit. Winners are contacted using their registered details and "
    "must complete identity and eligibility verification before handover. Vehicle or prize "
    "handover and ownership transfer are arranged with the winner after verification."
)
PRIMARY_ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "danielaklilu35@gmail.com").strip().lower()

BASE_DIR = Path(__file__).resolve().parent.parent
DB_FILE = BASE_DIR / "data" / "db.json"

SHOWROOM_IMAGE_PRESETS = [
    {
        "label": "Toyota Land Cruiser 2024 Showroom",
        "value": "/static/images/car_land_cruiser_2024_1795673879265.jpg",
    },
   
    {
        "label": "BMW X5 2024 Showroom",
        "value": "/static/images/car_bmw_x5_2024_1795673880526.jpg",
    },
    {
        "label": "Hyundai Tucson 2024 Showroom",
        "value": "/static/images/car_hyundai_tucson_2024_1795673880237.jpg",
    },
]

HERO_BANNER_IMAGE = "/static/images/hero_luxury_land_cruiser_1795673878564.jpg"


def parse_combination(raw: Any) -> tuple[int, int, int, int]:
    """Parse and validate a 4-digit combination where all 4 digits are distinct integers 0..9."""
    parts: list[str]
    if isinstance(raw, (list, tuple)):
        parts = [str(x).strip() for x in raw]
    elif isinstance(raw, str):
        cleaned = raw.strip().strip("[]")
        parts = [p for p in re.split(r"[\s,\-·•/]+", cleaned) if p]
    else:
        raise ValueError("Invalid combination format.")

    if len(parts) != 4:
        raise ValueError("Each ticket must contain exactly 4 distinct digits between 0 and 9.")

    digits: list[int] = []
    for p in parts:
        if not re.fullmatch(r"\d+", p):
            raise ValueError("All 4 ticket digits must be whole integers between 0 and 9.")
        val = int(p)
        if val < MIN_PICK_DIGIT or val > MAX_PICK_DIGIT:
            raise ValueError(
                f"Number {val} is out of range. Each number must be between {MIN_PICK_DIGIT} and {MAX_PICK_DIGIT}."
            )
        digits.append(val)

    if len(set(digits)) != 4:
        raise ValueError(
            "All 4 numbers must be distinct (0–9). Repeated digits inside the same ticket are not allowed."
        )

    return (digits[0], digits[1], digits[2], digits[3])


def format_combination(digits: tuple[int, int, int, int] | list[int]) -> str:
    return f"{int(digits[0])}-{int(digits[1])}-{int(digits[2])}-{int(digits[3])}"


def format_ticket_number3(index: int) -> str:
    n = max(1, int(index))
    return f"{n:04d}"


def parse_ticket_number_001_to_2000(raw: Any) -> str | None:
    cleaned = str(raw or "").strip().lstrip("#")
    if not re.fullmatch(r"\d{1,4}", cleaned):
        return None
    n = int(cleaned)
    if n < 1 or n > TICKET_GRID_MAX:
        return None
    return format_ticket_number3(n)


def display_combination(combo: str) -> str:
    ticket_num = parse_ticket_number_001_to_2000(combo)
    if ticket_num:
        return f"#{ticket_num}"
    try:
        d = parse_combination(combo)
        return f"[{d[0]} - {d[1]} - {d[2]} - {d[3]}]"
    except ValueError:
        return str(combo)


PAID_ORDER_STATUSES = {"PAID", "Confirmed", "Draw Scheduled", "Winner"}
PENDING_ORDER_STATUSES = {"PENDING"}


def normalize_ethio_phone(phone: str) -> str:
    """Normalize valid Ethiopian mobile numbers to canonical +251 XXX XXX XXX format."""
    raw = (phone or "").strip()
    digits = re.sub(r"\D", "", raw)
    if digits.startswith("251") and len(digits) == 12:
        local_number = digits[3:]
    elif digits.startswith("0") and len(digits) == 10 and digits[1] in ("7", "9"):
        local_number = digits[1:]
    elif len(digits) == 9 and digits[0] in ("7", "9"):
        local_number = digits
    else:
        return raw if raw.startswith("+251") else f"+251 {raw}"

    if local_number[0] not in ("7", "9"):
        return raw if raw.startswith("+251") else f"+251 {raw}"
    return f"+251 {local_number[:3]} {local_number[3:6]} {local_number[6:]}"


def normalize_phone_key(phone: str | None) -> str:
    """Canonical +251XXXXXXXXX digits-only key for strict repeat-win player exclusion."""
    raw = (phone or "").strip()
    if not raw or "*" in raw:
        return ""
    digits = re.sub(r"\D", "", raw)
    if digits.startswith("251") and len(digits) == 12:
        return f"+{digits}"
    if digits.startswith("0") and len(digits) == 10 and digits[1] in ("7", "9"):
        return f"+251{digits[1:]}"
    if len(digits) == 9 and digits[0] in ("7", "9"):
        return f"+251{digits}"
    return ""


def mask_phone_number(phone: str) -> str:
    """Mask middle digits of an Ethiopian phone number while keeping prefix and last 3 digits."""
    raw = (phone or "").strip()
    digits = re.sub(r"\D", "", raw)
    if digits.startswith("251") and len(digits) >= 12:
        # e.g. 251911482910 -> +251 911 *** 910
        return f"+251 {digits[3:6]} *** {digits[-3:]}"
    if digits.startswith("0") and len(digits) >= 10:
        return f"{digits[:4]} *** {digits[-3:]}"
    if len(digits) >= 6:
        return f"{digits[:3]} *** {digits[-3:]}"
    return "+251 9** *** ***"


def is_paid_order(order: dict[str, Any]) -> bool:
    return str(order.get("status", "Confirmed")) in PAID_ORDER_STATUSES


def is_payment_collected_order(order: dict[str, Any]) -> bool:
    return is_paid_order(order) or (
        str(order.get("status", "")).upper() == "CANCELLED"
        and str(order.get("paymentStatus", "")).upper() == "PAID"
    )


def is_pending_order(order: dict[str, Any]) -> bool:
    return (
        str(order.get("status", "")).upper() in PENDING_ORDER_STATUSES
        or str(order.get("paymentStatus", "")).upper() in PENDING_ORDER_STATUSES
    )


def get_lottery_service_fee_etb(lottery: dict[str, Any] | None) -> int:
    if not lottery:
        return SERVICE_FEE_PER_TICKET_ETB
    raw = lottery.get("serviceFeeEtb")
    if raw is None or raw == "":
        return SERVICE_FEE_PER_TICKET_ETB
    try:
        val = int(float(raw))
        return max(0, val)
    except (TypeError, ValueError):
        return SERVICE_FEE_PER_TICKET_ETB


def normalize_transaction_ref(raw: Any) -> str:
    return re.sub(r"\s+", "", str(raw or "")).upper()[:64]


def is_duplicate_active_transaction_ref(
    db: dict[str, Any],
    norm_ref: str,
    exclude_order_id: str | None = None,
) -> bool:
    if not norm_ref:
        return False
    for order in db.get("orders", []):
        if exclude_order_id and order.get("id") == exclude_order_id:
            continue
        if not is_payment_collected_order(order) and not is_pending_order(order):
            continue
        existing = normalize_transaction_ref(
            order.get("transactionRef") or order.get("telebirrRef") or ""
        )
        if existing and existing == norm_ref:
            return True
    return False


def append_operator_audit_log(
    db: dict[str, Any],
    *,
    action: str,
    actor_email: str,
    actor_role: str,
    summary: str,
    lottery_id: str | None = None,
    order_id: str | None = None,
    draw_id: str | None = None,
    details: str | None = None,
) -> dict[str, Any]:
    logs = db.setdefault("operator_audit_logs", [])
    now = datetime.now(timezone.utc)
    entry: dict[str, Any] = {
        "id": f"AUD-{int(now.timestamp() * 1000) % 1000000}-{secrets.token_hex(2).upper()}",
        "timestampIso": now.isoformat(),
        "timestampDisplay": datetime.now().strftime("%b %d, %Y · %I:%M %p").replace(" 0", " "),
        "actorEmail": actor_email,
        "actorRole": actor_role,
        "action": action,
        "summary": summary,
    }
    if lottery_id:
        entry["lotteryId"] = lottery_id
    if order_id:
        entry["orderId"] = order_id
    if draw_id:
        entry["drawId"] = draw_id
    if details:
        entry["details"] = details
    logs.insert(0, entry)
    if len(logs) > 500:
        del logs[500:]
    return entry


def append_operator_notification(
    db: dict[str, Any],
    *,
    notif_type: str,
    title: str,
    message: str,
    participant_name: str,
    phone_number: str,
    masked_phone: str,
    lottery_id: str = "",
    car_name: str = "",
    order_id: str = "",
    ticket_numbers: list[str] | None = None,
    total_paid_etb: int | None = None,
    transaction_ref: str = "",
    payment_channel: str = "",
    operator_email: str = "",
) -> dict[str, Any]:
    notifications = db.setdefault("operator_notifications", [])
    now = datetime.now(timezone.utc)
    entry: dict[str, Any] = {
        "id": f"NTF-{int(now.timestamp() * 1000) % 1000000}-{secrets.token_hex(2).upper()}",
        "type": notif_type,
        "title": title,
        "message": message,
        "participantName": participant_name,
        "phoneNumber": phone_number,
        "maskedPhone": masked_phone,
        "operatorEmail": operator_email,
        "createdAt": now.isoformat(),
        "read": False,
        "resolved": False,
    }
    if lottery_id:
        entry["lotteryId"] = lottery_id
    if car_name:
        entry["carName"] = car_name
    if order_id:
        entry["orderId"] = order_id
    if ticket_numbers is not None:
        entry["ticketNumbers"] = list(ticket_numbers)
    if total_paid_etb is not None:
        entry["totalPaidEtb"] = int(total_paid_etb)
    if transaction_ref:
        entry["transactionRef"] = transaction_ref
    if payment_channel:
        entry["paymentChannel"] = payment_channel
    notifications.insert(0, entry)
    if len(notifications) > 500:
        del notifications[500:]
    return entry


def resolve_operator_notifications_for_order(db: dict[str, Any], order_id: str) -> None:
    if not order_id:
        return
    for notif in db.get("operator_notifications", []):
        if notif.get("orderId") == order_id:
            notif["read"] = True
            notif["resolved"] = True


def append_customer_message(
    db: dict[str, Any],
    *,
    msg_type: str,
    recipient_phone: str,
    participant_name: str,
    lottery_id: str,
    car_name: str,
    order_id: str,
    ticket_numbers: list[str],
    title: str,
    body: str,
    total_paid_etb: int | None = None,
    reason: str = "",
) -> dict[str, Any]:
    messages = db.setdefault("customer_messages", [])
    now = datetime.now(timezone.utc)
    entry: dict[str, Any] = {
        "id": f"CMSG-{int(now.timestamp() * 1000) % 1000000}-{secrets.token_hex(2).upper()}",
        "type": msg_type,
        "recipientPhone": recipient_phone,
        "participantName": participant_name,
        "lotteryId": lottery_id,
        "carName": car_name,
        "orderId": order_id,
        "ticketNumbers": list(ticket_numbers),
        "title": title,
        "body": body,
        "createdAt": now.isoformat(),
        "read": False,
    }
    if total_paid_etb is not None:
        entry["totalPaidEtb"] = int(total_paid_etb)
    if reason:
        entry["reason"] = reason
    messages.insert(0, entry)
    if len(messages) > 1000:
        del messages[1000:]
    return entry


def _parse_iso_ms(raw: Any) -> int | None:
    text = str(raw or "").strip()
    if not text:
        return None
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return int(dt.timestamp() * 1000)
    except ValueError:
        return None


def cleanup_expired_pending_orders(db: dict[str, Any], now_ms: int | None = None) -> bool:
    current_ms = int(now_ms if now_ms is not None else datetime.now(timezone.utc).timestamp() * 1000)
    ttl_ms = PENDING_HOLD_TTL_SECONDS * 1000
    changed = False
    for order in db.get("orders", []):
        if not is_pending_order(order):
            continue
        expires_ms = _parse_iso_ms(order.get("expiresAtIso"))
        if expires_ms is None:
            purchased_ms = order.get("purchasedAtMs")
            if isinstance(purchased_ms, (int, float)) and purchased_ms > 0:
                expires_ms = int(purchased_ms) + ttl_ms
            else:
                order["purchasedAtMs"] = current_ms
                order["expiresAtIso"] = datetime.fromtimestamp(
                    (current_ms + ttl_ms) / 1000, tz=timezone.utc
                ).isoformat()
                changed = True
                continue
        if current_ms >= expires_ms:
            order["paymentStatus"] = "FAILED"
            order["status"] = "FAILED"
            order["rejectionReason"] = "Expired after 24 hours without approval"
            order["expiredAtIso"] = datetime.fromtimestamp(current_ms / 1000, tz=timezone.utc).isoformat()
            append_operator_audit_log(
                db,
                action="ORDER_EXPIRED",
                actor_email="system@yonicarekub.com",
                actor_role="system",
                lottery_id=order.get("lotteryId"),
                order_id=order.get("id"),
                summary=(
                    f"Order {order.get('id')} for {order.get('participantName', '')} expired "
                    "after 24h without approval; tickets released."
                ),
            )
            changed = True
    return changed


def mask_public_name(full_name: str) -> str:
    parts = [p for p in str(full_name or "").strip().split() if p]
    if not parts:
        return "Verified Buyer"
    if len(parts) == 1:
        return parts[0][:14]
    return f"{parts[0]} {parts[-1][0].upper()}."


def build_verified_participants(db: dict[str, Any]) -> list[dict[str, Any]]:
    participants: list[dict[str, Any]] = []
    participants_by_phone = {
        normalize_phone_key(participant.get("compactPhone") or participant.get("phoneNumber")): participant
        for participant in db.get("participants", [])
        if normalize_phone_key(participant.get("compactPhone") or participant.get("phoneNumber"))
    }
    for order in db.get("orders", []):
        if not is_paid_order(order):
            continue
        participant = participants_by_phone.get(normalize_phone_key(order.get("phoneNumber")))
        nums = list(order.get("ticketNumbers") or [])
        idx_nums = list(order.get("ticketIndexNumbers") or [])
        ticket_ids = list(order.get("ticketIds") or [])
        display_name = mask_public_name(str(order.get("participantName") or "Verified Buyer"))
        masked_phone = str(order.get("maskedPhone") or mask_phone_number(str(order.get("phoneNumber") or "")))
        channel = str(order.get("paymentChannel") or "Telebirr")
        approved_at = str(order.get("approvedAt") or order.get("paidAt") or order.get("purchasedAt") or "")
        for i, raw in enumerate(nums):
            parsed = parse_ticket_number_001_to_2000(raw)
            if not parsed and i < len(idx_nums):
                parsed = parse_ticket_number_001_to_2000(idx_nums[i])
            t_num = parsed or display_combination(str(raw))
            t_id = (
                str(ticket_ids[i])
                if i < len(ticket_ids) and ticket_ids[i]
                else f"TKT-{str(order.get('id', 'ORD')).replace('ORD-', '')}-{i + 1}"
            )
            participants.append(
                {
                    "orderId": order.get("id", ""),
                    "lotteryId": order.get("lotteryId", ""),
                    "carName": order.get("carName", ""),
                    "ticketId": t_id,
                    "ticketNumber": str(t_num),
                    "displayName": display_name,
                    "participantName": display_name,
                    "maskedPhone": masked_phone,
                    "country": str(order.get("country") or (participant or {}).get("country") or ""),
                    "location": str(order.get("location") or (participant or {}).get("location") or ""),
                    "paymentChannel": channel,
                    "approvedAt": approved_at,
                }
            )
    return participants[:400]


def build_members_by_lottery(
    db: dict[str, Any],
    lottery_ids: set[str] | None = None,
    show_full_phone: bool = False,
) -> list[dict[str, Any]]:
    rounds: list[dict[str, Any]] = []
    winner_ticket_ids: dict[str, set[str]] = {}
    winner_combinations: dict[str, set[str]] = {}

    for result in db.get("draw_results", []):
        lottery_id = str(result.get("lotteryId") or "")
        if not lottery_id:
            continue
        if result.get("winningTicketId"):
            winner_ticket_ids.setdefault(lottery_id, set()).add(str(result["winningTicketId"]))
        winning_combo = str(result.get("winningCombination") or result.get("winningTicket") or "")
        if winning_combo:
            winner_combinations.setdefault(lottery_id, set()).add(
                re.sub(r"[\s\[\]]", "", winning_combo).replace(",", "-")
            )
    for prize in db.get("prizes", []):
        lottery_id = str(prize.get("lotteryId") or "")
        if not lottery_id:
            continue
        if prize.get("winningTicketId"):
            winner_ticket_ids.setdefault(lottery_id, set()).add(str(prize["winningTicketId"]))
        winning_combo = str(prize.get("winningCombination") or "")
        if winning_combo:
            winner_combinations.setdefault(lottery_id, set()).add(
                re.sub(r"[\s\[\]]", "", winning_combo).replace(",", "-")
            )

    participants_by_phone = {
        normalize_phone_key(participant.get("compactPhone") or participant.get("phoneNumber")): participant
        for participant in db.get("participants", [])
    }

    for lottery in db.get("lotteries", []):
        lottery_id = str(lottery.get("id") or "")
        if not lottery_id or (lottery_ids is not None and lottery_id not in lottery_ids):
            continue
        lottery_status = str(lottery.get("status") or "active")
        is_previous = lottery_status == "drawn"
        members: dict[str, dict[str, Any]] = {}

        for order in db.get("orders", []):
            if str(order.get("lotteryId") or "") != lottery_id or not is_paid_order(order):
                continue

            phone = str(order.get("phoneNumber") or "")
            phone_key = normalize_phone_key(phone)
            member_key = phone_key or f"order:{order.get('id', '')}"
            member = members.get(member_key)
            if member is None:
                participant = participants_by_phone.get(phone_key) if phone_key else None
                stored_masked_phone = str(order.get("maskedPhone") or "")
                member = {
                    "fullName": str(order.get("participantName") or "Verified Buyer"),
                    "maskedPhone": (
                        stored_masked_phone
                        if "*" in stored_masked_phone
                        else mask_phone_number(phone)
                    ),
                    "phoneNumber": phone if show_full_phone else "",
                    "country": str(order.get("country") or (participant or {}).get("country") or ""),
                    "location": str(order.get("location") or (participant or {}).get("location") or ""),
                    "tickets": [],
                    "references": [],
                }
                members[member_key] = member

            ticket_numbers = list(order.get("ticketNumbers") or [])
            index_numbers = list(order.get("ticketIndexNumbers") or [])
            ticket_ids = list(order.get("ticketIds") or [])
            ticket_count = max(len(ticket_numbers), len(index_numbers), len(ticket_ids))
            for index in range(ticket_count):
                raw_number = ticket_numbers[index] if index < len(ticket_numbers) else ""
                raw_index = index_numbers[index] if index < len(index_numbers) else ""
                parsed_number = parse_ticket_number_001_to_2000(raw_index) or parse_ticket_number_001_to_2000(raw_number)
                number = parsed_number or display_combination(str(raw_number or raw_index)) or "Not recorded"
                ticket_id = str(ticket_ids[index]) if index < len(ticket_ids) else ""
                raw_combo = re.sub(r"[\s\[\]]", "", str(raw_number)).replace(",", "-")
                is_winner = (
                    str(order.get("status") or "").lower() == "winner"
                    or (ticket_id and ticket_id in winner_ticket_ids.get(lottery_id, set()))
                    or raw_combo in winner_combinations.get(lottery_id, set())
                )
                ticket_status = "Winner" if is_winner else ("Previous Round" if is_previous else "Confirmed")
                ticket = {"number": number, "status": ticket_status}
                if show_full_phone:
                    ticket["ticketId"] = ticket_id
                member["tickets"].append(ticket)

            if show_full_phone:
                reference = str(order.get("transactionRef") or order.get("telebirrRef") or "").strip()
                if reference and reference not in member["references"]:
                    member["references"].append(reference)

        member_rows = sorted(
            members.values(),
            key=lambda row: str(row.get("fullName") or "").casefold(),
        )
        search_terms = [str(lottery.get("name") or lottery.get("vehicle") or "Vehicle")]
        for member in member_rows:
            search_terms.extend(
                [
                    member["fullName"],
                    member["maskedPhone"],
                    member["country"],
                    member["location"],
                ]
            )
            if show_full_phone:
                search_terms.extend([member["phoneNumber"], *member["references"]])
            for ticket in member["tickets"]:
                search_terms.append(ticket["number"])
                if show_full_phone and ticket.get("ticketId"):
                    search_terms.append(ticket["ticketId"])
        rounds.append(
            {
                "lotteryId": lottery_id,
                "vehicleName": str(lottery.get("name") or lottery.get("vehicle") or "Vehicle"),
                "image": str(lottery.get("image") or ""),
                "status": "Previous Draw" if is_previous else "Current Draw",
                "memberCount": len(member_rows),
                "ticketCount": sum(len(member["tickets"]) for member in member_rows),
                "searchText": " ".join(search_terms),
                "members": member_rows,
            }
        )

    return rounds


def build_financial_summaries(
    db: dict[str, Any],
    filter_operator_email: str | None = None,
) -> list[dict[str, Any]]:
    summaries: list[dict[str, Any]] = []
    norm_op = (filter_operator_email or "").strip().lower()
    for lot in db.get("lotteries", []):
        if norm_op and str(lot.get("operatorEmail") or "").strip().lower() != norm_op:
            continue
        lid = str(lot.get("id") or "")
        cap = min(max(1, int(lot.get("totalTickets", MAX_PARTICIPANTS_PER_LOTTERY))), MAX_PARTICIPANTS_PER_LOTTERY)
        sold_count = int(lot.get("ticketsSold", 0) or 0)
        pending_count = len(get_pending_ticket_numbers(db, lid))
        telebirr_etb = 0
        cbe_etb = 0
        cash_etb = 0
        fees_etb = 0
        verified_orders = 0

        for order in db.get("orders", []):
            if order.get("lotteryId") != lid or not is_payment_collected_order(order):
                continue
            verified_orders += 1
            total = int(order.get("totalPaidEtb", 0) or 0)
            fee = int(order.get("serviceFeeEtb", 0) or 0)
            fees_etb += fee
            channel = str(order.get("paymentChannel") or "Telebirr")
            if channel == "CBE":
                cbe_etb += total
            elif channel == "Cash / In-Person":
                cash_etb += total
            else:
                telebirr_etb += total

        summaries.append(
            {
                "lotteryId": lid,
                "vehicleName": lot.get("name", ""),
                "status": lot.get("status", "active"),
                "ticketPriceEtb": int(lot.get("ticketPriceEtb", 0) or 0),
                "serviceFeeEtb": get_lottery_service_fee_etb(lot),
                "totalTickets": cap,
                "ticketsSold": sold_count,
                "pendingCount": pending_count,
                "remainingCount": max(0, cap - sold_count),
                "telebirrApprovedEtb": telebirr_etb,
                "cbeApprovedEtb": cbe_etb,
                "cashApprovedEtb": cash_etb,
                "serviceFeesCollectedEtb": fees_etb,
                "grandTotalRevenueEtb": telebirr_etb + cbe_etb + cash_etb,
                "verifiedOrderCount": verified_orders,
            }
        )
    return summaries


def escape_csv_cell(value: Any) -> str:
    raw = str("" if value is None else value)
    safe = f"'{raw}" if re.match(r"^[=+\-@\t\r]", raw) else raw
    if re.search(r'[",\r\n]', safe):
        return '"' + safe.replace('"', '""') + '"'
    return safe


def get_taken_combinations(db: dict[str, Any], lottery_id: str) -> set[str]:
    taken: set[str] = set()
    for order in db.get("orders", []):
        if order.get("lotteryId") != lottery_id or not is_paid_order(order):
            continue
        for raw_combo in order.get("ticketNumbers", []):
            try:
                taken.add(format_combination(parse_combination(raw_combo)))
            except ValueError:
                continue
    return taken


def get_pending_combinations(db: dict[str, Any], lottery_id: str) -> set[str]:
    pending: set[str] = set()
    for order in db.get("orders", []):
        if order.get("lotteryId") != lottery_id or not is_pending_order(order):
            continue
        for raw_combo in order.get("ticketNumbers", []):
            try:
                pending.add(format_combination(parse_combination(raw_combo)))
            except ValueError:
                continue
    return pending


ALL_DISTINCT_COMBOS: tuple[str, ...] = tuple(
    f"{a}-{b}-{c}-{d}"
    for a in range(MIN_PICK_DIGIT, MAX_PICK_DIGIT + 1)
    for b in range(MIN_PICK_DIGIT, MAX_PICK_DIGIT + 1)
    if b != a
    for c in range(MIN_PICK_DIGIT, MAX_PICK_DIGIT + 1)
    if c not in (a, b)
    for d in range(MIN_PICK_DIGIT, MAX_PICK_DIGIT + 1)
    if d not in (a, b, c)
)


def hash_lottery_seed(lottery_id: str) -> int:
    h = 2166136261
    for ch in lottery_id:
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    return h % len(ALL_DISTINCT_COMBOS)


def get_blocked_draw_combinations(db: dict[str, Any], lottery_id: str) -> set[str]:
    taken = get_taken_combinations(db, lottery_id)
    pending = get_pending_combinations(db, lottery_id)
    blocked = set(taken) | set(pending)
    lottery = next((l for l in db.get("lotteries", []) if l.get("id") == lottery_id), None)
    if not lottery:
        return blocked

    cap = min(
        max(1, int(lottery.get("totalTickets", MAX_PARTICIPANTS_PER_LOTTERY))),
        MAX_PARTICIPANTS_PER_LOTTERY,
    )
    real_count = len(blocked)
    total_combos = len(ALL_DISTINCT_COMBOS)
    seed = hash_lottery_seed(lottery_id or "ethio-car")
    stride = 1999
    catalog_remainder: list[str] = []
    needed_remainder = max(0, cap - real_count)
    for k in range(total_combos):
        if len(catalog_remainder) >= needed_remainder:
            break
        combo = ALL_DISTINCT_COMBOS[(seed + k * stride) % total_combos]
        if combo not in blocked:
            catalog_remainder.append(combo)

    tickets_sold = int(lottery.get("ticketsSold", 0) or 0)
    pre_sold_needed = min(
        len(catalog_remainder),
        max(0, min(cap, tickets_sold) - len(taken)),
    )
    rem_len = len(catalog_remainder)
    for j in range(rem_len):
        if pre_sold_needed > 0 and ((j + 1) * pre_sold_needed) // rem_len > (j * pre_sold_needed) // rem_len:
            blocked.add(catalog_remainder[j])

    return blocked


def _hash_string32(value: str) -> int:
    h = 2166136261
    for ch in value:
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def ticket_number_to_distinct_digits(ticket_num_raw: str) -> tuple[int, int, int, int]:
    cleaned = str(ticket_num_raw or "").strip().lstrip("#")
    n = int(cleaned) if cleaned.isdigit() else 1
    idx = ((max(1, n) - 1) * 7 + 13) % len(ALL_DISTINCT_COMBOS)
    parts = [int(p) for p in ALL_DISTINCT_COMBOS[idx].split("-")]
    return (parts[0], parts[1], parts[2], parts[3])


def get_taken_ticket_numbers(db: dict[str, Any], lottery_id: str) -> set[str]:
    taken: set[str] = set()
    for order in db.get("orders", []):
        if order.get("lotteryId") != lottery_id or not is_paid_order(order):
            continue
        ticket_nums = order.get("ticketNumbers", [])
        idx_nums = order.get("ticketIndexNumbers", [])
        for i, raw_ticket in enumerate(ticket_nums):
            parsed = parse_ticket_number_001_to_2000(raw_ticket)
            if parsed:
                taken.add(parsed)
                continue
            if i < len(idx_nums):
                parsed_idx = parse_ticket_number_001_to_2000(idx_nums[i])
                if parsed_idx:
                    taken.add(parsed_idx)
    return taken


def get_pending_ticket_numbers(db: dict[str, Any], lottery_id: str) -> set[str]:
    pending: set[str] = set()
    for order in db.get("orders", []):
        if order.get("lotteryId") != lottery_id or not is_pending_order(order):
            continue
        ticket_nums = order.get("ticketNumbers", [])
        idx_nums = order.get("ticketIndexNumbers", [])
        for i, raw_ticket in enumerate(ticket_nums):
            parsed = parse_ticket_number_001_to_2000(raw_ticket)
            if parsed:
                pending.add(parsed)
                continue
            if i < len(idx_nums):
                parsed_idx = parse_ticket_number_001_to_2000(idx_nums[i])
                if parsed_idx:
                    pending.add(parsed_idx)
    return pending


def compute_grid_sold_ticket_numbers(db: dict[str, Any], lottery: dict[str, Any]) -> set[str]:
    lid = str(lottery.get("id") or "ethio-car")
    cap = min(
        max(1, int(lottery.get("totalTickets", MAX_PARTICIPANTS_PER_LOTTERY))),
        MAX_PARTICIPANTS_PER_LOTTERY,
    )
    grid_total = min(cap, TICKET_GRID_MAX)
    real_paid = get_taken_ticket_numbers(db, lid)
    pending = get_pending_ticket_numbers(db, lid)
    tickets_sold = min(cap, max(0, int(lottery.get("ticketsSold", 0) or 0)))
    remaining_cap = max(0, cap - tickets_sold)
    max_sold_in_grid = max(0, grid_total - min(grid_total, remaining_cap))
    scaled_target = min(max_sold_in_grid, round((tickets_sold / cap) * grid_total))
    pre_sold_needed = max(0, scaled_target - len(real_paid))

    sold_set = set(real_paid)
    if pre_sold_needed <= 0:
        return sold_set

    open_pool = [
        format_ticket_number3(i)
        for i in range(1, grid_total + 1)
        if format_ticket_number3(i) not in real_paid and format_ticket_number3(i) not in pending
    ]
    rem_len = len(open_pool)
    if rem_len == 0:
        return sold_set

    count = min(rem_len, pre_sold_needed)
    seed = _hash_string32(lid) % rem_len
    for j in range(rem_len):
        if ((j + 1) * count) // rem_len > (j * count) // rem_len:
            sold_set.add(open_pool[(seed + j) % rem_len])
    return sold_set


def get_lottery_registered_tickets(db: dict[str, Any], lottery_id: str) -> list[dict[str, Any]]:
    tickets: list[dict[str, Any]] = []
    participants_by_phone = {
        normalize_phone_key(str(participant.get("compactPhone") or participant.get("phoneNumber") or "")): participant
        for participant in db.get("participants", [])
        if normalize_phone_key(str(participant.get("compactPhone") or participant.get("phoneNumber") or ""))
    }
    for order in db.get("orders", []):
        if order.get("lotteryId") != lottery_id or not is_paid_order(order):
            continue
        combos = order.get("ticketNumbers", [])
        index_numbers = order.get("ticketIndexNumbers", [])
        ticket_ids = order.get("ticketIds", [])
        phone = str(order.get("phoneNumber", "")).strip()
        participant = participants_by_phone.get(normalize_phone_key(phone), {})
        masked_phone = order.get("maskedPhone") or mask_phone_number(phone)
        participant_name = str(order.get("participantName") or "Verified Participant").strip()
        for idx, raw_combo in enumerate(combos):
            ticket_num = parse_ticket_number_001_to_2000(raw_combo)
            if not ticket_num and idx < len(index_numbers):
                ticket_num = parse_ticket_number_001_to_2000(index_numbers[idx])
            if ticket_num:
                digits = list(ticket_number_to_distinct_digits(ticket_num))
                combo_str = f"#{ticket_num}"
            else:
                try:
                    digits = list(parse_combination(raw_combo))
                except ValueError:
                    continue
                combo_str = format_combination(digits)
            tkt_id = (
                str(ticket_ids[idx])
                if idx < len(ticket_ids) and ticket_ids[idx]
                else f"TKT-{str(order.get('id', 'ORD')).replace('ORD-', '')}-{idx + 1}"
            )
            tickets.append(
                {
                    "orderId": order.get("id", "ORD-00000"),
                    "ticketId": tkt_id,
                    "combination": combo_str,
                    "digits": digits,
                    "ticketNumber": ticket_num or "",
                    "participantName": participant_name,
                    "phoneNumber": phone,
                    "maskedPhone": masked_phone,
                    "country": str(
                        order.get("country")
                        or participant.get("country")
                    ),
                    "location": str(order.get("location") or participant.get("location") or ""),
                }
            )
    return tickets


def default_seed_data() -> dict[str, Any]:
    return {
        "lotteries": [
            {
                "id": "land-cruiser-2024",
                "name": "Toyota Land Cruiser 2024",
                "trim": "VXR 300 Series Twin-Turbo",
                "category": "Flagship SUV",
                "image": "/static/images/car_land_cruiser_2024_1795673879265.jpg",
                "marketValueEtb": 28500000,
                "ticketPriceEtb": 2000,
                "serviceFeeEtb": SERVICE_FEE_PER_TICKET_ETB,
                "permitNumber": "NLB-ET-2026-0108",
                "inspectionLocation": "Bole Showroom & Inspection Yard, Addis Ababa",
                "terms": DEFAULT_LOTTERY_TERMS,
                "requireFullSoldBeforeDraw": False,
                "totalTickets": MAX_PARTICIPANTS_PER_LOTTERY,
                "ticketsSold": 1842,
                "drawDateIso": "2026-12-15T18:00:00+03:00",
                "drawDateDisplay": "Dec 15, 2026 · 6:00 PM EAT",
                "specs": "3.5L V6 Twin-Turbo · Full-Time 4WD · Pearl Leather Interior",
                "location": "Bole Showroom, Addis Ababa",
                "operatorEmail": PRIMARY_ADMIN_EMAIL,
                "status": "active",
            },
            {
                "id": "hyundai-tucson-2024",
                "name": "Hyundai Tucson 2024",
                "trim": "Limited Hybrid AWD",
                "category": "Compact Hybrid",
                "image": "/static/images/car_hyundai_tucson_2024_1795673880237.jpg",
                "marketValueEtb": 9600000,
                "ticketPriceEtb": 2000,
                "serviceFeeEtb": SERVICE_FEE_PER_TICKET_ETB,
                "permitNumber": "NLB-ET-2026-0114",
                "inspectionLocation": "Kazanchis Inspection Hub, Addis Ababa",
                "terms": DEFAULT_LOTTERY_TERMS,
                "requireFullSoldBeforeDraw": False,
                "totalTickets": MAX_PARTICIPANTS_PER_LOTTERY,
                "ticketsSold": 2110,
                "drawDateIso": "2026-12-08T18:00:00+03:00",
                "drawDateDisplay": "Dec 08, 2026 · 6:00 PM EAT",
                "specs": "1.6L Turbo Hybrid · Panoramic Sunroof · SmartSense Safety",
                "location": "Kazanchis Hub, Addis Ababa",
                "operatorEmail": PRIMARY_ADMIN_EMAIL,
                "status": "active",
            },
            
            {
                "id": "bmw-x5-2024",
                "name": "BMW X5 2024",
                "trim": "xDrive40i M-Sport Package",
                "category": "Executive SUV",
                "image": "/static/images/car_bmw_x5_2024_1795673880526.jpg",
                "marketValueEtb": 22800000,
                "ticketPriceEtb": 2000,
                "serviceFeeEtb": SERVICE_FEE_PER_TICKET_ETB,
                "permitNumber": "NLB-ET-2026-0129",
                "inspectionLocation": "Old Airport Gallery & Yard, Addis Ababa",
                "terms": DEFAULT_LOTTERY_TERMS,
                "requireFullSoldBeforeDraw": False,
                "totalTickets": MAX_PARTICIPANTS_PER_LOTTERY,
                "ticketsSold": 1490,
                "drawDateIso": "2026-12-29T18:00:00+03:00",
                "drawDateDisplay": "Dec 29, 2026 · 6:00 PM EAT",
                "specs": "3.0L TwinPower Turbo · Live Cockpit Pro · Adaptive M Chassis",
                "location": "Old Airport Gallery, Addis Ababa",
                "operatorEmail": PRIMARY_ADMIN_EMAIL,
                "status": "active",
            },
        ],
        "winners": [],
        "audit_logs": [],
        "orders": [],
        "sms_receipts": [],
        "prizes": [],
        "draw_results": [],
        "inquiries": [],
        "operators": [
            {
                "uid": "op-bole-01",
                "email": "operator@yonicarekub.com",
                "name": "Bole Showroom Operator",
                "grantedBy": PRIMARY_ADMIN_EMAIL,
            }
        ],
        "admins": [],
        "participants": [],
        "operator_audit_logs": [],
        "operator_notifications": [],
        "customer_messages": [],
        "admin_notifications": [],
        "customer_notifications": [],
        "operator_applications": [],
        "draw_locks": {},
    }


def format_eat_draw_display(local_dt_str: str) -> str:
    match = re.match(r"^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})", local_dt_str.strip())
    if not match:
        return "Jan 15, 2027 · 6:00 PM EAT"
    dt = datetime(
        int(match.group(1)),
        int(match.group(2)),
        int(match.group(3)),
        int(match.group(4)),
        
    )
    hour_12 = dt.strftime("%I").lstrip("0") or "12"
    return f"{dt.strftime('%b %d, %Y')} · {hour_12}:{dt.strftime('%M %p')} EAT"


class DataStore:
    def __init__(self, db_path: Path = DB_FILE) -> None:
        self.db_path = db_path
        self._lock = Lock()
        self._ensure_seeded()

    def _ensure_seeded(self) -> None:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        if not self.db_path.exists():
            self._write(default_seed_data())

    def _read(self) -> dict[str, Any]:
        with self._lock:
            with self.db_path.open("r", encoding="utf-8") as fh:
                data = json.load(fh)
        defaults = default_seed_data()
        if not isinstance(data, dict):
            return defaults
        for key, default_value in defaults.items():
            if not isinstance(data.get(key), type(default_value)):
                data[key] = default_value
            elif isinstance(default_value, list):
                data[key] = [item for item in data[key] if isinstance(item, dict)]
        if not isinstance(data.get("draw_locks"), dict):
            data["draw_locks"] = {}
        for lottery in data.get("lotteries", []):
            if not isinstance(lottery, dict):
                continue
            if not isinstance(lottery.get("terms"), str) or not lottery["terms"].strip():
                lottery["terms"] = DEFAULT_LOTTERY_TERMS
            for field in ("permitNumber", "inspectionLocation", "location"):
                if not isinstance(lottery.get(field), str):
                    lottery[field] = ""
            status = lottery.get("status")
            if not isinstance(status, str) or not status.strip():
                lottery["status"] = "active"
            else:
                lottery["status"] = status.strip().lower()
            try:
                configured_total = int(lottery.get("totalTickets", MAX_PARTICIPANTS_PER_LOTTERY))
            except (TypeError, ValueError):
                configured_total = MAX_PARTICIPANTS_PER_LOTTERY
            lottery["totalTickets"] = min(max(1, configured_total), MAX_PARTICIPANTS_PER_LOTTERY)
            lottery["startingTicketNumber"] = "0001"
        return data

    def _write(self, data: dict[str, Any]) -> None:
        with self._lock:
            with self.db_path.open("w", encoding="utf-8") as fh:
                json.dump(data, fh, indent=2, ensure_ascii=False)

    def get_all(self) -> dict[str, Any]:
        return self._read()

    def save_all(self, data: dict[str, Any]) -> None:
        self._write(data)
