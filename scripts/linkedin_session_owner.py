"""Robust SESSION OWNER for linkedin-cli on Windows.

The package's `session open` / `open_bound_session` blocks on `signal.pause()`, which (a) does not exist
on Windows and (b) does NOT pump Playwright's sync event loop — so the bound browser stops servicing verb
connections and `chromium.connect()` from a verb hangs. This launcher replicates the package's launch +
bind + session-register exactly, then keeps the process alive with a Playwright-pumping loop so verbs can
attach reliably.

    python scripts/linkedin_session_owner.py [session-name]

Session name defaults to $LINKEDIN_CLI_SESSION or "atlas". Leave the window open; press Ctrl+C or close
the browser window to stop. Optional: set LINKEDIN_BROWSER_PATH to drive an installed Chromium browser
(fragile — single-instance browsers can hand off and exit; the bundled Chromium is the reliable default).
"""
from __future__ import annotations

import os
import sys

from playwright.sync_api import sync_playwright
from playwright_stealth import Stealth

from linkedin_cli.conf import BROWSER_DEFAULT_TIMEOUT_MS, BROWSER_HEADLESS, BROWSER_SLOW_MO
from linkedin_cli.session import clear_session, linkedin_cli_home, write_session

LINKEDIN_FEED_URL = "https://www.linkedin.com/feed/"


def _browser_executable() -> "str | None":
    override = os.environ.get("LINKEDIN_BROWSER_PATH")
    return override if (override and os.path.exists(override)) else None


def main() -> int:
    name = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("LINKEDIN_CLI_SESSION", "atlas")
    profile_dir = str(linkedin_cli_home() / "profiles" / name)
    executable = _browser_executable()
    print(f"[session-owner] '{name}' launching {executable or 'Playwright bundled Chromium'}", flush=True)
    print(f"               profile: {profile_dir}", flush=True)

    with sync_playwright() as pw:
        launch_kwargs = {"headless": BROWSER_HEADLESS, "slow_mo": BROWSER_SLOW_MO}
        if executable:
            launch_kwargs["executable_path"] = executable
        context = pw.chromium.launch_persistent_context(profile_dir, **launch_kwargs)
        context.set_default_timeout(BROWSER_DEFAULT_TIMEOUT_MS)
        context.set_default_navigation_timeout(BROWSER_DEFAULT_TIMEOUT_MS)
        Stealth().apply_stealth_sync(context)

        # Bind first, then register the session IMMEDIATELY (before the possibly-slow nav) so verbs can
        # attach even while the feed is still loading.
        endpoint = context.browser.bind(name, host="127.0.0.1", port=0)["endpoint"]
        write_session(name, endpoint, os.getpid())
        print(endpoint, flush=True)

        page = context.pages[0] if context.pages else context.new_page()
        try:
            page.goto(LINKEDIN_FEED_URL, wait_until="domcontentloaded")
        except Exception:
            pass  # navigation is best-effort — the session is already bound + registered

        print("[session-owner] bound + serving. Leave this open. Ctrl+C or close the window to stop.", flush=True)
        try:
            # Keep alive AND pump Playwright's loop (signal.pause does NOT), so the bound browser keeps
            # servicing verb connections. Closing the window raises here -> clean shutdown.
            while True:
                page.wait_for_timeout(1000)
        except KeyboardInterrupt:
            print("\n[session-owner] stopping (Ctrl+C)", flush=True)
        except Exception as exc:  # browser window closed / disconnected
            print(f"[session-owner] stopped: {type(exc).__name__}: {exc}", flush=True)
        finally:
            try:
                clear_session(name)
            except Exception:
                pass
            try:
                context.close()
            except Exception:
                pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
