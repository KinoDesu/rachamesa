import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "@rachamesa/table-keys";
const MAX_STORED_KEYS = 10;

/** Chaves deste aparelho, uma por mesa (identificada pelo código). */
type StoredKeys = [code: string, key: string][];

let active: { code: string; key: string | null } | null = null;

async function read(): Promise<StoredKeys> {
    try {
        const value = await AsyncStorage.getItem(STORAGE_KEY);
        const parsed = value ? JSON.parse(value) : [];

        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export const TableKeyStore = {
    /** Mesa em uso e sua chave; é a chave enviada nas requisições. */
    active() {
        return active;
    },

    /** Passa a usar a mesa informada. Retorna false se ainda não há chave para ela. */
    async activate(tableCode: string): Promise<boolean> {
        const code = tableCode.toUpperCase();
        const key = (await read()).find(([stored]) => stored === code)?.[1] ?? null;

        active = { code: tableCode, key };

        return !!key;
    },

    async save(tableCode: string, key: string): Promise<void> {
        const code = tableCode.toUpperCase();
        const others = (await read()).filter(([stored]) => stored !== code);

        active = { code: tableCode, key };

        await AsyncStorage.setItem(
            STORAGE_KEY,
            JSON.stringify([[code, key], ...others].slice(0, MAX_STORED_KEYS))
        );
    },
};
