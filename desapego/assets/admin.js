/* Painel: cadastro com foto, pedidos, itens e desconto geral. */
(function () {
  "use strict";
  var API = window.DesapegoAPI, U = window.DU;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var SENHA_KEY = "desapego-senha";
  var senha = "";
  var dados = { itens: [], pedidos: [], config: {}, categorias: API.categorias };
  var fotos = [];          // dataURLs já redimensionadas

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
    if (!s) { sair(); return; }
    entrar(s).catch(function (err) {
      // Senha errada já desloga (em chamar). Falha de conexão não apaga a senha salva.
      if (!senha) return;
      $("#tela-login").hidden = false;
      $("#login-msg").innerHTML = '<div class="aviso aviso--erro">Não consegui conectar. Confira a internet e recarregue a página.</div>';
      $("#f-login").senha.value = s;
    });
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
    }).catch(function (err) { msg("#publicar-msg", err.message, "erro"); });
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

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var item = {
      titulo: form.titulo.value.trim(),
      preco: numero(form.preco.value),
      categoria: form.categoria.value,
      tamanho: form.tamanho.value,
      descricao: form.descricao.value.trim(),
      marca: form.marca.value.trim(),
      estado: (form.querySelector('[name="estado"]:checked') || {}).value || "",
      preco_pago: numero(form.preco_pago.value) || "",
      quando_comprou: form.quando_comprou.value.trim()
    };
    if (!fotos.length) return msg("#publicar-msg", "Adicione pelo menos uma foto.", "erro");
    if (!item.titulo) return msg("#publicar-msg", "Falta o título.", "erro");
    if (!item.preco) return msg("#publicar-msg", "Falta o preço.", "erro");
    var b = $("#btn-publicar");
    b.disabled = true; b.innerHTML = '<span class="carregando">Publicando…</span>';
    chamar("criar_item", { item: item, fotos: fotos }).then(function (r) {
      if (!r.ok) throw new Error(r.erro);
      limparNovo();
      msg("#novo-msg", "Publicado! <b>" + U.esc(item.titulo) + "</b> já está no site. Bora pro próximo.", "ok");
      window.scrollTo({ top: 0, behavior: "smooth" });
      atualizar();
    }).catch(function (err) {
      msg("#publicar-msg", U.esc(err.message), "erro");
    }).then(function () { b.disabled = false; b.textContent = "Publicar no site"; });
  });

  function limparNovo() {
    form.reset(); fotos = []; renderFotos(); preencherCategorias();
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

  // Quem está com o item agora (reserva ativa) ou comprou (venda concluída).
  function pedidoDono(itemId) {
    var it = itemPorId(itemId);
    return dados.pedidos.filter(function (p) {
      return p.item_id === itemId && (p.status === "ativo" || (p.status === "concluido" && it && it.status === "vendido"));
    }).pop();
  }
  // Mesma pessoa = mesmo WhatsApp. Sem número, vale o nome.
  function chavePessoa(p) {
    var d = String(p.whatsapp || "").replace(/\D/g, "");
    return d ? "w" + d : "n" + String(p.nome || "").trim().toLowerCase();
  }
  function agruparPessoas(pedidos) {
    var mapa = {}, lista = [];
    pedidos.forEach(function (p) {
      var k = chavePessoa(p);
      if (!mapa[k]) { mapa[k] = { chave: k, nome: p.nome, whatsapp: p.whatsapp, email: "", pedidos: [] }; lista.push(mapa[k]); }
      mapa[k].pedidos.push(p);
      if (p.email) mapa[k].email = p.email;
    });
    return lista;
  }
  function somar(pedidos) { return pedidos.reduce(function (s, p) { return s + (Number(p.valor) || 0); }, 0); }
  function mensagemReserva(g) {
    var oi = "Oi, " + primeiroNome(g.nome) + "! Aqui é a Lorenza, do desapego. ";
    if (g.pedidos.length === 1) return oi + "O item " + g.pedidos[0].item_titulo + " está reservado pra você. Vamos combinar pagamento e retirada?";
    return oi + "Estes itens estão reservados pra você:\n\n" +
      g.pedidos.map(function (p) { return "• " + p.item_titulo + ": " + U.reais(p.valor); }).join("\n") +
      "\n\nTotal: " + U.reais(somar(g.pedidos)) + "\n\nVamos combinar pagamento e retirada?";
  }
  var ORIGEM = { compra: "compra pelo site", lance: "oferta aceita", espera: "veio da lista de espera", fora: "por fora do site" };

  function cartaoPessoa(g) {
    var varios = g.pedidos.length > 1;
    var linhas = g.pedidos.map(function (p) {
      var fila = dados.pedidos.filter(function (x) { return x.item_id === p.item_id && x.status === "na_fila"; })
        .sort(function (a, b) { return String(a.criado_em).localeCompare(String(b.criado_em)); });
      return '<div class="pitem">' + thumb(itemPorId(p.item_id)) +
        '<div class="pitem__info"><div class="pcard__titulo">' + U.esc(p.item_titulo) + '</div><div class="pcard__sub">' + ORIGEM[p.tipo] + " · " + quando(p.criado_em) + "</div>" +
        '<div class="pitem__acoes"><button class="link" type="button" data-concluir="' + p.item_id + '">Vendido</button>' +
        '<button class="link link--perigo" type="button" data-cancelar="' + p.item_id + '" data-fila="' + fila.length + '" data-proximo="' + U.esc(fila[0] ? fila[0].nome : "") + '">Não deu certo</button></div></div>' +
        '<div class="pitem__preco">' + U.reais(p.valor) + "</div></div>" +
        (fila.length ? '<ul class="fila"><li><span class="eyebrow">Lista de espera</span></li>' + fila.map(function (f, n) {
          return "<li><span>" + (n + 1) + ". " + U.esc(f.nome) + '</span><a href="' + U.wa(f.whatsapp) + '" target="_blank" rel="noopener">' + U.esc(U.fone(f.whatsapp)) + "</a></li>";
        }).join("") + "</ul>" : "");
    }).join("");
    var k = U.esc(g.chave);
    return '<div class="pcard"><div class="pgrupo__topo"><div><div class="pgrupo__nome">' + U.esc(g.nome) + "</div>" +
      '<div class="pcard__sub">' + (g.whatsapp ? U.esc(U.fone(g.whatsapp)) : "Sem WhatsApp") + (g.email ? ' · <a href="mailto:' + U.esc(g.email) + '">' + U.esc(g.email) + "</a>" : "") + "</div></div>" +
      '<button class="link" type="button" data-contato="' + k + '">Editar contato</button></div>' +
      linhas +
      (varios ? '<div class="pgrupo__total"><span>' + g.pedidos.length + " itens</span><span>" + U.reais(somar(g.pedidos)) + "</span></div>" : "") +
      '<div class="pcard__acoes">' +
      (g.whatsapp ? '<a class="btn btn--peq" href="' + U.esc(U.wa(g.whatsapp, mensagemReserva(g))) + '" target="_blank" rel="noopener">Chamar no WhatsApp</a>' : "") +
      '<button class="btn btn--sec btn--peq" type="button" data-fora-pessoa="' + k + '">+ Produto</button>' +
      (varios ? '<button class="btn btn--sec btn--peq" type="button" data-concluir-todos="' + k + '">Vendi tudo</button>' : "") +
      "</div></div>";
  }

  function renderPedidos() {
    var ofertas = dados.pedidos.filter(function (p) { return p.tipo === "lance" && p.status === "pendente"; });
    var ativos = dados.pedidos.filter(function (p) { return p.status === "ativo"; });
    var historico = dados.pedidos.filter(function (p) { return ["concluido", "recusado", "cancelado", "encerrado"].indexOf(p.status) >= 0; });
    var badge = $("#badge");
    badge.hidden = !ofertas.length; badge.textContent = ofertas.length;

    var html = '<button class="btn btn--sec btn--bloco btn-fora" type="button" data-fora>+ Reserva ou venda por fora do site</button>';
    html += '<section class="grupo"><span class="eyebrow">Ofertas esperando resposta (' + ofertas.length + ")</span>";
    html += ofertas.length ? ofertas.map(function (p) {
      var it = itemPorId(p.item_id) || {};
      var atual = it.preco_atual || 0;
      var pct = atual ? Math.round(p.valor / atual * 100) : 0;
      var reservado = it.status && it.status !== "disponivel";
      return '<div class="pcard"><div class="pcard__topo">' + thumb(it) + '<div><div class="pcard__titulo">' + U.esc(p.item_titulo) + "</div>" +
        '<div class="pcard__sub">' + quando(p.criado_em) + (atual ? " · preço " + U.reais(atual) : "") + "</div></div></div>" +
        '<div class="pcard__valor">' + U.reais(p.valor) + (pct ? ' <span class="muted" style="font-size:14px;font-weight:400">' + (pct > 100 ? "acima do preço (" + pct + "%)" : pct + "% do preço") + "</span>" : "") + "</div>" +
        pessoaHtml(p, "Oi, " + primeiroNome(p.nome) + "! Aqui é a Lorenza, do desapego. Recebi sua oferta de " + U.reais(p.valor) + " pelo " + p.item_titulo + ".") +
        (reservado ? '<p class="dica">Esse item está ' + it.status + " agora. Pra aceitar, cancele a reserva atual primeiro.</p>" : "") +
        '<div class="pcard__acoes"><button class="btn btn--peq" type="button" data-aceitar="' + p.id + '"' + (reservado ? " disabled" : "") + ">Aceitar e reservar</button>" +
        '<button class="btn btn--sec btn--peq" type="button" data-recusar="' + p.id + '">Recusar</button></div></div>';
    }).join("") : '<p class="muted">Nenhuma oferta nova.</p>';
    html += "</section>";

    var pessoas = agruparPessoas(ativos);
    html += '<section class="grupo"><span class="eyebrow">Reservas em andamento (' + ativos.length + ")</span>";
    html += pessoas.length ? pessoas.map(cartaoPessoa).join("") : '<p class="muted">Nenhuma reserva no momento.</p>';
    html += "</section>";

    var soltos = dados.itens.filter(function (i) { return (i.status === "reservado" || i.status === "vendido") && !pedidoDono(i.id); });
    if (soltos.length) {
      html += '<section class="grupo"><span class="eyebrow">Marcados sem pessoa (' + soltos.length + ")</span>" +
        '<div class="pcard">' + soltos.map(function (i) {
          return '<div class="pitem">' + thumb(i) + '<div class="pitem__info"><div class="pcard__titulo">' + U.esc(i.titulo) + '</div><div class="pcard__sub">' + ROTULO[i.status] + "</div></div>" +
            '<button class="btn btn--sec btn--peq" type="button" data-fora-item="' + U.esc(i.id) + '">Dizer pra quem</button></div>';
        }).join("") + "</div></section>";
    }

    if (historico.length) {
      var rotulo = { concluido: "Vendido", recusado: "Oferta recusada", cancelado: "Desistiu", encerrado: "Encerrado" };
      html += '<details class="historico grupo"><summary>Histórico (' + historico.length + ")</summary>" +
        historico.slice().reverse().map(function (p) {
          return '<div class="linha"><span>' + U.esc(p.item_titulo) + ' <span class="muted">· ' + U.esc(p.nome) + (p.tipo === "fora" ? " · por fora" : "") + "</span></span><span class=\"muted\">" +
            rotulo[p.status] + (p.valor ? " · " + U.reais(p.valor) : "") + "</span></div>";
        }).join("") + "</details>";
    }
    $("#pedidos").innerHTML = html;
  }

  $("#pedidos").addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b || b.disabled) return;
    var acao, extra, confirmar;
    var grupo = function (k) { return agruparPessoas(dados.pedidos.filter(function (p) { return p.status === "ativo"; })).filter(function (g) { return g.chave === k; })[0]; };
    if (b.hasAttribute("data-fora")) return abrirFora({});
    if (b.dataset.foraItem) return abrirFora({ itens: [b.dataset.foraItem], status: itemPorId(b.dataset.foraItem).status });
    if (b.dataset.foraPessoa) return abrirFora({ pessoa: b.dataset.foraPessoa });
    if (b.dataset.contato) return editarContato(grupo(b.dataset.contato));
    if (b.dataset.aceitar) { acao = "aceitar_lance"; extra = { pedido_id: b.dataset.aceitar }; confirmar = "Aceitar essa oferta? O item fica reservado pra essa pessoa."; }
    else if (b.dataset.recusar) { acao = "recusar_lance"; extra = { pedido_id: b.dataset.recusar }; confirmar = "Recusar essa oferta? (Lembre de avisar a pessoa.)"; }
    else if (b.dataset.concluir) { acao = "concluir_venda"; extra = { item_id: b.dataset.concluir }; confirmar = "Marcar como vendido? O item aparece como vendido no site e a lista de espera é encerrada."; }
    else if (b.dataset.concluirTodos) {
      var g = grupo(b.dataset.concluirTodos);
      acao = "concluir_venda"; extra = { item_ids: g.pedidos.map(function (p) { return p.item_id; }) };
      confirmar = "Marcar os " + g.pedidos.length + " itens de " + g.nome + " como vendidos? Total: " + U.reais(somar(g.pedidos)) + ".";
    }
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
     Reserva ou venda por fora do site
     ========================================================= */
  var dlgFora = $("#fora");
  dlgFora.addEventListener("click", function (e) { if (e.target === dlgFora || e.target.closest("[data-fechar]")) dlgFora.close(); });

  function camposContato(p) {
    return '<label class="campo"><span>Nome</span><input name="nome" autocomplete="off" value="' + U.esc(p.nome || "") + '"></label>' +
      '<label class="campo"><span>WhatsApp (opcional)</span><input name="whatsapp" type="tel" autocomplete="off" value="' + U.esc(p.whatsapp ? U.fone(p.whatsapp) : "") + '">' +
      '<small class="campo__dica">Com DDD. Fora do Brasil? Comece com + e o código do país.</small></label>';
  }
  function enviarFora(f, acao, corpo, rotulo) {
    var b = f.querySelector('[type="submit"]'), erro = $("#fora-msg");
    erro.innerHTML = "";
    b.disabled = true; b.innerHTML = '<span class="carregando">Salvando…</span>';
    chamar(acao, corpo).then(function (r) {
      if (!r.ok) throw new Error(r.erro);
      dlgFora.close();
      if (dlg.open) dlg.close();
      return atualizar();
    }).catch(function (err) {
      erro.innerHTML = '<div class="aviso aviso--erro">' + U.esc(err.message) + "</div>";
      b.disabled = false; b.textContent = rotulo;
    });
  }

  // op: { itens: [ids já marcados], pessoa: chave de quem já está na lista, status }
  function abrirFora(op) {
    var f = $("#f-fora");
    var pessoas = agruparPessoas(dados.pedidos.slice().reverse());
    var livres = dados.itens.filter(function (i) { return !pedidoDono(i.id); });
    var marcados = op.itens || [];
    var atual = pessoas.filter(function (p) { return p.chave === op.pessoa; })[0] || {};
    f.innerHTML = '<h2 id="fora-titulo" class="adm-sub" style="margin:0 0 4px;padding-right:40px">Reserva ou venda por fora</h2>' +
      '<p class="dica" style="margin:0 0 4px">Marque um ou mais itens pra mesma pessoa.</p>' +
      '<div class="campo"><span>Itens</span>' +
      (livres.length > 6 ? '<input type="search" id="fora-busca" placeholder="Buscar item" aria-label="Buscar item" style="margin-bottom:8px">' : "") +
      '<div class="escolha">' + (livres.length ? livres.map(function (i) {
        var on = marcados.indexOf(i.id) >= 0;
        return '<div class="escolha__item" data-titulo="' + U.esc(i.titulo.toLowerCase()) + '"><label><input type="checkbox" value="' + U.esc(i.id) + '"' + (on ? " checked" : "") + ">" + thumb(i) + "<span>" + U.esc(i.titulo) + "</span></label>" +
          '<div class="prefixo"><input inputmode="numeric" autocomplete="off" aria-label="Valor combinado de ' + U.esc(i.titulo) + '" value="' + i.preco_atual.toLocaleString("pt-BR") + '"' + (on ? "" : " disabled") + "></div></div>";
      }).join("") : '<p class="muted" style="padding:14px 16px;margin:0">Nenhum item livre.</p>') + "</div></div>" +
      '<div class="pgrupo__total" id="fora-total"></div>' +
      (pessoas.length ? '<label class="campo"><span>Pessoa</span><select name="pessoa"><option value="">Nova pessoa</option>' + pessoas.map(function (p) {
        return '<option value="' + U.esc(p.chave) + '"' + (p.chave === op.pessoa ? " selected" : "") + ">" + U.esc(p.nome) + (p.whatsapp ? " · " + U.esc(U.fone(p.whatsapp)) : "") + "</option>";
      }).join("") + "</select></label>" : "") +
      camposContato(atual) +
      '<div class="campo"><span>Situação</span><div class="segmentado" role="radiogroup" aria-label="Situação">' +
      '<label><input type="radio" name="status" value="reservado"' + (op.status === "vendido" ? "" : " checked") + "><span>Reservado</span></label>" +
      '<label><input type="radio" name="status" value="vendido"' + (op.status === "vendido" ? " checked" : "") + "><span>Já vendido</span></label></div></div>" +
      '<div id="fora-msg" role="alert"></div>' +
      '<div class="acoes"><button class="btn btn--bloco" type="submit">Salvar</button></div>';

    var linhas = Array.prototype.slice.call(f.querySelectorAll(".escolha__item"));
    function escolhidos() {
      return linhas.filter(function (l) { return $("[type=checkbox]", l).checked; }).map(function (l) {
        var v = $(".prefixo input", l).value;
        return { id: $("[type=checkbox]", l).value, valor: v.trim() === "" ? "" : numero(v) || 0 };
      });
    }
    function total() {
      var e = escolhidos();
      $("#fora-total").innerHTML = "<span>" + e.length + (e.length === 1 ? " item" : " itens") + "</span><span>" + U.reais(somar(e)) + "</span>";
    }
    linhas.forEach(function (l) {
      var c = $("[type=checkbox]", l), v = $(".prefixo input", l);
      c.addEventListener("change", function () { v.disabled = !c.checked; total(); });
      v.addEventListener("input", mascaraReais);
      v.addEventListener("input", total);
    });
    if ($("#fora-busca")) $("#fora-busca").addEventListener("input", function (e) {
      var q = e.target.value.trim().toLowerCase();
      linhas.forEach(function (l) { l.hidden = l.dataset.titulo.indexOf(q) < 0; });
    });
    if (f.pessoa) f.pessoa.addEventListener("change", function () {
      var p = pessoas.filter(function (x) { return x.chave === f.pessoa.value; })[0] || {};
      f.nome.value = p.nome || ""; f.whatsapp.value = p.whatsapp ? U.fone(p.whatsapp) : "";
    });
    U.mascaraFone(f.whatsapp);
    total();
    f.onsubmit = function (e) {
      e.preventDefault();
      enviarFora(f, "registrar_fora", { itens: escolhidos(), nome: f.nome.value, whatsapp: f.whatsapp.value,
        status: f.querySelector('[name="status"]:checked').value }, "Salvar");
    };
    dlgFora.showModal();
  }

  function editarContato(g) {
    var f = $("#f-fora");
    f.innerHTML = '<h2 id="fora-titulo" class="adm-sub" style="margin:0 0 4px;padding-right:40px">Editar contato</h2>' +
      '<p class="dica" style="margin:0">Vale pra todas as reservas dessa pessoa. Se o WhatsApp for igual ao de outra pessoa da lista, as reservas se juntam.</p>' +
      camposContato(g) + '<div id="fora-msg" role="alert"></div><div class="acoes"><button class="btn btn--bloco" type="submit">Salvar</button></div>';
    U.mascaraFone(f.whatsapp);
    f.onsubmit = function (e) {
      e.preventDefault();
      enviarFora(f, "editar_contato", { pedido_ids: g.pedidos.map(function (p) { return p.id; }), nome: f.nome.value, whatsapp: f.whatsapp.value }, "Salvar");
    };
    dlgFora.showModal();
  }

  /* =========================================================
     Itens
     ========================================================= */
  var ROTULO = { disponivel: "Disponível", reservado: "Reservado", vendido: "Vendido", oculto: "Oculto" };
  // Combinado fora do site: registrado como "fora" ou marcado à mão, sem pedido do site.
  function porFora(i, dono) {
    return (i.status === "reservado" || i.status === "vendido") && (!dono || dono.tipo === "fora");
  }
  function renderItens() {
    var busca = $("#busca-adm").value.trim().toLowerCase();
    var st = $("#filtro-status").value;
    var conta = { disponivel: 0, reservado: 0, vendido: 0 }, total = 0;
    dados.itens.forEach(function (i) {
      if (conta[i.status] !== undefined) conta[i.status]++;
      if (i.status !== "vendido") return;
      // Venda sem pessoa registrada conta pelo preço do item.
      var dono = pedidoDono(i.id);
      total += dono ? Number(dono.valor) || 0 : i.preco_atual;
    });
    $("#resumo").innerHTML = "<span><b>" + conta.disponivel + "</b> disponíveis</span><span><b>" + conta.reservado + "</b> reservados</span><span><b>" +
      conta.vendido + "</b> vendidos</span><span><b>" + U.reais(total) + "</b> vendido até agora</span>";
    var lista = dados.itens.filter(function (i) {
      var dono = pedidoDono(i.id);
      return (!st || i.status === st || (st === "fora" && porFora(i, dono))) && (!busca || i.titulo.toLowerCase().indexOf(busca) >= 0);
    });
    $("#lista-itens").innerHTML = lista.length ? lista.map(function (i) {
      var dono = pedidoDono(i.id);
      var sub = [ROTULO[i.status]];
      if (dono && (i.status === "reservado" || i.status === "vendido")) sub.push(dono.nome);
      if (porFora(i, dono)) sub.push("por fora");
      sub.push(i.categoria);
      return '<button type="button" class="irow" data-editar="' + U.esc(i.id) + '">' +
        (i.fotos[0] ? '<img src="' + U.esc(i.fotos[0]) + '" alt="">' : '<span class="ph"></span>') +
        '<div><div class="irow__titulo">' + U.esc(i.titulo) + '</div><div class="irow__sub">' + U.esc(sub.join(" · ")) + "</div></div>" +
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
    var estados = ["Novo", "Excelente", "Bom", "Com marcas de uso"].map(function (e) {
      return '<label><input type="radio" name="estado" value="' + e + '"' + (e === it.estado ? " checked" : "") + "><span>" + e + "</span></label>";
    }).join("");
    // Fotos do item: as que já existem ({id, src}) e as novas ({data, src}).
    var chaves = it.fotos_ids || it.fotos || [];
    var eFotos = (it.fotos || []).map(function (src, n) { return { id: chaves[n], src: src }; });

    f.innerHTML = '<h2 id="e-titulo" class="adm-sub" style="margin:0 0 16px;padding-right:40px">Editar item</h2>' +
      '<div class="fotos" id="e-fotos"><label class="fotos__add"><input type="file" accept="image/*" multiple id="e-input-fotos"><span class="fotos__plus" aria-hidden="true">+</span><span>Mais fotos</span></label></div>' +
      '<p class="dica">Toque numa foto pra ela virar a capa. Até 8 fotos.</p>' +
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
      '<p class="dica">Use "Oculto" pra tirar um item do site sem apagar.</p>' +
      '<div id="e-msg" role="alert"></div>' +
      '<div class="acoes"><button class="btn btn--bloco" type="submit">Salvar</button><a class="btn btn--sec btn--bloco" href="./#item-' + encodeURIComponent(it.id) + '" target="_blank" rel="noopener">Ver no site ↗</a></div>' +
      (pedidoDono(it.id) ? "" : '<button class="btn btn--sec btn--bloco" type="button" data-por-fora style="margin-top:10px">Reservar ou vender por fora</button>') +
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
    if (f.querySelector("[data-por-fora]")) f.querySelector("[data-por-fora]").onclick = function () { abrirFora({ itens: [it.id], status: it.status }); };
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
