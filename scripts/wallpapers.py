import json,time,urllib.request,urllib.parse,random
Q=["anime city night","anime rain street neon","anime sunset sky","anime countryside landscape","anime moon mountains night","anime starry sky","anime cyberpunk city","anime train station","anime beach sea scenery","anime night scenery","anime scenery","anime school building sky","anime cherry blossom"]
EX=" -girl -boy -woman -man -1girl -2girls -character"
def get(q,extra,page):
    u="https://wallhaven.cc/api/v1/search?"+urllib.parse.urlencode({"q":q+EX,"categories":"010","purity":"100","sorting":"favorites","order":"desc","page":page})+extra
    for n in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"auralis-wallpaper-manifest"}),timeout=30) as r:
                return json.load(r)["data"]
        except Exception as e:
            print("retry",e);time.sleep(5)
    return []
out={"l":{},"p":{}}
for q in Q:
    for key,extra in (("l","&atleast=1920x1080&ratios=16x9,16x10"),("p","&atleast=1080x1920&ratios=portrait")):
        for pg in (1,2):
            for d in get(q,extra,pg):
                if d.get("purity")=="sfw" and d.get("category")=="anime":
                    out[key][d["id"]]={"i":d["id"],"p":d["path"],"t":(d.get("thumbs") or {}).get("large") or d["path"],"r":d.get("resolution","")}
            time.sleep(2)
res={k:list(v.values()) for k,v in out.items()}
for k in res: random.shuffle(res[k])
print({k:len(v) for k,v in res.items()})
if len(res["l"])+len(res["p"])>=20:
    json.dump({"updated":int(time.time()),**res},open("wallpapers.json","w"),separators=(",",":"))
