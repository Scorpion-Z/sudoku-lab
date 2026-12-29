#!/usr/bin/env python3
"""数独道场本地静态服务：全响应强制 Cache-Control: no-cache（每次协商验证），
根治 python -m http.server 无缓存头导致的"新 HTML + 旧 JS/CSS"混合缓存问题。"""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache, must-revalidate")
        super().end_headers()

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8941
    directory = sys.argv[2] if len(sys.argv) > 2 else "."
    srv = ThreadingHTTPServer(("127.0.0.1", port),
                              partial(NoCacheHandler, directory=directory))
    print(f"sudoku-lab: serving {directory} on http://localhost:{port} (no-cache)")
    srv.serve_forever()