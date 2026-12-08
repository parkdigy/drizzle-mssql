import { sqlNumber, sqlString, sqlBoolean } from './mappedSql.cjs';
import { coalesce, coalesceNumber, coalesceString, coalesceBoolean } from './coalesce.cjs';
import mssql, { type config as MsSqlConfig } from 'mssql';
import { SQL, sql, type Subquery } from 'drizzle-orm';
import { alias, type MsSqlTable } from 'drizzle-orm/mssql-core';
import { sum, sumDistinct, avg, avgDistinct, sumNumber, sumBoolean, sumString, sumDistinctNumber, sumDistinctBoolean, sumDistinctString, avgNumber, avgBoolean, avgString, avgDistinctNumber, avgDistinctBoolean, avgDistinctString, min, max } from './aggregate.cjs';
import * as native from 'drizzle-orm';
import { type MsSqlAliases } from './alias.cjs';
import { type MsSqlSchemaConditions } from './conditions.cjs';
import { noLock } from './noLock.cjs';
import { TableColumns } from './columns.cjs';
import type { MsSqlColumnName } from './@types/index.cjs';
import { MsSqlQuery, type SelectCountFrom, type SelectFrom, type SelectInput, type ResolveSelectInput, type SubquerySelectInput, type ResolveSubquerySelectInput } from './MsSqlQuery.cjs';
export type DrizzleMsSqlOptions<TSchema extends Record<string, MsSqlTable>> = {
    schema: TSchema;
    getTimestamp?: () => unknown;
} & (({
    url: string;
} & Omit<MsSqlConfig, 'server' | 'port' | 'user' | 'password' | 'database'>) | (MsSqlConfig & {
    url?: never;
}));
export interface MsSqlTransactionHandle {
    /** 롤백 완료를 await한 뒤 후속 쿼리를 실행한다. */
    rollback(): Promise<void>;
}
type MsSqlConnection<TSchema extends Record<string, MsSqlTable>> = ReturnType<typeof createConnection<TSchema>>;
type PageableSelect<TResult extends unknown[]> = {
    offset(offset: number): {
        fetch(limit: number): PromiseLike<TResult>;
        as(alias: string): Subquery;
    };
    as(alias: string): Subquery;
};
type MutablePageableSelect<TResult extends unknown[]> = PromiseLike<TResult> & {
    offset(offset: number): unknown;
    fetch(limit: number): unknown;
    as(alias: string): Subquery;
};
type SelectTable<TSchema, TSource> = TSource extends MsSqlTable ? TSource : TSource extends keyof TSchema ? Extract<TSchema[TSource], MsSqlTable> : never;
type CountSource<TSchema, TSource> = TSource extends Subquery ? TSource : SelectTable<TSchema, TSource>;
interface MsSqlDatabaseHelpers<TSchema extends Record<string, MsSqlTable>> extends MsSqlNativeHelpers {
    s: TSchema;
    a: MsSqlAliases<TSchema>;
    col: typeof TableColumns;
    noLock: typeof noLock;
    alias: typeof alias;
    coalesce: typeof coalesce;
    coalesceNumber: typeof coalesceNumber;
    coalesceString: typeof coalesceString;
    coalesceBoolean: typeof coalesceBoolean;
    sql: typeof sql;
    sqlNumber: typeof sqlNumber;
    sqlString: typeof sqlString;
    sqlBoolean: typeof sqlBoolean;
    current: MsSqlConnection<TSchema>['current'];
    trans: MsSqlConnection<TSchema>['trans'];
    paginate: MsSqlConnection<TSchema>['paginate'];
    close: MsSqlConnection<TSchema>['close'];
    select<TSource extends (keyof TSchema & string) | MsSqlTable, const TArgs extends readonly [fields?: SelectInput<SelectTable<TSchema, TSource>>]>(table: TSource, ...args: TArgs): SelectFrom<SelectTable<TSchema, TSource>, ResolveSelectInput<SelectTable<TSchema, TSource>, TArgs[0]>>;
    selectNoLock<TSource extends (keyof TSchema & string) | MsSqlTable, const TArgs extends readonly [fields?: SelectInput<SelectTable<TSchema, TSource>>]>(table: TSource, ...args: TArgs): SelectFrom<SelectTable<TSchema, TSource>, ResolveSelectInput<SelectTable<TSchema, TSource>, TArgs[0]>>;
    select<TSource extends Subquery, const TArgs extends readonly [fields?: SubquerySelectInput<TSource>]>(source: TSource, ...args: TArgs): SelectFrom<TSource, ResolveSubquerySelectInput<TSource, TArgs[0]>>;
    selectCount<TSource extends (keyof TSchema & string) | MsSqlTable | Subquery, const TArgs extends [name?: string]>(table: TSource, ...args: TArgs): SelectCountFrom<CountSource<TSchema, TSource>, TArgs[0]>;
    selectCountNoLock<TSource extends (keyof TSchema & string) | MsSqlTable | Subquery, const TArgs extends [name?: string]>(table: TSource, ...args: TArgs): SelectCountFrom<CountSource<TSchema, TSource>, TArgs[0]>;
    selectDistinct<TSource extends (keyof TSchema & string) | MsSqlTable, const TArgs extends readonly [fields?: SelectInput<SelectTable<TSchema, TSource>>]>(table: TSource, ...args: TArgs): SelectFrom<SelectTable<TSchema, TSource>, ResolveSelectInput<SelectTable<TSchema, TSource>, TArgs[0]>>;
    selectDistinctNoLock<TSource extends (keyof TSchema & string) | MsSqlTable, const TArgs extends readonly [fields?: SelectInput<SelectTable<TSchema, TSource>>]>(table: TSource, ...args: TArgs): SelectFrom<SelectTable<TSchema, TSource>, ResolveSelectInput<SelectTable<TSchema, TSource>, TArgs[0]>>;
    selectDistinct<TSource extends Subquery, const TArgs extends readonly [fields?: SubquerySelectInput<TSource>]>(source: TSource, ...args: TArgs): SelectFrom<TSource, ResolveSubquerySelectInput<TSource, TArgs[0]>>;
    query<TTable extends MsSqlTable>(table: TTable): MsSqlQuery<TTable>;
}
type OrderByColumn = Parameters<typeof native.asc>[0];
type AliasOrderByHelper = {
    <TTable extends MsSqlTable>(table: TTable, name: MsSqlColumnName<TTable>): SQL;
    <TTable extends MsSqlTable>(table: TTable, first: MsSqlColumnName<TTable>, second: MsSqlColumnName<TTable>, ...rest: MsSqlColumnName<TTable>[]): SQL[];
};
type MultiColumnOrderHelper = {
    (column: OrderByColumn): SQL;
    (first: OrderByColumn, second: OrderByColumn, ...rest: OrderByColumn[]): SQL[];
} & AliasOrderByHelper;
type MsSqlNativeHelpers = Omit<Pick<typeof native, 'count' | 'countDistinct' | 'not' | 'exists' | 'notExists' | 'arrayContains' | 'arrayContained' | 'arrayOverlaps'>, 'asc' | 'desc'> & {
    min: typeof min;
    max: typeof max;
    avg: typeof avg;
    avgDistinct: typeof avgDistinct;
    sumDistinctNumber: typeof sumDistinctNumber;
    sumDistinctBoolean: typeof sumDistinctBoolean;
    sumDistinctString: typeof sumDistinctString;
    avgNumber: typeof avgNumber;
    avgBoolean: typeof avgBoolean;
    avgString: typeof avgString;
    avgDistinctNumber: typeof avgDistinctNumber;
    avgDistinctBoolean: typeof avgDistinctBoolean;
    avgDistinctString: typeof avgDistinctString;
    sumNumber: typeof sumNumber;
    sumBoolean: typeof sumBoolean;
    sumString: typeof sumString;
    sum: typeof sum;
    sumDistinct: typeof sumDistinct;
    asc: MultiColumnOrderHelper;
    desc: MultiColumnOrderHelper;
};
export type DrizzleMsSql<TSchema extends Record<string, MsSqlTable>> = MsSqlDatabaseHelpers<TSchema> & MsSqlSchemaConditions<TSchema>;
declare function createConnection<TSchema extends Record<string, MsSqlTable>>(options: DrizzleMsSqlOptions<TSchema>): {
    current: (() => (import("drizzle-orm/node-mssql").NodeMsSqlDatabase<native.ExtractTablesWithRelations<{}, native.ExtractTablesFromSchema<TSchema>>> & {
        $client: import("drizzle-orm/node-mssql/pool").AutoPool;
    }) | (import("drizzle-orm/node-mssql").NodeMsSqlDatabase<native.ExtractTablesWithRelations<{}, native.ExtractTablesFromSchema<TSchema>>> & {
        $client: mssql.Transaction;
    })) & {
        getTimestamp: () => unknown;
    };
    trans: <T>(callback: (trx: MsSqlTransactionHandle) => Promise<T>) => Promise<T>;
    paginate: <TResult extends unknown[]>(builder: PageableSelect<TResult> | MutablePageableSelect<TResult>, page: number, limit: number) => Promise<{
        data: TResult;
        paging: {
            current_page: number;
            per_page: number;
            last_page: number;
            total: number;
            from: number;
            to: number;
        };
    }>;
    close: () => Promise<void>;
};
export declare function drizzleMsSql<TSchema extends Record<string, MsSqlTable>>(options: DrizzleMsSqlOptions<TSchema>): DrizzleMsSql<TSchema>;
export {};
