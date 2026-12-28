/**
 * Reverb Music Academy - înscrieri de pe site
 *
 * Primește înscrierile de la site (funcția Cloudflare /api/inscriere), le adaugă în foaia „Înscrieri”
 * și trimite două emailuri: unul către academie, unul de confirmare către cel care s-a înscris.
 *
 * Instalare: vezi secțiunea „Înscrieri” din README.md.
 * Proprietăți necesare (Project Settings → Script properties):
 *   SECRET   aceeași valoare ca INSCRIERI_SECRET din Cloudflare
 *   NOTIFY   opțional; unde vin notificările (implicit reverbmusicacademy@gmail.com)
 */

const SHEET_NAME = 'Înscrieri';
const HEADERS = ['Data', 'Elev', 'Vârsta', 'Părinte', 'Telefon', 'Email', 'Instrument', 'Abonament', 'Observații', 'Status'];
const DEFAULT_NOTIFY = 'reverbmusicacademy@gmail.com';

function doPost(e) {
  const props = PropertiesService.getScriptProperties();
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return json({ ok: false, error: 'invalid' });
  }
  if (!props.getProperty('SECRET') || data.secret !== props.getProperty('SECRET')) {
    return json({ ok: false, error: 'secret' });
  }

  // Un singur rând odată, ca două înscrieri simultane să nu se suprapună.
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = getSheet();
    sheet.appendRow([
      new Date(),
      data.elev,
      Number(data.varsta),
      data.parinte || '',
      data.telefon,
      data.email,
      data.instrument,
      data.abonament,
      data.observatii || '',
      'Nou',
    ]);
  } finally {
    lock.releaseLock();
  }

  // Emailurile nu trebuie să blocheze înscrierea: rândul e deja salvat.
  const notify = props.getProperty('NOTIFY') || DEFAULT_NOTIFY;
  try {
    MailApp.sendEmail({
      to: notify,
      replyTo: String(data.email).replace(/^'/, ''),
      subject: 'Înscriere nouă: ' + clean(data.elev) + ' (' + data.instrument + ')',
      body: [
        'Ai primit o înscriere nouă de pe site.',
        '',
        'Elev: ' + clean(data.elev) + ', ' + data.varsta + ' ani',
        'Părinte: ' + (clean(data.parinte) || '-'),
        'Telefon: ' + clean(data.telefon),
        'Email: ' + clean(data.email),
        'Instrument: ' + data.instrument,
        'Abonament: ' + data.abonament,
        'Observații: ' + (clean(data.observatii) || '-'),
        '',
        'Toate înscrierile: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl(),
      ].join('\n'),
    });
  } catch (err) {
    console.error('Email academie: ' + err);
  }

  try {
    MailApp.sendEmail({
      to: String(data.email).replace(/^'/, ''),
      replyTo: notify,
      name: 'Reverb Music Academy',
      subject: 'Am primit înscrierea la Reverb Music Academy',
      body: [
        'Bună,',
        '',
        'Îți mulțumim pentru înscrierea lui ' + clean(data.elev) + ' la cursul de ' + data.instrument.toLowerCase() + '.',
        'Te contactăm în curând la numărul ' + clean(data.telefon) + ' ca să stabilim profesorul și programul.',
        '',
        'Abonament ales: ' + data.abonament,
        '',
        'Dacă ai întrebări, răspunde la acest email sau sună-ne la 0742 854 994.',
        '',
        'Ne vedem curând,',
        'Echipa Reverb Music Academy',
        'Str. Mușețelului nr. 16, Alba Iulia',
        'https://reverbacademy.ro',
      ].join('\n'),
    });
  } catch (err) {
    console.error('Email confirmare: ' + err);
  }

  return json({ ok: true });
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
    sheet.getRange('A:A').setNumberFormat('dd.mm.yyyy hh:mm');
  }
  return sheet;
}

// Valorile vin cu „'” în față dacă încep cu = + - @ (protecție pentru Sheets); în email nu e nevoie de el.
function clean(v) {
  return String(v || '').replace(/^'/, '');
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Rulează o dată din editor (Run → setup) ca să creezi foaia și să aprobi permisiunile. */
function setup() {
  getSheet();
  if (!PropertiesService.getScriptProperties().getProperty('SECRET')) {
    throw new Error('Adaugă proprietatea SECRET în Project Settings → Script properties.');
  }
}
