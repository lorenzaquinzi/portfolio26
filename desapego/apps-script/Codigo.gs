/**
 * Desapego da Lorenza — backend (Google Apps Script)
 *
 * Banco de dados: uma planilha do Google com as abas Itens, Pedidos e Config.
 * Fotos: uma pasta do Google Drive (pública para quem tem o link).
 * Avisos: bot do Telegram.
 *
 * Como configurar: veja o LEIAME.md na pasta do projeto.
 *
 * Propriedades do script (Configurações do projeto → Propriedades do script):
 *   ADMIN_SENHA        senha do painel admin (obrigatória)
 *   TELEGRAM_TOKEN     token do bot (do @BotFather)
 *   TELEGRAM_CHAT_ID   preenchido por configurarTelegram()
 *   SITE_URL           ex.: https://lorenzaquinzi.com/desapego
 *   PLANILHA_ID / PASTA_FOTOS_ID  preenchidos por setup()
 */

const P = PropertiesService.getScriptProperties();

const ABA_ITENS = 'Itens';
const ABA_PEDIDOS = 'Pedidos';
const ABA_CONFIG = 'Config';

const COLS_ITENS = ['id', 'criado_em', 'titulo', 'categoria', 'descricao', 'marca', 'estado',
  'preco_pago', 'quando_comprou', 'preco', 'preco_sugerido', 'status', 'tamanho', 'fotos', 'atualizado_em'];
const COLS_PEDIDOS = ['id', 'criado_em', 'item_id', 'item_titulo', 'tipo', 'nome', 'whatsapp', 'email',
  'valor', 'status', 'atualizado_em'];

const CATEGORIAS = ['Móveis', 'Eletrônicos', 'Eletrodomésticos', 'Cozinha', 'Decoração',
  'Roupas e acessórios', 'Livros', 'Instrumentos', 'Esporte e lazer', 'Casa e organização', 'Outros'];

const LANCE_MINIMO = 0.6;            // ofertas abaixo de 60% do preço atual são recusadas

/* =========================================================
   Configuração (rode uma vez pelo editor)
   ========================================================= */

function setup() {
  let ss;
  const id = P.getProperty('PLANILHA_ID');
  if (id) {
    ss = SpreadsheetApp.openById(id);
  } else {
    ss = SpreadsheetApp.create('Desapego — banco de dados');
    P.setProperty('PLANILHA_ID', ss.getId());
  }
  garantirAba_(ss, ABA_ITENS, COLS_ITENS);
  garantirAba_(ss, ABA_PEDIDOS, COLS_PEDIDOS);
  const cfg = garantirAba_(ss, ABA_CONFIG, ['chave', 'valor']);
  if (cfg.getLastRow() < 2) {
    cfg.appendRow(['desconto_percent', 0]);
    cfg.appendRow(['data_mudanca', '2027-03-01']);
  }
  ss.getSheets().forEach(sh => {
    if ([ABA_ITENS, ABA_PEDIDOS, ABA_CONFIG].indexOf(sh.getName()) < 0 && ss.getSheets().length > 3) ss.deleteSheet(sh);
  });

  if (!P.getProperty('PASTA_FOTOS_ID')) {
    const pasta = DriveApp.createFolder('Desapego — fotos');
    pasta.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    P.setProperty('PASTA_FOTOS_ID', pasta.getId());
  }
  Logger.log('Pronto! Planilha: ' + ss.getUrl());
}

/** Mande qualquer mensagem pro seu bot no Telegram e depois rode esta função. */
function configurarTelegram() {
  const token = P.getProperty('TELEGRAM_TOKEN');
  if (!token) throw new Error('Coloque o TELEGRAM_TOKEN nas propriedades do script primeiro.');
  const r = JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/getUpdates').getContentText());
  const msgs = (r.result || []).filter(u => u.message);
  if (!msgs.length) throw new Error('Nenhuma mensagem encontrada. Mande um "oi" pro seu bot no Telegram e rode de novo.');
  const chatId = String(msgs[msgs.length - 1].message.chat.id);
  P.setProperty('TELEGRAM_CHAT_ID', chatId);
  telegram_('✅ Pronto! Os avisos do desapego vão chegar aqui.');
  Logger.log('Chat configurado: ' + chatId);
}

function garantirAba_(ss, nome, cols) {
  let sh = ss.getSheetByName(nome);
  if (!sh) sh = ss.insertSheet(nome);
  if (sh.getLastRow() === 0) {
    sh.appendRow(cols);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, cols.length).setFontWeight('bold');
  }
  return sh;
}

/* =========================================================
   Rotas
   ========================================================= */

function doGet(e) {
  try {
    return json_({ ok: true, itens: itensPublicos_(), config: configPublica_() });
  } catch (err) {
    return json_({ ok: false, erro: String(err.message || err) });
  }
}

function doPost(e) {
  let b;
  try {
    b = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, erro: 'Pedido inválido.' });
  }
  try {
    const publicas = { comprar: comprar_, lance: lance_, espera: espera_ };
    const admin = {
      login: () => ({ ok: true }),
      admin_dados: adminDados_,
      criar_item: criarItem_,
      salvar_item: salvarItem_,
      excluir_item: excluirItem_,
      aceitar_lance: aceitarLance_,
      recusar_lance: recusarLance_,
      concluir_venda: concluirVenda_,
      cancelar_reserva: cancelarReserva_,
      registrar_fora: registrarFora_,
      editar_contato: editarContato_,
      salvar_config: salvarConfig_,
      categorias: () => ({ ok: true, categorias: CATEGORIAS })
    };
    if (publicas[b.acao]) return json_(comLock_(() => publicas[b.acao](b)));
    if (admin[b.acao]) {
      const senha = P.getProperty('ADMIN_SENHA');
      if (!senha || b.senha !== senha) return json_({ ok: false, erro: 'Senha incorreta.', auth: false });
      // Leituras não entram na fila: o login funciona mesmo com outra operação em andamento.
      if (SEM_FILA_[b.acao]) return json_(admin[b.acao](b));
      // Fotos vão pro Drive antes da fila (é a parte lenta).
      if (b.acao === 'criar_item' || b.acao === 'salvar_item') prepararFotos_(b);
      return json_(comLock_(() => admin[b.acao](b)));
    }
    return json_({ ok: false, erro: 'Ação desconhecida.' });
  } catch (err) {
    return json_({ ok: false, erro: String(err.message || err) });
  }
}

const SEM_FILA_ = { login: true, admin_dados: true, categorias: true };

function prepararFotos_(b) {
  if (!Array.isArray(b.fotos)) return;
  if (b.acao === 'criar_item') {
    const it = b.item || {};
    if (!String(it.titulo || '').trim()) throw new Error('Falta o título.');
    if (!(Number(it.preco) > 0)) throw new Error('Falta o preço.');
    if (!b.fotos.length) throw new Error('Adicione pelo menos uma foto.');
    b.fotos_ids = salvarFotos_(b.fotos);
    b.fotos = null;
  } else {
    const lista = b.fotos.slice(0, 8);
    const novas = salvarFotos_(lista.filter(x => x && x.data).map(x => x.data));
    let n = 0;
    b.fotos = lista.map(x => (x && x.data) ? { id: novas[n++], nova: true } : x);
  }
}

function comLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('O sistema está ocupado agora. Espere alguns segundos e tente de novo.');
  try {
    const r = fn();
    CacheService.getScriptCache().remove('itens');
    return r;
  } finally {
    lock.releaseLock();
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* =========================================================
   Planilha
   ========================================================= */

function ss_() {
  return SpreadsheetApp.openById(P.getProperty('PLANILHA_ID'));
}

function ler_(nome) {
  const valores = ss_().getSheetByName(nome).getDataRange().getValues();
  const cab = valores.shift();
  return valores.map((linha, i) => {
    const o = { _linha: i + 2 };
    cab.forEach((k, j) => {
      const v = linha[j];
      o[k] = v instanceof Date ? v.toISOString() : v;
    });
    return o;
  }).filter(o => o.id !== '' || nome === ABA_CONFIG);
}

function inserir_(nome, obj) {
  const sh = ss_().getSheetByName(nome);
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  sh.appendRow(cab.map(k => (obj[k] === undefined || obj[k] === null) ? '' : obj[k]));
}

function atualizar_(nome, linha, mudancas) {
  const sh = ss_().getSheetByName(nome);
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  mudancas.atualizado_em = new Date();
  Object.keys(mudancas).forEach(k => {
    const c = cab.indexOf(k);
    if (c >= 0) sh.getRange(linha, c + 1).setValue(mudancas[k]);
  });
}

function config_() {
  const o = {};
  ss_().getSheetByName(ABA_CONFIG).getDataRange().getValues().slice(1).forEach(r => {
    o[r[0]] = r[1] instanceof Date ? Utilities.formatDate(r[1], 'America/Sao_Paulo', 'yyyy-MM-dd') : r[1];
  });
  return o;
}

function configPublica_() {
  const c = config_();
  return { desconto_percent: Number(c.desconto_percent || 0), data_mudanca: String(c.data_mudanca || '2027-03-01') };
}

function novoId_() {
  return Utilities.getUuid().replace(/-/g, '').slice(0, 8);
}

/* =========================================================
   Itens
   ========================================================= */

function precoAtual_(item, desconto) {
  const p = Number(item.preco) || 0;
  return Math.round(p * (1 - (Number(desconto) || 0) / 100));
}

function urlFoto_(id) {
  return 'https://lh3.googleusercontent.com/d/' + id + '=w1400';
}

function formatarItem_(i, desconto, pedidos) {
  return {
    id: String(i.id),
    criado_em: i.criado_em,
    titulo: String(i.titulo),
    categoria: String(i.categoria || 'Outros'),
    descricao: String(i.descricao || ''),
    marca: String(i.marca || ''),
    estado: String(i.estado || ''),
    tamanho: String(i.tamanho || 'carregavel'),
    status: String(i.status || 'disponivel'),
    preco: Number(i.preco) || 0,
    preco_atual: precoAtual_(i, desconto),
    fotos: String(i.fotos || '').split(',').filter(Boolean).map(urlFoto_),
    fila: pedidos.filter(p => String(p.item_id) === String(i.id) && p.status === 'na_fila').length
  };
}

function itensPublicos_() {
  const cache = CacheService.getScriptCache();
  const salvo = cache.get('itens');
  if (salvo) return JSON.parse(salvo);
  const desc = configPublica_().desconto_percent;
  const pedidos = ler_(ABA_PEDIDOS);
  const itens = ler_(ABA_ITENS)
    .filter(i => i.status !== 'oculto')
    .map(i => formatarItem_(i, desc, pedidos));
  try { cache.put('itens', JSON.stringify(itens), 30); } catch (e) { /* grande demais pro cache: tudo bem */ }
  return itens;
}

function acharItem_(id) {
  const it = ler_(ABA_ITENS).filter(i => String(i.id) === String(id))[0];
  if (!it) throw new Error('Item não encontrado.');
  return it;
}

function acharPedido_(id) {
  const p = ler_(ABA_PEDIDOS).filter(x => String(x.id) === String(id))[0];
  if (!p) throw new Error('Pedido não encontrado.');
  return p;
}

/* =========================================================
   Ações públicas: comprar, fazer oferta, entrar na fila
   ========================================================= */

function validarPessoa_(b) {
  const nome = String(b.nome || '').trim().slice(0, 80);
  const whats = normalizarFone_(b.whatsapp);
  const email = String(b.email || '').trim().slice(0, 120);
  if (nome.length < 2) throw new Error('Coloque seu nome.');
  if (!whats) throw new Error('Confira o número de WhatsApp. Se for de fora do Brasil, comece com + e o código do país.');
  return { nome: nome, whatsapp: whats, email: email };
}

function novoPedido_(item, tipo, pessoa, valor, status) {
  const ped = {
    id: novoId_(), criado_em: new Date(), item_id: item.id, item_titulo: item.titulo, tipo: tipo,
    nome: pessoa.nome, whatsapp: pessoa.whatsapp, email: pessoa.email, valor: valor, status: status,
    atualizado_em: new Date()
  };
  inserir_(ABA_PEDIDOS, ped);
  return ped;
}

function comprar_(b) {
  const pessoa = validarPessoa_(b);
  const it = acharItem_(b.item_id);
  if (it.status !== 'disponivel') {
    throw new Error('Esse item acabou de ser reservado por outra pessoa. Você pode entrar na lista de espera.');
  }
  const valor = precoAtual_(it, configPublica_().desconto_percent);
  novoPedido_(it, 'compra', pessoa, valor, 'ativo');
  atualizar_(ABA_ITENS, it._linha, { status: 'reservado' });
  telegram_(
    '🛍️ <b>Compra!</b>\n' +
    '<b>' + esc_(it.titulo) + '</b> por ' + reais_(valor) + '\n\n' +
    pessoaTexto_(pessoa) + '\n\n' +
    'O item já está como <i>reservado</i> no site. Quando fechar, marque como vendido no painel.' + linkPainel_()
  );
  return { ok: true };
}

function lance_(b) {
  const pessoa = validarPessoa_(b);
  const it = acharItem_(b.item_id);
  if (it.status !== 'disponivel') {
    throw new Error('Esse item está reservado agora. Você pode entrar na lista de espera.');
  }
  const atual = precoAtual_(it, configPublica_().desconto_percent);
  const valor = Math.round(Number(b.valor) || 0);
  if (valor < Math.ceil(atual * LANCE_MINIMO)) {
    throw new Error('Essa oferta está abaixo do que consigo aceitar para esse item. Tente um valor mais perto do preço.');
  }
  const ped = novoPedido_(it, 'lance', pessoa, valor, 'pendente');
  const pct = Math.round((valor / atual) * 100);
  telegram_(
    (valor > atual ? '🔥 <b>Nova oferta acima do preço</b>\n' : '💬 <b>Nova oferta</b>\n') +
    '<b>' + esc_(it.titulo) + '</b>\n' +
    'Oferta: <b>' + reais_(valor) + '</b> (' + pct + '% do preço de ' + reais_(atual) + ')\n\n' +
    pessoaTexto_(pessoa) + '\n\n' +
    'O item continua disponível até você aceitar a oferta no painel.' + linkPainel_()
  );
  return { ok: true, pedido_id: ped.id };
}

function espera_(b) {
  const pessoa = validarPessoa_(b);
  const it = acharItem_(b.item_id);
  if (it.status === 'disponivel') throw new Error('Boa notícia: esse item está disponível! Você pode comprar agora.');
  if (it.status !== 'reservado') throw new Error('Esse item não está mais à venda.');
  const pedidos = ler_(ABA_PEDIDOS).filter(p => String(p.item_id) === String(it.id));
  const fila = pedidos.filter(p => p.status === 'na_fila');
  if (fila.some(p => String(p.whatsapp) === pessoa.whatsapp)) throw new Error('Você já está na lista de espera desse item.');
  novoPedido_(it, 'espera', pessoa, '', 'na_fila');
  const posicao = fila.length + 1;
  telegram_(
    '⏳ <b>Lista de espera</b>\n' +
    '<b>' + esc_(it.titulo) + '</b>: ' + posicao + 'º lugar na fila\n\n' +
    pessoaTexto_(pessoa) + linkPainel_()
  );
  return { ok: true, posicao: posicao };
}

/* =========================================================
   Ações do painel
   ========================================================= */

function adminDados_() {
  const desc = configPublica_().desconto_percent;
  const pedidos = ler_(ABA_PEDIDOS);
  const itens = ler_(ABA_ITENS).map(i => {
    const f = formatarItem_(i, desc, pedidos);
    f.preco_pago = i.preco_pago;
    f.quando_comprou = i.quando_comprou;
    f.preco_sugerido = i.preco_sugerido;
    f.fotos_ids = String(i.fotos || '').split(',').filter(Boolean);
    return f;
  });
  return {
    ok: true,
    itens: itens,
    pedidos: pedidos.map(p => ({
      id: String(p.id), criado_em: p.criado_em, item_id: String(p.item_id), item_titulo: String(p.item_titulo),
      tipo: p.tipo, nome: p.nome, whatsapp: String(p.whatsapp), email: p.email,
      valor: p.valor === '' ? null : Number(p.valor), status: p.status
    })),
    config: configPublica_(),
    categorias: CATEGORIAS
  };
}

function salvarFotos_(fotos) {
  const pasta = DriveApp.getFolderById(P.getProperty('PASTA_FOTOS_ID'));
  return (fotos || []).slice(0, 8).map((d, n) => {
    const m = String(d).match(/^data:(image\/[\w+.-]+);base64,(.+)$/);
    if (!m) throw new Error('Foto inválida.');
    const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], 'foto-' + Date.now() + '-' + n + '.jpg');
    return pasta.createFile(blob).getId();
  });
}

function criarItem_(b) {
  const it = b.item || {};
  if (!String(it.titulo || '').trim()) throw new Error('Falta o título.');
  if (!(Number(it.preco) > 0)) throw new Error('Falta o preço.');
  if (!b.fotos_ids && (!b.fotos || !b.fotos.length)) throw new Error('Adicione pelo menos uma foto.');
  const ids = b.fotos_ids || salvarFotos_(b.fotos);
  const novo = {
    id: novoId_(), criado_em: new Date(), titulo: String(it.titulo).trim(), categoria: it.categoria || 'Outros',
    descricao: it.descricao || '', marca: it.marca || '', estado: it.estado || '',
    preco_pago: it.preco_pago || '', quando_comprou: it.quando_comprou || '',
    preco: Math.round(Number(it.preco)), preco_sugerido: it.preco_sugerido || '',
    status: 'disponivel', tamanho: it.tamanho === 'grande' ? 'grande' : 'carregavel',
    fotos: ids.join(','), atualizado_em: new Date()
  };
  inserir_(ABA_ITENS, novo);
  return { ok: true, id: novo.id };
}

function salvarItem_(b) {
  const it = acharItem_(b.id);
  const permitidos = ['titulo', 'categoria', 'descricao', 'marca', 'estado', 'preco', 'status', 'tamanho', 'preco_pago', 'quando_comprou'];
  const mud = {};
  permitidos.forEach(k => { if (b.mudancas && b.mudancas[k] !== undefined) mud[k] = b.mudancas[k]; });
  if (mud.preco !== undefined) mud.preco = Math.round(Number(mud.preco) || 0);
  if (mud.preco_pago !== undefined && mud.preco_pago !== '') mud.preco_pago = Math.round(Number(mud.preco_pago) || 0);
  if (mud.status && ['disponivel', 'reservado', 'vendido', 'oculto'].indexOf(mud.status) < 0) throw new Error('Status inválido.');
  if (Array.isArray(b.fotos)) {
    // Lista final na ordem escolhida: {id} = foto que já existia, {data} = foto nova.
    const antigas = String(it.fotos || '').split(',').filter(Boolean);
    const lista = b.fotos.slice(0, 8);
    if (!lista.length) throw new Error('Deixe pelo menos uma foto.');
    const novas = salvarFotos_(lista.filter(x => x && x.data).map(x => x.data))
      .concat(lista.filter(x => x && x.nova).map(x => String(x.id)));
    let n = 0;
    const ids = lista.map(x => (x && x.data) ? novas[n++] : String(x && x.id)).filter(id => id && (antigas.indexOf(id) >= 0 || novas.indexOf(id) >= 0));
    if (!ids.length) throw new Error('Deixe pelo menos uma foto.');
    antigas.filter(id => ids.indexOf(id) < 0).forEach(id => { try { DriveApp.getFileById(id).setTrashed(true); } catch (err) {} });
    mud.fotos = ids.join(',');
  }
  atualizar_(ABA_ITENS, it._linha, mud);
  if (mud.status && mud.status !== it.status) acompanharStatus_(it.id, mud.status);
  return { ok: true };
}

// Quando o status muda direto na edição do item, os pedidos dele acompanham.
function acompanharStatus_(itemId, status) {
  const troca = {
    disponivel: { ativo: 'cancelado', concluido: 'cancelado' },
    reservado: { concluido: 'ativo' },
    vendido: { ativo: 'concluido', na_fila: 'encerrado', pendente: 'encerrado' }
  }[status];
  if (!troca) return;
  ler_(ABA_PEDIDOS).filter(p => String(p.item_id) === String(itemId) && troca[p.status])
    .forEach(p => atualizar_(ABA_PEDIDOS, p._linha, { status: troca[p.status] }));
}

function excluirItem_(b) {
  const it = acharItem_(b.id);
  // Pedidos em aberto desse item são encerrados; o histórico continua na planilha.
  ler_(ABA_PEDIDOS).filter(p => String(p.item_id) === String(it.id)).forEach(p => {
    if (['pendente', 'ativo', 'na_fila'].indexOf(p.status) >= 0) atualizar_(ABA_PEDIDOS, p._linha, { status: 'encerrado' });
  });
  // Fotos vão pra lixeira do Drive (dá pra recuperar por 30 dias).
  String(it.fotos || '').split(',').map(x => x.trim()).filter(Boolean).forEach(fid => {
    try { DriveApp.getFileById(fid).setTrashed(true); } catch (err) {}
  });
  ss_().getSheetByName(ABA_ITENS).deleteRow(it._linha);
  return { ok: true };
}

function aceitarLance_(b) {
  const ped = acharPedido_(b.pedido_id);
  if (ped.status !== 'pendente') throw new Error('Essa oferta não está mais pendente.');
  const it = acharItem_(ped.item_id);
  if (it.status !== 'disponivel') throw new Error('O item já está reservado ou vendido. Cancele a reserva atual primeiro.');
  atualizar_(ABA_PEDIDOS, ped._linha, { status: 'ativo' });
  atualizar_(ABA_ITENS, it._linha, { status: 'reservado' });
  return { ok: true };
}

function recusarLance_(b) {
  const ped = acharPedido_(b.pedido_id);
  if (ped.status !== 'pendente') throw new Error('Essa oferta não está mais pendente.');
  atualizar_(ABA_PEDIDOS, ped._linha, { status: 'recusado' });
  return { ok: true };
}

function concluirVenda_(b) {
  (b.item_ids || [b.item_id]).map(acharItem_).forEach(concluirItem_);
  return { ok: true };
}

function concluirItem_(it) {
  ler_(ABA_PEDIDOS).filter(p => String(p.item_id) === String(it.id)).forEach(p => {
    if (p.status === 'ativo') atualizar_(ABA_PEDIDOS, p._linha, { status: 'concluido' });
    else if (p.status === 'na_fila' || p.status === 'pendente') atualizar_(ABA_PEDIDOS, p._linha, { status: 'encerrado' });
  });
  atualizar_(ABA_ITENS, it._linha, { status: 'vendido' });
}

/** Contato digitado no painel: o WhatsApp é opcional. */
function contatoPainel_(b) {
  const nome = String(b.nome || '').trim().slice(0, 80);
  const bruto = String(b.whatsapp || '').trim();
  const whats = bruto ? normalizarFone_(bruto) : '';
  if (nome.length < 2) throw new Error('Coloque o nome da pessoa.');
  if (whats === null) throw new Error('Confira o número de WhatsApp. Se for de fora do Brasil, comece com + e o código do país.');
  return { nome: nome, whatsapp: whats };
}

/** Reserva ou venda combinada fora do site: um ou mais itens pra mesma pessoa. */
function registrarFora_(b) {
  const pessoa = contatoPainel_(b);
  const vendido = b.status === 'vendido';
  const pedidos = ler_(ABA_PEDIDOS);
  const desc = configPublica_().desconto_percent;
  const vistos = {};
  const lista = (b.itens || []).filter(x => x && !vistos[x.id] && (vistos[x.id] = true));
  if (!lista.length) throw new Error('Escolha pelo menos um item.');
  const todos = ler_(ABA_ITENS);
  // Confere tudo antes de gravar qualquer coisa.
  const prontos = lista.map(x => {
    const it = todos.filter(i => String(i.id) === String(x.id))[0];
    if (!it) throw new Error('Item não encontrado.');
    if (pedidos.some(p => String(p.item_id) === String(it.id) && (p.status === 'ativo' || (p.status === 'concluido' && it.status === 'vendido')))) {
      throw new Error('"' + it.titulo + '" já está com outra pessoa. Cancele a reserva atual primeiro.');
    }
    const semValor = x.valor === undefined || x.valor === null || x.valor === '';
    return { it: it, valor: semValor ? precoAtual_(it, desc) : Math.max(0, Math.round(Number(x.valor) || 0)) };
  });
  prontos.forEach(x => {
    novoPedido_(x.it, 'fora', { nome: pessoa.nome, whatsapp: pessoa.whatsapp, email: '' }, x.valor, 'ativo');
    if (vendido) concluirItem_(x.it);
    else atualizar_(ABA_ITENS, x.it._linha, { status: 'reservado' });
  });
  return { ok: true };
}

function editarContato_(b) {
  const pessoa = contatoPainel_(b);
  const ids = (b.pedido_ids || []).map(String);
  ler_(ABA_PEDIDOS).filter(p => ids.indexOf(String(p.id)) >= 0)
    .forEach(p => atualizar_(ABA_PEDIDOS, p._linha, { nome: pessoa.nome, whatsapp: pessoa.whatsapp }));
  return { ok: true };
}

function cancelarReserva_(b) {
  const it = acharItem_(b.item_id);
  const doItem = ler_(ABA_PEDIDOS).filter(p => String(p.item_id) === String(it.id));
  doItem.filter(p => p.status === 'ativo').forEach(p => atualizar_(ABA_PEDIDOS, p._linha, { status: 'cancelado' }));
  const fila = doItem.filter(p => p.status === 'na_fila')
    .sort((a, c) => String(a.criado_em).localeCompare(String(c.criado_em)));
  if (fila.length) {
    const prox = fila[0];
    atualizar_(ABA_PEDIDOS, prox._linha, { status: 'ativo', valor: precoAtual_(it, configPublica_().desconto_percent) });
    telegram_(
      '➡️ <b>Próxima pessoa da fila</b>\n' +
      '<b>' + esc_(it.titulo) + '</b> continua reservado, agora para:\n\n' +
      pessoaTexto_({ nome: prox.nome, whatsapp: String(prox.whatsapp), email: prox.email }) + '\n\n' +
      (fila.length > 1 ? 'Ainda tem mais ' + (fila.length - 1) + ' pessoa(s) na fila.' : 'Não tem mais ninguém na fila.') +
      linkPainel_()
    );
    return { ok: true, proximo: { nome: prox.nome, whatsapp: String(prox.whatsapp) } };
  }
  atualizar_(ABA_ITENS, it._linha, { status: 'disponivel' });
  return { ok: true, proximo: null };
}

function salvarConfig_(b) {
  const sh = ss_().getSheetByName(ABA_CONFIG);
  const valores = sh.getDataRange().getValues();
  Object.keys(b.config || {}).forEach(k => {
    if (['desconto_percent', 'data_mudanca'].indexOf(k) < 0) return;
    let linha = -1;
    valores.forEach((r, i) => { if (r[0] === k) linha = i + 1; });
    const v = k === 'desconto_percent' ? Math.max(0, Math.min(90, Number(b.config[k]) || 0)) : String(b.config[k]);
    if (linha > 0) sh.getRange(linha, 2).setValue(v); else sh.appendRow([k, v]);
  });
  return { ok: true, config: configPublica_() };
}

/* =========================================================
   Telegram e utilidades
   ========================================================= */

function telegram_(texto) {
  const token = P.getProperty('TELEGRAM_TOKEN');
  const chat = P.getProperty('TELEGRAM_CHAT_ID');
  if (!token || !chat) return;
  try {
    UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ chat_id: chat, text: texto, parse_mode: 'HTML', disable_web_page_preview: true })
    });
  } catch (e) {
    console.error('Telegram falhou: ' + e);
  }
}

function pessoaTexto_(p) {
  const numero = String(p.whatsapp).replace(/\D/g, '');
  return '👤 ' + esc_(p.nome) + '\n' +
    '📱 <a href="https://wa.me/' + numero + '">WhatsApp ' + esc_(formatarFone_(p.whatsapp)) + '</a>' +
    (p.email ? '\n✉️ ' + esc_(p.email) : '');
}

// Guarda só dígitos, com código do país. Sem "+" o número é tratado como brasileiro.
function normalizarFone_(bruto) {
  bruto = String(bruto || '').trim();
  const d = bruto.replace(/\D/g, '');
  if (bruto.charAt(0) === '+') {
    if (d.indexOf('55') === 0) return d.length === 12 || d.length === 13 ? d : null;
    return d.length >= 8 && d.length <= 15 ? d : null;
  }
  if (d.length === 10 || d.length === 11) return '55' + d;
  if ((d.length === 12 || d.length === 13) && d.indexOf('55') === 0) return d;
  return null;
}

function formatarFone_(d) {
  d = String(d).replace(/\D/g, '');
  if (d.indexOf('55') === 0 && (d.length === 12 || d.length === 13)) {
    d = d.slice(2);
    return d.length === 11
      ? '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7)
      : '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
  }
  return '+' + d;
}

function linkPainel_() {
  const site = P.getProperty('SITE_URL');
  return site ? '\n\n<a href="' + site.replace(/\/$/, '') + '/admin.html">Abrir painel</a>' : '';
}

function reais_(v) {
  return 'R$ ' + String(Math.round(Number(v) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function esc_(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
