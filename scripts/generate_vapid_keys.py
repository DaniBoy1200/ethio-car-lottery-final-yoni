import argparse
import base64
import os
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Generate a VAPID public key and save the private key as a PEM file."
    )
    parser.add_argument(
        "--private-key-file",
        default="vapid_private_key.pem",
        help="Path for the private PEM file (default: ./vapid_private_key.pem)",
    )
    args = parser.parse_args()

    private_path = Path(args.private_key_file).expanduser().resolve()
    private_path.parent.mkdir(parents=True, exist_ok=True)
    private_key = ec.generate_private_key(ec.SECP256R1())
    private_pem = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.TraditionalOpenSSL,
        encryption_algorithm=serialization.NoEncryption(),
    )

    file_descriptor = os.open(
        private_path,
        os.O_WRONLY | os.O_CREAT | os.O_EXCL,
        0o600,
    )
    with os.fdopen(file_descriptor, "wb") as private_file:
        private_file.write(private_pem)

    public_numbers = private_key.public_key().public_numbers()
    public_bytes = (
        b"\x04"
        + public_numbers.x.to_bytes(32, "big")
        + public_numbers.y.to_bytes(32, "big")
    )
    public_key = base64.urlsafe_b64encode(public_bytes).decode("ascii").rstrip("=")

    print(f"VAPID_PUBLIC_KEY={public_key}")
    print(f"VAPID_PRIVATE_KEY={private_path}")
    print("VAPID_SUBJECT=mailto:your-address@example.com")
    print("Private key saved to the PEM file; its contents were not printed.")


if __name__ == "__main__":
    main()
