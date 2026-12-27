# Jalankan dari folder repo: pip install diskcache, lalu python pasang-cxr.py
import hashlib, io, json, os, csv, shutil, tempfile, urllib.request, zipfile, diskcache
URL = "https://storage.googleapis.com/healthai-us/embeddinggemma-biomed/cxr-classification/embeddinggemma_biomed_cxr_cache.zip"
SHA = "0ed46c4b268fc8a4ce3b279975731b4404cc63127cf0367d7c1e7c554e797e9c"
OUT = os.path.join("public", "demo", "cxr")
tmp = tempfile.mkdtemp(); z = os.path.join(tmp, "c.zip")
print("Mengunduh data..."); urllib.request.urlretrieve(URL, z)
h = hashlib.sha256(open(z, "rb").read()).hexdigest()
if h != SHA: raise SystemExit("Berkas tidak cocok (sha256 " + h + "), dibatalkan.")
zipfile.ZipFile(z).extractall(os.path.join(tmp, "cache"))
cache = diskcache.Cache(os.path.join(tmp, "cache"))
n = 0; lain = []
for key in list(cache):
    v = cache[key]
    if key == "text_embeddings": rel = "get_text_embeddings"
    elif key.startswith("predict:/"): rel = "predict/" + key[9:]
    elif key.startswith("cxr14:"): rel = "cxr14/" + key[6:]
    else: lain.append(key); continue
    if isinstance(v, dict) and "content" in v: v = v["content"]
    elif isinstance(v, dict): v = json.dumps(v)
    if isinstance(v, str): v = v.encode()
    path = os.path.join(OUT, *rel.split("/")); os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "wb").write(v); n += 1
cache.close(); shutil.rmtree(tmp, ignore_errors=True)
files = [os.path.join(r, f) for r, _, fs in os.walk(OUT) for f in fs]
print("Diekspor:", n, "| kunci tak dikenal:", len(lain), lain[:5])
for need in ["get_text_embeddings", "cxr14/labels.csv", "cxr14/inputs", "predict"]:
    print(need, "ada" if os.path.exists(os.path.join(OUT, *need.split("/"))) else "TIDAK ADA")
print("Jumlah file:", len(files), "| Total MB:", sum(map(os.path.getsize, files)) // 1048576, "| Di atas 25 MB:", sum(os.path.getsize(f) > 25 * 1048576 for f in files))
