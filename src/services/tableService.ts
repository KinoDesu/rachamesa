import { QrCode } from "@/models/QrCode";
import { Table } from "@/models/Table";
import { TableRegisterRequest } from "@/models/TableRegisterRequest";
import { TableState } from "@/models/TableState";
import { api } from "./api";

export class TableService {
    static async updateTable(request: TableRegisterRequest) {
        const response = await api.post<Table>(
            `/table`,
            request
        );

        return response.data;
    }

    static async updateService(tableId: string, servicePercent: number): Promise<Table> {
        const response = await api.put<Table>(
            `/table/${tableId}/service`,
            { servicePercent }
        );

        return response.data;
    }

    static async getQrCode(tableId: string): Promise<QrCode> {
        const response = await api.get<QrCode>(
            `/table/${tableId}/qrCode`
        );

        return response.data;

    }

    static async registerTable(request: TableRegisterRequest): Promise<Table> {

        const response = await api.post<Table>(
            `/table`,
            request
        );

        return response.data;
    }

    static async getTableDataByCode(tableCode: string): Promise<Table> {
        const response = await api.get<Table>(
            `/table/code/${tableCode}`
        );

        return response.data;
    }

    /** Mesa + participantes + pedidos em uma chamada só. */
    static async getTableStateByCode(tableCode: string): Promise<TableState> {
        const response = await api.get<TableState>(
            `/table/code/${tableCode}/state`
        );

        return response.data;
    }
}
