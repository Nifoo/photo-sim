"""Static dev server for photo-sim with caching disabled.

python's plain http.server lets the browser cache ES modules heuristically, so
edits to app.js / engine.js often don't show up on reload. This sends no-store.

Usage: python tools/serve.py [port]   (serves ./photo-sim)
"""
import functools
import http.server
import os
import sys


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "photo-sim")
    handler = functools.partial(NoCacheHandler, directory=os.path.normpath(root))
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler) as httpd:
        print(f"Serving photo-sim at http://localhost:{port}")
        httpd.serve_forever()


if __name__ == "__main__":
    main()
