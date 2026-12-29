import type { PyLabTask } from '@/types/content'

export const pack07Web: PyLabTask[] = [
  {
    id: 'validate-signup',
    packId: 'web-service',
    lessonSlug: 'python-typing-validation',
    title: '在边界做运行时注册校验',
    level: '进阶',
    minutes: 9,
    prompt:
      '类型注解不会在运行时拦住外部 JSON。写 validate_signup(payload)：对注册请求做运行时校验，成功时返回 {"ok": True, "data": 规范化数据}，失败时返回 {"ok": False, "errors": {字段名: 错误码}}，一次收集所有字段的错误。',
    requirements: [
      'payload 必须是 dict，否则抛 TypeError。',
      'name：必填 str；缺失、不是 str 或 strip 并合并内部连续空白后为空，错误码 "required"；超过 40 个字符为 "too_long"。',
      'email：必填 str；缺失、不是 str 或空白为 "required"；否则 strip 并转小写后校验格式：恰好一个 @、用户名非空、域名非空且包含 .、整个邮箱不含空白、域名不以 . 开头或结尾、域名不含连续 ..，不符合为 "invalid"。',
      'age：缺失或 None 为 "required"；不是 int（bool 不算）为 "invalid"；小于 18 为 "too_young"；大于 120 为 "too_old"。',
      'accept_terms 必须严格为 True（1 也不算），否则 "required"。',
      'referral 可选：缺失或 None 时 data["referral"] 为 None；否则必须是 4~10 位 ASCII 字母数字字符串，合法时转大写放入 data，非法时错误码 "invalid"。成功时 data 只含 name、email、age、referral 四个键。',
    ],
    entry: 'validate_signup',
    starter: `def validate_signup(payload):
    # payload 非 dict 直接 raise TypeError
    # 用 errors = {} 逐字段收集错误码，最后统一返回
    pass`,
    hint:
      "按字段顺序依次校验，每个字段独立写入 errors，不要一发现错误就 return。邮箱用 email.partition('@') 拆成 local、sep、domain；年龄先判断 isinstance(age, bool) 再判断 isinstance(age, int)。referral 判断 ASCII 字母数字可以用 referral.isascii() and referral.isalnum()。只有 errors 为空时才组装 data。",
    solution: `def validate_signup(payload):
    if not isinstance(payload, dict):
        raise TypeError('payload 必须是 dict')
    errors = {}

    name = payload.get('name')
    if not isinstance(name, str) or not name.strip():
        errors['name'] = 'required'
    else:
        name = ' '.join(name.split())
        if len(name) > 40:
            errors['name'] = 'too_long'

    email = payload.get('email')
    if not isinstance(email, str) or not email.strip():
        errors['email'] = 'required'
    else:
        email = email.strip().lower()
        local, sep, domain = email.partition('@')
        if (
            sep != '@'
            or not local
            or not domain
            or '@' in domain
            or any(ch.isspace() for ch in email)
            or '.' not in domain
            or domain.startswith('.')
            or domain.endswith('.')
            or '..' in domain
        ):
            errors['email'] = 'invalid'

    age = payload.get('age')
    if age is None:
        errors['age'] = 'required'
    elif isinstance(age, bool) or not isinstance(age, int):
        errors['age'] = 'invalid'
    elif age < 18:
        errors['age'] = 'too_young'
    elif age > 120:
        errors['age'] = 'too_old'

    if payload.get('accept_terms') is not True:
        errors['accept_terms'] = 'required'

    referral = payload.get('referral')
    normalized_referral = None
    if referral is not None:
        if (
            not isinstance(referral, str)
            or not 4 <= len(referral) <= 10
            or not referral.isascii()
            or not referral.isalnum()
        ):
            errors['referral'] = 'invalid'
        else:
            normalized_referral = referral.upper()

    if errors:
        return {'ok': False, 'errors': errors}

    return {
        'ok': True,
        'data': {
            'name': name,
            'email': email,
            'age': age,
            'referral': normalized_referral,
        },
    }`,
    explanation:
      'FastAPI / Pydantic 在接口入口做的就是类似的事：把不可信的 dict 变成经过校验、类型明确的数据，并一次性返回所有字段错误。自己写一遍校验能看清几个细节：bool 是 int 的子类、字符串要先去空白再判断、可选字段要区分“没传”和“传了非法值”。规范化（小写邮箱、大写推荐码）也放在边界完成，内部逻辑就不用反复处理脏格式。',
    tests: [
      {
        name: '合法注册返回规范化数据',
        code: `result = entry({'name': '  小明  ', 'email': ' XiaoMing@Example.COM ', 'age': 28, 'accept_terms': True, 'referral': 'ab12'})
assert_eq(result, {'ok': True, 'data': {'name': '小明', 'email': 'xiaoming@example.com', 'age': 28, 'referral': 'AB12'}})
assert_eq(entry({'name': '  Ada   Lovelace ', 'email': 'ADA@calc.org', 'age': 18, 'accept_terms': True}), {'ok': True, 'data': {'name': 'Ada Lovelace', 'email': 'ada@calc.org', 'age': 18, 'referral': None}})`,
      },
      {
        name: '缺失或空白字段返回 required',
        code: `expected = {'name': 'required', 'email': 'required', 'age': 'required', 'accept_terms': 'required'}
assert_eq(entry({'name': '   ', 'email': '', 'age': None, 'accept_terms': False}), {'ok': False, 'errors': expected})
assert_eq(entry({}), {'ok': False, 'errors': expected})
assert_eq(entry({'name': 123, 'email': 123}), {'ok': False, 'errors': expected})`,
      },
      {
        name: '邮箱格式、年龄范围与类型校验',
        code: `result = entry({'name': 'A', 'email': 'a@b', 'age': 17, 'accept_terms': True})
assert_eq(result['errors'], {'email': 'invalid', 'age': 'too_young'})
result = entry({'name': 'A', 'email': 'a@@b.com', 'age': 121, 'accept_terms': True})
assert_eq(result['errors'], {'email': 'invalid', 'age': 'too_old'})
result = entry({'name': 'A', 'email': 'a b@c.com', 'age': True, 'accept_terms': True})
assert_eq(result['errors'], {'email': 'invalid', 'age': 'invalid'})
result = entry({'name': 'A', 'email': 'a@.com', 'age': '20', 'accept_terms': True})
assert_eq(result['errors'], {'email': 'invalid', 'age': 'invalid'})
for bad_email in ['a@b.com.', 'a@b..com', '@b.com', 'a@']:
    result = entry({'name': 'A', 'email': bad_email, 'age': 20, 'accept_terms': True})
    assert_eq(result['errors'], {'email': 'invalid'})`,
      },
      {
        name: '姓名过长、terms 必须严格为 True、referral 规则',
        code: `result = entry({'name': 'x' * 41, 'email': 'a@b.co', 'age': 20, 'accept_terms': 1, 'referral': 'abc'})
assert_eq(result['errors'], {'name': 'too_long', 'accept_terms': 'required', 'referral': 'invalid'})
result = entry({'name': 'x' * 40, 'email': 'a@b.co', 'age': 120, 'accept_terms': True, 'referral': 'A1B2C3D4E5'})
assert_eq(result['ok'], True)
result = entry({'name': 'A', 'email': 'a@b.co', 'age': 20, 'accept_terms': True, 'referral': 'ab-12'})
assert_eq(result['errors'], {'referral': 'invalid'})
result = entry({'name': 'A', 'email': 'a@b.co', 'age': 20, 'accept_terms': True, 'referral': '工具abcd'})
assert_eq(result['errors'], {'referral': 'invalid'})`,
      },
      {
        name: '非 dict 输入抛 TypeError',
        code: `assert_raises(TypeError, entry, None)
assert_raises(TypeError, entry, [('name', 'A')])
assert_raises(TypeError, entry, 'payload')`,
      },
    ],
  },
  {
    id: 'idempotent-store',
    packId: 'web-service',
    lessonSlug: 'python-fastapi-contracts',
    title: '用幂等键避免重复创建',
    level: '实战',
    minutes: 9,
    prompt:
      '支付或下单接口超时后，客户端会用同一个 Idempotency-Key 重试。写 ConflictError 与 IdempotentStore：create(key, payload) 第一次见到 key 时创建资源（id 从 res-1 递增），再次见到相同 key + 相同 payload 时返回同一个资源并标记 created 为 False；同一个 key 配不同 payload 则抛 ConflictError。',
    requirements: [
      'ConflictError 继承 Exception。',
      'key 必须是非空、非纯空白的 str，否则抛 ValueError；payload 必须是 dict，否则抛 TypeError。',
      '首次创建返回 {"created": True, "resource": {"id": "res-N", "key": key, "payload": payload 的深拷贝}}，N 从 1 开始按 store 实例递增。',
      '重复提交同一个 key 且 payload 相等时，返回 {"created": False, "resource": 同一个资源}，不消耗新的编号。',
      '同一个 key 但 payload 不相等时抛 ConflictError，不改变已存记录，也不消耗编号。',
      '存储的 payload 与调用方传入的字典、以及返回给调用方的 resource 之间必须互相隔离（深拷贝），修改任何一方都不影响已保存的记录。',
    ],
    entry: 'IdempotentStore',
    starter: `from copy import deepcopy


class ConflictError(Exception):
    pass


class IdempotentStore:
    def __init__(self):
        # _records 按 key 保存资源，_next_id 记录下一个编号
        pass

    def create(self, key, payload):
        # 校验 → 已存在则比较 payload → 否则创建 res-N
        pass`,
    hint:
      '用 self._records = {} 与 self._next_id = 1。已存在时用 existing["payload"] == payload 比较，相等返回 created=False 的资源副本，不等 raise ConflictError。新建时 resource = {"id": f"res-{self._next_id}", "key": key, "payload": deepcopy(payload)}，然后自增编号。返回给调用方前也 deepcopy(resource)。',
    solution: `from copy import deepcopy


class ConflictError(Exception):
    pass


class IdempotentStore:
    def __init__(self):
        self._records = {}
        self._next_id = 1

    def create(self, key, payload):
        if not isinstance(key, str) or not key.strip():
            raise ValueError('key 必须是非空字符串')
        if not isinstance(payload, dict):
            raise TypeError('payload 必须是 dict')
        if key in self._records:
            existing = self._records[key]
            if existing['payload'] == payload:
                return {'created': False, 'resource': deepcopy(existing)}
            raise ConflictError('同一个幂等键对应了不同的请求内容')
        resource = {
            'id': f'res-{self._next_id}',
            'key': key,
            'payload': deepcopy(payload),
        }
        self._next_id += 1
        self._records[key] = resource
        return {'created': True, 'resource': deepcopy(resource)}`,
    explanation:
      '幂等意味着“同样的请求执行一次和执行多次效果相同”。服务端用唯一的幂等键记录首次执行结果：重试命中记录就直接返回原资源，而不是再创建一份；同一个键携带不同内容说明客户端用错了键，必须报冲突。持久化时保存深拷贝，可以避免调用方后续修改入参或返回值时意外改到服务端保存的记录。',
    tests: [
      {
        name: '首次创建返回 created True 与 res-1',
        code: `store = entry()
assert_eq(store.create('order-1', {'sku': 'A', 'qty': 2}), {'created': True, 'resource': {'id': 'res-1', 'key': 'order-1', 'payload': {'sku': 'A', 'qty': 2}}})`,
      },
      {
        name: '重复提交相同请求返回同一资源且不占新编号',
        code: `store = entry()
first = store.create('order-1', {'sku': 'A', 'qty': 2})
second = store.create('order-1', {'sku': 'A', 'qty': 2})
assert_eq(second['created'], False)
assert_eq(second['resource'], first['resource'])
third = store.create('order-2', {'sku': 'B'})
assert_eq(third['resource']['id'], 'res-2')`,
      },
      {
        name: '同一个 key 不同 payload 抛 ConflictError 且不消耗编号',
        code: `store = entry()
store.create('k1', {'amount': 100})
assert_raises(ConflictError, store.create, 'k1', {'amount': 200})
assert_eq(store.create('k2', {'amount': 50})['resource']['id'], 'res-2')
assert_eq(store.create('k1', {'amount': 100})['resource']['id'], 'res-1')`,
      },
      {
        name: '存储的 payload 与外部对象互相隔离',
        code: `store = entry()
payload = {'items': [1, 2], 'meta': {'coupon': 'A'}}
created = store.create('k1', payload)
payload['items'].append(3)
payload['meta']['coupon'] = 'B'
replay = store.create('k1', {'items': [1, 2], 'meta': {'coupon': 'A'}})
assert_eq(replay['created'], False)
replay['resource']['payload']['items'].append(7)
assert_eq(store.create('k1', {'items': [1, 2], 'meta': {'coupon': 'A'}})['resource']['payload'], {'items': [1, 2], 'meta': {'coupon': 'A'}})
created['resource']['payload']['items'].append(99)
assert_eq(store.create('k1', {'items': [1, 2], 'meta': {'coupon': 'A'}})['resource']['payload'], {'items': [1, 2], 'meta': {'coupon': 'A'}})`,
      },
      {
        name: '校验 key 与 payload，不同实例独立编号',
        code: `store = entry()
assert_raises(ValueError, store.create, '', {'a': 1})
assert_raises(ValueError, store.create, '   ', {'a': 1})
assert_raises(TypeError, store.create, 'k', [('a', 1)])
other = entry()
assert_eq(other.create('k', {'a': 1})['resource']['id'], 'res-1')
assert_eq(store.create('k', {'a': 1})['resource']['id'], 'res-1')`,
      },
    ],
  },
  {
    id: 'parse-pagination',
    packId: 'web-service',
    lessonSlug: 'python-dependency-injection',
    title: '解析分页依赖参数',
    level: '实战',
    minutes: 7,
    prompt:
      '列表接口的 page 与 limit 通常来自 URL 查询参数（字符串）。写 parse_pagination(query, default_limit=20, max_limit=100)：从 query 字典中读取 page 与 limit，校验后返回 {"page": page, "limit": limit, "offset": (page - 1) * limit}，供后续查询直接使用。',
    requirements: [
      'query 必须是 dict，否则抛 TypeError；query 里其他键一律忽略。',
      '值为 None 或键不存在时视为缺省：page 缺省为 1，limit 缺省为 default_limit。',
      'page 接受 int 或纯数字字符串（先 strip）；必须 >= 1，否则抛 ValueError。',
      'limit 接受 int 或纯数字字符串（先 strip）；必须 >= 1，否则抛 ValueError；超过 max_limit 时截断为 max_limit。',
      'bool 不能当作 int（True / False 都抛 ValueError）；小数、负数、空串、带单位的字符串都抛 ValueError；limit 缺省时取值也不能超过 max_limit。',
      'default_limit 与 max_limit 必须是 int（bool 不算），否则抛 TypeError；小于 1 抛 ValueError。',
    ],
    entry: 'parse_pagination',
    starter: `def parse_pagination(query, default_limit=20, max_limit=100):
    # 校验 query 是 dict
    # 分别解析 page 与 limit：None 表示缺省，int 直接用，str 先 strip 再判断 isdigit
    # 注意 bool 不是合法整数
    pass`,
    hint:
      "写一个内部小函数处理单个值：value 为 None 返回 None；如果是 bool 直接 raise ValueError；如果是 int 返回 value；如果是 str，strip 后 isdigit() 才 int(text)，否则 raise ValueError；其他类型也 raise ValueError。拿到结果后分别判断 page >= 1、limit >= 1，并把 limit 截断到 max_limit。入口还要校验 default_limit 与 max_limit 都是 >= 1 的整数。",
    solution: `def _parse_int(value, name):
    if value is None:
        return None
    if isinstance(value, bool):
        raise ValueError(name + ' 必须是正整数')
    if isinstance(value, int):
        return value
    if isinstance(value, str) and value.strip().isdigit():
        return int(value.strip())
    raise ValueError(name + ' 必须是正整数')


def parse_pagination(query, default_limit=20, max_limit=100):
    if not isinstance(query, dict):
        raise TypeError('query 必须是 dict')
    for name, value in (('default_limit', default_limit), ('max_limit', max_limit)):
        if isinstance(value, bool) or not isinstance(value, int):
            raise TypeError(name + ' 必须是整数')
        if value < 1:
            raise ValueError(name + ' 必须大于等于 1')
    page_value = _parse_int(query.get('page'), 'page')
    page = 1 if page_value is None else page_value
    if page < 1:
        raise ValueError('page 必须大于等于 1')
    limit_value = _parse_int(query.get('limit'), 'limit')
    if limit_value is None:
        limit = min(default_limit, max_limit)
    else:
        if limit_value < 1:
            raise ValueError('limit 必须大于等于 1')
        limit = min(limit_value, max_limit)
    return {'page': page, 'limit': limit, 'offset': (page - 1) * limit}`,
    explanation:
      'FastAPI 的 Depends 常把分页参数解析封装成一个依赖：路由函数只拿到干净的 page / limit / offset，不用关心原始查询串长什么样。把默认值和上限做成参数注入，不同接口可以复用同一个解析器；把所有非法输入挡在依赖层，业务查询里就不需要到处写防御性判断。',
    tests: [
      {
        name: '缺省值与正常解析',
        code: `assert_eq(entry({}), {'page': 1, 'limit': 20, 'offset': 0})
assert_eq(entry({'page': '3', 'limit': '50'}), {'page': 3, 'limit': 50, 'offset': 100})
assert_eq(entry({'page': ' 2 ', 'limit': ' 5 '}), {'page': 2, 'limit': 5, 'offset': 5})`,
      },
      {
        name: '超过上限的 limit 被截断，可自定义默认值与上限',
        code: `assert_eq(entry({'page': '2', 'limit': '500'}), {'page': 2, 'limit': 100, 'offset': 100})
assert_eq(entry({'limit': '100'}), {'page': 1, 'limit': 100, 'offset': 0})
assert_eq(entry({'page': '2'}, default_limit=10, max_limit=50), {'page': 2, 'limit': 10, 'offset': 10})
assert_eq(entry({}, 30, 25), {'page': 1, 'limit': 25, 'offset': 0})`,
      },
      {
        name: 'None 当作缺省值，多余参数被忽略',
        code: `assert_eq(entry({'page': None, 'limit': None, 'sort': 'name'}), {'page': 1, 'limit': 20, 'offset': 0})`,
      },
      {
        name: '非法 page 与 limit 抛 ValueError',
        code: `for bad in ['0', '-1', '', '1.5', 'abc', '2px', True, 0, -3]:
    assert_raises(ValueError, entry, {'page': bad})
for bad in ['0', '-5', '', '1.5', 'abc', True, 0, -1]:
    assert_raises(ValueError, entry, {'limit': bad})`,
      },
      {
        name: '接受整数输入，非 dict 与非法配置报错',
        code: `assert_eq(entry({'page': 4, 'limit': 15}), {'page': 4, 'limit': 15, 'offset': 45})
assert_eq(entry({'page': 3}), {'page': 3, 'limit': 20, 'offset': 40})
assert_eq(entry({'page': '2'}, 10, 25), {'page': 2, 'limit': 10, 'offset': 10})
assert_raises(TypeError, entry, None)
assert_raises(TypeError, entry, [('page', '2')])
assert_raises(TypeError, entry, {}, '20', 100)
assert_raises(TypeError, entry, {}, 20, True)
assert_raises(ValueError, entry, {}, 0, 100)
assert_raises(ValueError, entry, {}, 20, 0)`,
      },
    ],
  },
]
