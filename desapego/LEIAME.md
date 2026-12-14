# Desapego: guia de configuração

O site tem três partes:

| Parte | Onde fica | Pra quê |
|---|---|---|
| Site público (`index.html`) e painel (`admin.html`) | GitHub Pages, em `lorenzaquinzi.com/desapego` | Vitrine, compra, oferta, lista de espera, cadastro de itens |
| Backend (`apps-script/Codigo.gs`) | Google Apps Script, na sua conta Google | Lê e grava na planilha, guarda as fotos no Drive, manda avisos no Telegram e pede a sugestão de preço pra IA |
| Banco de dados | Planilha do Google (criada automaticamente) | Abas **Itens**, **Pedidos** e **Config**. Dá pra editar direto ali se quiser. |

Enquanto o `API_URL` do `config.js` estiver vazio, o site roda em **modo demo**, com itens de exemplo salvos só no seu navegador.

São uns 20 minutos, na ordem abaixo.

---

## 1. Criar o bot do Telegram (3 min)

1. No Telegram, abra o **@BotFather** e mande `/newbot`.
2. Escolha um nome (ex.: *Desapego Lolo*) e um usuário terminado em `bot`.
3. Ele responde com um **token**, tipo `123456:ABC-xyz…`. Guarde.
4. Abra a conversa com o seu bot novo e mande um "oi". (Isso é necessário pro passo 3.)

## 2. Criar a chave da API do Claude (5 min)

A sua assinatura do Claude (Pro/Max) **não** inclui uso por API: um site não consegue usar a sua conta do claude.ai. A API é cobrada à parte, por uso.

1. Entre em **console.anthropic.com** (pode usar o mesmo email).
2. Em **Billing**, coloque créditos. US$ 5 a US$ 10 é um bom começo.
3. Em **API Keys**, crie uma chave e copie (começa com `sk-ant-`).

**Quanto custa:** cada sugestão manda até 4 fotos e faz até 3 buscas na web.
- Com o modelo padrão (**Claude Opus 5.5**), sai por uns **US$ 0,15 a 0,25 por item** (cerca de R$ 1).
- Com o **Claude Haiku 5.5**, sai por uns **US$ 0,03 a 0,05 por item**. É mais barato, mas a análise das fotos é menos caprichada.
- Pra trocar de modelo, crie a propriedade `MODELO_IA` = `claude-haiku-5-5` (passo 3).
- Você pode acompanhar o gasto em console.anthropic.com → Usage.

Se preferir não usar IA, é só deixar sem chave e clicar em "Prefiro preencher sem a IA" no painel.

## 3. Configurar o backend no Google Apps Script (10 min)

1. Entre em **script.google.com** → **Novo projeto**. Dê o nome de *Desapego*.
2. Apague o conteúdo do `Código.gs`, cole todo o conteúdo de `apps-script/Codigo.gs` e salve (⌘S).
3. Clique na engrenagem (**Configurações do projeto**). Lá embaixo, em **Propriedades do script**, adicione:

   | Propriedade | Valor |
   |---|---|
   | `ADMIN_SENHA` | uma senha forte só sua (é a senha do painel) |
   | `TELEGRAM_TOKEN` | o token do passo 1 |
   | `ANTHROPIC_API_KEY` | a chave do passo 2 |
   | `SITE_URL` | `https://lorenzaquinzi.com/desapego` (é o link do painel nos avisos) |
   | `MODELO_IA` | *(opcional)* `claude-haiku-5-5` pra gastar menos |

4. Volte pro editor. No menu de funções lá em cima, escolha **`setup`** e clique em **Executar**.
   - O Google vai pedir autorização. Clique em *Revisar permissões* → sua conta → *Avançado* → *Acessar Desapego (não seguro)* → *Permitir*. Esse aviso aparece porque o script é seu e não foi publicado; é normal.
   - Isso cria a planilha **"Desapego — banco de dados"** e a pasta **"Desapego — fotos"** no seu Drive.
5. Escolha **`configurarTelegram`** → **Executar**. Deve chegar um "✅ Pronto!" no Telegram.
6. **Implantar** → **Nova implantação** → engrenagem → **App da Web**:
   - *Executar como:* **Eu**
   - *Quem pode acessar:* **Qualquer pessoa**
   - **Implantar** e copie a **URL do app da Web** (termina em `/exec`).

## 4. Ligar o site ao backend

Abra o `config.js` e cole a URL:

```js
API_URL: "https://script.google.com/macros/s/AKfy…/exec",
```

## 5. Publicar no GitHub Pages

O lorenzaquinzi.com sai do repositório **`portfolio26`** (com o domínio no arquivo `CNAME`). Então o desapego entra como uma pasta dentro dele e fica em `lorenzaquinzi.com/desapego`, sem mexer em DNS.

1. Copie a pasta `desapego/` inteira pra dentro do repositório do portfólio (`~/Downloads/LQ-portfolio/desapego/`).
2. Faça o commit e o push pro `main`, como você já faz com o portfólio.
3. Em 1 ou 2 minutos, o site estará em **lorenzaquinzi.com/desapego** e o painel em **lorenzaquinzi.com/desapego/admin.html**.

Faça o push **depois** de colar a `API_URL` no `config.js` (passo 4). Senão o site vai ao ar em modo demo, com os itens de exemplo.

A pasta `apps-script/` e este LEIAME podem ir junto: o `Codigo.gs` não tem senhas.

Dica: no celular, abra o painel no Safari → Compartilhar → **Adicionar à Tela de Início**. Ele vira um "app" pra cadastrar itens.

---

## Como usar no dia a dia

**Cadastrar um item:** Painel → *Novo item* → tire as fotos → preencha o que é, a marca, o estado, quanto pagou e quando → *Sugerir título, descrição e preço* → revise → *Publicar*.

**Quando chegar aviso no Telegram:**
- 🛍️ **Compra**: o item já está reservado. Chame a pessoa pelo link do WhatsApp. Se der certo, toque em *Venda concluída* (aba Pedidos). Se não der, toque em *Não deu certo*.
- 💬 **Oferta**: o item continua disponível. Na aba Pedidos, toque em *Aceitar e reservar* ou *Recusar*. As ofertas abaixo de 60% do preço são bloqueadas sozinhas, e a pessoa não fica sabendo do limite.
- ⏳ **Lista de espera**: é só um aviso. Se você tocar em *Não deu certo* numa reserva, ela passa pra primeira pessoa da fila, e você recebe o contato dela no Telegram.

**Baixar preços:** na aba *Preços*, um desconto geral (ex.: 20%) vale pra todos os itens, com o preço antigo riscado. Pra mudar um item só, use a aba *Itens*.

**Tirar um item do site sem apagar:** aba *Itens* → item → Status *Oculto*.

## Atualizar o backend depois

Se mudar o `Codigo.gs`: cole a nova versão no Apps Script → **Implantar → Gerenciar implantações** → lápis → *Versão: Nova versão* → **Implantar**. A URL continua a mesma.

## Testar no computador

```bash
python3 -m http.server 8765 --directory ~/Documents/app/desapego
```

Depois abra http://localhost:8765. Sem `API_URL`, ele roda em modo demo.
