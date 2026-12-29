/* Conversa com o backend (Apps Script). Sem API_URL, usa um backend de mentira no localStorage. */
(function () {
  "use strict";
  var CFG = window.DESAPEGO_CONFIG || {};
  var DEMO = !CFG.API_URL;

  var CATEGORIAS = ["Móveis", "Eletrônicos", "Eletrodomésticos", "Cozinha", "Decoração",
    "Roupas e acessórios", "Livros", "Instrumentos", "Esporte e lazer", "Casa e organização", "Outros"];

  /* ---------- Backend real ---------- */
  function get() {
    return fetch(CFG.API_URL, { method: "GET" }).then(function (r) { return r.json(); });
  }
  function post(corpo) {
    // text/plain evita o "preflight" de CORS, que o Apps Script não responde
    return fetch(CFG.API_URL, { method: "POST", body: JSON.stringify(corpo) }).then(function (r) { return r.json(); });
  }

  /* ---------- Modo demo ---------- */
  var KEY = "desapego-demo-v1";
  function hoje(dias) { return new Date(Date.now() - dias * 864e5).toISOString(); }
  function semente() {
    var itens = [
      ["violao", "Violão Takamine GD11M", "Instrumentos", "Violão folk com tampo de mogno, cordas trocadas em outubro. Acompanha capa acolchoada. Tem um arranhado pequeno nas costas, nada que afete o som.", "Takamine", "Bom", 3000, "carregavel", "disponivel"],
      ["sofa", "Sofá 3 lugares cinza", "Móveis", "Sofá de linho cinza claro, 2,10 m de largura. Almofadas firmes, sem manchas. Precisa de carreto.", "Tok&Stok", "Bom", 1800, "grande", "reservado"],
      ["cafeteira", "Cafeteira Nespresso Essenza Mini", "Cozinha", "Funcionando perfeitamente, descalcificada há um mês. Vai com 10 cápsulas de presente.", "Nespresso", "Bom", 280, "carregavel", "disponivel"],
      ["luminaria", "Luminária de piso de latão", "Decoração", "Luminária de piso com cúpula de linho, 1,60 m de altura. Lâmpada inclusa.", "", "Com marcas de uso", 350, "carregavel", "disponivel"],
      ["monitor", "Monitor LG 27\" 4K", "Eletrônicos", "Monitor 27UL500, ótimo pra trabalho e foto. Vai com cabo HDMI e caixa original.", "LG", "Novo", 1400, "carregavel", "vendido"],
      ["livros", "Lote de livros de design (8 un.)", "Livros", "Inclui Grid Systems, Don't Make Me Think e mais 6. Alguns com anotações a lápis.", "", "Com marcas de uso", 320, "carregavel", "disponivel"],
      ["mesa", "Mesa de jantar de madeira maciça", "Móveis", "Mesa para 6 lugares, 1,80 x 0,90 m, em freijó. Desmonta os pés.", "", "Bom", 2200, "grande", "disponivel"],
      ["bike", "Bicicleta urbana aro 700", "Esporte e lazer", "Bike de 7 marchas, revisada em novembro. Acompanha cadeado e farol.", "Caloi", "Bom", 1100, "carregavel", "disponivel"]
    ].map(function (r, i) {
      return { id: r[0], criado_em: hoje(i), titulo: r[1], categoria: r[2], descricao: r[3], marca: r[4], estado: r[5],
        preco: r[6], tamanho: r[7], status: r[8], fotos: [], preco_pago: "", quando_comprou: "", preco_sugerido: "" };
    });
    return {
      itens: itens,
      pedidos: [
        { id: "p1", criado_em: hoje(1), item_id: "sofa", item_titulo: "Sofá 3 lugares cinza", tipo: "compra", nome: "Marina Souza", whatsapp: "5511987654321", email: "", valor: 1800, status: "ativo" },
        { id: "p2", criado_em: hoje(0.5), item_id: "sofa", item_titulo: "Sofá 3 lugares cinza", tipo: "espera", nome: "Pedro Lima", whatsapp: "5511912345678", email: "", valor: null, status: "na_fila" },
        { id: "p3", criado_em: hoje(0.2), item_id: "violao", item_titulo: "Violão Takamine GD11M", tipo: "lance", nome: "Rafa Costa", whatsapp: "5511955554444", email: "rafa@exemplo.com", valor: 2500, status: "pendente" }
      ],
      config: { desconto_percent: 0, data_mudanca: "2027-03-01" }
    };
  }
  function db() {
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s) return s; } catch (e) {}
    var n = semente(); salvar(n); return n;
  }
  function salvar(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* fotos grandes demais pro localStorage */ } }
  function precoAtual(i, d) { return Math.round(i.preco * (1 - (d.config.desconto_percent || 0) / 100)); }
  function fmt(i, d) {
    var o = JSON.parse(JSON.stringify(i));
    o.preco_atual = precoAtual(i, d);
    o.fila = d.pedidos.filter(function (p) { return p.item_id === i.id && p.status === "na_fila"; }).length;
    return o;
  }
  function erro(msg) { return { ok: false, erro: msg }; }
  function atraso(v, ms) { return new Promise(function (r) { setTimeout(function () { r(v); }, ms || 350); }); }
  function item(d, id) { return d.itens.filter(function (i) { return i.id === id; })[0]; }
  function pessoa(b) {
    if (String(b.nome || "").trim().length < 2) return "Coloque seu nome.";
    if (!window.DU.normalizarFone(b.whatsapp)) return "Confira o número de WhatsApp. Se for de fora do Brasil, comece com + e o código do país.";
    return null;
  }
  function contato(b) {
    if (String(b.nome || "").trim().length < 2) return "Coloque o nome da pessoa.";
    if (String(b.whatsapp || "").trim() && !window.DU.normalizarFone(b.whatsapp)) return "Confira o número de WhatsApp. Se for de fora do Brasil, comece com + e o código do país.";
    return null;
  }
  function concluir(d, it) {
    d.pedidos.forEach(function (p) {
      if (p.item_id !== it.id) return;
      if (p.status === "ativo") p.status = "concluido";
      else if (p.status === "na_fila" || p.status === "pendente") p.status = "encerrado";
    });
    it.status = "vendido";
  }
  function pedido(d, it, tipo, b, valor, status) {
    var p = { id: "p" + Date.now() + "-" + d.pedidos.length, criado_em: new Date().toISOString(), item_id: it.id, item_titulo: it.titulo, tipo: tipo,
      nome: String(b.nome).trim(), whatsapp: window.DU.normalizarFone(b.whatsapp) || "", email: b.email || "", valor: valor, status: status };
    d.pedidos.push(p); return p;
  }

  var demo = {
    itens: function () {
      var d = db();
      return atraso({ ok: true, itens: d.itens.filter(function (i) { return i.status !== "oculto"; }).map(function (i) { return fmt(i, d); }), config: d.config });
    },
    comprar: function (b) {
      var d = db(), it = item(d, b.item_id), e = pessoa(b);
      if (e) return atraso(erro(e));
      if (it.status !== "disponivel") return atraso(erro("Esse item acabou de ser reservado por outra pessoa. Você pode entrar na lista de espera."));
      pedido(d, it, "compra", b, precoAtual(it, d), "ativo"); it.status = "reservado"; salvar(d);
      return atraso({ ok: true });
    },
    lance: function (b) {
      var d = db(), it = item(d, b.item_id), e = pessoa(b), atual = precoAtual(it, d), v = Math.round(Number(b.valor) || 0);
      if (e) return atraso(erro(e));
      if (it.status !== "disponivel") return atraso(erro("Esse item está reservado agora. Você pode entrar na lista de espera."));
      if (v < Math.ceil(atual * 0.6)) return atraso(erro("Essa oferta está abaixo do que consigo aceitar para esse item. Tente um valor mais perto do preço."));
      pedido(d, it, "lance", b, v, "pendente"); salvar(d);
      return atraso({ ok: true });
    },
    espera: function (b) {
      var d = db(), it = item(d, b.item_id), e = pessoa(b);
      if (e) return atraso(erro(e));
      var fila = d.pedidos.filter(function (p) { return p.item_id === it.id && p.status === "na_fila"; });
      if (fila.some(function (p) { return p.whatsapp === window.DU.normalizarFone(b.whatsapp); })) return atraso(erro("Você já está na lista de espera desse item."));
      pedido(d, it, "espera", b, null, "na_fila"); salvar(d);
      return atraso({ ok: true, posicao: fila.length + 1 });
    },
    login: function (b) { return atraso(b.senha ? { ok: true } : erro("Senha incorreta.")); },
    admin_dados: function () {
      var d = db();
      return atraso({ ok: true, itens: d.itens.map(function (i) { return fmt(i, d); }), pedidos: d.pedidos, config: d.config, categorias: CATEGORIAS });
    },
    criar_item: function (b) {
      var d = db(), it = b.item;
      if (!String(it.titulo || "").trim()) return atraso(erro("Falta o título."));
      if (!(Number(it.preco) > 0)) return atraso(erro("Falta o preço."));
      d.itens.unshift({ id: "i" + Date.now(), criado_em: new Date().toISOString(), titulo: it.titulo, categoria: it.categoria || "Outros",
        descricao: it.descricao || "", marca: it.marca || "", estado: it.estado || "", preco: Math.round(Number(it.preco)),
        tamanho: it.tamanho || "carregavel", status: "disponivel", fotos: (b.fotos || []).slice(0, 1),
        preco_pago: it.preco_pago || "", quando_comprou: it.quando_comprou || "", preco_sugerido: it.preco_sugerido || "" });
      salvar(d);
      return atraso({ ok: true });
    },
    salvar_item: function (b) {
      var d = db(), it = item(d, b.id), antes = it.status;
      Object.keys(b.mudancas || {}).forEach(function (k) { it[k] = k === "preco" ? Math.round(Number(b.mudancas[k]) || 0) : b.mudancas[k]; });
      if (b.fotos) {
        if (!b.fotos.length) return atraso(erro("Deixe pelo menos uma foto."));
        it.fotos = b.fotos.slice(0, 8).map(function (x) { return x.id || x.data; });
      }
      var troca = it.status !== antes && {
        disponivel: { ativo: "cancelado", concluido: "cancelado" },
        reservado: { concluido: "ativo" },
        vendido: { ativo: "concluido", na_fila: "encerrado", pendente: "encerrado" }
      }[it.status];
      if (troca) d.pedidos.forEach(function (p) { if (p.item_id === it.id && troca[p.status]) p.status = troca[p.status]; });
      salvar(d); return atraso({ ok: true });
    },
    excluir_item: function (b) {
      var d = db();
      d.pedidos.forEach(function (p) { if (p.item_id === b.id && ["pendente", "ativo", "na_fila"].indexOf(p.status) >= 0) p.status = "encerrado"; });
      d.itens = d.itens.filter(function (i) { return i.id !== b.id; });
      salvar(d); return atraso({ ok: true });
    },
    aceitar_lance: function (b) {
      var d = db(), p = d.pedidos.filter(function (x) { return x.id === b.pedido_id; })[0], it = item(d, p.item_id);
      if (it.status !== "disponivel") return atraso(erro("O item já está reservado ou vendido. Cancele a reserva atual primeiro."));
      p.status = "ativo"; it.status = "reservado"; salvar(d); return atraso({ ok: true });
    },
    recusar_lance: function (b) {
      var d = db(); d.pedidos.forEach(function (x) { if (x.id === b.pedido_id) x.status = "recusado"; });
      salvar(d); return atraso({ ok: true });
    },
    concluir_venda: function (b) {
      var d = db();
      (b.item_ids || [b.item_id]).forEach(function (id) { concluir(d, item(d, id)); });
      salvar(d); return atraso({ ok: true });
    },
    registrar_fora: function (b) {
      var d = db(), e = contato(b);
      if (e) return atraso(erro(e));
      if (!(b.itens || []).length) return atraso(erro("Escolha pelo menos um item."));
      var preso = b.itens.filter(function (x) {
        return d.pedidos.some(function (p) { return p.item_id === x.id && (p.status === "ativo" || (p.status === "concluido" && item(d, x.id).status === "vendido")); });
      })[0];
      if (preso) return atraso(erro('"' + item(d, preso.id).titulo + '" já está com outra pessoa. Cancele a reserva atual primeiro.'));
      b.itens.forEach(function (x) {
        var it = item(d, x.id);
        pedido(d, it, "fora", b, x.valor === "" || x.valor == null ? precoAtual(it, d) : x.valor, "ativo");
        it.status = "reservado";
        if (b.status === "vendido") concluir(d, it);
      });
      salvar(d); return atraso({ ok: true });
    },
    editar_contato: function (b) {
      var d = db(), e = contato(b);
      if (e) return atraso(erro(e));
      d.pedidos.forEach(function (p) {
        if (b.pedido_ids.indexOf(p.id) >= 0) { p.nome = b.nome.trim(); p.whatsapp = window.DU.normalizarFone(b.whatsapp) || ""; }
      });
      salvar(d); return atraso({ ok: true });
    },
    cancelar_reserva: function (b) {
      var d = db(), it = item(d, b.item_id);
      d.pedidos.forEach(function (p) { if (p.item_id === it.id && p.status === "ativo") p.status = "cancelado"; });
      var fila = d.pedidos.filter(function (p) { return p.item_id === it.id && p.status === "na_fila"; })
        .sort(function (a, c) { return a.criado_em.localeCompare(c.criado_em); });
      if (fila.length) { fila[0].status = "ativo"; fila[0].valor = precoAtual(it, d); salvar(d); return atraso({ ok: true, proximo: { nome: fila[0].nome, whatsapp: fila[0].whatsapp } }); }
      it.status = "disponivel"; salvar(d); return atraso({ ok: true, proximo: null });
    },
    salvar_config: function (b) {
      var d = db();
      if (b.config.desconto_percent !== undefined) d.config.desconto_percent = Math.max(0, Math.min(90, Number(b.config.desconto_percent) || 0));
      salvar(d); return atraso({ ok: true, config: d.config });
    }
  };

  window.DesapegoAPI = {
    demo: DEMO,
    categorias: CATEGORIAS,
    itens: function () { return DEMO ? demo.itens() : get(); },
    acao: function (acao, dados) {
      var corpo = Object.assign({ acao: acao }, dados || {});
      if (DEMO) return demo[acao] ? demo[acao](corpo) : Promise.resolve(erro("Ação desconhecida."));
      return post(corpo).catch(function () { return erro("Não consegui conectar. Confira sua internet e tente de novo."); });
    },
    resetDemo: function () { localStorage.removeItem(KEY); }
  };

  /* ---------- Utilidades compartilhadas ---------- */
  window.DU = {
    reais: function (v) { return "R$ " + Math.round(Number(v) || 0).toLocaleString("pt-BR"); },
    esc: function (s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    },
    // Telefones são guardados só com dígitos e com código do país (ex.: 5511987654321).
    // Sem "+", o número é tratado como brasileiro; com "+", vale qualquer país.
    normalizarFone: function (bruto) {
      bruto = String(bruto || "").trim();
      var d = bruto.replace(/\D/g, "");
      if (bruto.charAt(0) === "+") {
        if (d.indexOf("55") === 0) return d.length === 12 || d.length === 13 ? d : null;
        return d.length >= 8 && d.length <= 15 ? d : null;
      }
      if (d.length === 10 || d.length === 11) return "55" + d;
      if ((d.length === 12 || d.length === 13) && d.indexOf("55") === 0) return d;
      return null;
    },
    fone: function (d) {
      d = String(d || "").replace(/\D/g, "");
      if (d.indexOf("55") === 0 && (d.length === 12 || d.length === 13)) {
        d = d.slice(2);
        return d.length === 11
          ? "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7)
          : "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6);
      }
      return "+" + d;
    },
    wa: function (d, texto) {
      d = String(d || "").replace(/\D/g, "");
      return "https://wa.me/" + d + (texto ? "?text=" + encodeURIComponent(texto) : "");
    },
    mascaraFone: function (input) {
      input.addEventListener("input", function () {
        var v = input.value;
        if (v.trim().charAt(0) === "+") {
          // Número de fora: mantém "+", dígitos e os espaços que a pessoa digitar (até 15 dígitos).
          var n = 0, limpo = v.trim().slice(1).replace(/[^\d ]/g, "").replace(/ {2,}/g, " ").split("").filter(function (c) {
            if (c === " ") return true;
            n++; return n <= 15;
          }).join("");
          input.value = "+" + limpo.replace(/^ /, "");
          return;
        }
        var d = v.replace(/\D/g, "").slice(0, 11);
        var f = d;
        if (d.length > 2) f = "(" + d.slice(0, 2) + ") " + d.slice(2);
        if (d.length > 7) f = "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7);
        input.value = f;
      });
    }
  };

})();
