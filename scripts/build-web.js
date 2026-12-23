const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const { loadEnvironmentVariables } = require("./lib/values");

/**
 * Gera a versão web (site estático) com as variáveis de um ambiente,
 * empacota o resultado em web-<ambiente>.tar.gz e prepara .vercel/output
 * para deploy via `vercel deploy --prebuilt`.
 *
 * Uso:   npm run build:web -- dev-web
 */

const environment = process.argv[2];

const { variables } = loadEnvironmentVariables(
    environment,
    "npm run build:web -- dev-web"
);

console.log("\n🔧 Variáveis incluídas no site:");

for (const [name, value] of Object.entries(variables)) {
    console.log(`   ${name}=${value}`);
}

const apiUrl = variables.EXPO_PUBLIC_API_BASE_URL;
const siteUrl = variables.EXPO_PUBLIC_APP_DEEP_LINK;

if (siteUrl.startsWith("https://") && apiUrl.startsWith("http://")) {
    console.warn(
        "\n⚠️  ATENÇÃO: o site será servido em HTTPS, mas API_BASE_URL é HTTP.\n" +
        "   O navegador vai bloquear as chamadas à API (Mixed Content).\n" +
        "   Use uma URL HTTPS para a API.\n"
    );
}

const distPath = path.resolve("dist");
const archivePath = path.resolve(`web-${environment}.tar.gz`);
const vercelOutputPath = path.resolve(".vercel/output");
const vercelStaticPath = path.join(vercelOutputPath, "static");

fs.rmSync(distPath, { recursive: true, force: true });
fs.rmSync(archivePath, { recursive: true, force: true });
fs.rmSync(vercelOutputPath, { recursive: true, force: true });

console.log("\n🌐 Gerando o site (expo export --platform web)...\n");

execSync("npx expo export --platform web --clear", {
    stdio: "inherit",
    env: { ...process.env, ...variables },
});

if (!fs.existsSync(path.join(distPath, "index.html"))) {
    console.error("❌ O build terminou sem gerar dist/index.html.");
    process.exit(1);
}

// Arquivos estáticos de raiz (ex.: .well-known/ dos app links) vão para o site.
const publicPath = path.resolve("public");

if (fs.existsSync(publicPath)) {
    fs.cpSync(publicPath, distPath, { recursive: true });
}

// 1. Prepara .vercel/output/static com os arquivos exportados
console.log("\n▲ Gerando .vercel/output...");
fs.mkdirSync(vercelStaticPath, { recursive: true });
fs.cpSync(distPath, vercelStaticPath, { recursive: true });

// Remove vercel.json de dentro de static (a configuração vai em .vercel/output/config.json)
const copiedVercelJson = path.join(vercelStaticPath, "vercel.json");
if (fs.existsSync(copiedVercelJson)) {
    fs.rmSync(copiedVercelJson, { force: true });
}

// 2. Gera .vercel/output/config.json (Build Output API v3)
// Ajuste `routes` caso tenha rotas dinâmicas/SPA além dos arquivos estáticos.
const vercelOutputConfig = {
    version: 3,
    routes: [
        { handle: "filesystem" },
        { src: "/(.*)", dest: "/index.html" }
    ]
};

fs.writeFileSync(
    path.join(vercelOutputPath, "config.json"),
    JSON.stringify(vercelOutputConfig, null, 2)
);

// 3. Mantém o tar.gz para o servidor tradicional
console.log("\n📦 Empacotando...");

execSync(`tar -czf "${archivePath}" -C "${distPath}" .`, { stdio: "inherit" });

const sizeMb = (fs.statSync(archivePath).size / 1024 / 1024).toFixed(1);

console.log(`\n✅ Pronto: ${archivePath} (${sizeMb} MB) e .vercel/output`);
console.log("\nPara levar ao servidor:");
console.log(`   scp web-${environment}.tar.gz <usuario>@<host>:/tmp/`);
console.log("   ssh <usuario>@<host> 'mkdir -p /var/www/rachamesa && \\");
console.log(`     tar -xzf /tmp/web-${environment}.tar.gz -C /var/www/rachamesa'`);
console.log("\nDetalhes de servidor (rotas, CORS): docs/conceito.md, seção 6.");