import { TableService } from "@/services/tableService";
import { Table } from "@/models/Table";
import { handleError } from "@/utils/handleError";
import { useCallback, useEffect, useRef, useState } from "react";

const SAVE_DELAY_MS = 600;

/**
 * Percentual de serviço da mesa. A mudança aparece na hora e é gravada depois
 * de uma pausa (para não enviar uma requisição a cada toque no "+").
 */
export function useTableService(table: Table | null, setTable: (table: Table) => void) {
    const tableId = table?.tableId;
    const saved = table?.servicePercent ?? 0;

    // Valor digitado aqui e ainda não confirmado pela API.
    const [draft, setDraft] = useState<number | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const pending = useRef<(() => void) | null>(null);
    const latest = useRef<number | null>(null);
    // Sobe a cada mudança: consultas iniciadas antes dela devem ser descartadas.
    const version = useRef(0);

    const change = useCallback((value: number) => {
        if (!tableId || (latest.current === null && value === saved)) {
            return;
        }

        version.current += 1;
        latest.current = value;
        setDraft(value);

        if (timer.current) {
            clearTimeout(timer.current);
        }

        const send = async () => {
            timer.current = null;
            pending.current = null;

            try {
                const updated = await TableService.updateService(tableId, value);

                if (latest.current === value) {
                    setTable(updated);
                }
            } catch (error) {
                handleError(error, "Não foi possível salvar o serviço");
            } finally {
                version.current += 1;

                if (latest.current === value) {
                    latest.current = null;
                    setDraft(null);
                }
            }
        };

        pending.current = send;
        timer.current = setTimeout(send, SAVE_DELAY_MS);
    }, [tableId, saved, setTable]);

    // Saiu da tela antes da pausa terminar: grava na hora.
    useEffect(() => () => {
        if (timer.current) {
            clearTimeout(timer.current);
            pending.current?.();
        }
    }, []);

    return { servicePercent: draft ?? saved, changeService: change, serviceVersion: version };
}
