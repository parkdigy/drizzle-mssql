import { SQL } from 'drizzle-orm';
import type { AnyMsSqlColumn } from 'drizzle-orm/mssql-core';
export type MsSqlAliasedValue<T> = SQL.Aliased<T> | AnyMsSqlColumn<{
    data: T;
}>;
