# Yoni Car Ekub — Python FastAPI + Jinja2 Web Application

This directory contains the complete Python conversion of **Yoni Car Ekub**, built with **FastAPI**, **Jinja2** templates, **Tailwind CSS**, and vanilla **JavaScript** (`static/js/`), backed by a thread-safe JSON persistence layer (`data/db.json`).

## Render persistence

The JSON store is local to the service instance unless `YONI_DATA_DIR` points to a mounted persistent disk. On Render, attach a persistent disk mounted at `/var/data`, set `YONI_DATA_DIR=/var/data`, and run a single service instance. On first startup, the existing `data/db.json` is copied to the mounted path if no database exists there yet. The Admin session secret is also stored in that directory when `SESSION_SECRET` is unset, so the Admin cookie remains valid across restarts. Without the disk configuration, operator password changes and other JSON data can be lost on redeploy; separate service instances do not share local files.

## Project Structure

```
python_app/
├── main.py                      # FastAPI routes, role-protected portals, and REST API endpoints
├── requirements.txt             # Python dependencies
├── .env.example                 # Environment variables (passcode, admin email, session secret)
├── app/
│   ├── __init__.py
│   ├── store.py                 # Thread-safe JSON store & Ethiopian car lottery seed data
│   └── translations.py          # Complete English (en) and Amharic (am) translations + ETB formatter
├── static/
│   ├── css/styles.css           # Typography (Outfit, Plus Jakarta Sans, JetBrains Mono) & motion rules
│   ├── images/                  # Showroom vehicle & hero banner images
│   └── js/
│       ├── customer.js          # Countdown timers, search/filter/sort, theme toggle, EN/AM sync, Telebirr checkout
│       └── portal.js            # Admin & Company operator consoles, Edit Lottery modal, draw execution
└── templates/
    ├── base.html                # HTML shell, Google Fonts, Tailwind CDN, dark/light theme guard
    ├── customer.html            # Public customer experience + focused ?section= view + Telebirr modal
    ├── portal_login.html        # Private staff sign-in page for /company and /admin
    ├── company.html             # Lottery Operator (Company) portal (zero Admin links)
    ├── admin.html               # Superuser Admin console (with 3-way View Switcher & Edit Lottery modal)
    └── partials/
        ├── icons.html           # SVG icon macros
        ├── navbar.html          # Customer navbar (same-tab section links, top-left Back button + EN/አማ toggle)
        └── footer.html          # Footer, Privacy/Terms legal modal & responsible participation disclaimer
```

## Exact Commands to Run Locally in VS Code

Open the VS Code Integrated Terminal (`Ctrl + ~`) and run:

1. **Navigate into the Python app folder**:
   ```bash
   cd python_app
   ```

2. **Create and activate a virtual environment**:
   - **macOS / Linux**:
     ```bash
     python3 -m venv .venv
     source .venv/bin/activate
     ```
   - **Windows (PowerShell)**:
     ```powershell
     python -m venv .venv
     .venv\Scripts\Activate.ps1
     ```

3. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Create `.env` from `.env.example`**:
   - **macOS / Linux**:
     ```bash
     cp .env.example .env
     ```
   - **Windows (PowerShell)**:
     ```powershell
     Copy-Item .env.example .env
     ```

5. **Start the FastAPI development server**:
   ```bash
   uvicorn main:app --host 0.0.0.0 --reload --port 8000
   ```

6. **Open on this computer or another device on the same network**:
   - Use `http://<server-ip>:8000/` for the customer page.
   - Use `http://<server-ip>:8000/company` for the company portal.
   - Use `http://<server-ip>:8000/admin` for the admin portal.
   - Replace `<server-ip>` with this computer's LAN IP address; allow port 8000 through the local firewall if needed.

## Default Portal Credentials (Configured in `.env`)

- **Admin Email**: `danielaklilu35@gmail.com`
- **Default Company Operator Email**: `operator@yonicarekub.com`
- **Portal Passcode**: `ethio2026`
