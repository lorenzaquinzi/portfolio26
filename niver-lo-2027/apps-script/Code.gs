/**
 * RSVP -> planilha. Cole em Extensões > Apps Script e publique como "App da Web".
 * @OnlyCurrentDoc
 */
// Para tirar alguém da imagem, apague a linha inteira na planilha.
const HEAD = ['Nome', 'Vai?', 'Respondeu em', 'Doll', 'id', 'token'];

function sheet_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let s = book.getSheetByName('Respostas');
  if (!s) {
    s = book.insertSheet('Respostas');
    s.getRange(1, 1, 1, HEAD.length).setValues([HEAD]);
    s.setFrozenRows(1);
  }
  return s;
}
function reply_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const s = sheet_(), n = s.getLastRow() - 1;
  const rows = n > 0 ? s.getRange(2, 1, n, HEAD.length).getValues() : [];
  const rev = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(rows), Utilities.Charset.UTF_8));
  if (e && e.parameter && e.parameter.rev === rev) return reply_({ rev: rev, same: true });
  const guests = [], away = []; // quem vai / quem não vai (os fantasmas)
  rows.forEach(function (r) {
    if ((r[1] !== 'Sim' && r[1] !== 'Não') || !r[4]) return;
    let avatar = {};
    try { avatar = JSON.parse(r[3]); } catch (err) { /* célula editada à mão: usa a doll padrão */ }
    (r[1] === 'Sim' ? guests : away).push({ id: r[4], name: String(r[0]), avatar: avatar });
  });
  return reply_({ rev: rev, guests: guests, away: away });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const b = JSON.parse(e.postData.contents);
    const name = String(b.name || '').trim().replace(/\s+/g, ' ').slice(0, 18);
    if (!name) return reply_({ error: 'Falta o nome', status: 400 });
    const avatar = {}, given = b.avatar || {};
    Object.keys(given).slice(0, 20).forEach(function (k) {
      if (/^[a-zA-Z]{1,12}$/.test(k) && Number.isInteger(given[k]) && given[k] >= 0 && given[k] < 50) avatar[k] = given[k];
    });
    lock.waitLock(20000);
    const s = sheet_();
    let row = 0, id = b.id, token = b.token;
    if (id) {
      const n = s.getLastRow() - 1;
      const keys = n > 0 ? s.getRange(2, 5, n, 2).getValues() : [];
      const i = keys.findIndex(function (k) { return k[0] === id && k[1] === token; });
      if (i < 0) return reply_({ error: 'Resposta não encontrada', status: 404 });
      row = i + 2;
    } else {
      id = Utilities.getUuid(); token = Utilities.getUuid();
      row = s.getLastRow() + 1;
    }
    if (s.getMaxRows() < row) s.insertRowsAfter(s.getMaxRows(), row - s.getMaxRows());
    // o apóstrofo faz a planilha tratar o nome como texto, nunca como fórmula
    s.getRange(row, 1, 1, HEAD.length).setValues([["'" + name, b.going === true ? 'Sim' : 'Não', new Date(), JSON.stringify(avatar), id, token]]);
    SpreadsheetApp.flush();
    return reply_({ id: id, token: token });
  } catch (err) {
    console.error(err);
    return reply_({ error: 'Erro na planilha', status: 500 });
  } finally {
    lock.releaseLock();
  }
}
