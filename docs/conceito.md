# Conceito — Racha Mesa

> Documento vivo. Registra a ideia, as decisões e o estado do projeto.
> Última atualização: 2026-12-16, com base na branch `development` no commit `e8db978` (merge do PR #2) mais a branch `feature/claude-updates` (tratamento de erros).

**Legenda de confiança**
- ✅ **Confirmado** — existe no código ou no repositório.
- 🟡 **Inferido** — deduzido do código, precisa ser validado pelo autor.
- ❓ **Em aberto** — decisão ainda não tomada.

---

## 1. Visão geral

**Racha Mesa** (repositório `rachamesa`) é um aplicativo mobile, com versão web, para dividir a conta de bares e restaurantes de forma colaborativa. ✅

A unidade central é a **mesa**: uma pessoa cria a mesa, convida os amigos por QR code ou código, cada um lança os pedidos e o app calcula quanto cada um deve, com taxa de serviço. ✅

## 2. Problema que resolve 🟡

Em encontros com várias pessoas, cada um consome coisas diferentes e há itens compartilhados. Alguém acaba fazendo a conta na calculadora. O app deixa todos lançarem seus próprios pedidos na mesma mesa e calcula o total de cada um, de um grupo de pessoas e do que for rachado.

## 3. Fluxos do usuário ✅

### 3.1 Criar uma mesa
1. Na Home, toca em **Criar uma mesa**.
2. Informa o próprio nome, o nome da mesa (até 15 caracteres) e a quantidade de pessoas (2 a 20).
3. O app cria a mesa no backend, registra o criador como cliente e salva a sessão no aparelho.
4. Segue para **Registrar clientes**, onde os demais nomes podem ser cadastrados de antemão.
5. Cai na tela da mesa.

### 3.2 Entrar em uma mesa
1. Na Home, toca em **Entrar em uma mesa**.
2. Lê o **QR code** ou digita o **código da sala** (5 caracteres).
3. Em **Se apresente**, escolhe entre os clientes já cadastrados na mesa.
4. Cai na tela da mesa.
5. Se já havia uma sessão salva, o app pergunta "Voltar para a mesa?" ou "Entrar em outra mesa".

### 3.3 Dentro da mesa
- Lista de pedidos, que podem ser expandidos; cada um mostra os clientes que dividem o item.
- **Filtro** para ver só os pedidos em que a pessoa participa.
- **Fazer pedido** (item, valor, quantidade e clientes que dividem) e **editar** ou **excluir** pedido.
- **Convidar**: QR code e código da sala, com botão de copiar.
- **Conta**: ver abaixo.
- **Menu**: alterar o próprio nome, editar a mesa (nome e quantidade de clientes), limpar todos os pedidos (exige digitar "excluir") e sair da mesa.

### 3.4 Conta (cálculo) ✅/🟡
Tela `billing`:
- **Subtotal** = soma de `quantidade × valor unitário` de todos os pedidos. ✅
- **Serviço (%)** de 0 a 100, aplicado sobre o subtotal para chegar ao **Total**. ✅
- **Minha conta** = soma do que o backend atribuiu ao cliente (`amount` em cada pedido) × (1 + serviço). ✅
- É possível **selecionar vários clientes**; o app mostra o valor de cada um, o **Total** do grupo e o **Por pessoa** (total do grupo ÷ número de selecionados). ✅
- 🟡 Como o `amount` de cada cliente é calculado dentro de um pedido (provavelmente divisão igual entre os clientes marcados) é decidido no backend, que não está neste repositório.

## 4. Arquitetura

### 4.1 Visão de alto nível ✅

```
App (Expo / React Native / Web)  ──HTTP (axios)──▶  API "bill-calculator" (backend, repositório separado)
        │
        └── AsyncStorage: sessão da mesa (tableId, tableCode, clientId)
```

- O estado das mesas, clientes e pedidos vive no **backend**; o app consome uma API REST. ✅
- O backend **não está neste repositório**; o que se sabe dele vem dos serviços do app. ❓ (qual tecnologia e onde está o código)

### 4.2 Endpoints consumidos ✅

| Método | Rota | Uso |
|---|---|---|
| POST | `/table` | Criar mesa (também usado para editar) |
| GET | `/table/code/{code}` | Buscar mesa pelo código |
| GET | `/table/{id}/qrCode` | QR code (base64) e código da mesa |
| GET / POST | `/table/{id}/clients` | Listar e registrar clientes |
| GET | `/client/{id}` | Dados de um cliente |
| GET / POST / DELETE | `/table/{id}/orders` | Listar, registrar e apagar todos os pedidos |
| GET / DELETE | `/order/{id}` | Buscar e excluir um pedido |

Erros da API chegam como `{ errors: [{ code, message, level, description }] }`. O interceptor (`services/api.ts`) converte toda falha em `ApiException` (tipos `network`, `timeout`, `http`, `unknown`) com mensagem pronta para o usuário, e cada tela chama `handleError(error, "contexto")` (`utils/handleError.ts`) para mostrar o toast. Timeout das requisições: 8 s.

### 4.3 Estrutura do código ✅

```
src/
├── app/                      # Rotas (Expo Router)
│   ├── index.tsx             # Home
│   └── table/
│       ├── create.tsx        # Criar mesa
│       ├── join.tsx          # Entrar (QR/código) + retomar sessão
│       └── [tableCode]/
│           ├── index.tsx     # Sala da mesa (pedidos)
│           ├── invite.tsx    # QR code e código
│           ├── billing.tsx   # Conta
│           ├── clients/      # create.tsx, join.tsx
│           └── order/        # create.tsx, edit.tsx
├── components/               # Background, ThemedButton, SquareButton, CustomMenu,
│                             # OrderForm, OrderItemBox, ClientSelect, QRCodeScanner,
│                             # CustomNumberInput, CustomToast
├── contexts/                 # SessionContext, TableContext, StyleContext
├── services/                 # api, tableService, clientService, orderService, tableSessionService
├── models/                   # Tipos: Table, Client, Order, OrderClient, QrCode, ...
├── constants/                # theme.ts, errorEnum.ts
├── config/environment.ts     # Variáveis EXPO_PUBLIC_*
├── exceptions/ApiException.ts
├── utils/handleError.ts      # Toast de erro com contexto
├── hooks/                    # useTheme, useColorScheme
└── styles/baseStyle.ts       # Estilos compartilhados (BaseStyle.theme / BaseStyle.style)
```

## 5. Stack técnica ✅

| Camada | Tecnologia |
|---|---|
| Framework | Expo SDK 57 + React 19.2.3 + React Native 0.86.3 |
| Navegação | Expo Router (rotas por arquivo, `typedRoutes`) |
| Linguagem | TypeScript 6 |
| HTTP | axios |
| Persistência local | `@react-native-async-storage/async-storage` |
| UI | `react-native-svg` (fundos), `@expo/vector-icons` (MaterialIcons), `react-native-toast-message`, `react-native-keyboard-controller` |
| Câmera / QR | `expo-camera` |
| Área de transferência | `expo-clipboard` |
| Build | EAS Build (perfis `development`, `preview`, `production`) |
| Otimização | React Compiler ativado |

Identificadores: `com.kinodesu.rachamesa` (iOS e Android), scheme `rachamesa`.

> **Atenção (AGENTS.md):** o Expo mudou. Antes de escrever código, consulte a documentação da versão exata: https://docs.expo.dev/versions/v57.0.0/

### Configuração por ambiente ✅
- Variáveis em `.cd/<ambiente>/values-<ambiente>.yaml` (hoje só `dev`): `API_BASE_URL` e `APP_DEEP_LINK`.
- Viram `EXPO_PUBLIC_API_BASE_URL` e `EXPO_PUBLIC_APP_DEEP_LINK` num `.env` gerado pelo CI ou pelo script de build.
- `redirectUrl` enviado ao criar a mesa usa o deep link, para o QR code abrir o app.

## 6. Build, deploy e CI ✅

- **Deploy de desenvolvimento** (`.github/workflows/deploy-development.yml`): dispara em Pull Request para `development`. Valida com `expo export --platform web`, conecta via **Tailscale** a um **Raspberry Pi**, envia o código por SSH, roda `npm ci`, gera o `.env` e reinicia o serviço `rachamesa-frontend` (Metro) com systemd.
- **APK**: `npm run build:apk -- dev` lê o YAML, grava as variáveis no `env` do perfil `preview` em `eas.json` (e em um `.env`), roda `eas build --platform android --profile preview` e restaura os arquivos. O motivo: o log do EAS mostrou "No environment variables ... found for the preview environment" e nenhuma linha de carga do `.env`, então só o `.env` local não era garantia de chegar ao build.
- **Build automático do APK** (`.github/workflows/build-apk.yml`): push em `development` ou execução manual; usa o secret `EXPO_TOKEN` e, por padrão, `--no-wait` (o build segue no EAS).
- **Versão web** (`npm run build:web -- dev-web`, ou o workflow manual *Web* com destino `artifact`): gera `dist/` (site estático) e o pacote `web-dev-web.tar.gz` com as variáveis de `.cd/dev-web/values-dev-web.yaml` já gravadas no código. O pacote é levado ao Raspberry com `scp` e descompactado numa pasta servida por um servidor web.
  - **Rotas:** o site tem arquivos como `table/[tableCode].html`. Um servidor de arquivos simples não sabe que `/table/ABC12` deve abrir esse arquivo; é preciso uma regra de reescrita. Exemplo para nginx (não testado):
    ```nginx
    root /var/www/rachamesa;
    location / { try_files $uri $uri.html $uri/ @app; }
    location @app {
        rewrite ^/table/[^/]+/(.+)$ /table/[tableCode]/$1.html break;
        rewrite ^/table/[^/]+$      /table/[tableCode].html     break;
        rewrite ^                   /index.html                 break;
    }
    ```
  - **CORS:** se o site e a API ficam em portas diferentes (ex.: 8082 e 8080), o navegador trata como origens diferentes e o backend precisa liberar CORS para o endereço do site. A alternativa é servir os dois pela mesma origem no nginx (`location /bill-calculator/ { proxy_pass http://127.0.0.1:8080; }`) e usar essa URL como `API_BASE_URL`.
  - **Abrir ao público** exige ainda: API em HTTPS (uma página HTTPS não chama HTTP), HTTPS no site (a câmera do leitor de QR só funciona assim no navegador) e QR codes com link web em vez de `exp://`.
- **Site na Vercel** (`https://bill-calculator-sigma.vercel.app`): publicado pelo workflow manual `deploy-web.yml` (destino `vercel`) (Vercel CLI, a partir de `dist/`, com `web/vercel.json` para as rotas; somente manual, `dev` ou `prod`, valores em `.cd/<ambiente>-web/`; o Git da Vercel deve ficar desconectado para não gerar deploy a cada commit). **Problema confirmado:** o console do navegador mostrou *Mixed Content*: a página HTTPS chamou `http://kino.tail3f613f.ts.net:8080/...` e foi bloqueada. Quem chama a API é o navegador de quem usa o site (a Vercel só serve arquivos), então a solução é dar à API uma URL HTTPS (Tailscale Funnel para acesso público, Tailscale Serve para acesso só dentro da tailnet, ou Cloudflare Tunnel) e liberar CORS no backend para o endereço do site. Atenção: a API não tem autenticação; expô-la na internet deixa as mesas abertas a qualquer pessoa. Repassar as chamadas pela Vercel (rewrites) não funciona, pois os servidores dela não estão na tailnet.
- O Android permite tráfego HTTP sem TLS (`usesCleartextTraffic`), pois a API de desenvolvimento usa HTTP.

## 7. Identidade visual ✅

- Dois temas: **dark** (fundo `#000000`, formas `#18122B`, título `#635985`, botões `#443C68`) e **light** (fundo `#ffffff`, formas `#2C5EAD`, título `#1591DC`, botões `#4BB8FA`). O tema segue o sistema.
- Cores próprias para toasts (success, info, warning, error, fatal).
- Fundos SVG em tela cheia: variações `home`, `createTable` e `joinTable`.
- Botões largos de cantos arredondados, botões quadrados com ícones (`SquareButton`) na barra da mesa.
- Interface em português do Brasil, valores em BRL.

## 8. Estado atual ✅

**Pronto**
- Criar mesa, entrar por QR/código, cadastro de clientes, retomada de sessão.
- Pedidos: criar, editar, excluir, limpar todos, filtrar os meus.
- Convite por QR code e código copiável.
- Conta com serviço (%), minha conta e divisão por grupo.
- Temas light/dark, toasts, tratamento de teclado.
- CI de desenvolvimento e script de build de APK.

**Dívidas técnicas e observações**
- Todo novo `catch` deve chamar `handleError(error, "contexto")`; evite `catch` vazio.
- Falta um `ErrorBoundary` de rota para erros de renderização (não verificado na documentação do Expo v57).
- `ClientService.updateClient` e `TableService.updateTable` chamam os mesmos endpoints de criação (`POST`); confirmar que o backend trata como atualização quando há id.
- API de desenvolvimento em HTTP e `usesCleartextTraffic` ativo — ok para dev, revisar antes de produção.
- O workflow de deploy roda em Pull Request (antes do merge), então um PR já publica no ambiente de desenvolvimento.
- Script `reset-project` em `package.json` aponta para `scripts/reset-project.js`, que não existe.
- `LICENSE` ainda é o do template do Expo (MIT, 650 Industries) — revisar.
- O `README.md` na branch ainda é o do template do Expo (a versão nova está em `README.md` deste pacote de documentos).
- Sem testes automatizados.
- `version` continua `1.0.0` em `package.json` e `app.json`, apesar de o app ter evoluído muito.

## 9. Perguntas em aberto ❓

1. **Backend:** qual tecnologia, onde está o código e como é hospedado em produção?
2. **Regra de divisão por pedido:** igual entre os clientes marcados? Existe divisão desigual?
3. **Autenticação:** hoje a pessoa só escolhe um nome na mesa. Qualquer um com o código pode se passar por outro cliente — isso é aceitável?
4. **Tempo real:** a mesa atualiza sozinha para todos ou só ao reabrir a tela?
5. **Ciclo de vida da mesa:** ela expira? Dá para fechar a conta ou apagar a mesa?
6. **Pagamento:** o app só calcula ou vai gerar cobrança (ex.: Pix)?
7. **Publicação:** distribuição nas lojas (iOS/Android) ou só APK interno? Versão web em produção?
8. **Taxa de serviço:** valor único para a mesa toda ou cada pessoa escolhe o seu?

## 10. Roadmap sugerido 🟡

1. **Estabilizar:** tratar erros hoje silenciados, remover textos provisórios, subir testes básicos.
2. **Documentação e licença:** publicar o README novo, revisar o `LICENSE`, ajustar a versão.
3. **Conta mais completa:** couvert, gorjeta, itens com divisão desigual, resumo para compartilhar.
4. **Tempo real:** atualização automática da mesa entre aparelhos.
5. **Produção:** API com HTTPS, build de produção via EAS, publicação nas lojas.

> O roadmap é uma sugestão a partir do estado atual; ajuste conforme as respostas às perguntas em aberto.

## 11. Informações do repositório ✅

- GitHub: `KinoDesu/rachamesa` (branch de trabalho: `development`)
- Autor: Leonardo Fujimura
- Histórico: 56 commits; 2 Pull Requests mesclados (#1 `feature/create-home-page`, #2 `feature/create-screens`).
- Licença: MIT (herdada do template, a revisar).

## 12. Como manter este documento

Sempre que uma decisão for tomada, atualize a seção correspondente, mova itens de "Em aberto" para "Confirmado" e registre a mudança em `CHANGELOG.md`.
