import { drizzleMsSql, int, mssqlSchema, mssqlTable } from '../src';

const users = mssqlTable('users', { id: int().primaryKey() });
const logs = mssqlSchema('audit').table('logs', { userId: int().notNull() });
const db = drizzleMsSql({ url: '', schema: { users, logs } });
const query = db.query(users);
const user = db.a.users('u');
const log = db.a.logs('l');

test('COUNT는 서브쿼리를 집계하고 NoLock은 내부 FROM에만 적용한다', () => {
  const b = query.select(['id']).where((q) => q.gt({ id: 2 })).as('b');
  const hinted = db.selectCountNoLock(b, 'total').where((q) => q.lt({ id: 7 }));
  expect(hinted.toSQL()).toEqual({
    sql: 'select count(*) as [total] from (select [id] from [users] with (nolock) where [users].[id] > @par0) [b] where [b].[id] < @par1',
    params: [2, 7],
  });
  expect(db.selectCount(b).toSQL()).toEqual({
    sql: 'select count(*) as [cnt] from (select [id] from [users] where [users].[id] > @par0) [b]',
    params: [2],
  });
  expect(db.selectCountNoLock(b).toSQL().sql).toContain('count(*) as [cnt]');
  if (false) {
    const row: { total: number } = {} as Awaited<typeof hinted>[number];
    // @ts-expect-error 결과 키에는 지정한 이름만 사용한다
    ({} as Awaited<typeof hinted>[number]).cnt;
    // @ts-expect-error 조건에서 서브쿼리가 선택하지 않은 컬럼은 참조할 수 없다
    db.selectCount(b).where((q) => q.eq({ missing: 1 }));
    void row;
  }
});

test('서브쿼리의 중첩 FROM과 UNION을 처리하고 기존 힌트는 한 번만 생성한다', () => {
  const combined = db.select(log, { id: log.userId }).where((q) => q.lt({ userId: 4 }))
    .union(query.selectNoLock(['id']).where((q) => q.gt({ id: 8 })))
    .as('combined');
  const nested = db.select(combined, ['id']).as('nested');
  const result = db.selectCountNoLock(nested).toSQL();
  expect(result.sql).toContain('from [audit].[logs] [l] with (nolock) where [l].[userId] < @par0');
  expect(result.sql).toContain('from [users] with (nolock) where [users].[id] > @par1');
  expect(result.sql.match(/with \(nolock\)/g)).toHaveLength(2);
  expect(result.params).toEqual([4, 8]);
});

test('SELECT 변형은 지정한 FROM에만 힌트를 적용한다', () => {
  expect(query.selectNoLock(['id']).toSQL()).toEqual({
    sql: 'select [id] from [users] with (nolock)',
    params: [],
  });
  expect(query.selectDistinctNoLock(user, (q) => q.col('id')).top(2).toSQL()).toEqual({
    sql: 'select distinct top(@par0) [id] from [users] [u] with (nolock)',
    params: [2],
  });
  expect(db.selectNoLock('users', ['id']).toSQL()).toEqual(query.selectNoLock(['id']).toSQL());
  expect(db.selectDistinctNoLock(user, ['id']).toSQL().sql).toBe(
    'select distinct [id] from [users] [u] with (nolock)'
  );
  expect(db.selectCountNoLock(user, 'total').toSQL()).toEqual({
    sql: 'select count(*) as [total] from [users] [u] with (nolock)',
    params: [],
  });
  expect(query.selectCountNoLock('total').toSQL().sql).toBe('select count(*) as [total] from [users] with (nolock)');
  const hinted = db.noLock(user);
  expect(db.select(hinted).toSQL().sql).toBe('select [id] from [users] [u] with (nolock)');
  expect(db.select(db.noLock(hinted, false)).toSQL()).toEqual(db.select(user).toSQL());
});

test('여러 JOIN에서 지정한 참조에만 힌트를 적용하고 조건과 바인딩을 유지한다', () => {
  const normal = db.a.logs('normal');
  const result = db.selectNoLock(user, [db.col(user, 'id')])
    .innerJoinNoLock(log, (q) => q.eq({ userId: q.t.id }))
    .leftJoin(normal, db.eq(normal.userId, user.id))
    .where((q) => q.gt({ id: 3 }));
  expect(result.toSQL()).toEqual({
    sql: 'select [u].[id] from [users] [u] with (nolock) inner join [audit].[logs] [l] with (nolock) on [l].[userId] = [u].[id] left join [audit].[logs] [normal] on [normal].[userId] = [u].[id] where [u].[id] > @par0',
    params: [3],
  });
  expect(db.select(user, ['id']).innerJoin(db.noLock(log), db.eq(log.userId, user.id)).toSQL().sql)
    .toContain('from [users] [u] inner join [audit].[logs] [l] with (nolock) on');
  expect(db.select(user).toSQL().sql).not.toContain('nolock');
});

test('다른 JOIN 변형과 동적 빌더에서도 힌트가 JOIN 직후에 붙는다', () => {
  const on = db.eq(log.userId, user.id);
  const builders = [
    [db.select(user).$dynamic().leftJoinNoLock(log, on), 'left join', true],
    [db.select(user).rightJoinNoLock(log, on), 'right join', true],
    [db.select(user).fullJoinNoLock(log, on), 'full join', true],
    [db.select(user).crossJoinNoLock(log), 'cross join', false],
    [db.select(user).outerApplyNoLock(log), 'outer apply', false],
    [db.select(user).crossApplyNoLock(log), 'cross apply', false],
  ] as const;
  for (const [builder, keyword, condition] of builders) {
    expect(builder.toSQL().sql).toContain(
      `${keyword} [audit].[logs] [l] with (nolock)${condition ? ' on [l].[userId] = [u].[id]' : ''}`
    );
  }
});

test('서브쿼리와 UNION은 각 SELECT의 힌트와 바인딩을 보존한다', () => {
  const combined = query.selectNoLock(['id']).where((q) => q.lt({ id: 2 }))
    .union(query.select(['id']).where((q) => q.gt({ id: 5 })))
    .as('combined');
  const result = db.select(combined, ['id']).toSQL();
  expect(result.sql).toContain('from [users] with (nolock) where [users].[id] < @par0');
  expect(result.sql).toContain('from [users] where [users].[id] > @par1');
  expect(result.sql.match(/with \(nolock\)/g)).toHaveLength(1);
  expect(result.params).toEqual([2, 5]);
  const both = query.selectNoLock(['id']).unionAll(query.selectNoLock(['id'])).toSQL();
  expect(both.sql.match(/with \(nolock\)/g)).toHaveLength(2);
  const joined = db.select(user, ['id']).union(db.select(user, ['id'])).crossJoinNoLock(log).toSQL();
  expect(joined.sql).toContain('cross join [audit].[logs] [l] with (nolock)');
});

test('find와 기본 키 조회가 드라이버에 준비시키는 SQL에 힌트가 포함된다', async () => {
  type PreparedSql = { sql: string; params: unknown[] };
  const { session } = query.select() as unknown as {
    session: { prepareQuery(sql: PreparedSql): { execute(): Promise<{ id: number; cnt: number }[]> } };
  };
  const prepare = jest.spyOn(session, 'prepareQuery').mockReturnValue({
    execute: async () => [{ id: 7, cnt: 7 }],
  });
  try {
    const found = await query.findNoLock(['id'], (q) => q.eq({ id: 7 }));
    const byKey = await query.findByPrimaryKeyNoLock(['id'], 7);
    expect(found?.id).toBe(7);
    expect(byKey?.id).toBe(7);
    await query.findNoLock(user, ['id'], db.eq(user.id, 7));
    await query.findByPrimaryKey(7);
    expect(prepare.mock.calls.map(([statement]) => statement)).toEqual([
      { sql: 'select top(@par0) [id] from [users] with (nolock) where [users].[id] = @par1', params: [1, 7] },
      { sql: 'select top(@par0) [id] from [users] with (nolock) where [users].[id] = @par1', params: [1, 7] },
      { sql: 'select top(@par0) [id] from [users] [u] with (nolock) where [u].[id] = @par1', params: [1, 7] },
      { sql: 'select top(@par0) [id] from [users] where [users].[id] = @par1', params: [1, 7] },
    ]);
    prepare.mockClear();
    expect(await query.countNoLock((q) => q.eq({ id: 7 }))).toBe(7);
    expect(await query.existsNoLock((q) => q.eq({ id: 7 }))).toBe(true);
    expect(await query.existsByPrimaryKeyNoLock(7)).toBe(true);
    expect(await query.notExistsNoLock()).toBe(false);
    expect(await query.notExistsByPrimaryKeyNoLock(7)).toBe(false);
    expect(prepare.mock.calls.map(([statement]) => statement.sql)).toHaveLength(5);
    for (const [statement] of prepare.mock.calls) {
      expect(statement.sql).toContain('from [users] with (nolock)');
    }
    prepare.mockClear();
    const b = query.select(['id']).where((q) => q.eq({ id: 7 })).as('b');
    await db.selectCountNoLock(b);
    expect(prepare.mock.calls[0]?.[0]).toEqual({
      sql: 'select count(*) as [cnt] from (select [id] from [users] with (nolock) where [users].[id] = @par0) [b]',
      params: [7],
    });
  } finally {
    prepare.mockRestore();
  }
});
