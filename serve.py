#!/usr/bin/env python3
"""
Local server for Layer by Layer.
Serves index.html and proxies AI rewrite calls to Anthropic API.

Usage:
  export ANTHROPIC_API_KEY=sk-ant-...
  python3 serve.py

Then open http://localhost:8000
"""

import http.server
import json
import os
import urllib.request
import urllib.error

PORT = 8000
API_KEY = os.environ.get("ANTHROPIC_API_KEY", "")

class Handler(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path == "/api/messages":
            if not API_KEY:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"error": "ANTHROPIC_API_KEY not set. Run: export ANTHROPIC_API_KEY=sk-ant-..."}).encode())
                return

            length = int(self.headers.get("Content-Length", 0))
            body = self.rfile.read(length)

            req = urllib.request.Request(
                "https://api.anthropic.com/v1/messages",
                data=body,
                headers={
                    "Content-Type": "application/json",
                    "x-api-key": API_KEY,
                    "anthropic-version": "2023-06-01",
                },
                method="POST",
            )

            try:
                with urllib.request.urlopen(req) as resp:
                    data = resp.read()
                    self.send_response(resp.status)
                    self.send_header("Content-Type", "application/json")
                    self.end_headers()
                    self.wfile.write(data)
            except urllib.error.HTTPError as e:
                self.send_response(e.code)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(e.read())
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format, *args):
        print(f"  {args[0]}")

if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    print(f"\n  Layer by Layer running at http://localhost:{PORT}")
    if API_KEY:
        print(f"  API key loaded ({API_KEY[:12]}...)")
    else:
        print("  WARNING: No ANTHROPIC_API_KEY set. AI rewrite won't work.")
        print("  Run: export ANTHROPIC_API_KEY=sk-ant-...")
    print()
    http.server.HTTPServer(("", PORT), Handler).serve_forever()
