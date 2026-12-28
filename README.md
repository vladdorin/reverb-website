# Reverb Music Academy · reverbacademy.ro

Site-ul Academiei Reverb Music din Alba Iulia (cursuri de canto, chitară, pian și tobe).
Înlocuiește vechiul site WordPress de pe Bluehost. E un site static (HTML + CSS + puțin JS), fără build, publicat pe **Cloudflare Pages**. Singura parte de server e funcția pentru formularul de înscriere.

- **Adresă:** Str. Mușețelului nr. 16, Alba Iulia
- **Telefon:** 0742 854 994 · **Email:** reverbmusicacademy@gmail.com
- **Înscrieri:** formularul de pe site, `/inscriere/` (răspunsurile ajung într-un Google Sheet, vezi mai jos)

---

## Structură

```
public/                      ← tot ce se publică (Cloudflare servește folderul ăsta)
├── index.html               ← Acasă
├── despre/index.html        ← Despre noi + galeria completă
├── cursuri/index.html       ← Cursuri, abonamente (prețuri), profesori
├── contact/index.html       ← Contact + hartă
├── inscriere/index.html     ← Formularul de înscriere (+ multumim/ pentru trimiterea fără JavaScript)
├── confidentialitate/       ← Politica de confidențialitate (are câmpuri marcate de completat)
├── 404.html                 ← Pagina „nu a fost găsită”
├── _redirects               ← Adresele vechi WordPress (/about, /portfolio) → paginile noi
├── _headers                 ← Antete de securitate + cache
├── robots.txt, sitemap.xml
├── favicon.png, apple-touch-icon.png
└── assets/
    ├── css/style.css        ← Toate stilurile + fonturile Poppins (culorile sunt în :root)
    ├── fonts/               ← Poppins, găzduit local (nu se mai încarcă de la Google)
    ├── js/main.js           ← Meniul de pe telefon, animații, galeria foto
    ├── js/inscriere.js      ← Validarea și trimiterea formularului de înscriere
    └── img/                 ← Poze (galerie/, galerie/mic/ = miniaturi, profesori/)
functions/api/inscriere.js   ← Funcția Cloudflare care primește înscrierile (POST /api/inscriere)
google-apps-script/inscrieri.gs ← Scriptul din Google Sheet: salvează rândul și trimite emailurile
wrangler.toml                ← Configurare Cloudflare Pages
```

Header-ul, footer-ul și secțiunea „Contactează-ne” se repetă în fiecare pagină. Dacă schimbi telefonul, prețurile, linkul formularului etc., caută textul în toate fișierele `.html` (în VS Code: Cmd+Shift+F → Replace All).

## Modificări frecvente

- **Prețuri / abonamente:** blocul `id="abonamente"` din `index.html` și `cursuri/index.html`, plus opțiunile din `inscriere/index.html` și denumirile din `PLANS` în `functions/api/inscriere.js` (asta apare în Sheet și în emailuri).
- **Întrebări frecvente:** secțiunea `id="intrebari"` din `cursuri/index.html` (fiecare `<details>` e o întrebare) și blocul `FAQPage` din `<head>`, pentru Google. Răspunsurile marcate `<!-- DE CONFIRMAT de academie -->` au fost scrise de noi și trebuie verificate.
- **Instrumente din formular:** `inscriere/index.html` și `INSTRUMENTS` în `functions/api/inscriere.js` (valorile `value="..."` trebuie să fie aceleași în ambele).
- **Profesori:** secțiunea „Profesorii noștri” din `cursuri/index.html`. Poza nouă merge în `assets/img/profesori/`.
- **Galerie:** în `despre/index.html` (toate pozele) și `index.html` (primele 8). Fiecare poză are două variante: `galerie/mic/nume.jpg` (miniatura, ~800 px) și `galerie/nume.jpg` (cea mare, ~1400 px, se deschide la click).
- **Poze noi:** micșorează-le înainte (max 1600 px pe latura lungă, ex. cu squoosh.app), ca să rămână sub ~300 KB. Pe Mac merge și din terminal:
  `sips -s format jpeg -s formatOptions 78 -Z 1400 poza.jpg --out public/assets/img/galerie/poza.jpg`
- **După ce modifici CSS sau JS:** crește numărul din `?v=1` (din `style.css?v=1` și `main.js?v=1`, în toate paginile), ca vizitatorii să primească versiunea nouă.

## Înscrieri (formular → Google Sheet + email)

Cum funcționează: pagina `/inscriere/` trimite datele la `/api/inscriere` (funcție Cloudflare), care le verifică și le dă mai departe unui Google Apps Script. Scriptul adaugă un rând în Google Sheet, trimite un email academiei și unul de confirmare celui înscris. Linkurile „Înscrie-te” de pe abonamente preselectează abonamentul (`/inscriere/?abonament=junior`).

Configurare (o singură dată):

1. **Google Sheet.** Logat cu `reverbmusicacademy@gmail.com` (emailurile pleacă din contul care deține scriptul), creează un Sheet nou, ex. „Înscrieri Reverb”.
2. **Scriptul.** În Sheet: **Extensions → Apps Script**. Șterge ce e acolo, lipește conținutul din `google-apps-script/inscrieri.gs`, salvează.
3. **Setări script** (rotița ⚙️ **Project Settings**):
   - **Time zone:** `(GMT+02:00) Bucharest`
   - **Script properties → Add script property:** `SECRET` = o parolă lungă, aleatorie. O poți genera în terminal cu `openssl rand -hex 24`.
4. **Permisiuni.** În editor alege funcția `setup` și apasă **Run**. Aprobă accesul (la „Google hasn't verified this app”: Advanced → Go to … (unsafe), e scriptul tău). Se creează foaia „Înscrieri” cu antetul.
5. **Publicare script.** **Deploy → New deployment → ⚙️ Web app**:
   - **Execute as:** Me
   - **Who has access:** Anyone
   - **Deploy**, apoi copiază **Web app URL** (se termină cu `/exec`).
6. **Cloudflare.** Proiectul Pages → **Settings → Variables and Secrets** (Production), adaugă:
   - `INSCRIERI_SCRIPT_URL` = adresa de la pasul 5
   - `INSCRIERI_SECRET` = aceeași parolă ca `SECRET` de la pasul 3 (tip *Secret*)
   
   Variabilele se aplică doar deploy-urilor noi: **Deployments → ultimul → Retry deployment** (sau fă un push).
7. **Test:** trimite o înscriere de pe site și verifică rândul din Sheet și cele două emailuri.

Dacă modifici scriptul mai târziu: **Deploy → Manage deployments → ✏️ → Version: New version → Deploy** (adresa rămâne aceeași).

Până la configurare, formularul afișează o eroare cu telefonul și emailul academiei, deci nu se pierde nimeni.

**Anti-spam:** formularul are un câmp-capcană invizibil și respinge trimiterile făcute în mai puțin de 3 secunde. Dacă apare totuși spam, activează Cloudflare Turnstile (gratuit): Cloudflare → **Turnstile → Add widget** (domeniul `reverbacademy.ro`), pune **Site Key** în `data-sitekey=""` din `inscriere/index.html` și **Secret Key** ca variabilă `TURNSTILE_SECRET_KEY` în Pages. Pune-le pe amândouă odată, altfel înscrierile sunt respinse.

Vechiul Google Form (https://forms.gle/TYbjDprPRcTKSQdXA) nu mai e folosit pe site; după ce formularul nou merge, îl poți închide din Google Forms (Responses → Accepting responses: off).

## Rulare locală

```bash
cd public
python3 -m http.server 8787
```

Apoi deschide http://localhost:8787. Redirecturile din `_redirects` și trimiterea formularului de înscriere (funcția din `functions/`) merg doar pe Cloudflare, nu local.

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

**Cum e configurat acum:** proiectul `reverb-website` a fost creat din terminal (Direct Upload), nu legat de GitHub. Se publică cu:

```bash
export PATH=$HOME/tools/node/bin:$PATH
~/tools/wrangler/node_modules/.bin/wrangler pages deploy --branch main
```

Adresa de test: https://reverb-website-6a8.pages.dev (are `noindex`, nu apare în Google). GitHub rămâne copia de siguranță a codului.

## Mutarea domeniului reverbacademy.ro de pe Bluehost

Fă pașii abia după ce ai verificat site-ul pe `*.pages.dev`.

1. **Backup WordPress** (din Bluehost sau cu un plugin de backup), ca să ai tot conținutul vechi.
2. Cloudflare → **Add a domain** → `reverbacademy.ro` (planul Free). Cloudflare preia automat înregistrările DNS existente; verifică-le (mai ales MX, dacă există emailuri pe domeniu).
3. În Bluehost → **Domains** → schimbă **nameserverele** cu cele două primite de la Cloudflare. Propagarea durează de la câteva minute la câteva ore.
4. Cloudflare → proiectul Pages → **Custom domains** → adaugă `reverbacademy.ro` și `www.reverbacademy.ro`.
5. Verifică că site-ul nou merge pe domeniu, apoi poți renunța la hostingul Bluehost. **Păstrează însă înregistrarea domeniului** la Bluehost (registrar 1API, se reînnoiește anual), altfel domeniul expiră. Cloudflare Registrar nu acceptă domenii .ro.

## Statistici (opțional)

Vechiul site folosea MonsterInsights (Google Analytics). Varianta simplă pe Cloudflare: proiectul Pages → **Metrics → Web Analytics → Enable**. E gratuită și nu folosește cookie-uri, deci nu e nevoie de banner de cookie-uri.
