// Formularul de înscriere: validare, câmpul „părinte” obligatoriu doar pentru minori, trimitere către /api/inscriere.
// Fără JavaScript, formularul se trimite normal (POST) și serverul redirecționează la /inscriere/multumim/.
(function () {
  const form = document.getElementById('form-inscriere');
  if (!form) return;

  const body = form.querySelector('.form__body');
  const success = form.querySelector('.form__success');
  const errorBox = form.querySelector('.form__error');
  const submit = form.querySelector('.form__submit');
  const age = form.elements.varsta;
  const parent = form.elements.parinte;
  const parentField = form.querySelector('[data-parinte]');
  const CONTACT = 'Ne poți suna la <a href="tel:+40742854994">0742 854 994</a> sau scrie la <a href="mailto:reverbmusicacademy@gmail.com">reverbmusicacademy@gmail.com</a>.';

  // Momentul încărcării: boții trimit formularul în mai puțin de câteva secunde.
  form.elements.t.value = String(Date.now());

  // Preselectare din link: /inscriere/?abonament=junior&instrument=pian
  const params = new URLSearchParams(location.search);
  ['abonament', 'instrument'].forEach((name) => {
    const value = params.get(name);
    const input = value && form.querySelector(`input[name="${name}"][value="${CSS.escape(value)}"]`);
    if (input) input.checked = true;
  });
  if (params.has('eroare')) showError('Înscrierea nu a putut fi trimisă. Verifică datele și încearcă din nou. ' + CONTACT);

  // Părintele e obligatoriu doar sub 18 ani
  const isMinor = () => age.value === '' || Number(age.value) < 18;
  const syncParent = () => {
    parent.required = isMinor();
    parentField.querySelector('.req-minor').hidden = !parent.required;
  };
  age.addEventListener('input', syncParent);
  syncParent();

  // Cloudflare Turnstile, doar dacă e setată cheia publică în pagină
  const ts = form.querySelector('.turnstile');
  let tsId = null;
  if (ts && ts.dataset.sitekey) {
    window.onTurnstileLoad = () => { tsId = window.turnstile.render(ts, { sitekey: ts.dataset.sitekey, theme: 'light', language: 'ro' }); };
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileLoad';
    s.async = true;
    document.head.appendChild(s);
  }

  // ---------- Validare ----------
  const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
  const digits = (v) => v.replace(/\D/g, '');

  const rules = [
    ['elev', (v) => v.trim().length >= 3 || 'Scrie numele și prenumele elevului.'],
    ['varsta', (v) => (/^\d{1,2}$/.test(v) && v >= 3 && v <= 99) || 'Scrie vârsta elevului (în ani).'],
    ['parinte', (v) => !isMinor() || v.trim().length >= 3 || 'Pentru elevii sub 18 ani avem nevoie de numele părintelui.'],
    ['telefon', (v) => (digits(v).length >= 9 && digits(v).length <= 15) || 'Scrie un număr de telefon valid, ex. 0742 123 456.'],
    ['email', (v) => EMAIL.test(v.trim()) || 'Scrie o adresă de email validă.'],
  ];

  function setFieldError(input, message) {
    const field = input.closest('.field');
    let el = field.querySelector('.field__error');
    field.classList.toggle('is-invalid', !!message);
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    if (message) {
      if (!el) {
        el = document.createElement('span');
        el.className = 'field__error';
        el.id = input.id + '-eroare';
        field.appendChild(el);
        input.setAttribute('aria-describedby', ((input.getAttribute('aria-describedby') || '') + ' ' + el.id).trim());
      }
      el.textContent = message;
    } else if (el) {
      el.textContent = '';
    }
  }

  function setGroupError(name, message) {
    const fieldset = form.querySelector(`input[name="${name}"]`).closest('fieldset');
    fieldset.querySelector('.choices').classList.toggle('is-invalid', !!message);
    let el = fieldset.querySelector('.field__error');
    if (!el) {
      el = document.createElement('p');
      el.className = 'field__error';
      el.setAttribute('role', 'alert');
      fieldset.appendChild(el);
    }
    el.textContent = message || '';
  }

  function validate() {
    let first = null;
    rules.forEach(([name, test]) => {
      const input = form.elements[name];
      const result = test(input.value);
      const message = result === true ? '' : result;
      setFieldError(input, message);
      if (message && !first) first = input;
    });
    [['instrument', 'Alege instrumentul.'], ['abonament', 'Alege abonamentul.']].forEach(([name, message]) => {
      const ok = !!form.querySelector(`input[name="${name}"]:checked`);
      setGroupError(name, ok ? '' : message);
      if (!ok && !first) first = form.querySelector(`input[name="${name}"]`);
    });
    const consent = form.elements.acord;
    consent.closest('.consent').classList.toggle('is-invalid', !consent.checked);
    if (!consent.checked && !first) first = consent;
    return first;
  }

  // După prima încercare, erorile dispar pe măsură ce sunt corectate
  let tried = false;
  form.addEventListener('input', () => tried && validate());
  form.addEventListener('change', () => tried && validate());

  function showError(html) {
    errorBox.innerHTML = html;
    errorBox.hidden = false;
  }

  // ---------- Trimitere ----------
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    tried = true;
    errorBox.hidden = true;
    const first = validate();
    if (first) {
      first.focus({ preventScroll: true });
      first.closest('fieldset').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const data = Object.fromEntries(new FormData(form));
    submit.disabled = true;
    const label = submit.innerHTML;
    submit.textContent = 'Se trimite…';

    try {
      const res = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw Object.assign(new Error(json.error || 'eroare'), { code: json.error });

      body.hidden = true;
      success.hidden = false;
      success.focus();
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      const messages = {
        verification: 'Verificarea anti-spam a eșuat. Reîncarcă pagina și încearcă din nou.',
        prea_repede: 'Formularul a fost trimis prea repede. Mai așteaptă câteva secunde și încearcă din nou.',
      };
      showError((messages[err.code] || 'Înscrierea nu a putut fi trimisă.') + ' ' + CONTACT);
      errorBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } finally {
      submit.disabled = false;
      submit.innerHTML = label;
      if (tsId !== null && window.turnstile) window.turnstile.reset(tsId);
    }
  });
})();
