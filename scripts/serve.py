#!/usr/bin/env python3
"""Serve the static site locally, revalidating cached files on every visit."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class RevalidatingHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        # Keep an updated cache entry instead of reusing a heuristic-fresh old
        # single-plan homepage when navigating back from an area route.
        self.send_header("Cache-Control", "no-cache, max-age=0, must-revalidate")
        super().end_headers()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--bind", default="127.0.0.1")
    args = parser.parse_args()
    root = Path(__file__).resolve().parent.parent
    handler = partial(RevalidatingHandler, directory=str(root))
    with ThreadingHTTPServer((args.bind, args.port), handler) as server:
        print(f"户型选择：http://{args.bind}:{args.port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
