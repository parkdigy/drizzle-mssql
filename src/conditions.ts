import * as native from 'drizzle-orm';
import { MsSqlTable } from 'drizzle-orm/mssql-core';
import type { Column, SQL, SQLWrapper } from 'drizzle-orm';
import type {
  MsSqlAndConditions,
  MsSqlColumnName,
  MsSqlConditions,
  MsSqlNullConditionInput,
  MsSqlOrConditions,
} from './@types/index';

export function createConditions<TSchema extends Record<string, MsSqlTable>>(schema: TSchema) {
  /********************************************************************************************************************
   * ValueOperators
   * ******************************************************************************************************************/
  type ValueOperators = Exclude<
    keyof MsSqlConditions<MsSqlTable>,
    'isNull' | 'isNotNull' | 'and' | 'or' | `or${string}`
  >;
  type SchemaKey = keyof TSchema & string;
  type TableInput = MsSqlTable | SchemaKey;

  const resolveTable = (table: TableInput): MsSqlTable => {
    if (typeof table !== 'string') return table;
    const resolved = schema[table];
    if (!Object.hasOwn(schema, table) || resolved === undefined) {
      throw new Error(`Condition: unknown table "${table}".`);
    }
    return resolved;
  };

  const getColumn = (table: MsSqlTable, name: string): Column => {
    const columns = native.getTableColumns<MsSqlTable>(table);
    const column = columns[name];
    if (!Object.hasOwn(columns, name) || column === undefined) {
      throw new Error(`Condition: unknown column "${name}".`);
    }
    return column;
  };

  const recordEntries = (values: unknown): [string, unknown][] => {
    if (typeof values !== 'object' || values === null || Array.isArray(values)) {
      throw new Error('Condition: expected a column/value object.');
    }
    return Object.entries(values);
  };

  const isSQLWrapper = (value: unknown): value is SQLWrapper =>
    typeof value === 'object' && value !== null && 'getSQL' in value && typeof value.getSQL === 'function';

  const insensitivePattern = (column: SQLWrapper, value: string | SQLWrapper, negate = false): SQL =>
    native.sql`${column} collate Latin1_General_CI_AS ${native.sql.raw(negate ? 'not like' : 'like')} ${value}`;

  const compareValue = (column: Column, value: unknown, operator: ValueOperators): SQL => {
    if (value === null) {
      if (operator === 'eq') return native.isNull(column);
      if (operator === 'ne') return native.isNotNull(column);
      throw new Error(`${operator}: column "${column.name}" must not be null.`);
    }
    switch (operator) {
      case 'eq':
        return native.eq(column, value);
      case 'ne':
        return native.ne(column, value);
      case 'gt':
        return native.gt(column, value);
      case 'gte':
        return native.gte(column, value);
      case 'lt':
        return native.lt(column, value);
      case 'lte':
        return native.lte(column, value);
      case 'inArray':
      case 'notInArray':
        if (!Array.isArray(value) && !isSQLWrapper(value)) {
          throw new Error(`${operator}: expected an array or a SQL query.`);
        }
        return operator === 'inArray' ? native.inArray(column, value) : native.notInArray(column, value);
      case 'between':
      case 'notBetween':
        if (!Array.isArray(value) || value.length !== 2 || value.some((item) => item == null)) {
          throw new Error(`${operator}: expected two non-null bounds.`);
        }
        return operator === 'between'
          ? native.between(column, value[0], value[1])
          : native.notBetween(column, value[0], value[1]);
      case 'ilike':
      case 'notIlike':
        if (typeof value !== 'string') throw new Error(`${operator}: expected a string pattern.`);
        return insensitivePattern(column, value, operator === 'notIlike');
      default:
        if (typeof value !== 'string') throw new Error(`${operator}: expected a string pattern.`);
        return native[operator](column, value);
    }
  };

  const valueConditions = (table: MsSqlTable, values: unknown, operator: ValueOperators): SQL[] => {
    const conditions: SQL[] = [];
    for (const [name, value] of recordEntries(values)) {
      const column = getColumn(table, name);
      if (value !== undefined) conditions.push(compareValue(column, value, operator));
    }
    return conditions;
  };

  type ObjectOperator<TOperator extends keyof MsSqlConditions<MsSqlTable>> = {
    <T extends MsSqlTable>(table: T, values: MsSqlConditions<T>[TOperator]): SQL | undefined;
    <K extends SchemaKey>(table: K, values: MsSqlConditions<TSchema[K]>[TOperator]): SQL | undefined;
  };

  // Put table/object overloads first so native SQLWrapper signatures do not swallow object-key completions.
  function extendOperator<
    TNative extends (...args: never[]) => SQL | undefined,
    TObject extends (table: MsSqlTable, values: never) => SQL | undefined,
  >(original: TNative, objectOperator: TObject): TObject & TNative;
  function extendOperator(
    original: (...args: never[]) => SQL | undefined,
    objectOperator: (table: MsSqlTable, values: never) => SQL | undefined
  ): unknown {
    return (...args: unknown[]): SQL | undefined => {
      if (typeof args[0] === 'string' || native.is(args[0], MsSqlTable)) {
        const table = typeof args[0] === 'string' ? resolveTable(args[0] as SchemaKey) : args[0];
        return objectOperator(table, args[1] as never);
      }
      return Reflect.apply(original, undefined, args);
    };
  }

  const objectOperator =
    <TOperator extends ValueOperators>(operator: TOperator, join: 'and' | 'or' = 'and'): ObjectOperator<TOperator> =>
    (table: TableInput, values: unknown) =>
      native[join](...valueConditions(resolveTable(table), values, operator));

  type NativeBinaryOperator = {
    <TColumn extends Column, TValue extends native.GetColumnData<TColumn, 'raw'> | native.SQLWrapper | undefined>(
      left: TColumn,
      right: TValue
    ): undefined extends TValue ? SQL | undefined : SQL;
    <T, TValue extends T | native.SQLWrapper | undefined>(
      left: SQL.Aliased<T>,
      right: TValue
    ): undefined extends TValue ? SQL | undefined : SQL;
    <T extends native.SQLWrapper, TValue>(
      left: Exclude<T, MsSqlTable>,
      right: TValue
    ): undefined extends TValue ? SQL | undefined : SQL;
  };

  const binaryOperator = <TOperator extends 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte'>(
    operator: TOperator,
    join: 'and' | 'or' = 'and'
  ) =>
    extendOperator(
      ((left: SQLWrapper, right: unknown) =>
        right === undefined ? undefined : native[operator](left, right)) as NativeBinaryOperator,
      objectOperator(operator, join)
    );

  type OptionalNative<T extends (...args: never[]) => SQL> = T &
    ((
      ...args: Parameters<T> extends [infer A, infer B, infer C]
        ? [A, B | undefined, C | undefined]
        : Parameters<T> extends [infer A, infer B]
          ? [A, B | undefined]
          : never
    ) => SQL | undefined);
  const optionalOperator = <T extends (...args: never[]) => SQL>(original: T): OptionalNative<T> =>
    ((...args: unknown[]) =>
      args.slice(1).some((value) => value === undefined)
        ? undefined
        : Reflect.apply(original, undefined, args)) as unknown as OptionalNative<T>;

  const arrayOperator = <TOperator extends 'inArray' | 'notInArray'>(
    operator: TOperator,
    join: 'and' | 'or' = 'and'
  ) => extendOperator(optionalOperator(native[operator]), objectOperator(operator, join));

  const patternOperator = <TOperator extends 'like' | 'notLike' | 'ilike' | 'notIlike'>(
    operator: TOperator,
    join: 'and' | 'or' = 'and'
  ) => {
    const direct = operator === 'ilike' || operator === 'notIlike'
      ? (column: SQLWrapper, value: string | SQLWrapper) => insensitivePattern(column, value, operator === 'notIlike')
      : native[operator];
    return extendOperator(optionalOperator(direct), objectOperator(operator, join));
  };

  const rangeOperator = <TOperator extends 'between' | 'notBetween'>(
    operator: TOperator,
    join: 'and' | 'or' = 'and'
  ) => {
    const direct = optionalOperator(native[operator]);
    const withTuple = ((left: SQLWrapper, lower: unknown, ...upper: [value?: unknown]) => {
      if (upper.length === 0 && Array.isArray(lower)) {
        if (lower.length !== 2) throw new Error(`${operator}: expected two bounds.`);
        return direct(left, lower[0], lower[1]);
      }
      return direct(left, lower, upper[0]);
    }) as typeof direct & ((left: SQLWrapper, bounds: readonly [unknown, unknown] | undefined) => SQL | undefined);
    return extendOperator(withTuple, objectOperator(operator, join));
  };

  type NullOperator = {
    <T extends MsSqlTable>(table: T, name: MsSqlColumnName<T>): SQL;
    <T extends MsSqlTable>(table: T, names: MsSqlNullConditionInput<T>): SQL | undefined;
    <K extends SchemaKey>(table: K, name: MsSqlColumnName<(typeof schema)[K]>): SQL;
    <K extends SchemaKey>(table: K, names: MsSqlNullConditionInput<(typeof schema)[K]>): SQL | undefined;
  };

  const nullOperator = (operator: 'isNull' | 'isNotNull', join: 'and' | 'or' = 'and'): NullOperator =>
    ((table: TableInput, input: unknown): SQL | undefined => {
      const names = typeof input === 'string' ? [input] : input === undefined ? [] : input;
      if (!Array.isArray(names)) throw new Error(`${operator}: expected column names.`);
      const conditions: SQL[] = [];
      for (const name of names) {
        if (name === undefined) continue;
        if (typeof name !== 'string') throw new Error(`${operator}: expected a column name.`);
        conditions.push(native[operator](getColumn(resolveTable(table), name)));
      }
      return native[join](...conditions);
    }) as NullOperator;

  const orNullOperator = (operator: 'isNull' | 'isNotNull') =>
    extendOperator(
      (first: SQLWrapper, ...rest: SQLWrapper[]) =>
        native.or(native[operator](first), ...rest.map(native[operator])),
      nullOperator(operator, 'or')
    );

  type GroupConditions<T extends MsSqlTable, TOperator extends 'and' | 'or'> = TOperator extends 'and'
    ? MsSqlAndConditions<T>
    : MsSqlOrConditions<T>;

  type GroupOperator<TOperator extends 'and' | 'or'> = {
    <T extends MsSqlTable>(table: T, options: GroupConditions<T, TOperator>): SQL | undefined;
    <K extends SchemaKey>(table: K, options: GroupConditions<TSchema[K], TOperator>): SQL | undefined;
  };

  const groupOperator =
    <TOperator extends 'and' | 'or'>(operator: TOperator): GroupOperator<TOperator> =>
    (input: TableInput, options: unknown): SQL | undefined => {
      const table = resolveTable(input);
      const sqlConditions: SQL[] = [];
      for (const [name, values] of recordEntries(options)) {
        if (name === operator) {
          throw new Error(`Condition: cannot nest "${operator}" inside itself.`);
        }
        if (!Object.hasOwn(conditions, name)) {
          throw new Error(`Condition: unknown operator "${name}".`);
        }
        if (values === undefined) continue;
        const condition = Reflect.apply(conditions[name as keyof typeof conditions], undefined, [table, values]) as
          SQL | undefined;
        if (condition !== undefined) sqlConditions.push(condition);
      }
      return native[operator](...sqlConditions);
    };

  const logicalOperator = (operator: 'and' | 'or') =>
    extendOperator(
      (...conditions: (native.SQLWrapper | false | undefined)[]): SQL | undefined =>
        native[operator](...conditions.filter((condition) => condition !== false && condition !== undefined)),
      groupOperator(operator)
    );

  const conditions = {
    eq: binaryOperator('eq'),
    ne: binaryOperator('ne'),
    orEq: binaryOperator('eq', 'or'),
    orNe: binaryOperator('ne', 'or'),
    gt: binaryOperator('gt'),
    gte: binaryOperator('gte'),
    lt: binaryOperator('lt'),
    lte: binaryOperator('lte'),
    inArray: arrayOperator('inArray'),
    notInArray: arrayOperator('notInArray'),
    between: rangeOperator('between'),
    notBetween: rangeOperator('notBetween'),
    like: patternOperator('like'),
    notLike: patternOperator('notLike'),
    ilike: patternOperator('ilike'),
    notIlike: patternOperator('notIlike'),
    isNull: extendOperator(native.isNull, nullOperator('isNull')),
    isNotNull: extendOperator(native.isNotNull, nullOperator('isNotNull')),
    orGt: binaryOperator('gt', 'or'),
    orGte: binaryOperator('gte', 'or'),
    orLt: binaryOperator('lt', 'or'),
    orLte: binaryOperator('lte', 'or'),
    orInArray: arrayOperator('inArray', 'or'),
    orNotInArray: arrayOperator('notInArray', 'or'),
    orBetween: rangeOperator('between', 'or'),
    orNotBetween: rangeOperator('notBetween', 'or'),
    orLike: patternOperator('like', 'or'),
    orNotLike: patternOperator('notLike', 'or'),
    orIlike: patternOperator('ilike', 'or'),
    orNotIlike: patternOperator('notIlike', 'or'),
    orIsNull: orNullOperator('isNull'),
    orIsNotNull: orNullOperator('isNotNull'),
    and: logicalOperator('and'),
    or: logicalOperator('or'),
  };

  return conditions;
}

export type MsSqlSchemaConditions<TSchema extends Record<string, MsSqlTable>> = ReturnType<
  typeof createConditions<TSchema>
>;
