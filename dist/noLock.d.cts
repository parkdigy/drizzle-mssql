import { Subquery } from 'drizzle-orm';
import { MsSqlTable } from 'drizzle-orm/mssql-core';
export declare function noLock<TTable extends MsSqlTable>(table: TTable, enabled?: boolean): TTable;
export declare function requireNoLockTable(table: unknown): asserts table is MsSqlTable;
export declare function hasNoLock(table: unknown): boolean;
export declare function configureSelectNoLock(query: object, from: boolean): void;
export declare function subqueryNoLock<TSource extends Subquery>(source: TSource): TSource;
