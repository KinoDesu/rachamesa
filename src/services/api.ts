import { environment } from "@/config/environment";
import ErrorEnum from "@/constants/errorEnum";
import { ApiException } from "@/exceptions/ApiException";
import { ErrorLevel, ErrorResponse } from "@/models/ErrorResponse";
import { Table } from "@/models/Table";
import axios, { InternalAxiosRequestConfig } from "axios";
import { TableKeyStore } from "./tableKeyStore";

export const DEFAULT_TIMEOUT_MS = 8000;

export const api = axios.create({
    baseURL: environment.apiBaseUrl,
    timeout: DEFAULT_TIMEOUT_MS,
});

const TABLE_KEY_HEADER = "X-Table-Key";

type RetriableConfig = InternalAxiosRequestConfig & {
    keyRenewed?: boolean;
    rateLimitRetried?: boolean;
};

api.interceptors.request.use((config) => {
    const key = TableKeyStore.active()?.key;

    if (key) {
        config.headers.set(TABLE_KEY_HEADER, key);
    }

    return config;
});

/**
 * Toda falha de requisição chega aos chamadores como um ApiException,
 * com uma mensagem já pronta para o usuário. Quem captura o erro decide
 * se e como mostrá-lo (ver `handleError` em `@/utils/handleError`).
 *
 * Se a chave da mesa for recusada, pede uma nova pelo código e repete a
 * requisição uma vez. Se a mesa não existir mais, o erro vira um 404.
 */
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const config: RetriableConfig | undefined = error?.config;
        const code = TableKeyStore.active()?.code;

        if (error?.response?.status === 401 && config && !config.keyRenewed && code) {
            config.keyRenewed = true;

            try {
                await requestTableKey(code);
            } catch (renewError) {
                throw toApiException(renewError);
            }

            return api(config);
        }

        // 429 do limitador da API: leituras esperam o Retry-After e tentam de
        // novo uma vez. Escritas nunca são repetidas (podem duplicar dados).
        if (
            error?.response?.status === 429 &&
            config &&
            !config.rateLimitRetried &&
            config.method?.toLowerCase() === "get"
        ) {
            config.rateLimitRetried = true;

            const retryAfter = Number(error.response.headers?.["retry-after"]);
            const waitMs = Math.min(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 1, 10) * 1000;

            await new Promise((resolve) => setTimeout(resolve, waitMs));

            return api(config);
        }

        throw toApiException(error);
    }
);

// Chamadas simultâneas para a mesma mesa aguardam o mesmo pedido de chave.
const pendingKeys = new Map<string, Promise<void>>();

function requestTableKey(tableCode: string): Promise<void> {
    let pending = pendingKeys.get(tableCode);

    if (!pending) {
        pending = api
            .post<Table>(`/table/code/${tableCode}/key`)
            .then(async ({ data }) => {
                if (data.tableKey) {
                    await TableKeyStore.save(tableCode, data.tableKey);
                }
            })
            .finally(() => pendingKeys.delete(tableCode));

        pendingKeys.set(tableCode, pending);
    }

    return pending;
}

/**
 * Chame antes de acessar os dados de uma mesa: usa a chave deste aparelho
 * ou pede uma, caso seja o primeiro acesso.
 */
export async function openTable(tableCode: string): Promise<void> {
    if (!(await TableKeyStore.activate(tableCode))) {
        await requestTableKey(tableCode);
    }
}

export function toApiException(error: unknown): ApiException {
    if (error instanceof ApiException) {
        return error;
    }

    if (!axios.isAxiosError<ErrorResponse>(error)) {
        return new ApiException({
            kind: "unknown",
            message: "Ocorreu um erro inesperado.",
            originalError: error,
        });
    }

    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
        return new ApiException({
            kind: "timeout",
            message: "O servidor demorou para responder. Tente novamente.",
            originalError: error,
        });
    }

    const response = error.response;

    if (!response) {
        if (!environment.apiBaseUrl) {
            // Build gerado sem EXPO_PUBLIC_API_BASE_URL: nenhuma chamada chega à API.
            return new ApiException({
                kind: "network",
                message:
                    "Este app foi gerado sem o endereço da API (API_BASE_URL). Gere uma nova versão com a variável configurada.",
                originalError: error,
            });
        }

        return new ApiException({
            kind: "network",
            message: "Sem conexão com o servidor. Verifique sua internet.",
            originalError: error,
        });
    }

    const status = response.status;
    const apiError = response.data?.errors?.[0];

    return new ApiException({
        kind: "http",
        status,
        errors: response.data?.errors ?? [],
        level: toErrorLevel(apiError?.level, status),
        message:
            apiError?.description?.trim() ||
            apiError?.message?.trim() ||
            messageForStatus(status),
        originalError: error,
    });
}

function toErrorLevel(level: string | undefined, status: number): ErrorLevel {
    if (level && level in ErrorEnum) {
        return level as ErrorLevel;
    }

    return status >= 500 ? "ERROR" : "WARNING";
}

function messageForStatus(status: number): string {
    switch (status) {
        case 400:
        case 422:
            return "Os dados enviados são inválidos.";
        case 401:
            return "Sua sessão não é válida. Entre na mesa novamente.";
        case 403:
            return "Você não tem permissão para fazer isso.";
        case 404:
            return "Não encontramos o que você procurou.";
        case 408:
            return "O servidor demorou para responder. Tente novamente.";
        case 409:
            return "Essa ação conflita com outra alteração. Tente novamente.";
        case 429:
            return "Muitas tentativas seguidas. Aguarde um instante.";
        default:
            return status >= 500
                ? "O servidor está com problemas. Tente novamente em instantes."
                : `Não foi possível concluir a operação (erro ${status}).`;
    }
}
