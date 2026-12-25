"""Shared GET helper for the analytics pull scripts.

One slow response used to fail a whole source for the day. Temporary problems
(timeouts, dropped connections, 5xx) are retried; anything else is returned to
the caller unchanged.
"""

import time

import requests

MAX_ATTEMPTS = 3
RETRY_STATUSES = {500, 502, 503, 504}


def get_with_retry(url, **kwargs):
    """requests.get with retries. Raises the last network error if all attempts fail."""
    for attempt in range(1, MAX_ATTEMPTS + 1):
        last_attempt = attempt == MAX_ATTEMPTS
        try:
            response = requests.get(url, **kwargs)
            if response.status_code not in RETRY_STATUSES or last_attempt:
                return response
            reason = f"HTTP {response.status_code}"
        except (requests.Timeout, requests.ConnectionError) as exc:
            if last_attempt:
                raise
            reason = type(exc).__name__
        # Do not print the URL: some sources carry identifiers in it.
        print(f"  Temporary problem ({reason}); retrying ({attempt}/{MAX_ATTEMPTS - 1})...")
        time.sleep(2 ** attempt)
