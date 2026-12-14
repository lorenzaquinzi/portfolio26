/* Vitrine pública: lista, filtros, detalhe do item, compra, oferta e lista de espera. */
(function () {
  "use strict";
  var API = window.DesapegoAPI, U = window.DU, CFG = window.DESAPEGO_CONFIG || {};
  var estado = { itens: [], config: {}, categoria: "Todas", busca: "", soDisp: false, atual: null, foto: 0 };
  var $ = function (s) { return document.querySelector(s); };

  if (API.demo) $("#faixa-demo").hidden = false;
  document.querySelectorAll("[data-local-escritorio]").forEach(function (e) { e.textContent = CFG.LOCAL_ESCRITORIO || "no escritório, em Pinheiros"; });
  document.querySelectorAll("[data-bairro]").forEach(function (e) { e.textContent = CFG.BAIRRO_RETIRADA || "Pinheiros"; });

  var ESTADO_LABEL = { disponivel: "Disponível", reservado: "Reservado", vendido: "Vendido" };

  /* ---------- Carregar ---------- */
  function carregar() {
    return API.itens().then(function (r) {
      if (!r.ok) throw new Error(r.erro);
      estado.itens = r.itens.sort(ordem);
      estado.config = r.config || {};
      chips();
      render();
      abrirPeloHash();
    }).catch(function () {
      $("#grade").innerHTML = '<p class="vazio">Não consegui carregar os itens agora. Tente recarregar a página.</p>';
    });
  }
  function ordem(a, b) {
    var peso = { disponivel: 0, reservado: 1, vendido: 2 };
    return (peso[a.status] - peso[b.status]) || String(b.criado_em).localeCompare(String(a.criado_em));
  }

  /* ---------- Filtros ---------- */
  function chips() {
    var usadas = {};
    estado.itens.forEach(function (i) { usadas[i.categoria] = (usadas[i.categoria] || 0) + 1; });
    var cats = ["Todas"].concat(API.categorias.filter(function (c) { return usadas[c]; }));
    $("#chips").innerHTML = cats.map(function (c) {
      return '<button type="button" class="chip" aria-pressed="' + (c === estado.categoria) + '" data-cat="' + U.esc(c) + '">' + U.esc(c) + "</button>";
    }).join("");
  }
  $("#chips").addEventListener("click", function (e) {
    var b = e.target.closest("[data-cat]");
    if (!b) return;
    estado.categoria = b.getAttribute("data-cat");
    chips(); render();
  });
  $("#busca").addEventListener("input", function (e) { estado.busca = e.target.value.trim().toLowerCase(); render(); });
  $("#so-disponiveis").addEventListener("change", function (e) { estado.soDisp = e.target.checked; render(); });

  /* ---------- Grade ---------- */
  function precoHtml(i) {
    if (i.preco_atual < i.preco) return U.reais(i.preco_atual) + "<s>" + U.reais(i.preco) + "</s>";
    return U.reais(i.preco_atual);
  }
  function render() {
    var lista = estado.itens.filter(function (i) {
      if (estado.categoria !== "Todas" && i.categoria !== estado.categoria) return false;
      if (estado.soDisp && i.status !== "disponivel") return false;
      if (estado.busca && (i.titulo + " " + i.descricao + " " + i.marca).toLowerCase().indexOf(estado.busca) < 0) return false;
      return true;
    });
    if (!lista.length) {
      $("#grade").innerHTML = '<p class="vazio">' + (estado.itens.length ? "Nada por aqui com esses filtros." : "Os itens estão chegando. Volte daqui a pouco!") + "</p>";
      return;
    }
    $("#grade").innerHTML = lista.map(function (i) {
      var img = i.fotos[0]
        ? '<img src="' + U.esc(i.fotos[0]) + '" alt="" loading="lazy">'
        : '<span class="card__vazio">' + U.esc(i.titulo) + "</span>";
      var tag = i.status !== "disponivel" ? '<span class="card__tag">' + ESTADO_LABEL[i.status] + "</span>" : "";
      var meta = i.status === "reservado" && i.fila ? i.fila + " na fila" : i.estado || i.categoria;
      return '<button type="button" class="card' + (i.status === "vendido" ? " is-vendido" : "") + '" data-id="' + U.esc(i.id) + '">' +
        '<div class="card__img">' + img + tag + "</div>" +
        '<div class="card__info"><div><div class="card__titulo">' + U.esc(i.titulo) + '</div><div class="card__meta">' + U.esc(meta) + "</div></div>" +
        '<div class="card__preco">' + precoHtml(i) + "</div></div></button>";
    }).join("");
  }
  $("#grade").addEventListener("click", function (e) {
    var c = e.target.closest("[data-id]");
    if (c) abrir(c.getAttribute("data-id"));
  });

  /* ---------- Modal ---------- */
  var modal = $("#modal");
  function abrir(id) {
    var it = estado.itens.filter(function (i) { return i.id === id; })[0];
    if (!it) return;
    estado.atual = it; estado.foto = 0;
    galeria(); detalhe();
    if (!modal.open) modal.showModal();
    if (location.hash !== "#item-" + id) history.replaceState(null, "", "#item-" + id);
  }
  function fechar() {
    modal.close();
  }
  modal.addEventListener("close", function () {
    if (location.hash.indexOf("#item-") === 0) history.replaceState(null, "", location.pathname + location.search);
  });
  modal.addEventListener("click", function (e) {
    if (e.target === modal || e.target.closest("[data-fechar]")) fechar();
  });
  function abrirPeloHash() {
    var m = location.hash.match(/^#item-(.+)$/);
    if (m) abrir(decodeURIComponent(m[1]));
  }

  function galeria() {
    var it = estado.atual, g = $("#m-galeria");
    if (!it.fotos.length) { g.innerHTML = '<div class="galeria__vazio">Sem foto</div>'; return; }
    var varias = it.fotos.length > 1;
    g.innerHTML =
      '<div class="galeria__palco">' +
        '<div class="galeria__trilho" tabindex="0" aria-label="Fotos de ' + U.esc(it.titulo) + '">' +
          it.fotos.map(function (f, n) {
            return '<img class="galeria__principal" src="' + U.esc(f) + '" alt="' + U.esc(it.titulo) + (varias ? ", foto " + (n + 1) + " de " + it.fotos.length : "") + '"' + (n ? ' loading="lazy"' : "") + ">";
          }).join("") +
        "</div>" +
        (varias
          ? '<button type="button" class="galeria__seta galeria__seta--ant" data-passo="-1" aria-label="Foto anterior">‹</button>' +
            '<button type="button" class="galeria__seta galeria__seta--prox" data-passo="1" aria-label="Próxima foto">›</button>' +
            '<span class="galeria__contador" aria-hidden="true"></span>'
          : "") +
      "</div>" +
      (varias ? '<div class="galeria__thumbs">' + it.fotos.map(function (f, n) {
        return '<button type="button" data-foto="' + n + '" aria-label="Foto ' + (n + 1) + '"><img src="' + U.esc(f) + '" alt=""></button>';
      }).join("") + "</div>" : "");
    var trilho = $(".galeria__trilho", g);
    trilho.addEventListener("scroll", function () {
      var n = Math.round(trilho.scrollLeft / trilho.clientWidth);
      if (n !== estado.foto) { estado.foto = n; marcarFoto(); }
    }, { passive: true });
    trilho.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { irParaFoto(estado.foto + 1); e.preventDefault(); }
      if (e.key === "ArrowLeft") { irParaFoto(estado.foto - 1); e.preventDefault(); }
    });
    marcarFoto();
  }
  function irParaFoto(n) {
    var trilho = $("#m-galeria .galeria__trilho"), total = estado.atual.fotos.length;
    if (!trilho) return;
    n = (n + total) % total;
    trilho.scrollTo({ left: n * trilho.clientWidth, behavior: "smooth" });
    estado.foto = n; marcarFoto();
  }
  function marcarFoto() {
    var g = $("#m-galeria"), total = estado.atual.fotos.length;
    g.querySelectorAll("[data-foto]").forEach(function (b) { b.setAttribute("aria-current", String(Number(b.getAttribute("data-foto")) === estado.foto)); });
    var c = $(".galeria__contador", g);
    if (c) c.textContent = (estado.foto + 1) + " / " + total;
  }
  $("#m-galeria").addEventListener("click", function (e) {
    var b = e.target.closest("[data-foto]");
    if (b) return irParaFoto(Number(b.getAttribute("data-foto")));
    var s = e.target.closest("[data-passo]");
    if (s) irParaFoto(estado.foto + Number(s.getAttribute("data-passo")));
  });

  function cabecalho(it) {
    return '<span class="status-linha ' + it.status + '">' + ESTADO_LABEL[it.status] +
      (it.status === "reservado" && it.fila ? " · " + it.fila + (it.fila === 1 ? " pessoa" : " pessoas") + " na fila" : "") + "</span>" +
      '<h2 id="m-titulo">' + U.esc(it.titulo) + "</h2>" +
      '<div class="modal__preco">' + U.reais(it.preco_atual) + (it.preco_atual < it.preco ? "<s>" + U.reais(it.preco) + "</s>" : "") + "</div>";
  }

  function detalhe() {
    var it = estado.atual;
    var retirada = it.tamanho === "grande"
      ? "Retirada em " + (CFG.BAIRRO_RETIRADA || "Pinheiros") + " (você combina o carreto)"
      : "Retirada " + (CFG.LOCAL_ESCRITORIO || "no escritório, em Pinheiros");
    var ficha = [["Estado", it.estado], ["Marca", it.marca], ["Categoria", it.categoria], ["Retirada", retirada]]
      .filter(function (l) { return l[1]; })
      .map(function (l) { return "<li><span>" + l[0] + "</span><span>" + U.esc(l[1]) + "</span></li>"; }).join("");

    var acoes = "";
    if (it.status === "disponivel") {
      acoes = '<button class="btn btn--bloco" type="button" data-form="compra">Quero comprar</button>' +
        '<button class="btn btn--sec btn--bloco" type="button" data-form="lance">Fazer uma oferta</button>';
    } else if (it.status === "reservado") {
      acoes = '<p class="muted" style="margin:0">Alguém reservou esse item. Se a venda não der certo, eu chamo a próxima pessoa da fila.</p>' +
        '<button class="btn btn--bloco" type="button" data-form="espera">Entrar na lista de espera</button>';
    } else {
      acoes = '<p class="muted" style="margin:0">Esse já foi! Dá uma olhada nos outros itens.</p>';
    }
    $("#m-corpo").innerHTML = cabecalho(it) +
      (it.descricao ? '<p class="modal__desc">' + U.esc(it.descricao) + "</p>" : "") +
      '<ul class="ficha">' + ficha + "</ul>" +
      '<div class="acoes">' + acoes + "</div>";
  }

  var TEXTOS = {
    compra: { titulo: "Reservar pra você", botao: "Reservar item", intro: "Deixe seu contato. O item fica reservado na hora e eu te chamo no WhatsApp pra combinar pagamento e retirada." },
    lance: { titulo: "Fazer uma oferta", botao: "Enviar oferta", intro: "Proponha um valor. Eu recebo sua oferta e te respondo pelo WhatsApp. Enquanto isso, o item continua disponível." },
    espera: { titulo: "Lista de espera", botao: "Entrar na fila", intro: "Se a venda atual não der certo, eu chamo a próxima pessoa da fila pelo WhatsApp." }
  };

  function formulario(tipo) {
    var it = estado.atual, t = TEXTOS[tipo];
    $("#m-corpo").innerHTML = cabecalho(it) +
      '<form id="f-pedido" novalidate style="margin-top:24px">' +
      '<span class="eyebrow">' + t.titulo + "</span>" +
      '<p class="muted" style="margin:8px 0 0;font-size:14px">' + t.intro + "</p>" +
      (tipo === "lance" ? '<label class="campo"><span>Sua oferta</span><div class="prefixo"><input name="valor" inputmode="numeric" autocomplete="off" required></div></label>' : "") +
      '<label class="campo"><span>Seu nome</span><input name="nome" autocomplete="name" required></label>' +
      '<label class="campo"><span>WhatsApp (com DDD)</span><input name="whatsapp" type="tel" inputmode="tel" autocomplete="tel" placeholder="(11) 90000-0000" required></label>' +
      '<label class="campo"><span>Email (opcional)</span><input name="email" type="email" autocomplete="email"></label>' +
      '<input class="armadilha" name="site" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div id="f-msg" role="alert"></div>' +
      '<div class="acoes"><button class="btn btn--bloco" type="submit">' + t.botao + "</button>" +
      '<button class="btn btn--sec btn--bloco" type="button" data-voltar>Voltar</button></div>' +
      "</form>";
    var f = $("#f-pedido");
    U.mascaraFone(f.whatsapp);
    if (f.valor) f.valor.addEventListener("input", function () {
      var d = f.valor.value.replace(/\D/g, "");
      f.valor.value = d ? Number(d).toLocaleString("pt-BR") : "";
    });
    lembrarContato(f);
    (f.valor || f.nome).focus();
    f.addEventListener("submit", function (e) { e.preventDefault(); enviar(tipo, f); });
  }

  function lembrarContato(f) {
    try {
      var c = JSON.parse(localStorage.getItem("desapego-contato") || "{}");
      if (c.nome) f.nome.value = c.nome;
      if (c.whatsapp) { f.whatsapp.value = c.whatsapp; }
      if (c.email) f.email.value = c.email;
    } catch (e) {}
  }

  function enviar(tipo, f) {
    var msg = $("#f-msg"), btn = f.querySelector('[type="submit"]');
    var dados = {
      item_id: estado.atual.id,
      nome: f.nome.value.trim(),
      whatsapp: f.whatsapp.value,
      email: f.email.value.trim(),
      site: f.site.value
    };
    if (tipo === "lance") {
      dados.valor = Number(f.valor.value.replace(/\D/g, ""));
      if (!dados.valor) { msg.innerHTML = '<div class="aviso aviso--erro">Coloque o valor da sua oferta.</div>'; return; }
    }
    if (dados.nome.length < 2) { msg.innerHTML = '<div class="aviso aviso--erro">Coloque seu nome.</div>'; return; }
    var digitos = dados.whatsapp.replace(/\D/g, "");
    if (digitos.length < 10) { msg.innerHTML = '<div class="aviso aviso--erro">Confira o número de WhatsApp (com DDD).</div>'; return; }

    btn.disabled = true; btn.innerHTML = '<span class="carregando">Enviando…</span>'; msg.innerHTML = "";
    var acao = { compra: "comprar", lance: "lance", espera: "espera" }[tipo];
    API.acao(acao, dados).then(function (r) {
      if (!r.ok) {
        msg.innerHTML = '<div class="aviso aviso--erro">' + U.esc(r.erro) + "</div>";
        btn.disabled = false; btn.textContent = TEXTOS[tipo].botao;
        if (/reservado/.test(r.erro)) recarregarSilencioso();
        return;
      }
      try { localStorage.setItem("desapego-contato", JSON.stringify({ nome: dados.nome, whatsapp: f.whatsapp.value, email: dados.email })); } catch (e) {}
      sucesso(tipo, r, dados);
      recarregarSilencioso();
    });
  }

  function sucesso(tipo, r, dados) {
    var it = estado.atual;
    var t = {
      compra: ["Reservado pra você!", "Vou te chamar no WhatsApp " + U.fone(dados.whatsapp) + " pra combinar pagamento e retirada. Até lá, ninguém mais consegue comprar esse item."],
      lance: ["Oferta enviada!", "Recebi sua oferta de " + U.reais(dados.valor) + ". Vou pensar e te respondo pelo WhatsApp " + U.fone(dados.whatsapp) + "."],
      espera: ["Você está na fila!", "Você é a " + (r.posicao || 1) + "ª pessoa na lista de espera. Se a venda atual não der certo, eu te chamo no WhatsApp."]
    }[tipo];
    $("#m-corpo").innerHTML = '<span class="eyebrow">' + U.esc(it.titulo) + "</span>" +
      '<div class="sucesso"><h3>' + t[0] + "</h3><p>" + t[1] + "</p></div>" +
      '<div class="acoes"><button class="btn btn--sec btn--bloco" type="button" data-fechar>Ver outros itens</button></div>';
  }

  function recarregarSilencioso() {
    API.itens().then(function (r) {
      if (!r.ok) return;
      estado.itens = r.itens.sort(ordem); render();
      if (estado.atual) {
        var novo = estado.itens.filter(function (i) { return i.id === estado.atual.id; })[0];
        if (novo) estado.atual = novo;
      }
    });
  }

  $("#m-corpo").addEventListener("click", function (e) {
    var f = e.target.closest("[data-form]");
    if (f) return formulario(f.getAttribute("data-form"));
    if (e.target.closest("[data-voltar]")) detalhe();
  });

  window.addEventListener("hashchange", abrirPeloHash);
  carregar();
})();
