@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo =========================================================
echo   Ahsen · YOKDIL Fen Atolyesi — Tek Tik Guncelle & Yayinla
echo =========================================================
echo.

echo [1/3] Klasordeki yeni OSYM PDF'leri taraniyor...
py pdf_ekle.py
echo.

echo [2/3] Surum numarasi guncelleniyor (Ahsen'in telefonunda otomatik yenileme)...
py -c "import re, datetime; ts=datetime.datetime.now().strftime('v3.%Y%m%d.%H%M'); p='sw.js'; s=open(p,encoding='utf-8').read(); s=re.sub(r'APP_VERSION\s*=\s*\"[^\"]+\"', f'APP_VERSION = \"{ts}\"', s, count=1); open(p,'w',encoding='utf-8').write(s); h='index.html'; hs=open(h,encoding='utf-8').read(); hs=re.sub(r'\?v=[^\"]+', f'?v={ts}', hs); open(h,'w',encoding='utf-8').write(hs); print('Yeni surum:', ts)"
echo.

echo [3/3] GitHub Pages canli yayina gonderiliyor...
git add -A
git commit -m "Ahsen atolye guncellemesi"
git push origin main
echo.
echo Tamamlandi! 30 saniye icinde https://hafizbasem.github.io/yokdil-fen-atolyesi/ guncellenecektir.
pause
