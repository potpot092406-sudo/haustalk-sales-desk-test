#!/usr/bin/env python3
"""Build dist/haustalk-sales-desk.html from the pieces in src/.

The app is a single self-contained HTML file. src/ keeps it readable:
  10-styles.css.html     <title>, font links and the <style> block
  20-body.html           page skeleton (sign-in gate, shell, drawer, modal, form view)
  30-geometry.js.html    <script> with window.HT_GEO — Molavera + Granary lot polygons from the CAD files (large; rarely edited)
  40-…50-*.js            the application, concatenated inside one IIFE in numeric order
Run:  python3 build.py        → dist/haustalk-sales-desk.html   (the Claude artifact: data in the artifact's database)
      python3 build.py --web  → web/index.html                  (the hosted desk: Supabase, deployed to Vercel)
      python3 build.py --web --sepconfig  → web/index.html that loads web/supabase-config.js at run time instead of inlining it
                              (a copy on another Supabase project: edit only supabase-config.js, no rebuild)
"""
import glob,os,re,subprocess,sys
root=os.path.dirname(os.path.abspath(__file__))
src=os.path.join(root,'src'); WEB='--web' in sys.argv
out=os.path.join(root,'web','index.html') if WEB else os.path.join(root,'dist','haustalk-sales-desk.html')
SUPABASE_JS='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/dist/umd/supabase.js'
def read(p): return open(os.path.join(src,p),encoding='utf-8').read()
head=read('10-styles.css.html')
if WEB and '--sepconfig' in sys.argv:   # hosted build that reads the project's settings from web/supabase-config.js when it opens
    head+='\n<script src="'+SUPABASE_JS+'"></script>\n<script src="supabase-config.js"></script>\n'
elif WEB:   # hosted build: Supabase client from the CDN + the project's public settings, inlined
    cfg=open(os.path.join(root,'web','supabase-config.js'),encoding='utf-8').read()
    head+='\n<script src="'+SUPABASE_JS+'"></script>\n<script>\n'+cfg+'</script>\n'
body=read('20-body.html')+'\n'+read('30-geometry.js.html')
modules=sorted(f for f in os.listdir(src) if re.match(r'[4-9]\d-.*\.js$',f))
script='<script>\n(function(){\n"use strict";\n\n'+'\n'.join(read(m) for m in modules)+'\n})();\n</script>\n'
doc=('<!DOCTYPE html>\n<html lang="en" data-theme="light">\n<head>\n<meta charset="utf-8">\n<meta name="color-scheme" content="light">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n'
     +head+'\n</head>\n<body>\n'+body+'\n'+script+'</body>\n</html>\n')
os.makedirs(os.path.dirname(out),exist_ok=True)
open(out,'w',encoding='utf-8').write(doc)
# syntax check of the app script when node is available
try:
    js=re.findall(r'<script>(.*?)</script>',doc,re.S)[1]
    chk=os.path.join(root,'dist','.check.js'); open(chk,'w').write(js)
    subprocess.run(['node','--check',chk],check=True); os.remove(chk)
    print('OK  ',out,f'({len(doc)//1024} KB)')
except FileNotFoundError:
    print('built',out,'(node not found — syntax not checked)')
