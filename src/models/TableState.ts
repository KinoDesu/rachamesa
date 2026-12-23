import { Client } from "./Client";
import { Order } from "./Order";
import { Table } from "./Table";

/** Mesa, participantes e pedidos em uma única resposta. */
export type TableState = {
    table: Table;
    clients: Client[];
    orders: Order[];
};
