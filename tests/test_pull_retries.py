import sys
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import requests
from google.api_core.exceptions import DeadlineExceeded, PermissionDenied

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import google_analytics_pull  # noqa: E402
import http_retry  # noqa: E402
import zoom_pull  # noqa: E402


def response(status, payload=None):
    return Mock(status_code=status, text="", json=Mock(return_value=payload or {}))


@patch("time.sleep")
class PullRetryTests(unittest.TestCase):
    def test_zoom_recovers_from_one_read_timeout(self, _sleep):
        with patch.object(zoom_pull, "get_access_token", return_value="test"), \
                patch("requests.get", side_effect=[requests.ReadTimeout(), response(200, {"ok": 1})]) as get:
            self.assertEqual(zoom_pull.api_get("/users"), {"ok": 1})
        self.assertEqual(get.call_count, 2)

    def test_lasting_outage_still_fails(self, _sleep):
        with patch("requests.get", side_effect=requests.ReadTimeout()) as get:
            with self.assertRaises(requests.ReadTimeout):
                http_retry.get_with_retry("https://example.test")
        self.assertEqual(get.call_count, 3)

    def test_client_errors_are_not_retried(self, _sleep):
        with patch("requests.get", return_value=response(401)) as get:
            self.assertEqual(http_retry.get_with_retry("https://example.test").status_code, 401)
        self.assertEqual(get.call_count, 1)

    def test_ga4_recovers_from_one_slow_report(self, _sleep):
        client = Mock()
        client.run_report.side_effect = [DeadlineExceeded("slow"), "report"]
        self.assertEqual(google_analytics_pull.send_report_request(client, "request"), "report")
        self.assertEqual(client.run_report.call_args.kwargs["timeout"], 45)

    def test_ga4_access_errors_are_not_retried(self, _sleep):
        client = Mock()
        client.run_report.side_effect = PermissionDenied("no access")
        with self.assertRaises(PermissionDenied):
            google_analytics_pull.send_report_request(client, "request")
        self.assertEqual(client.run_report.call_count, 1)


if __name__ == "__main__":
    unittest.main()
