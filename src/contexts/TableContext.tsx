import { OrderClient } from "@/models/OrderClient";
import { Table } from "@/models/Table";
import { createContext, useContext, useState } from "react";

/** O que foi informado na primeira página de criação; nada é gravado ainda. */
export type TableDraft = {
   creatorName: string;
   tableName: string;
   clientQuantity: number;
   otherNames: string[];
};

type TableContextData = {
   draft: TableDraft | null;
   setDraft: (draft: TableDraft | null) => void;
   table: Table | null;
   setTable: (table: Table | null) => void;
   orderClientList: OrderClient[];
   setOrderClientList: (clientList: OrderClient[]) => void;
};

const TableContext = createContext<TableContextData | undefined>(
   undefined
);

export function TableProvider({
   children,
}: {
   children: React.ReactNode;
}) {
   const [table, setTable] = useState<Table | null>(null);
   const [draft, setDraft] = useState<TableDraft | null>(null);
   const [orderClientList, setOrderClientList] = useState<OrderClient[]>([]);

   return (
      <TableContext.Provider
         value={{
            draft,
            setDraft,
            table,
            setTable,
            orderClientList,
            setOrderClientList,
         }}
      >
         {children}
      </TableContext.Provider>
   );
}

export function useTable() {
   const context = useContext(TableContext);

   if (!context) {
      throw new Error(
         "useTable deve ser utilizado dentro de TableProvider"
      );
   }

   return context;
}