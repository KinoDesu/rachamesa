// Não lança erro na importação: um build sem variáveis ainda abre o app e
// mostra a mensagem amigável de api.ts ("app gerado sem o endereço da API").
export const environment = {
  apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? "",
  appDeepLink: process.env.EXPO_PUBLIC_APP_DEEP_LINK ?? "",
};
