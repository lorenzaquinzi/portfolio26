# Desapego: guia de configuração

O site tem três partes:

| Parte | Onde fica | Pra quê |
|---|---|---|
| Site público (`index.html`) e painel (`admin.html`) | GitHub Pages, em `lorenzaquinzi.com/desapego` | Vitrine, compra, oferta, lista de espera, cadastro de itens |
| Backend (`apps-script/Codigo.gs`) | Google Apps Script, na sua conta Google | Lê e grava na planilha, guarda as fotos no Drive, e manda avisos no Telegram |
| Banco de dados | Planilha do Google (criada automaticamente) | Abas **Itens**, **Pedidos** e **Config**. Dá pra editar direto ali se quiser. |

Enquanto o `API_URL` do `config.js` estiver vazio, o site roda em **modo demo**, com itens de exemplo salvos só no seu navegador.

São uns 15 minutos, na ordem abaixo.

---

## 1. Criar o bot do Telegram (3 min)

1. No Telegram, abra o **@BotFather** e mande `/newbot`.
2. Escolha um nome (ex.: *Desapego Lolo*) e um usuário terminado em `bot`.
3. Ele responde com um **token**, tipo `123456:ABC-xyz…`. Guarde.
4. Abra a conversa com o seu bot novo e mande um "oi". (Isso é necessário pro passo 2.)

## 2. Configurar o backend no Google Apps Script (10 min)

1. Entre em **script.google.com** → **Novo projeto**. Dê o nome de *Desapego*.
2. Apague o conteúdo do `Código.gs`, cole todo o conteúdo de `apps-script/Codigo.gs` e salve (⌘S).
3. Clique na engrenagem (**Configurações do projeto**). Lá embaixo, em **Propriedades do script**, adicione:

   | Propriedade | Valor |
   |---|---|
   | `ADMIN_SENHA` | uma senha forte só sua (é a senha do painel) |
   | `TELEGRAM_TOKEN` | o token do passo 1 |
   | `SITE_URL` | `https://lorenzaquinzi.com/desapego` (é o link do painel nos avisos) |

4. Volte pro editor. No menu de funções lá em cima, escolha **`setup`** e clique em **Executar**.
   - O Google vai pedir autorização. Clique em *Revisar permissões* → sua conta → *Avançado* → *Acessar Desapego (não seguro)* → *Permitir*. Esse aviso aparece porque o script é seu e não foi publicado; é normal.
   - Isso cria a planilha **"Desapego — banco de dados"** e a pasta **"Desapego — fotos"** no seu Drive.
5. Escolha **`configurarTelegram`** → **Executar**. Deve chegar um "✅ Pronto!" no Telegram.
6. **Implantar** → **Nova implantação** → engrenagem → **App da Web**:
   - *Executar como:* **Eu**
   - *Quem pode acessar:* **Qualquer pessoa**
   - **Implantar** e copie a **URL do app da Web** (termina em `/exec`).

## 3. Ligar o site ao backend

Abra o `config.js` e cole a URL:

```js
API_URL: "https://script.google.com/macros/s/AKfy…/exec",
```

## 4. Publicar no GitHub Pages

O lorenzaquinzi.com sai do repositório **`portfolio26`** (com o domínio no arquivo `CNAME`). Então o desapego entra como uma pasta dentro dele e fica em `lorenzaquinzi.com/desapego`, sem mexer em DNS.

1. Copie a pasta `desapego/` inteira pra dentro do repositório do portfólio (`~/Downloads/LQ-portfolio/desapego/`).
2. Faça o commit e o push pro `main`, como você já faz com o portfólio.
3. Em 1 ou 2 minutos, o site estará em **lorenzaquinzi.com/desapego** e o painel em **lorenzaquinzi.com/desapego/admin.html**.

Faça o push **depois** de colar a `API_URL` no `config.js` (passo 3). Senão o site vai ao ar em modo demo, com os itens de exemplo.

A pasta `apps-script/` e este LEIAME podem ir junto: o `Codigo.gs` não tem senhas.

Dica: no celular, abra o painel no Safari → Compartilhar → **Adicionar à Tela de Início**. Ele vira um "app" pra cadastrar itens.

---

## Como usar no dia a dia

**Cadastrar um item:** Painel → *Novo item* → tire as fotos → preencha título, marca, estado, categoria, tamanho, preço, quanto pagou, quando comprou e descrição → *Publicar no site*.

**Quando chegar aviso no Telegram:**
- 🛍️ **Compra**: o item já está reservado. Chame a pessoa pelo link do WhatsApp. Se der certo, toque em *Vendido* (aba Pedidos). Se não der, toque em *Não deu certo*.
- 💬 **Oferta**: o item continua disponível. Na aba Pedidos, toque em *Aceitar e reservar* ou *Recusar*. As ofertas abaixo de 60% do preço são bloqueadas sozinhas, e a pessoa não fica sabendo do limite.
- ⏳ **Lista de espera**: é só um aviso. Se você tocar em *Não deu certo* numa reserva, ela passa pra primeira pessoa da fila, e você recebe o contato dela no Telegram.
- 🤝 **Por fora do site**: na aba Pedidos, toque em *+ Reserva ou venda por fora do site*, marque um ou mais itens, ajuste os valores e diga pra quem. As reservas ficam agrupadas por pessoa (mesmo WhatsApp), com o total e uma mensagem só.

**Baixar preços:** na aba *Preços*, um desconto geral (ex.: 20%) vale pra todos os itens, com o preço antigo riscado. Pra mudar um item só, use a aba *Itens*.

**Tirar um item do site sem apagar:** aba *Itens* → item → Status *Oculto*.

## Atualizar o backend depois

Se mudar o `Codigo.gs`: cole a nova versão no Apps Script → **Implantar → Gerenciar implantações** → lápis → *Versão: Nova versão* → **Implantar**. A URL continua a mesma.

## Testar no computador

```bash
python3 -m http.server 8765 --directory ~/Documents/app/desapego
```

Depois abra http://localhost:8765. Sem `API_URL`, ele roda em modo demo.
