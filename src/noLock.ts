import { is, Name, SQL, sql, StringChunk, Subquery } from 'drizzle-orm';
import { MsSqlSelectBase, MsSqlTable, type MsSqlDialect, type MsSqlSelectConfig } from 'drizzle-orm/mssql-core';

const hintedTables = new WeakMap<MsSqlTable, MsSqlTable>();
const configuredBuilders = new WeakSet<object>();
const noLockHint = sql` with (nolock)`;

export function noLock<TTable extends MsSqlTable>(table: TTable, enabled = true): TTable {
  if (!is(table, MsSqlTable)) throw new TypeError('noLock: expected a SQL Server table.');
  if (!enabled) return (hintedTables.get(table) ?? table) as TTable;
  if (hintedTables.has(table)) return table;
  const reference = new Proxy(table, {});
  hintedTables.set(reference, table);
  return reference;
}

export function requireNoLockTable(table: unknown): asserts table is MsSqlTable {
  if (!is(table, MsSqlTable)) throw new TypeError('NoLock: expected a SQL Server table.');
}

export function hasNoLock(table: unknown): boolean {
  return is(table, MsSqlTable) && hintedTables.has(table);
}

export function configureSelectNoLock(query: object, from: boolean): void {
  if (configuredBuilders.has(query) || !is(query, MsSqlSelectBase)) return;
  configuredBuilders.add(query);
  const builder = query as unknown as { dialect: MsSqlDialect };
  const dialect = builder.dialect;
  // 읽기 빌더의 dialect만 확장해 toSQL(), as(), prepare()에서 같은 SQL을 사용한다.
  builder.dialect = Object.create(dialect, {
    buildSelectQuery: {
      value(config: MsSqlSelectConfig) {
        const fromHint = from || hasNoLock(config.table);
        const joins = config.joins?.map(({ table }) => hasNoLock(table));
        if (!fromHint && !joins?.some(Boolean)) return dialect.buildSelectQuery(config);

        if (!config.setOperators.length) return addHints(dialect.buildSelectQuery(config), fromHint, joins);
        // UNION 등의 왼쪽 SELECT에 먼저 적용하고 오른쪽은 각 빌더에서 렌더링한다.
        const renderer = Object.create(dialect, {
          buildSetOperations: {
            value: ((left, fields, cast, operators) =>
              dialect.buildSetOperations(addHints(left, fromHint, joins), fields, cast, operators)) satisfies
              MsSqlDialect['buildSetOperations'],
          },
        }) as MsSqlDialect;
        return dialect.buildSelectQuery.call(renderer, config);
      },
    },
  }) as MsSqlDialect;
}

function isChunkText(chunk: unknown, text: string): boolean {
  return is(chunk, StringChunk) && chunk.value === text;
}

export function subqueryNoLock<TSource extends Subquery>(source: TSource): TSource {
  const metadata = source._;
  if (metadata.isWith) return source;
  const hinted = addSubqueryFromHint(metadata.sql);
  if (hinted === metadata.sql) return source;
  return new Proxy(source, {
    get: (target, key, receiver) =>
      key === '_' ? { ...metadata, sql: hinted } : Reflect.get(target, key, receiver),
  });
}

function addSubqueryFromHint(statement: SQL): SQL {
  const chunks = [...statement.queryChunks];
  const from = findFromChunk(chunks);
  if (from >= 0) {
    const source = chunks[from + 1];
    if (is(source, Subquery)) {
      const hinted = subqueryNoLock(source);
      if (hinted === source) return statement;
      chunks[from + 1] = hinted;
    } else {
      if (!is(source, MsSqlTable) && !isRenderedTableAlias(source)) return statement;
      const hint = chunks[from + 2];
      if (is(hint, SQL) && isChunkText(hint.queryChunks[0], ' with (nolock)')) return statement;
      chunks.splice(from + 2, 0, noLockHint);
    }
  } else {
    // .as()는 집합 연산을 (왼쪽 SELECT) 연산자 (오른쪽 SELECT) 형태로 저장한다.
    const [left, operator, right] = chunks;
    if (
      !is(left, SQL) || !is(right, SQL) ||
      !is(operator, StringChunk) || !/^(union|intersect|except) (all )?$/.test(operator.value)
    ) return statement;
    const leftOperand = hintSetOperand(left);
    const rightOperand = hintSetOperand(right);
    if (leftOperand === left && rightOperand === right) return statement;
    chunks[0] = leftOperand;
    chunks[2] = rightOperand;
  }
  return Object.assign(new SQL(chunks), statement, { queryChunks: chunks });
}

function hintSetOperand(operand: SQL): SQL {
  const [open, statement, close] = operand.queryChunks;
  if (!isChunkText(open, '(') || !is(statement, SQL)) return operand;
  const hinted = addSubqueryFromHint(statement);
  return hinted === statement ? operand : sql`${open}${hinted}${close}`;
}

function isRenderedTableAlias(source: unknown): boolean {
  if (!is(source, SQL)) return false;
  const [name, separator, target] = source.queryChunks;
  if (source.queryChunks.length !== 3 || !is(name, Name)) return false;
  return isChunkText(separator, ' ') ? is(target, Name) : isChunkText(separator, '.') && isRenderedTableAlias(target);
}

function findFromChunk(chunks: SQL['queryChunks']): number {
  return chunks.findIndex((chunk) => isChunkText(chunk, ' from '));
}

function addHints(statement: SQL, from: boolean, joins: readonly boolean[] = []): SQL {
  // Drizzle MSSQL rc.5는 FROM 키워드, 테이블, JOIN 묶음을 개별 SQL chunk로 렌더링한다.
  const chunks = statement.queryChunks;
  const fromIndex = findFromChunk(chunks);
  const joinBlock = chunks[fromIndex + 2];
  if (fromIndex < 0 || !is(joinBlock, SQL)) throw new Error('NoLock: unsupported SELECT layout.');

  const joinStatements = joinBlock.queryChunks.filter((chunk): chunk is SQL => is(chunk, SQL));
  if (joinStatements.length !== joins.length) throw new Error('NoLock: unsupported JOIN layout.');
  for (const [index, join] of joinStatements.entries()) {
    if (!joins[index]) continue;
    const on = join.queryChunks.findIndex(
      (chunk) => is(chunk, SQL) && isChunkText(chunk.queryChunks[0], ' on ')
    );
    join.queryChunks.splice(on < 0 ? join.queryChunks.length : on, 0, noLockHint);
  }
  if (from) chunks.splice(fromIndex + 2, 0, noLockHint);
  return statement;
}
