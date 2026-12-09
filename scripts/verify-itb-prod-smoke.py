import json, urllib.request, urllib.error, urllib.parse
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): return None
opener=urllib.request.build_opener(NoRedirect())
base="https://rpmcustom.pl"
def get(path, method="GET", cookie=None):
    headers={"User-Agent":"RPM-Cutover-Smoke/1.0", "Cache-Control":"no-cache"}
    if cookie: headers["Cookie"]=cookie
    try: r=opener.open(urllib.request.Request(base+path,headers=headers,method=method),timeout=30)
    except urllib.error.HTTPError as e: r=e
    with r:
        data=r.read(65536)
        return r.status,r.headers,data
def private(h):
    assert "no-store" in h.get("Cache-Control","").lower(), "missing no-store"
    assert "noindex" in h.get("X-Robots-Tag","").lower(), "missing noindex"
s,h,b=get("/api/health")
assert s==200 and json.loads(b)["status"]=="ok", ("health",s)
print("PASS production health")
for path in ["/itb-designer","/power-guides","/cr-calculator","/engine-hardware","/tube-cut-designer","/cam-studio","/itb-designer/fusion/README.txt"]:
    s,h,b=get(path)
    loc=urllib.parse.urljoin(base,h.get("Location",""))
    print(path,s,urllib.parse.urlparse(loc).path)
    assert s==303 and urllib.parse.urlparse(loc).path=="/login", (path,s,loc)
    private(h)
for path,method in [("/api/power-guides","GET"),("/api/cr-reference-model","GET"),("/api/motolab-dyno","GET"),("/api/catalog/fmic/build-discovery","GET"),("/api/catalog/fmic/build-quote","POST")]:
    s,h,b=get(path,method)
    assert s==401,(path,s)
    private(h)
    print("PASS guest API",path)
s,h,b=get("/itb-designer",cookie="__Host-rpm_native_session="+"A"*43)
assert s==303 and urllib.parse.urlparse(h.get("Location","")).path=="/login",("unknown session",s)
print("PASS invalid session denied")
s,h,b=get("/login?next=%2Fitb-designer")
assert s==200,("login",s)
print("PASS login route reachable; authenticated production interaction not tested")
