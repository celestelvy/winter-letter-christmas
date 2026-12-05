"""Persistent shared page-view counter. Python 3 standard library only."""
import json
from contextlib import closing
import os
from pathlib import Path
import sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def initialize(database):
    Path(database).parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(database, timeout=15)) as connection, connection:
        connection.execute('PRAGMA journal_mode=WAL')
        connection.execute('CREATE TABLE IF NOT EXISTS visits (id INTEGER PRIMARY KEY CHECK (id = 1), count INTEGER NOT NULL DEFAULT 0)')
        connection.execute('INSERT OR IGNORE INTO visits (id, count) VALUES (1, 0)')


def visit_count(database, increment=False):
    with closing(sqlite3.connect(database, timeout=15)) as connection, connection:
        if increment:
            connection.execute('BEGIN IMMEDIATE')
            connection.execute('UPDATE visits SET count = count + 1 WHERE id = 1')
        return connection.execute('SELECT count FROM visits WHERE id = 1').fetchone()[0]


def handler_for(database):
    class Handler(BaseHTTPRequestHandler):
        def handle_request(self, increment):
            if self.path != '/api/visits':
                self.send_error(404)
                return
            try:
                body = json.dumps({'count': visit_count(database, increment)}).encode()
                self.send_response(200)
            except sqlite3.Error:
                body = b'{"error":"Counter temporarily unavailable"}'
                self.send_response(503)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            self.close_connection = True

        def do_GET(self):
            self.handle_request(False)

        def do_POST(self):
            self.handle_request(True)

        def log_message(self, *_args):
            pass

    return Handler


if __name__ == '__main__':
    database = os.environ.get('VISITS_DATABASE', '/var/lib/celestelvy-visits/visits.sqlite3')
    initialize(database)
    server = ThreadingHTTPServer(('127.0.0.1', int(os.environ.get('VISITS_PORT', '8767'))), handler_for(database))
    server.serve_forever()
