"""Run: python server.py --port 8000"""
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from urllib.parse import urlsplit
import argparse
from sunspot.api import dispatch
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        p=urlsplit(self.path)
        try:status,ct,body=dispatch(p.path,p.query)
        except Exception:
            self.log_error('Request failed');status,ct,body=500,'application/json','{"error":"Unexpected server error"}'
        b=body.encode('utf-8')
        self.send_response(status);self.send_header('Content-Type',ct);self.send_header('Content-Length',str(len(b)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(b)
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8000);parser.add_argument('--host',default='127.0.0.1');args=parser.parse_args()
    print(f'SunSpot: http://{args.host}:{args.port}',flush=True)
    ThreadingHTTPServer((args.host,args.port),Handler).serve_forever()
