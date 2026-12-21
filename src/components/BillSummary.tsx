import { useBaseStyle } from "@/contexts/StyleContext";
import { ComponentRef, Ref } from "react";
import { Text, View } from "react-native";

export type SummaryViewRef = ComponentRef<typeof View>;

export type BillSummaryRow = { name: string; amount: number };

type BillSummaryProps = {
    ref?: Ref<SummaryViewRef>;
    tableName: string;
    subtotal: number;
    servicePercent: number;
    total: number;
    rows: BillSummaryRow[];
};

function money(value: number) {
    return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/**
 * Cartão com o resumo da conta. É a área capturada na imagem compartilhada,
 * por isso tem fundo próprio e não depende do restante da tela.
 */
export function BillSummary({ ref, tableName, subtotal, servicePercent, total, rows }: BillSummaryProps) {
    {
        const baseStyle = useBaseStyle();
        const date = new Date().toLocaleDateString("pt-BR");

        return (
            <View
                ref={ref}
                collapsable={false}
                style={{
                    width: "100%",
                    maxWidth: 360,
                    padding: 20,
                    borderRadius: 16,
                    gap: 8,
                    backgroundColor: baseStyle.theme.background,
                }}
            >
                <Text style={[baseStyle.style.headerTitleStyle, { fontWeight: "bold" }]}>
                    {tableName}
                </Text>
                <Text style={baseStyle.style.textStyle}>{date}</Text>

                {rows.map((row) => (
                    <View
                        key={row.name + row.amount}
                        style={{ flexDirection: "row", justifyContent: "space-between" }}
                    >
                        <Text style={baseStyle.style.textStyle}>{row.name}</Text>
                        <Text style={baseStyle.style.textStyle}>{money(row.amount)}</Text>
                    </View>
                ))}

                <View style={{ height: 1, backgroundColor: baseStyle.theme.inputBorder, marginVertical: 4 }} />

                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={baseStyle.style.textStyle}>Subtotal</Text>
                    <Text style={baseStyle.style.textStyle}>{money(subtotal)}</Text>
                </View>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={baseStyle.style.textStyle}>Serviço ({servicePercent}%)</Text>
                    <Text style={baseStyle.style.textStyle}>{money(total - subtotal)}</Text>
                </View>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={[baseStyle.style.textStyle, { fontWeight: "bold" }]}>Total</Text>
                    <Text style={[baseStyle.style.textStyle, { fontWeight: "bold" }]}>{money(total)}</Text>
                </View>
            </View>
        );
    }
}
