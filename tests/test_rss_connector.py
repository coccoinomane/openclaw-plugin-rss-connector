import importlib.machinery
import importlib.util
import pathlib
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = ROOT / "bin" / "rss-connector"


def load_connector():
    loader = importlib.machinery.SourceFileLoader("rss_connector_test_module", str(SOURCE))
    spec = importlib.util.spec_from_loader(loader.name, loader)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class ReconcileTests(unittest.TestCase):
    def test_disabled_cron_is_not_reported_as_stale(self):
        connector = load_connector()
        connector.load_routes = lambda: {
            "routes": {"daily": {"enabled": False, "cronJobId": "cron-1"}}
        }
        connector.cron_get = lambda _cron_id: {"id": "cron-1", "enabled": False}

        result = connector.reconcile()

        self.assertTrue(result["ok"])
        self.assertEqual(result["findings"], [{
            "route": "daily",
            "issue": "ok-disabled",
            "cronJobId": "cron-1",
        }])

    def test_enabled_route_with_disabled_cron_is_actionable(self):
        connector = load_connector()
        connector.load_routes = lambda: {
            "routes": {"daily": {"enabled": True, "cronJobId": "cron-1"}}
        }
        connector.cron_get = lambda _cron_id: {"id": "cron-1", "enabled": False}
        enabled = []
        connector.cron_enable = lambda cron_id: enabled.append(cron_id)

        result = connector.reconcile(fix=True)

        self.assertEqual(enabled, ["cron-1"])
        self.assertEqual(result["findings"][0]["issue"], "enabled route has disabled cron job")

    def test_nested_job_shape_is_supported(self):
        connector = load_connector()

        self.assertFalse(connector.cron_enabled_state({"job": {"enabled": False}}))
        self.assertTrue(connector.cron_enabled_state({"enabled": True}))
        self.assertIsNone(connector.cron_enabled_state({"id": "legacy-cron"}))


if __name__ == "__main__":
    unittest.main()
