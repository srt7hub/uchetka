import os, json, sqlite3, secrets, time, webbrowser, threading, socket
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

base = Path(__file__).resolve().parent
items = json.loads((base/'catalog.json').read_text(encoding='utf8'))
catalog = {x['k']:x for x in items}
names = ['Фахр','Азат','Рифат','Нур','Кто-1','Кто-2']
folder = Path(os.getenv('SALES_DIR',base/'data'))
folder.mkdir(mode=0o700,parents=True,exist_ok=True)
key = folder/'key'
if not key.exists():
    key.write_text(secrets.token_urlsafe(30))
token = key.read_text().strip()
db = folder/'sales.sqlite'
with sqlite3.connect(db) as con:
    con.execute('''CREATE TABLE IF NOT EXISTS sales(id TEXT PRIMARY KEY, sku TEXT, qty INTEGER,
      price INTEGER, seller TEXT, pay TEXT, ts INTEGER, cancelled INTEGER DEFAULT 0, prior INTEGER DEFAULT 0)''')

def save(d):
    with sqlite3.connect(db) as c:
        c.execute('BEGIN IMMEDIATE')
        uid=d['id']
        if not isinstance(uid,str) or not 8<=len(uid)<=64: raise ValueError()
        if d.get('cancel'):
            c.execute('UPDATE sales SET cancelled=1 WHERE id=?',(uid,))
            return
        if c.execute('SELECT 1 FROM sales WHERE id=?',(uid,)).fetchone(): return
        x=catalog[d['sku']]
        q,p=d['qty'],d['price']
        prior=int(bool(d.get('prior')))
        if (type(q)!=int or q<1 or type(p)!=int or not 0<p<=100000000
            or d['seller'] not in names or d['pay'] not in ('Наличные','Перевод')): raise ValueError()
        limit=x['prior'] if prior else x['q']-x['prior']
        used=c.execute('SELECT COALESCE(SUM(qty),0) FROM sales WHERE sku=? AND cancelled=0 AND prior=?',(x['k'],prior)).fetchone()[0]
        if q>limit-used: raise ValueError()
        c.execute('INSERT INTO sales VALUES (?,?,?,?,?,?,?,0,?)',(uid,x['k'],q,p,d['seller'],d['pay'],int(time.time()*1000),prior))

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args):
        super().__init__(*args,directory=str(base/'public'))
    def list_directory(self,path):
        self.send_error(404)
    def api(self,post=False):
        if not secrets.compare_digest(self.headers.get('X-Key','').encode(),token.encode()):
            return self.send_error(403)
        if post:
            try:
                n=int(self.headers['Content-Length'])
                if not 0<n<4096: raise ValueError()
                save(json.loads(self.rfile.read(n)))
            except (TypeError,KeyError,ValueError,AttributeError):
                return self.send_error(409)
        with sqlite3.connect(db) as c:
            c.row_factory=sqlite3.Row
            sales=[dict(r) for r in c.execute('SELECT * FROM sales WHERE cancelled=0 ORDER BY ts DESC')]
        result={'sales':sales}
        if self.path=='/init': result.update(items=items,names=names)
        b=json.dumps(result,ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header('Content-Type','application/json')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(b)))
        self.end_headers()
        self.wfile.write(b)
    def do_GET(self):
        if self.path in ('/init','/sales'): return self.api()
        super().do_GET()
    def do_POST(self):
        if self.path!='/sales':return self.send_error(404)
        self.api(True)
    def log_message(self,*args): pass

if __name__=='__main__':
    port=int(os.getenv('PORT','8765'))
    host=os.getenv('SALES_HOST','127.0.0.1')
    url=f'http://{host}:{port}/#{token}'
    try: httpd=ThreadingHTTPServer((host,port),Handler)
    except OSError:
        print('Адрес занят. Проверьте уже открытое окно учёта.')
        raise
    print(url,flush=True)
    if os.getenv('OPEN'):threading.Timer(.5,webbrowser.open,args=[url]).start()
    httpd.serve_forever()
