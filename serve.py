"""로컬 확인용 서버. 파일을 고친 뒤 예전 화면이 남지 않게 캐시를 끈다.

실행: python serve.py  →  http://localhost:5500
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = 5500


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    handler = partial(NoCacheHandler, directory=str(Path(__file__).parent))
    print(f"책사이: http://localhost:{PORT}  (끄려면 Ctrl+C)")
    ThreadingHTTPServer(("", PORT), handler).serve_forever()
