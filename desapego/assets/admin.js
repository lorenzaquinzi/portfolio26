/* Painel: cadastro com foto + IA, pedidos, itens e desconto geral. */
(function () {
  "use strict";
  var API = window.DesapegoAPI, U = window.DU;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var SENHA_KEY = "desapego-senha";
  var senha = "";
  var dados = { itens: [], pedidos: [], config: {}, categorias: API.categorias };
  var fotos = [];          // dataURLs já redimensionadas
  var sugestaoIA = null;

  if (API.demo) $("#faixa-demo").hidden = false;

  /* ---------- Login ---------- */
  function chamar(acao, extra) {
    return API.acao(acao, Object.assign({ senha: senha }, extra || {})).then(function (r) {
      if (r && r.auth === false) { sair(); throw new Error(r.erro); }
      return r;
    });
  }
  function entrar(s) {
    senha = s;
    return chamar("login").then(function (r) {
      if (!r.ok) throw new Error(r.erro);
      try { localStorage.setItem(SENHA_KEY, s); } catch (e) {}
      $("#tela-login").hidden = true;
      $("#tela-painel").hidden = false;
      $("#sair").hidden = false;
      return atualizar();
    });
  }
  function sair() {
    try { localStorage.removeItem(SENHA_KEY); } catch (e) {}
    senha = "";
    $("#tela-painel").hidden = true; $("#sair").hidden = true; $("#tela-login").hidden = false;
  }
  $("#sair").addEventListener("click", sair);
  $("#f-login").addEventListener("submit", function (e) {
    e.preventDefault();
    var b = e.target.querySelector("button");
    b.disabled = true;
    entrar(e.target.senha.value).catch(function (err) {
      $("#login-msg").innerHTML = '<div class="aviso aviso--erro">' + U.esc(err.message || "Senha incorreta.") + "</div>";
    }).then(function () { b.disabled = false; });
  });
  (function () {
    var s = null;
    try { s = localStorage.getItem(SENHA_KEY); } catch (e) {}
    if (s) entrar(s).catch(function () { sair(); }); else sair();
  })();

  function atualizar() {
    return chamar("admin_dados").then(function (r) {
      if (!r.ok) throw new Error(r.erro);
      dados = r;
      preencherCategorias();
      renderPedidos(); renderItens(); renderDesconto();
    });
  }

  /* ---------- Abas ---------- */
  function irPara(aba) {
    document.querySelectorAll("[data-aba]").forEach(function (b) { b.setAttribute("aria-selected", String(b.getAttribute("data-aba") === aba)); });
    document.querySelectorAll("[data-painel]").forEach(function (p) { p.hidden = p.getAttribute("data-painel") !== aba; });
    if (aba !== "novo") atualizar();
    window.scrollTo(0, 0);
  }
  document.querySelector(".abas").addEventListener("click", function (e) {
    var b = e.target.closest("[data-aba]");
    if (b) irPara(b.getAttribute("data-aba"));
  });
  if (location.hash === "#pedidos") irPara("pedidos");

  /* =========================================================
     Novo item
     ========================================================= */
  var form = $("#f-novo");

  function redimensionar(arquivo, max) {
    return new Promise(function (ok, falha) {
      var url = URL.createObjectURL(arquivo);
      var img = new Image();
      img.onload = function () {
        var esc = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement("canvas");
        c.width = Math.round(img.width * esc); c.height = Math.round(img.height * esc);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = function () { URL.revokeObjectURL(url); falha(new Error("Não consegui ler essa foto.")); };
      img.src = url;
    });
  }

  function renderFotos() {
    var el = $("#fotos");
    el.classList.toggle("fotos--vazio", !fotos.length);
    el.querySelectorAll(".foto").forEach(function (f) { f.remove(); });
    var add = $(".fotos__add", el);
    $("span:last-child", add).textContent = fotos.length ? "Mais fotos" : "Tirar ou escolher fotos";
    fotos.forEach(function (src, n) {
      var d = document.createElement("div");
      d.className = "foto";
      d.innerHTML = '<img src="' + src + '" alt="Foto ' + (n + 1) + '">' +
        (n === 0 ? '<span class="capa">Capa</span>' : "") +
        '<button type="button" data-remover="' + n + '" aria-label="Remover foto ' + (n + 1) + '">×</button>';
      el.insertBefore(d, add);
    });
  }
  $("#input-fotos").addEventListener("change", function (e) {
    var arquivos = Array.prototype.slice.call(e.target.files || []).slice(0, 8 - fotos.length);
    e.target.value = "";
    Promise.all(arquivos.map(function (a) { return redimensionar(a, 1400); })).then(function (lista) {
      fotos = fotos.concat(lista); renderFotos();
    }).catch(function (err) { msg("#ia-msg", err.message, "erro"); });
  });
  $("#fotos").addEventListener("click", function (e) {
    var b = e.target.closest("[data-remover]");
    if (!b) return;
    fotos.splice(Number(b.getAttribute("data-remover")), 1); renderFotos();
  });
  renderFotos();

  form.preco_pago.addEventListener("input", mascaraReais);
  form.preco.addEventListener("input", mascaraReais);
  function mascaraReais(e) {
    var d = e.target.value.replace(/\D/g, "");
    e.target.value = d ? Number(d).toLocaleString("pt-BR") : "";
  }
  function numero(v) { return Number(String(v || "").replace(/\D/g, "")) || 0; }

  function preencherCategorias() {
    var opts = (dados.categorias || API.categorias).map(function (c) { return '<option>' + U.esc(c) + "</option>"; }).join("");
    var atual = form.categoria.value;
    form.categoria.innerHTML = opts;
    form.categoria.value = atual || "Outros";
  }
  preencherCategorias();

  function msg(sel, texto, tipo) {
    $(sel).innerHTML = texto ? '<div class="aviso' + (tipo ? " aviso--" + tipo : "") + '">' + texto + "</div>" : "";
  }

  function campos() {
    return {
      o_que_e: form.o_que_e.value.trim(),
      marca: form.marca.value.trim(),
      estado: (form.querySelector('[name="estado"]:checked') || {}).value || "",
      preco_pago: numero(form.preco_pago.value) || "",
      quando_comprou: form.quando_comprou.value.trim()
    };
  }

  $("#btn-ia").addEventListener("click", function () {
    var c = campos();
    if (!fotos.length && !c.o_que_e) { msg("#ia-msg", "Adicione uma foto ou diga o que é o item.", "erro"); return; }
    var b = this;
    b.disabled = true;
    b.innerHTML = '<span class="carregando">Olhando as fotos e pesquisando preços…</span>';
    msg("#ia-msg", "");
    chamar("analisar", { fotos: fotos.slice(0, 4), campos: c }).then(function (r) {
      if (!r.ok) throw new Error(r.erro);
      sugestaoIA = r.sugestao;
      mostrarRevisao(r.sugestao);
    }).catch(function (err) {
      msg("#ia-msg", U.esc(err.message) + " Você pode preencher manualmente.", "erro");
      mostrarRevisao(null);
    }).then(function () {
      b.disabled = false; b.textContent = "Sugerir de novo";
    });
  });
  $("#btn-manual").addEventListener("click", function () { sugestaoIA = null; mostrarRevisao(null); });

  function mostrarRevisao(s) {
    var c = campos();
    $("#revisao").hidden = false;
    var box = $("#sugestao");
    if (s) {
      form.titulo.value = s.titulo || c.o_que_e;
      form.descricao.value = s.descricao || "";
      form.categoria.value = s.categoria || "Outros";
      form.tamanho.value = s.tamanho || "carregavel";
      form.preco.value = s.preco_sugerido ? s.preco_sugerido.toLocaleString("pt-BR") : "";
      box.hidden = false;
      box.innerHTML = '<span class="eyebrow">Preço sugerido</span>' +
        '<div class="sugestao__preco">' + U.reais(s.preco_sugerido) + "</div>" +
        (s.faixa_min && s.faixa_max ? '<div class="sugestao__faixa">Faixa razoável: ' + U.reais(s.faixa_min) + " a " + U.reais(s.faixa_max) + "</div>" : "") +
        (s.justificativa ? "<p>" + U.esc(s.justificativa) + "</p>" : "") +
        (s.referencias && s.referencias.length ? "<ul>" + s.referencias.map(function (r) {
          return '<li><a href="' + U.esc(r.url) + '" target="_blank" rel="noopener">' + U.esc(r.titulo || r.url) + "</a><span>" + (r.preco ? U.reais(r.preco) : "") + "</span></li>";
        }).join("") + "</ul>" : "");
    } else {
      box.hidden = true;
      if (!form.titulo.value) form.titulo.value = [c.o_que_e, c.marca].filter(Boolean).join(" ");
    }
    $("#revisao").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var c = campos();
    var item = {
      titulo: form.titulo.value.trim(),
      preco: numero(form.preco.value),
      categoria: form.categoria.value,
      tamanho: form.tamanho.value,
      descricao: form.descricao.value.trim(),
      marca: c.marca, estado: c.estado, preco_pago: c.preco_pago, quando_comprou: c.quando_comprou,
      preco_sugerido: sugestaoIA ? sugestaoIA.preco_sugerido : ""
    };
    if (!fotos.length) return msg("#publicar-msg", "Adicione pelo menos uma foto.", "erro");
    if (!item.titulo) return msg("#publicar-msg", "Falta o título.", "erro");
    if (!item.preco) return msg("#publicar-msg", "Falta o preço.", "erro");
    var b = $("#btn-publicar");
    b.disabled = true; b.innerHTML = '<span class="carregando">Publicando…</span>';
    chamar("criar_item", { item: item, fotos: fotos }).then(function (r) {
      if (!r.ok) throw new Error(r.erro);
      limparNovo();
      msg("#ia-msg", "Publicado! <b>" + U.esc(item.titulo) + "</b> já está no site. Bora pro próximo.", "ok");
      window.scrollTo({ top: 0, behavior: "smooth" });
      atualizar();
    }).catch(function (err) {
      msg("#publicar-msg", U.esc(err.message), "erro");
    }).then(function () { b.disabled = false; b.textContent = "Publicar no site"; });
  });

  function limparNovo() {
    form.reset(); fotos = []; sugestaoIA = null; renderFotos();
    $("#revisao").hidden = true; $("#sugestao").hidden = true;
    $("#btn-ia").textContent = "Sugerir título, descrição e preço";
    msg("#publicar-msg", "");
  }

  /* =========================================================
     Pedidos
     ========================================================= */
  function itemPorId(id) { return dados.itens.filter(function (i) { return i.id === id; })[0]; }
  function thumb(it) {
    return it && it.fotos && it.fotos[0] ? '<img class="pcard__thumb" src="' + U.esc(it.fotos[0]) + '" alt="">' : '<span class="pcard__thumb"></span>';
  }
  function quando(iso) {
    var d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }
  function pessoaHtml(p, textoWa) {
    return '<div class="pessoa"><span>' + U.esc(p.nome) + "</span>" +
      '<a href="' + U.wa(p.whatsapp, textoWa) + '" target="_blank" rel="noopener">WhatsApp ' + U.esc(U.fone(p.whatsapp)) + "</a>" +
      (p.email ? '<a href="mailto:' + U.esc(p.email) + '">' + U.esc(p.email) + "</a>" : "") + "</div>";
  }
  function primeiroNome(n) { return String(n || "").split(" ")[0]; }

  function renderPedidos() {
    var ofertas = dados.pedidos.filter(function (p) { return p.tipo === "lance" && p.status === "pendente"; });
    var ativos = dados.pedidos.filter(function (p) { return p.status === "ativo"; });
    var historico = dados.pedidos.filter(function (p) { return ["concluido", "recusado", "cancelado", "encerrado"].indexOf(p.status) >= 0; });
    var badge = $("#badge");
    badge.hidden = !ofertas.length; badge.textContent = ofertas.length;

    var html = "";
    html += '<section class="grupo"><span class="eyebrow">Ofertas esperando resposta (' + ofertas.length + ")</span>";
    html += ofertas.length ? ofertas.map(function (p) {
      var it = itemPorId(p.item_id) || {};
      var atual = it.preco_atual || 0;
      var pct = atual ? Math.round(p.valor / atual * 100) : 0;
      var reservado = it.status && it.status !== "disponivel";
      return '<div class="pcard"><div class="pcard__topo">' + thumb(it) + '<div><div class="pcard__titulo">' + U.esc(p.item_titulo) + "</div>" +
        '<div class="pcard__sub">' + quando(p.criado_em) + (atual ? " · preço " + U.reais(atual) : "") + "</div></div></div>" +
        '<div class="pcard__valor">' + U.reais(p.valor) + (pct ? ' <span class="muted" style="font-size:14px;font-weight:400">' + pct + "% do preço</span>" : "") + "</div>" +
        pessoaHtml(p, "Oi, " + primeiroNome(p.nome) + "! Aqui é a Lorenza, do desapego. Recebi sua oferta de " + U.reais(p.valor) + " pelo " + p.item_titulo + ".") +
        (reservado ? '<p class="dica">Esse item está ' + it.status + " agora. Pra aceitar, cancele a reserva atual primeiro.</p>" : "") +
        '<div class="pcard__acoes"><button class="btn btn--peq" type="button" data-aceitar="' + p.id + '"' + (reservado ? " disabled" : "") + ">Aceitar e reservar</button>" +
        '<button class="btn btn--sec btn--peq" type="button" data-recusar="' + p.id + '">Recusar</button></div></div>';
    }).join("") : '<p class="muted">Nenhuma oferta nova.</p>';
    html += "</section>";

    html += '<section class="grupo"><span class="eyebrow">Reservas em andamento (' + ativos.length + ")</span>";
    html += ativos.length ? ativos.map(function (p) {
      var it = itemPorId(p.item_id) || {};
      var fila = dados.pedidos.filter(function (x) { return x.item_id === p.item_id && x.status === "na_fila"; })
        .sort(function (a, b) { return String(a.criado_em).localeCompare(String(b.criado_em)); });
      var origem = p.tipo === "lance" ? "oferta aceita" : p.tipo === "espera" ? "veio da lista de espera" : "compra pelo site";
      return '<div class="pcard"><div class="pcard__topo">' + thumb(it) + '<div><div class="pcard__titulo">' + U.esc(p.item_titulo) + "</div>" +
        '<div class="pcard__sub">' + origem + " · " + quando(p.criado_em) + "</div></div></div>" +
        (p.valor ? '<div class="pcard__valor">' + U.reais(p.valor) + "</div>" : "") +
        pessoaHtml(p, "Oi, " + primeiroNome(p.nome) + "! Aqui é a Lorenza, do desapego. O " + p.item_titulo + " está reservado pra você. Vamos combinar pagamento e retirada?") +
        (fila.length ? '<ul class="fila"><li><span class="eyebrow">Lista de espera</span></li>' + fila.map(function (f, n) {
          return "<li><span>" + (n + 1) + ". " + U.esc(f.nome) + '</span><a href="' + U.wa(f.whatsapp) + '" target="_blank" rel="noopener">' + U.esc(U.fone(f.whatsapp)) + "</a></li>";
        }).join("") + "</ul>" : "") +
        '<div class="pcard__acoes"><button class="btn btn--peq" type="button" data-concluir="' + p.item_id + '">Venda concluída</button>' +
        '<button class="btn btn--perigo btn--peq" type="button" data-cancelar="' + p.item_id + '" data-fila="' + fila.length + '" data-proximo="' + U.esc(fila[0] ? fila[0].nome : "") + '">Não deu certo</button></div></div>';
    }).join("") : '<p class="muted">Nenhuma reserva no momento.</p>';
    html += "</section>";

    if (historico.length) {
      var rotulo = { concluido: "Vendido", recusado: "Oferta recusada", cancelado: "Desistiu", encerrado: "Encerrado" };
      html += '<details class="historico grupo"><summary>Histórico (' + historico.length + ")</summary>" +
        historico.slice().reverse().map(function (p) {
          return '<div class="linha"><span>' + U.esc(p.item_titulo) + ' <span class="muted">· ' + U.esc(p.nome) + "</span></span><span class=\"muted\">" +
            rotulo[p.status] + (p.valor ? " · " + U.reais(p.valor) : "") + "</span></div>";
        }).join("") + "</details>";
    }
    $("#pedidos").innerHTML = html;
  }

  $("#pedidos").addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b || b.disabled) return;
    var acao, extra, confirmar;
    if (b.dataset.aceitar) { acao = "aceitar_lance"; extra = { pedido_id: b.dataset.aceitar }; confirmar = "Aceitar essa oferta? O item fica reservado pra essa pessoa."; }
    else if (b.dataset.recusar) { acao = "recusar_lance"; extra = { pedido_id: b.dataset.recusar }; confirmar = "Recusar essa oferta? (Lembre de avisar a pessoa.)"; }
    else if (b.dataset.concluir) { acao = "concluir_venda"; extra = { item_id: b.dataset.concluir }; confirmar = "Marcar como vendido? O item aparece como vendido no site e a lista de espera é encerrada."; }
    else if (b.dataset.cancelar) {
      acao = "cancelar_reserva"; extra = { item_id: b.dataset.cancelar };
      confirmar = Number(b.dataset.fila)
        ? "Cancelar essa reserva? Ela passa pra " + b.dataset.proximo + ", a próxima pessoa da fila, e você recebe o contato no Telegram."
        : "Cancelar essa reserva? Não tem ninguém na fila, então o item volta a ficar disponível no site.";
    }
    if (!acao || !confirm(confirmar)) return;
    b.disabled = true;
    chamar(acao, extra).then(function (r) {
      if (!r.ok) throw new Error(r.erro);
      if (r.proximo) alert("Reserva passada pra " + r.proximo.nome + " (" + U.fone(r.proximo.whatsapp) + "). Agora é só chamar no WhatsApp.");
      return atualizar();
    }).catch(function (err) { alert(err.message); b.disabled = false; });
  });

  /* =========================================================
     Itens
     ========================================================= */
  var ROTULO = { disponivel: "Disponível", reservado: "Reservado", vendido: "Vendido", oculto: "Oculto" };
  function renderItens() {
    var busca = $("#busca-adm").value.trim().toLowerCase();
    var st = $("#filtro-status").value;
    var conta = { disponivel: 0, reservado: 0, vendido: 0 }, total = 0;
    dados.itens.forEach(function (i) {
      if (conta[i.status] !== undefined) conta[i.status]++;
      if (i.status === "vendido") total += i.preco_atual;
    });
    var arrecadado = dados.pedidos.filter(function (p) { return p.status === "concluido"; }).reduce(function (s, p) { return s + (Number(p.valor) || 0); }, 0);
    $("#resumo").innerHTML = "<span><b>" + conta.disponivel + "</b> disponíveis</span><span><b>" + conta.reservado + "</b> reservados</span><span><b>" +
      conta.vendido + "</b> vendidos</span><span><b>" + U.reais(arrecadado || total) + "</b> vendido até agora</span>";
    var lista = dados.itens.filter(function (i) {
      return (!st || i.status === st) && (!busca || i.titulo.toLowerCase().indexOf(busca) >= 0);
    });
    $("#lista-itens").innerHTML = lista.length ? lista.map(function (i) {
      return '<button type="button" class="irow" data-editar="' + U.esc(i.id) + '">' +
        (i.fotos[0] ? '<img src="' + U.esc(i.fotos[0]) + '" alt="">' : '<span class="ph"></span>') +
        '<div><div class="irow__titulo">' + U.esc(i.titulo) + '</div><div class="irow__sub">' + ROTULO[i.status] + " · " + U.esc(i.categoria) + "</div></div>" +
        '<div class="irow__preco">' + U.reais(i.preco) + "</div></button>";
    }).join("") : '<p class="muted">Nenhum item.</p>';
  }
  $("#busca-adm").addEventListener("input", renderItens);
  $("#filtro-status").addEventListener("change", renderItens);

  var dlg = $("#editar");
  $("#lista-itens").addEventListener("click", function (e) {
    var b = e.target.closest("[data-editar]");
    if (b) editar(itemPorId(b.getAttribute("data-editar")));
  });
  dlg.addEventListener("click", function (e) { if (e.target === dlg || e.target.closest("[data-fechar]")) dlg.close(); });

  function editar(it) {
    var f = $("#f-editar");
    var cats = (dados.categorias || API.categorias).map(function (c) { return "<option" + (c === it.categoria ? " selected" : "") + ">" + U.esc(c) + "</option>"; }).join("");
    var sts = ["disponivel", "reservado", "vendido", "oculto"].map(function (s) { return '<option value="' + s + '"' + (s === it.status ? " selected" : "") + ">" + ROTULO[s] + "</option>"; }).join("");
    var estados = ["Novo", "Bom", "Com marcas de uso"].map(function (e) {
      return '<label><input type="radio" name="estado" value="' + e + '"' + (e === it.estado ? " checked" : "") + "><span>" + e + "</span></label>";
    }).join("");
    // Fotos do item: as que já existem ({id, src}) e as novas ({data, src}).
    var chaves = it.fotos_ids || it.fotos || [];
    var eFotos = (it.fotos || []).map(function (src, n) { return { id: chaves[n], src: src }; });

    f.innerHTML = '<h2 id="e-titulo" class="adm-sub" style="margin:0 0 16px;padding-right:40px">Editar item</h2>' +
      '<div class="fotos" id="e-fotos"><label class="fotos__add"><input type="file" accept="image/*" multiple id="e-input-fotos"><span class="fotos__plus" aria-hidden="true">+</span><span>Mais fotos</span></label></div>' +
      '<p class="dica">Toque numa foto pra ela virar a capa. Até 8 fotos.</p>' +
      (it.preco_sugerido ? '<p class="dica">A IA sugeriu ' + U.reais(it.preco_sugerido) + "</p>" : "") +
      '<label class="campo"><span>Título</span><input name="titulo" value="' + U.esc(it.titulo) + '"></label>' +
      '<div class="campos-2"><label class="campo"><span>Preço</span><div class="prefixo"><input name="preco" inputmode="numeric" value="' + it.preco.toLocaleString("pt-BR") + '"></div></label>' +
      '<label class="campo"><span>Status</span><select name="status">' + sts + "</select></label></div>" +
      '<label class="campo"><span>Marca</span><input name="marca" autocomplete="off" value="' + U.esc(it.marca || "") + '"></label>' +
      '<div class="campo"><span>Estado</span><div class="segmentado" role="radiogroup" aria-label="Estado">' + estados + "</div></div>" +
      '<div class="campos-2"><label class="campo"><span>Categoria</span><select name="categoria">' + cats + "</select></label>" +
      '<label class="campo"><span>Tamanho</span><select name="tamanho"><option value="carregavel"' + (it.tamanho !== "grande" ? " selected" : "") + '>Carregável</option><option value="grande"' + (it.tamanho === "grande" ? " selected" : "") + ">Grande</option></select></label></div>" +
      '<div class="campos-2"><label class="campo"><span>Quanto paguei</span><div class="prefixo"><input name="preco_pago" inputmode="numeric" autocomplete="off" value="' + (Number(it.preco_pago) ? Number(it.preco_pago).toLocaleString("pt-BR") : "") + '"></div></label>' +
      '<label class="campo"><span>Quando comprei</span><input name="quando_comprou" placeholder="Ex.: 2022" autocomplete="off" value="' + U.esc(it.quando_comprou || "") + '"></label></div>' +
      '<label class="campo"><span>Descrição</span><textarea name="descricao" rows="5">' + U.esc(it.descricao) + "</textarea></label>" +
      '<p class="dica">Reservas e vendas é melhor mudar pela aba Pedidos, que cuida da lista de espera. Use "Oculto" pra tirar um item do site sem apagar.</p>' +
      '<div id="e-msg" role="alert"></div>' +
      '<div class="acoes"><button class="btn btn--bloco" type="submit">Salvar</button><a class="btn btn--sec btn--bloco" href="./#item-' + encodeURIComponent(it.id) + '" target="_blank" rel="noopener">Ver no site ↗</a></div>' +
      '<button class="btn-excluir" type="button" data-excluir>Excluir item</button>';

    function renderEFotos() {
      var el = $("#e-fotos"), add = $(".fotos__add", el);
      el.querySelectorAll(".foto").forEach(function (x) { x.remove(); });
      add.hidden = eFotos.length >= 8;
      eFotos.forEach(function (ft, n) {
        var d = document.createElement("div");
        d.className = "foto";
        d.innerHTML = '<img src="' + U.esc(ft.src) + '" alt="Foto ' + (n + 1) + '" data-capa="' + n + '"' + (n ? ' style="cursor:pointer"' : "") + ">" +
          (n === 0 ? '<span class="capa">Capa</span>' : "") +
          '<button type="button" data-remover="' + n + '" aria-label="Remover foto ' + (n + 1) + '">×</button>';
        el.insertBefore(d, add);
      });
    }
    renderEFotos();
    $("#e-fotos").onclick = function (e) {
      var r = e.target.closest("[data-remover]"), c = e.target.closest("[data-capa]");
      if (r) { eFotos.splice(Number(r.getAttribute("data-remover")), 1); renderEFotos(); }
      else if (c && c.getAttribute("data-capa") !== "0") { eFotos.unshift(eFotos.splice(Number(c.getAttribute("data-capa")), 1)[0]); renderEFotos(); }
    };
    $("#e-input-fotos").onchange = function (e) {
      var arquivos = Array.prototype.slice.call(e.target.files || []).slice(0, 8 - eFotos.length);
      e.target.value = "";
      Promise.all(arquivos.map(function (a) { return redimensionar(a, 1400); })).then(function (lista) {
        lista.forEach(function (d) { eFotos.push({ data: d, src: d }); });
        renderEFotos();
      }).catch(function (err) { $("#e-msg").innerHTML = '<div class="aviso aviso--erro">' + U.esc(err.message) + "</div>"; });
    };
    f.preco_pago.addEventListener("input", mascaraReais);
    f.preco.addEventListener("input", mascaraReais);
    f.onsubmit = function (e) {
      e.preventDefault();
      var b = f.querySelector('[type="submit"]');
      b.disabled = true;
      if (!eFotos.length) { $("#e-msg").innerHTML = '<div class="aviso aviso--erro">Deixe pelo menos uma foto.</div>'; b.disabled = false; return; }
      b.innerHTML = '<span class="carregando">Salvando…</span>';
      chamar("salvar_item", { id: it.id, mudancas: {
        titulo: f.titulo.value.trim(), preco: numero(f.preco.value), status: f.status.value,
        categoria: f.categoria.value, tamanho: f.tamanho.value, descricao: f.descricao.value.trim(),
        marca: f.marca.value.trim(), estado: (f.querySelector('[name="estado"]:checked') || {}).value || "",
        preco_pago: numero(f.preco_pago.value) || "", quando_comprou: f.quando_comprou.value.trim()
      }, fotos: eFotos.map(function (ft) { return ft.id ? { id: ft.id } : { data: ft.data }; }) }).then(function (r) {
        if (!r.ok) throw new Error(r.erro);
        dlg.close(); return atualizar();
      }).catch(function (err) {
        $("#e-msg").innerHTML = '<div class="aviso aviso--erro">' + U.esc(err.message) + "</div>"; b.disabled = false; b.textContent = "Salvar";
      });
    };
    f.querySelector("[data-excluir]").onclick = function () {
      if (!confirm("Excluir “" + it.titulo + "” de vez?\n\nO item sai do site e da planilha, as fotos vão pra lixeira do Drive e pedidos em aberto desse item são encerrados. Não dá pra desfazer pelo painel.")) return;
      this.disabled = true;
      var btn = this;
      chamar("excluir_item", { id: it.id }).then(function (r) {
        if (!r.ok) throw new Error(r.erro);
        dlg.close(); return atualizar();
      }).catch(function (err) {
        $("#e-msg").innerHTML = '<div class="aviso aviso--erro">' + U.esc(err.message) + "</div>"; btn.disabled = false;
      });
    };
    dlg.showModal();
  }

  /* =========================================================
     Desconto geral
     ========================================================= */
  var range = $("#desconto-range");
  function exemploDesconto() {
    var v = Number(range.value);
    $("#desconto-valor").textContent = v + "%";
    var ex = dados.itens.filter(function (i) { return i.status === "disponivel"; })[0];
    $("#desconto-exemplo").textContent = ex
      ? "Ex.: " + ex.titulo + " passa de " + U.reais(ex.preco) + " para " + U.reais(Math.round(ex.preco * (1 - v / 100))) + "."
      : "";
  }
  function renderDesconto() {
    if (document.activeElement !== range) range.value = dados.config.desconto_percent || 0;
    exemploDesconto();
  }
  range.addEventListener("input", exemploDesconto);
  $("#f-desconto").addEventListener("submit", function (e) {
    e.preventDefault();
    chamar("salvar_config", { config: { desconto_percent: Number(range.value) } }).then(function (r) {
      if (!r.ok) throw new Error(r.erro);
      msg("#desconto-msg", Number(range.value) ? "Desconto de " + range.value + "% aplicado no site." : "Desconto removido. Preços originais de volta.", "ok");
      return atualizar();
    }).catch(function (err) { msg("#desconto-msg", U.esc(err.message), "erro"); });
  });
})();
