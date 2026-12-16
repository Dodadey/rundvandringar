/**
 * Insamling av elevsvar från rundvandringarna.
 *
 * Sidorna skickar svaren hit när eleven trycker "Markera stationen som klar".
 * Varje svar sparas i kalkylarket "Rundvandringar – svar" och samlas i ett
 * dokument per rundvandring, sorterat under stationernas och frågornas rubriker.
 * Om en elev skickar samma station igen ersätts de gamla svaren.
 *
 * Driftsättning: Distribuera → Ny distribution → Webbapp,
 * Kör som: Jag, Vem har åtkomst: Alla.
 */

const MAXTEXT = 4000;

/** Kör en gång från redigeraren för att godkänna behörigheter och skapa kalkylarket. */
function setup() {
  const ark = hamtaArk_();
  Logger.log('Kalkylark: ' + ark.getParent().getUrl());
}

function doPost(e) {
  let d;
  try {
    d = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, fel: 'Ogiltig data' });
  }
  const tur = ren_(d.tur, 60);
  const titel = ren_(d.titel, 160) || tur;
  const enhet = ren_(d.enhet, 80);
  const namn = ren_(d.namn, 120) || '(inget namn)';
  const station = ren_(d.station, 160);
  const nr = Number(d.nr) || 0;
  const svar = (Array.isArray(d.svar) ? d.svar : []).slice(0, 20)
    .map(s => ({ nr: Number(s && s.nr) || 0, fraga: ren_(s && s.fraga, 400), text: ren_(s && s.text, MAXTEXT) }))
    .filter(s => s.fraga && s.text);
  if (!tur || !enhet || !station) return json_({ ok: false, fel: 'Fält saknas' });

  const las = LockService.getScriptLock();
  if (!las.tryLock(30000)) return json_({ ok: false, fel: 'Upptaget, försök igen' });
  try {
    const ark = hamtaArk_();
    const rader = ark.getDataRange().getValues();
    // Ta bort tidigare svar från samma telefon på samma station.
    for (let i = rader.length - 1; i >= 1; i--) {
      const r = rader[i];
      if (r[1] === tur && r[2] === enhet && r[4] === station) ark.deleteRow(i + 1);
    }
    // Uppdatera namnet på telefonens övriga svar, om eleven har ändrat det.
    const kvar = ark.getDataRange().getValues();
    for (let i = 1; i < kvar.length; i++) {
      if (kvar[i][1] === tur && kvar[i][2] === enhet && kvar[i][3] !== namn) ark.getRange(i + 1, 4).setValue(txt_(namn));
    }
    const nu = new Date();
    const nya = svar.map(s => [nu, txt_(tur), txt_(enhet), txt_(namn), txt_(station), nr, s.nr, txt_(s.fraga), txt_(s.text), txt_(titel)]);
    if (nya.length) ark.getRange(ark.getLastRow() + 1, 1, nya.length, nya[0].length).setValues(nya);
    const url = byggDokument_(tur, titel);
    return json_({ ok: true, antal: nya.length, dokument: url });
  } finally {
    las.releaseLock();
  }
}

/** Öppna webbappens adress i en webbläsare för att se länkar till kalkylarket och dokumenten. */
function doGet() {
  const p = PropertiesService.getScriptProperties().getProperties();
  let html = '<meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:16px/1.5 system-ui;margin:24px">' +
    '<h1>Rundvandringar – svar</h1><p>Insamlingen är igång.</p><ul>';
  if (p.ark) html += '<li><a target="_blank" href="https://docs.google.com/spreadsheets/d/' + p.ark + '">Kalkylarket med alla svar</a></li>';
  Object.keys(p).filter(k => k.indexOf('dok_') === 0).forEach(k => {
    html += '<li><a target="_blank" href="https://docs.google.com/document/d/' + p[k] + '">Dokument: ' + esc_(k.slice(4)) + '</a></li>';
  });
  html += '</ul></body>';
  return HtmlService.createHtmlOutput(html).setTitle('Rundvandringar – svar');
}

/** Bygger om dokumentet för en rundvandring från kalkylarket. Kan också köras för hand. */
function byggDokument_(tur, titel) {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('dok_' + tur), dok = null;
  if (id) { try { dok = DocumentApp.openById(id); } catch (err) { dok = null; } }
  if (!dok) {
    dok = DocumentApp.create(titel + ' – svar');
    props.setProperty('dok_' + tur, dok.getId());
  }
  const rader = hamtaArk_().getDataRange().getValues().slice(1).filter(r => r[1] === tur);
  rader.sort((a, b) => (a[5] - b[5]) || (a[6] - b[6]) || String(a[3]).localeCompare(String(b[3]), 'sv'));

  const body = dok.getBody();
  body.clear();
  const forsta = body.getParagraphs()[0];
  forsta.setText(titel + ' – svar');
  forsta.setHeading(DocumentApp.ParagraphHeading.TITLE);
  const tz = Session.getScriptTimeZone();
  const info = body.appendParagraph('Uppdaterat ' + Utilities.formatDate(new Date(), tz, 'd MMM yyyy HH:mm') + ' · ' +
    new Set(rader.map(r => r[2])).size + ' telefoner · ' + rader.length + ' svar');
  info.setHeading(DocumentApp.ParagraphHeading.NORMAL);
  info.editAsText().setItalic(true);

  let st = null, fr = null;
  rader.forEach(r => {
    if (r[4] !== st) {
      st = r[4]; fr = null;
      const h = body.appendParagraph(String(st));
      h.setHeading(DocumentApp.ParagraphHeading.HEADING1);
      h.editAsText().setItalic(false);
    }
    if (r[7] !== fr) {
      fr = r[7];
      const h = body.appendParagraph(String(fr));
      h.setHeading(DocumentApp.ParagraphHeading.HEADING2);
      h.editAsText().setItalic(false);
    }
    const namn = String(r[3]);
    const p = body.appendParagraph(namn + ': ' + r[8]);
    p.setHeading(DocumentApp.ParagraphHeading.NORMAL);
    const t = p.editAsText();
    t.setItalic(false);
    t.setBold(false);
    t.setBold(0, namn.length, true);
  });
  dok.saveAndClose();
  return 'https://docs.google.com/document/d/' + dok.getId();
}

function hamtaArk_() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('ark'), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (err) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('Rundvandringar – svar');
    ss.getSheets()[0].appendRow(['Tid', 'Rundvandring', 'Telefon', 'Namn', 'Station', 'Stationsnr', 'Frågenr', 'Fråga', 'Svar', 'Titel']);
    ss.getSheets()[0].setFrozenRows(1);
    props.setProperty('ark', ss.getId());
  }
  return ss.getSheets()[0];
}

function ren_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
}

/** Apostrofen gör att Kalkylark sparar värdet som text, aldrig som formel eller tal. */
function txt_(s) {
  return "'" + s;
}

function esc_(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
