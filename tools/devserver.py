#!/usr/bin/env python3
"""Local static server for development.

Identical to `python3 -m http.server` except that it sends no-store headers, so
edits to CSS/JS show up on reload instead of being served from the disk cache.
Not used in production — the site is plain static files behind any CDN.
"""
import functools
import http.server
import sys


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, max-age=0")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 4321
    handler = functools.partial(NoCacheHandler, directory=".")
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler) as httpd:
        print(f"serving . on http://127.0.0.1:{port} (no-store)")
        httpd.serve_forever()
