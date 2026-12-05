"""Persistent shared page-view counter. Python 3 standard library only."""
import json
from contextlib import closing
import os
from pathlib import Path
import sqlite3
import secrets
import re
from urllib.parse import urlencode
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def initialize(database):
    Path(database).parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(database, timeout=15)) as connection, connection:
        connection.execute('PRAGMA journal_mode=WAL')
        connection.execute('CREATE TABLE IF NOT EXISTS visits (id INTEGER PRIMARY KEY CHECK (id = 1), count INTEGER NOT NULL DEFAULT 0)')
        connection.execute('INSERT OR IGNORE INTO visits (id, count) VALUES (1, 0)')
        connection.execute('CREATE TABLE IF NOT EXISTS shares (id TEXT PRIMARY KEY, query TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)')


def create_share(database, value):
    if not isinstance(value, dict):
        raise ValueError('Invalid share')
    themes = ('classicEmerald', 'pinkGold', 'auroraIce', 'violetNebula')
    if value.get('theme') not in themes:
        raise ValueError('Invalid theme')
    clean = {'v': '1', 'theme': value['theme']}
    for field in ('tree', 'star'):
        if field in value:
            if not isinstance(value[field], str) or not re.fullmatch(r'#[a-fA-F0-9]{6}', value[field]):
                raise ValueError('Invalid color')
            clean[field] = value[field]
    for field, minimum, maximum, default in [('speed', .2, 2, .7), ('glow', .2, 1.4, .65)]:
        number = float(value.get(field, default))
        if not minimum <= number <= maximum:
            raise ValueError('Invalid ambience')
        clean[field] = str(number)
    clean['snow'] = '0' if value.get('snow') is False else '1'
    if not isinstance(value.get('title'), str) or len(value['title']) > 120:
        raise ValueError('Invalid title')
    clean['title'] = value['title']
    note = value.get('note')
    if not isinstance(note, dict) or not isinstance(note.get('to'), str) or len(note['to']) > 40:
        raise ValueError('Invalid recipient')
    lines = note.get('lines')
    if not isinstance(lines, list) or len(lines) > 12 or any(not isinstance(line, str) or len(line) > 160 for line in lines):
        raise ValueError('Invalid blessing')
    clean['note'] = json.dumps({'to': note['to'], 'lines': lines}, ensure_ascii=False)
    token = secrets.token_urlsafe(12)
    with closing(sqlite3.connect(database, timeout=15)) as connection, connection:
        connection.execute('INSERT INTO shares (id, query) VALUES (?, ?)', (token, urlencode(clean)))
    return token


def read_share(database, token):
    if not re.fullmatch(r'[A-Za-z0-9_-]{16}', token):
        return None
    with closing(sqlite3.connect(database, timeout=15)) as connection:
        row = connection.execute('SELECT query FROM shares WHERE id = ?', (token,)).fetchone()
        return row[0] if row else None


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
            if self.path.startswith('/s/'):
                query = read_share(database, self.path[3:])
                if query is None:
                    self.send_error(404, 'Share not found')
                    return
                self.send_response(302)
                self.send_header('Location', '/?' + query)
                self.send_header('Cache-Control', 'no-store')
                self.send_header('Content-Length', '0')
                self.end_headers()
                return
            self.handle_request(False)

        def do_POST(self):
            if self.path == '/api/share':
                try:
                    length = int(self.headers.get('Content-Length', '0'))
                    if not 0 < length <= 12000:
                        raise ValueError('Invalid share size')
                    value = json.loads(self.rfile.read(length))
                    token = create_share(database, value)
                    body = json.dumps({'path': '/s/' + token}).encode()
                except (ValueError, TypeError, OverflowError, UnicodeError):
                    self.send_error(400, 'Invalid share data')
                    return
                except sqlite3.Error:
                    self.send_error(503, 'Share temporarily unavailable')
                    return
                self.send_response(201)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Cache-Control', 'no-store')
                self.send_header('Content-Length', str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                self.close_connection = True
                return
            self.handle_request(True)

        def log_message(self, *_args):
            pass

    return Handler


if __name__ == '__main__':
    database = os.environ.get('VISITS_DATABASE', '/var/lib/celestelvy-visits/visits.sqlite3')
    initialize(database)
    server = ThreadingHTTPServer(('127.0.0.1', int(os.environ.get('VISITS_PORT', '8767'))), handler_for(database))
    server.serve_forever()
