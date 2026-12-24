# Como gerar o APK localmente (sem EAS)

Guia do build Android feito na máquina local, usado enquanto a cota do EAS
Build está indisponível. O resultado é idêntico ao do EAS: mesmo keystore de
release, mesmas variáveis de ambiente, APK assinado instalável por cima do app.

## Por que não dá para buildar na pasta do projeto?

O projeto fica em `C:\Users\kogam\Documents\Projetos\bill-calculator`, um
caminho longo. O build de C++ (CMake/ninja) estoura o limite de 260 caracteres
do Windows em arquivos gerados dentro de `node_modules`. Por isso o build roda
numa cópia curta em `C:\dev\bill-calculator`, com `node_modules` em
`C:\node_modules` (o Node resolve subindo diretórios, então funciona).

## Pré-requisitos (já configurados nesta máquina)

- Android SDK em `%LOCALAPPDATA%\Android\Sdk`
- JDK 17+ (Java 21 funciona)
- Registro `LongPathsEnabled = 1` (já ativado; sem ele o ninja falha em
  caminhos longos)
- `ninja.exe` 1.13.1 em `Sdk\cmake\3.22.1\bin\` (a original 1.10.2 não suporta
  caminhos longos; backup em `ninja.exe.bak`)
- `node_modules` em `C:\node_modules` (movido de propósito; NÃO recriar dentro
  do projeto)

## Passo a passo

### 1. Sincronizar o código com a cópia de build

O build roda em `C:\dev\bill-calculator`, não na pasta do projeto. Depois de
qualquer mudança no código, rode (PowerShell ou Git Bash):

```bat
robocopy "C:\Users\kogam\Documents\Projetos\bill-calculator" "C:\dev\bill-calculator" /E /XD ".git" "node_modules" "android" /XF ".env" ".env.local" /NFL /NDL /NP /R:1 /W:1
```

Isso copia tudo **exceto** `.git`, `node_modules` e `android/` — a pasta
`android/` da cópia contém a configuração de assinatura e o
`google-services.json`, que não existem no projeto original (são gerados por
`expo prebuild` e edições locais). Não os sobrescreva.

Se for a primeira vez ou a pasta não existir:

```bat
robocopy "C:\Users\kogam\Documents\Projetos\bill-calculator" "C:\dev\bill-calculator" /E /XD ".git" "node_modules" "android" /NFL /NDL /NP
```

### 2. Apontar as variáveis de ambiente do app

O bundle JS embute as `EXPO_PUBLIC_*` na hora do build. Copie os valores de
`.cd/dev/values-dev.yaml` para `.env` e `.env.local` **na cópia de build**
(`C:\dev\bill-calculator`):

```
EXPO_PUBLIC_API_BASE_URL=https://calculacontaapi.onrender.com/bill-calculator
EXPO_PUBLIC_APP_DEEP_LINK=https://rachamesa-vercel.vercel.app/
```

### 3. Gerar o APK

```bat
cd /d C:\dev\bill-calculator\android
set ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk
set ANDROID_SDK_ROOT=%LOCALAPPDATA%\Android\Sdk
gradlew.bat assembleRelease
```

Ou no Git Bash:

```bash
cd /c/dev/bill-calculator/android
ANDROID_HOME="C:\\Users\\kogam\\AppData\\Local\\Android\\Sdk" \
ANDROID_SDK_ROOT="C:\\Users\\kogam\\AppData\\Local\\Android\\Sdk" \
./gradlew assembleRelease
```

- Primeira vez: ~15–30 min (baixa dependências Gradle/CMake)
- Mudanças pequenas: ~1–5 min (incremental)

### 4. Pegar o APK

```
C:\dev\bill-calculator\android\app\build\outputs\apk\release\app-release.apk
```

Copie para o celular e instale por cima — a assinatura é a mesma do EAS, então
atualiza sem perder dados.

## Cuidados

- **`android/` da cópia é sagrado**: contém `signingConfigs.release`,
  `upload-keystore.jks`, credenciais em `gradle.properties` e o plugin do
  google-services. Se rodar `expo prebuild --clean` de novo, tudo isso se perde
  e precisa ser reconfigurado.
- **Dependências novas** (`npm install`): rode na pasta do projeto original,
  depois mova o `node_modules` resultante para `C:\node_modules` (substituindo
  o atual). Se criar `node_modules` dentro de `C:\dev\bill-calculator`, os
  caminhos voltam a estourar 260 caracteres.
- **versionCode**: builds locais saem com `versionCode 1`. Serve para
  sideload/atualização por cima, mas **não** para Play Store — para loja use o
  fluxo do EAS.
- **EAS de volta**: quando a cota renovar, o fluxo oficial continua sendo
  `npm run build:apk -- dev` (lê `.cd/dev/values-dev.yaml` automaticamente).

## Configuração já aplicada (referência)

- `android/app/build.gradle`: `signingConfigs.release` usando
  `upload-keystore.jks` (keystore baixado do EAS, mesmo certificado do
  `assetlinks.json`)
- `android/gradle.properties`: `MYAPP_UPLOAD_*` com alias/senhas do keystore
- `android/build.gradle`: classpath `com.google.gms:google-services:4.4.2`
- `android/app/build.gradle`: `apply plugin: "com.google.gms.google-services"`
- `android/app/google-services.json`: Firebase do projeto `rachamesa-bf20f`
