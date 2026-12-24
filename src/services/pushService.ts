import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { api } from "./api";

// Mostra a notificação mesmo com o app aberto.
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
    }),
});

let registeredFor: string | null = null;

/**
 * Pede permissão, obtém o token do aparelho e o envia para a API, associado ao
 * cliente. É opcional: qualquer falha (sem permissão, web, emulador) é ignorada,
 * porque o app funciona normalmente sem notificações.
 */
export async function registerForPushNotifications(clientId: string): Promise<void> {
    if (Platform.OS === "web" || !clientId || registeredFor === clientId) {
        return;
    }

    try {
        if (Platform.OS === "android") {
            await Notifications.setNotificationChannelAsync("orders", {
                name: "Pedidos",
                importance: Notifications.AndroidImportance.HIGH,
                lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
            });
        }

        let { status } = await Notifications.getPermissionsAsync();

        if (status !== "granted") {
            ({ status } = await Notifications.requestPermissionsAsync());
        }

        if (status !== "granted") {
            return;
        }

        const projectId =
            Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

        if (!projectId) {
            return;
        }

        const { data: pushToken } = await Notifications.getExpoPushTokenAsync({ projectId });

        await api.put(`/client/${clientId}/push-token`, { pushToken });

        registeredFor = clientId;
    } catch (error) {
        if (__DEV__) {
            console.warn("[push] Não foi possível registrar as notificações", error);
        }
    }
}
