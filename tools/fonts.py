# 本番版の書体を、使う文字だけに小さくする。画面の文字（漢字）を足したら、これで作り直す
#   準備： pip install fonttools brotli ／ npm i @expo-google-fonts/zen-kaku-gothic-new @expo-google-fonts/jost
#   使い方： python3 tools/fonts.py <node_modules の場所>
import glob, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC = os.path.join(sys.argv[1], '@expo-google-fonts'); OUT = os.path.join(ROOT, 'app', 'fonts')
text = ''.join(open(f, encoding='utf-8').read() for f in glob.glob(os.path.join(ROOT, 'app', '*.js')) + [os.path.join(ROOT, 'app', 'index.html'), os.path.join(ROOT, 'songs', 'kits.js')])
kanji = sorted({c for c in text if '\u4e00' <= c <= '\u9fff'})
# かな・記号・全角は、名前に使われることがあるので全部入れる
base = [chr(c) for r in ((0x20, 0x7f), (0x3000, 0x3100), (0xff01, 0xffa0)) for c in range(*r)] + list('×÷…←→↑↓▶■●○◎△□☆★♪—–‘’“”·')
jis = [];                                                                                          # 名前に使われる漢字（JIS第1水準）。必要になったときだけ読みこまれる
for hi in range(0x30, 0x50):
    for lo in range(0x21, 0x7f):
        try: jis.append(bytes([hi + 0x80, lo + 0x80]).decode('euc_jp'))
        except UnicodeDecodeError: pass
def cut(src, name, chars):
    f = os.path.join(OUT, name + '.woff2'); subprocess.run(['pyftsubset', src, '--unicodes=' + ','.join('%X' % ord(c) for c in sorted(set(chars))), '--flavor=woff2', '--layout-features=kern,palt,liga', '--no-hinting', '--desubroutinize', '--output-file=' + f], check=True); print(name, len(set(chars)), '文字', os.path.getsize(f) // 1024, 'KB')
zen = lambda w: glob.glob(os.path.join(SRC, 'zen-kaku-gothic-new', w, '*.ttf'))[0]; jost = lambda w: glob.glob(os.path.join(SRC, 'jost', w, '*.ttf'))[0]
os.makedirs(OUT, exist_ok=True); cut(zen('500Medium'), 'zen-500', base + kanji); cut(zen('900Black'), 'zen-900', base + kanji); cut(zen('900Black'), 'zen-900-more', [c for c in jis if c not in kanji])
latin = [chr(c) for c in range(0x20, 0x7f)]; cut(jost('500Medium'), 'jost-500', latin); cut(jost('600SemiBold'), 'jost-600', latin)
for d, n in (('zen-kaku-gothic-new', 'OFL-ZenKakuGothicNew.txt'), ('jost', 'OFL-Jost.txt')): open(os.path.join(OUT, n), 'w').write(open(os.path.join(SRC, d, 'LICENSE_FONT')).read())
# どの漢字が zen-900 に入っているかを、CSS に書く（それ以外の漢字だけ zen-900-more を読む）
for d in ('app', 'try'):      # 試し版（try/）も同じ書体を使う
    css = os.path.join(ROOT, d, 'style.css')
    if not os.path.exists(css): continue
    s = open(css, encoding='utf-8').read(); s, n = re.subn(r'/\*UI\*/[^;]*;', '/*UI*/ ' + ', '.join('U+%X' % ord(c) for c in kanji) + ';', s); assert n == 1; open(css, 'w', encoding='utf-8').write(s)
print('漢字', len(kanji))
