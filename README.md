# Racha Mesa

Aplicativo para dividir a conta com os amigos. Crie uma **mesa**, convide as pessoas por QR code, cada um lança seus pedidos e o app calcula quanto cada um deve, com taxa de serviço.

> Ideia, decisões e perguntas em aberto: [docs/conceito.md](docs/conceito.md)

## Funcionalidades

- [x] Criar mesa (nome, quantidade de pessoas) e cadastrar clientes
- [x] Entrar na mesa por QR code ou código de 5 caracteres
- [x] Retomar a última mesa ao reabrir o app
- [x] Lançar, editar e excluir pedidos, com os clientes que dividem cada item
- [x] Filtrar apenas os meus pedidos
- [x] Convidar pessoas (QR code e código copiável)
- [x] Conta com serviço (%), "minha conta" e divisão entre um grupo de clientes
- [x] Editar nome, editar mesa e limpar pedidos pelo menu
- [x] Tema claro e escuro
- [ ] Couvert, gorjeta e divisão desigual
- [x] Atualização da mesa quase em tempo real (consulta a cada 5 s e puxar para atualizar)
- [ ] Pagamento

## Tecnologias

- [Expo](https://expo.dev) SDK 57 com [Expo Router](https://docs.expo.dev/router/introduction)
- React 19 e React Native 0.86, TypeScript
- axios para a API, AsyncStorage para a sessão
- `expo-camera` (leitura de QR), `react-native-svg`, `react-native-toast-message`
- EAS Build para gerar o APK

> ⚠️ O Expo mudou. Antes de programar, leia a documentação da versão exata: https://docs.expo.dev/versions/v57.0.0/ (ver [AGENTS.md](AGENTS.md)).

## Pré-requisitos

- Node.js 24 e npm
- Backend **bill-calculator** acessível (repositório separado)
- Para gerar APK: conta Expo e [EAS CLI](https://docs.expo.dev/eas/)

## Configuração

O app lê duas variáveis de ambiente, definidas em `.cd/<ambiente>/values-<ambiente>.yaml`:

```yaml
environment:
  - name: API_BASE_URL     # URL base da API
    value: "http://<host>:8080/bill-calculator"
  - name: APP_DEEP_LINK    # deep link usado nos QR codes
    value: "exp://<host>:8081/--/"
```

Para rodar localmente, crie um `.env` na raiz com os prefixos `EXPO_PUBLIC_`:

```bash
EXPO_PUBLIC_API_BASE_URL=http://<host>:8080/bill-calculator
EXPO_PUBLIC_APP_DEEP_LINK=exp://<host>:8081/--/
```

## Como rodar

```bash
npm install
npx expo start
```

| Comando | O que faz |
|---|---|
| `npm start` | Inicia o servidor de desenvolvimento |
| `npm run android` | Abre no Android |
| `npm run ios` | Abre no iOS |
| `npm run web` | Abre na web |
| `npm run lint` | Roda o lint (`expo lint`) |
| `npm run build:apk -- dev` | Gera o APK (EAS, perfil `preview`) usando `.cd/dev/values-dev.yaml` |

## Estrutura do projeto

```
src/
├── app/          # Rotas: index, table/create, table/join, table/[tableCode]/...
├── components/   # Botões, menu, formulário de pedido, QR scanner, toasts
├── contexts/     # Sessão, mesa e estilos
├── services/     # Chamadas à API e sessão local
├── models/       # Tipos TypeScript
├── constants/    # Tema e níveis de erro
├── config/       # Variáveis de ambiente
└── styles/       # Estilos compartilhados
```

## Build do APK

`npm run build:apk -- dev` gera o APK (EAS Build, perfil `preview`) com as variáveis de `.cd/dev/values-dev.yaml`. O script grava as variáveis no `env` do perfil em `eas.json` durante o build (e restaura o arquivo depois), porque o build roda na nuvem do EAS.

No GitHub Actions, o workflow `.github/workflows/build-apk.yml` roda esse comando:

- **Manual:** Actions → *Build APK* → *Run workflow*. Dá para escolher o ambiente e marcar *wait* para esperar o resultado.
- **Requisito:** secret `EXPO_TOKEN` (expo.dev → Account settings → Access tokens → Settings → Secrets and variables → Actions no GitHub).

## Versão web

Gera o site estático com as variáveis de um ambiente e empacota em `web-<ambiente>.tar.gz`:

```bash
npm run build:web -- dev-web
```

O ambiente `dev-web` (`.cd/dev-web/values-dev-web.yaml`) é o do servidor de testes. **Ajuste `APP_DEEP_LINK` para o endereço e a porta em que o site será servido** (o valor atual é um palpite).

Sem rodar nada local: Actions → *Web* → *Run workflow* com destino `artifact`; ao final, baixe o artefato `web-<ambiente>-web`.

Para levar ao Raspberry:

```bash
scp web-dev-web.tar.gz <usuario>@<host>:/tmp/
ssh <usuario>@<host> 'mkdir -p /var/www/rachamesa && tar -xzf /tmp/web-dev-web.tar.gz -C /var/www/rachamesa'
```

Como servir (rotas e CORS) e o que falta para abrir ao público: [docs/conceito.md](docs/conceito.md) (seção 6).

## Deploy do site na Vercel

O workflow `.github/workflows/deploy-web.yml` (destino `vercel`) gera o site (`npm run build:web -- <ambiente>-web`) e publica na Vercel:

- **Manual:** Actions → *Web* → *Run workflow*, escolhendo ambiente (`dev`/`prod`) e destino `vercel`.
- **Valores:** `dev` usa `.cd/dev-web/values-dev-web.yaml`; `prod` usa `.cd/prod-web/values-prod-web.yaml` (crie esta pasta antes do primeiro deploy de prod).
- **Projetos:** cada ambiente vai para o seu projeto na Vercel. Secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` (dev) e `VERCEL_PROJECT_ID_PROD` (prod). Os IDs ficam em `.vercel/project.json` depois de `npx vercel link`.
- **Desconecte o Git no projeto da Vercel** (Settings → Git → Disconnect). Conectado, a Vercel faz um deploy a cada commit de qualquer branch, além deste workflow.
- **A API precisa ser HTTPS** (o navegador bloqueia `http://` em página HTTPS, *Mixed Content*) e liberar CORS para o endereço do site. O `build:web` avisa quando encontra essa combinação.

## Deploy de desenvolvimento

Todo Pull Request para `development` aciona o workflow `.github/workflows/deploy-development.yml`: valida o projeto web, conecta via Tailscale a um Raspberry Pi, envia o código, instala dependências, gera o `.env` e reinicia o serviço do Metro. Os segredos (Tailscale e SSH) ficam em GitHub Secrets.

## Documentação

- [docs/conceito.md](docs/conceito.md) — ideia, arquitetura, estado atual e perguntas em aberto
- [CHANGELOG.md](CHANGELOG.md) — histórico de mudanças

## Fluxo de trabalho

- Branch de desenvolvimento: `development`; novas funcionalidades em `feature/...` com Pull Request.
- A cada mudança relevante, atualize o [CHANGELOG.md](CHANGELOG.md) e, se uma decisão mudar, o [conceito.md](docs/conceito.md).

## Licença

MIT. O arquivo `LICENSE` atual é o do template do Expo e deve ser revisado com o nome do autor do projeto.
