import importlib.util
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("worker", Path(__file__).resolve().parents[2] / "scripts/ollama-worker.py")
worker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(worker)


class WorkerTest(unittest.TestCase):
    def test_context_window_reserves_output_without_truncating_materials(self):
        payload = {'messages': [{'role': 'user', 'content': 'a' * 1000}], 'format': {}}
        self.assertEqual(8192, worker.context_window(payload))
        payload['messages'][0]['content'] = 'a' * 12000
        self.assertEqual(16384, worker.context_window(payload))
        self.assertEqual(12000, len(payload['messages'][0]['content']))
        payload['messages'][0]['content'] = 'a' * 32000
        with self.assertRaises(ValueError):
            worker.context_window(payload)

    def test_exchange_uses_dedicated_header_without_token_in_url_or_body(self):
        with patch.object(worker.OPENER, 'open') as opened:
            opened.return_value.__enter__.return_value.read.return_value = b''
            worker.exchange('https://example.com/api/local-ai/claim', {}, 'test-secret')
            req = opened.call_args.args[0]
            self.assertEqual(req.get_header('X-provaai-worker-token'), 'test-secret')
            self.assertIsNone(req.get_header('Authorization'))
            self.assertNotIn('test-secret', req.full_url)
            self.assertNotIn(b'test-secret', req.data)

    def test_only_https_or_loopback_and_local_models(self):
        with tempfile.TemporaryDirectory() as directory:
            config = Path(directory) / "settings.json"
            for server, model, allowed in [
                ("http://example.com", "qwen3:4b", False),
                ("https://user:pass@example.com", "qwen3:4b", False),
                ("https://example.com", "model-cloud", False),
                ("https://example.com", "qwen3:4b", True),
                ("http://127.0.0.1:8000", "qwen3:4b", True),
            ]:
                config.write_text(json.dumps(dict(server=server, model=model, token="x" * 48)))
                if allowed:
                    self.assertEqual(worker.settings(config)[2], model)
                else:
                    with self.assertRaises(ValueError):
                        worker.settings(config)

    def test_refuses_redirect_even_with_valid_token(self):
        self.assertIsNone(worker.NoRedirect().redirect_request(None, None, 302, "", {}, "https://other.example"))

    def test_offline_or_missing_model_does_not_claim_teacher_task(self):
        with patch.object(worker, "exchange", return_value={"models": []}) as exchange:
            with self.assertRaises(ValueError):
                worker.cycle("https://example.com", "x" * 48, "qwen3:4b")
            self.assertEqual(exchange.call_count, 1)

    def test_incomplete_response_is_rejected(self):
        task = {"lease": "fixture", "payload": {"model": "qwen3:4b", "messages": [], "format": {}}}
        with patch.object(worker, "exchange", side_effect=[{"models": [{"name": "qwen3:4b"}]},
             {"done": True, "done_reason": "length", "message": {"content": "{}"}}]):
            with self.assertRaises(ValueError):
                worker.generate(task, "qwen3:4b")

    def test_delivery_retry_reuses_inference_without_saving_student_content(self):
        task = {"id": "fixture", "lease": "lease", "payload": {}}
        answer = {"result": {"instructions": "fixture"}, "lease": "lease"}
        with patch.object(worker, "exchange", side_effect=[{"models": [{"name": "qwen3:4b"}]}, task,
             worker.error.URLError("network"), None]) as exchange, patch.object(worker, "generate", return_value=answer) as generate, patch.object(worker.time, "sleep"):
            self.assertTrue(worker.cycle("https://example.com", "x" * 48, "qwen3:4b"))
            self.assertEqual(generate.call_count, 1)
            self.assertEqual(exchange.call_args_list[2].args[1], exchange.call_args_list[3].args[1])

    def test_expired_lease_does_not_stop_connector_or_resubmit_result(self):
        task = {"id": "fixture", "lease": "lease", "payload": {}}
        expired = worker.error.HTTPError("https://example.com", 409, "expired", {}, None)
        with patch.object(worker, "exchange", side_effect=[{"models": [{"name": "qwen3:4b"}]}, task, expired]) as exchange, patch.object(worker, "generate", return_value={"result": {}}):
            self.assertTrue(worker.cycle("https://example.com", "x" * 48, "qwen3:4b"))
            self.assertEqual(exchange.call_count, 3)


if __name__ == "__main__":
    unittest.main()
