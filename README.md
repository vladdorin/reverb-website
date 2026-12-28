# Reverb Music Academy · reverbacademy.ro

Site-ul Academiei Reverb Music din Alba Iulia (cursuri de canto, chitară, pian și tobe).
Înlocuiește vechiul site WordPress de pe Bluehost. E un site static (HTML + CSS + puțin JS), fără build, publicat pe **Cloudflare Pages**.

- **Adresă:** Str. Mușețelului nr. 16, Alba Iulia
- **Telefon:** 0742 854 994 · **Email:** reverbmusicacademy@gmail.com
- **Înscrieri:** Google Form, https://forms.gle/TYbjDprPRcTKSQdXA

---

## Structură

```
public/                      ← tot ce se publică (Cloudflare servește folderul ăsta)
├── index.html               ← Acasă
├── despre/index.html        ← Despre noi + galeria completă
├── cursuri/index.html       ← Cursuri, abonamente (prețuri), profesori
├── contact/index.html       ← Contact + hartă
├── 404.html                 ← Pagina „nu a fost găsită”
├── _redirects               ← Adresele vechi WordPress (/about, /portfolio) → paginile noi
├── _headers                 ← Antete de securitate + cache
├── robots.txt, sitemap.xml
├── favicon.png, apple-touch-icon.png
└── assets/
    ├── css/style.css        ← Toate stilurile (culorile sunt în :root, sus de tot)
    ├── js/main.js           ← Meniul de pe telefon, animații, galeria foto
    └── img/                 ← Poze (galerie/, galerie/mic/ = miniaturi, profesori/)
wrangler.toml                ← Configurare Cloudflare Pages
```

Header-ul, footer-ul și secțiunea „Contactează-ne” se repetă în fiecare pagină. Dacă schimbi telefonul, prețurile, linkul formularului etc., caută textul în toate fișierele `.html` (în VS Code: Cmd+Shift+F → Replace All).

## Modificări frecvente

- **Prețuri / abonamente:** blocul `id="abonamente"` din `index.html` și `cursuri/index.html`.
- **Profesori:** secțiunea „Profesorii noștri” din `cursuri/index.html`. Poza nouă merge în `assets/img/profesori/`.
- **Galerie:** în `despre/index.html` (toate pozele) și `index.html` (primele 8). Fiecare poză are două variante: `galerie/mic/nume.jpg` (miniatura, ~800 px) și `galerie/nume.jpg` (cea mare, ~1400 px, se deschide la click).
- **Poze noi:** micșorează-le înainte (max 1600 px pe latura lungă, ex. cu squoosh.app), ca să rămână sub ~300 KB. Pe Mac merge și din terminal:
  `sips -s format jpeg -s formatOptions 78 -Z 1400 poza.jpg --out public/assets/img/galerie/poza.jpg`
- **După ce modifici CSS sau JS:** crește numărul din `?v=1` (din `style.css?v=1` și `main.js?v=1`, în toate paginile), ca vizitatorii să primească versiunea nouă.

## Rulare locală

```bash
cd public
python3 -m http.server 8787
```

Apoi deschide http://localhost:8787. Harta Google și redirecturile din `_redirects` merg doar pe Cloudflare, nu local.

## Publicare pe Cloudflare Pages

Prima dată (o singură dată):

1. Pune proiectul pe GitHub (repo nou, ex. `reverb-website`).
2. Cloudflare → **Workers & Pages → Create → Pages → Connect to Git** → alege repo-ul.
3. Setări de build:
   - **Framework preset:** None
   - **Build command:** *(gol)*
   - **Build output directory:** `public`
4. **Save and Deploy**. Site-ul apare la `reverb-website.pages.dev`.

După asta, la fiecare push pe `main` site-ul se publică automat în ~1 minut.

Alternativ, din terminal, fără GitHub: `npx wrangler pages deploy public --project-name reverb-website`.

## Mutarea domeniului reverbacademy.ro de pe Bluehost

Fă pașii abia după ce ai verificat site-ul pe `*.pages.dev`.

1. **Backup WordPress** (din Bluehost sau cu un plugin de backup), ca să ai tot conținutul vechi.
2. Cloudflare → **Add a domain** → `reverbacademy.ro` (planul Free). Cloudflare preia automat înregistrările DNS existente; verifică-le (mai ales MX, dacă există emailuri pe domeniu).
3. În Bluehost → **Domains** → schimbă **nameserverele** cu cele două primite de la Cloudflare. Propagarea durează de la câteva minute la câteva ore.
4. Cloudflare → proiectul Pages → **Custom domains** → adaugă `reverbacademy.ro` și `www.reverbacademy.ro`.
5. Verifică că site-ul nou merge pe domeniu, apoi poți renunța la hostingul Bluehost. **Păstrează însă înregistrarea domeniului** (sau transfer-o la Cloudflare Registrar), altfel domeniul expiră.

## Statistici (opțional)

Vechiul site folosea MonsterInsights (Google Analytics). Varianta simplă pe Cloudflare: proiectul Pages → **Metrics → Web Analytics → Enable**. E gratuită și nu folosește cookie-uri, deci nu e nevoie de banner de cookie-uri.
