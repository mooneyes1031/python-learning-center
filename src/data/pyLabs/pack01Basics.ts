import type { PyLabTask } from '@/types/content'

export const pack01Basics: PyLabTask[] = [
  {
    id: 'inspect-value',
    packId: 'basics-core',
    lessonSlug: 'python-values-types',
    title: '先判断类型与可变性',
    level: '入门',
    minutes: 6,
    prompt:
      '写一个 inspect_value(value)，返回 {"kind": 类型标签, "mutable": 是否可变}。它专门纠正三个常见易错点：bool 是 int 的子类、None 的 type(value).__name__ 是 NoneType 而本题约定标签为 "none"、list / dict / set / bytearray 可以原地修改而其余常见内置类型不可变。',
    requirements: [
      'None 归为 "none"；bool 必须先于 int 判断，归为 "bool"。',
      'int、float、str、list、dict、set、tuple 分别返回同名标签；其他类型用 type(value).__name__ 兜底（如 frozenset、bytearray、Decimal）。',
      '只有 list、dict、set、bytearray 的 mutable 为 True，其余（含自定义类实例）为 False。',
      '返回新字典，键固定为 kind 与 mutable。',
    ],
    entry: 'inspect_value',
    starter: `def inspect_value(value):
    # 先处理 None，再想清楚 bool 应该在 int 之前还是之后
    # 可变性可以单独用 isinstance 判断
    pass`,
    hint:
      "类型标签用 if / elif 链：None → bool → int → float → str → list → dict → set → tuple，最后 else 用 type(value).__name__。可变性不要和标签混在一起，单独写 isinstance(value, (list, dict, set, bytearray))。",
    solution: `def inspect_value(value):
    if value is None:
        kind = 'none'
    elif isinstance(value, bool):
        kind = 'bool'
    elif isinstance(value, int):
        kind = 'int'
    elif isinstance(value, float):
        kind = 'float'
    elif isinstance(value, str):
        kind = 'str'
    elif isinstance(value, list):
        kind = 'list'
    elif isinstance(value, dict):
        kind = 'dict'
    elif isinstance(value, set):
        kind = 'set'
    elif isinstance(value, tuple):
        kind = 'tuple'
    else:
        kind = type(value).__name__
    mutable = isinstance(value, (list, dict, set, bytearray))
    return {'kind': kind, 'mutable': mutable}`,
    explanation:
      'bool 继承自 int，所以 isinstance(True, int) 是 True，特例必须先拦。可变性描述的是“对象能不能原地改”，和类型名是两件事：bytearray 是可变序列，frozenset 是不可变集合，分开判断才不会互相牵连。',
    tests: [
      {
        name: 'None、bool、int、float 分开归类',
        code: `first = entry(None)
second = entry(True)
assert_eq(first, {'kind': 'none', 'mutable': False})
assert_eq(second, {'kind': 'bool', 'mutable': False})
assert_true(first is not second)
assert_true(entry(True) is not second)
assert_true(first['mutable'] is False)
assert_eq(entry(7), {'kind': 'int', 'mutable': False})
assert_eq(entry(7.0), {'kind': 'float', 'mutable': False})`,
      },
      {
        name: 'str 与 tuple 不可变，list 与 dict 可变',
        code: `assert_eq(entry('abc'), {'kind': 'str', 'mutable': False})
assert_eq(entry((1, 2)), {'kind': 'tuple', 'mutable': False})
assert_eq(entry([1, 2]), {'kind': 'list', 'mutable': True})
assert_eq(entry({'a': 1}), {'kind': 'dict', 'mutable': True})
assert_true(entry([1, 2])['mutable'] is True)`,
      },
      {
        name: 'set 与 bytearray 可变，frozenset 走类型名兜底',
        code: `assert_eq(entry({1, 2}), {'kind': 'set', 'mutable': True})
assert_eq(entry(bytearray(b'ab')), {'kind': 'bytearray', 'mutable': True})
assert_eq(entry(frozenset({1})), {'kind': 'frozenset', 'mutable': False})`,
      },
      {
        name: 'bool 是 int 子类但不能被认成 int',
        code: `assert_eq([entry(False)['kind'], entry(True)['kind'], entry(0)['kind']], ['bool', 'bool', 'int'])`,
      },
      {
        name: '自定义类实例用类名兜底且默认不可变',
        code: `class Point:
    pass

assert_eq(entry(Point()), {'kind': 'Point', 'mutable': False})`,
      },
    ],
  },
  {
    id: 'normalize-tags',
    packId: 'basics-core',
    lessonSlug: 'python-strings-formatting',
    title: '清洗混杂的标签文本',
    level: '入门',
    minutes: 6,
    prompt:
      '表单里的标签常常是一串混杂文本：中英文逗号、分号、多余空格和大小写重复。写 normalize_tags(raw)，把它拆成干净的标签列表：去空白、丢空项、忽略大小写去重，并保留第一次出现的写法。',
    requirements: [
      'raw 必须是 str，否则抛出 TypeError。',
      '英文逗号、中文逗号、英文分号、中文分号都当作分隔符。',
      '每个片段合并内部连续空白（空格、制表符、换行等）为单个空格，并去掉首尾空白；空片段直接丢弃。',
      '用 casefold 做大小写无关去重，保留第一次出现的原始拼写与顺序。',
      '返回新列表，不修改任何入参。',
    ],
    entry: 'normalize_tags',
    starter: `def normalize_tags(raw):
    # 先把全角逗号和分号统一成英文逗号
    # 再 split、清洗空白、去重
    pass`,
    hint:
      "raw.replace('，', ',') 先把中文逗号统一；' '.join(part.split()) 能一次完成“合并内部空白 + 去首尾空白”，空片段清洗后是空字符串，直接 continue。用 seen = set() 记录 cleaned.casefold()。",
    solution: `def normalize_tags(raw):
    if not isinstance(raw, str):
        raise TypeError('raw 必须是字符串')
    unified = raw.replace('，', ',').replace('；', ',').replace(';', ',')
    tags = []
    seen = set()
    for part in unified.split(','):
        cleaned = ' '.join(part.split())
        if not cleaned:
            continue
        key = cleaned.casefold()
        if key in seen:
            continue
        seen.add(key)
        tags.append(cleaned)
    return tags`,
    explanation:
      "字符串不可变，所以每一步清洗都是生成新串。先统一分隔符、再 split 成列表，逻辑最简单；' '.join(part.split()) 同时处理了制表符、换行和全角空格。用 casefold 而不是 lower，对 Unicode 大小写更准确。",
    tests: [
      {
        name: '英文逗号分隔、去空白、丢空项',
        code: `assert_eq(entry('Python, 数据分析, python ,, FastAPI'), ['Python', '数据分析', 'FastAPI'])`,
      },
      {
        name: '中文逗号与中英文分号都能分隔',
        code: `assert_eq(entry('  pandas；NumPy;  pandas， PYTHON  '), ['pandas', 'NumPy', 'PYTHON'])`,
      },
      {
        name: '内部连续空白合并成一个空格',
        code: `assert_eq(entry('data   science'), ['data science'])
assert_eq(entry('a' + chr(9) + 'b,' + 'c' + chr(10) + 'd'), ['a b', 'c d'])`,
      },
      {
        name: '只有分隔符或空白时返回空列表',
        code: `assert_eq(entry(' , ， ; '), [])
assert_eq(entry(''), [])
assert_raises(TypeError, entry, None)`,
      },
      {
        name: '去重忽略大小写并保留第一次的写法',
        code: `assert_eq(entry('API, api, Api, SDK'), ['API', 'SDK'])`,
      },
    ],
  },
  {
    id: 'paginate-items',
    packId: 'basics-core',
    lessonSlug: 'python-lists-tuples',
    title: '用切片实现分页',
    level: '入门',
    minutes: 7,
    prompt:
      '接口分页总绕不开页码换算。写 paginate_items(items, page, size)：page 从 1 开始，返回当前页的切片和翻页标记。要求支持任意可迭代对象，返回的 items 是新列表，不能反过来修改原数据。',
    requirements: [
      'page 与 size 必须是 int（bool 不算 int，抛 TypeError）；page < 1 或 size < 1 抛 ValueError。',
      'items 可以是列表、元组或生成器等任意可迭代对象。',
      '返回字典，键固定为 items、page、total_pages、has_prev、has_next。',
      'total_pages 为向上取整的页数，空输入时为 0；has_prev 表示前面还有页（page > 1 且 total_pages > 0），has_next 表示后面还有页（page < total_pages）。',
      '页码超过 total_pages 时返回空的 items，不报错；返回的 items 必须是独立的新列表。',
    ],
    entry: 'paginate_items',
    starter: `def paginate_items(items, page, size):
    # 先做参数校验，再把 items 转成列表
    # 计算 total_pages、start、has_prev 与 has_next
    pass`,
    hint:
      '先校验 page 和 size，注意用 isinstance(x, bool) 排除 True / False。列表化之后 total_pages = (len(values) + size - 1) // size，start = (page - 1) * size，切片 values[start:start + size] 自动处理越界。',
    solution: `def paginate_items(items, page, size):
    if isinstance(page, bool) or not isinstance(page, int):
        raise TypeError('page 必须是整数')
    if isinstance(size, bool) or not isinstance(size, int):
        raise TypeError('size 必须是整数')
    if page < 1:
        raise ValueError('page 必须从 1 开始')
    if size < 1:
        raise ValueError('size 必须大于 0')
    values = list(items)
    total_pages = (len(values) + size - 1) // size
    start = (page - 1) * size
    return {
        'items': values[start:start + size],
        'page': page,
        'total_pages': total_pages,
        'has_prev': page > 1 and total_pages > 0,
        'has_next': page < total_pages,
    }`,
    explanation:
      '切片左闭右开且越界不会报错，所以最后一页不用特殊处理。但切片做的是浅拷贝：它给出新列表，所以往返回的 items 里 append 不会影响原列表，不过里面的可变元素仍是共享引用。',
    tests: [
      {
        name: '第 2 页取到正确的切片与翻页标记',
        code: `assert_eq(entry([1, 2, 3, 4, 5], 2, 2), {'items': [3, 4], 'page': 2, 'total_pages': 3, 'has_prev': True, 'has_next': True})`,
      },
      {
        name: '末页与越界页的标记',
        code: `assert_eq(entry([1, 2, 3, 4, 5], 3, 2), {'items': [5], 'page': 3, 'total_pages': 3, 'has_prev': True, 'has_next': False})
assert_eq(entry([1, 2, 3, 4, 5], 4, 2), {'items': [], 'page': 4, 'total_pages': 3, 'has_prev': True, 'has_next': False})`,
      },
      {
        name: '空输入与生成器输入',
        code: `assert_eq(entry([], 1, 10), {'items': [], 'page': 1, 'total_pages': 0, 'has_prev': False, 'has_next': False})
assert_eq(entry([], 2, 10), {'items': [], 'page': 2, 'total_pages': 0, 'has_prev': False, 'has_next': False})
assert_eq(entry((x * x for x in range(1, 4)), 2, 2)['items'], [9])`,
      },
      {
        name: '返回的新列表不会改到原数据',
        code: `data = [1, 2, 3]
out = entry(data, 1, 2)
out['items'].append(99)
assert_eq(data, [1, 2, 3])
assert_true(out['items'] is not data)`,
      },
      {
        name: '非法参数抛出对应异常',
        code: `assert_raises(ValueError, entry, [1, 2], 0, 2)
assert_raises(ValueError, entry, [1, 2], -1, 2)
assert_raises(ValueError, entry, [1, 2], 1, 0)
assert_raises(ValueError, entry, [1, 2], 1, -1)
assert_raises(TypeError, entry, [1, 2], True, 2)
assert_raises(TypeError, entry, [1, 2], 1, 2.5)`,
      },
    ],
  },
  {
    id: 'merge-carts',
    packId: 'basics-core',
    lessonSlug: 'python-dicts-sets',
    title: '合并多份购物车',
    level: '入门',
    minutes: 7,
    prompt:
      '用户未登录时加购存在本地，登录后要把本地购物车和账户购物车合并。写 merge_carts(*carts)：把多份 {商品名: 数量} 相加，数量小于等于 0 的商品不进入结果，并且不能修改任何传入的字典。',
    requirements: [
      '每个参数都必须是 dict，否则抛 TypeError。',
      '商品名必须是非空、非纯空白的 str，否则抛 ValueError；数量必须是 int（bool 不算 int），否则抛 TypeError。',
      '同一商品的数量累加；最终数量 <= 0 的商品从结果中移除。',
      '返回新字典，保留每个商品第一次出现的顺序；不修改传入的字典。',
      '不传参数或全部为空字典时返回 {}。',
    ],
    entry: 'merge_carts',
    starter: `def merge_carts(*carts):
    # 累加到一个新的 merged 字典
    # 最后用字典推导式过滤掉数量 <= 0 的商品
    pass`,
    hint:
      '用 merged.get(product, 0) + quantity 累加；校验放在累加之前。最后 return {name: qty for name, qty in merged.items() if qty > 0}。字典推导式会生成新字典并保持 merged 的插入顺序，首次出现的 key 位置不会因为再次赋值而改变。',
    solution: `def merge_carts(*carts):
    merged = {}
    for cart in carts:
        if not isinstance(cart, dict):
            raise TypeError('每个购物车必须是 dict')
        for product, quantity in cart.items():
            if not isinstance(product, str) or not product.strip():
                raise ValueError('商品名必须是非空字符串')
            if isinstance(quantity, bool) or not isinstance(quantity, int):
                raise TypeError('数量必须是整数')
            merged[product] = merged.get(product, 0) + quantity
    return {product: quantity for product, quantity in merged.items() if quantity > 0}`,
    explanation:
      '字典按 key 哈希查找，累加是 O(1)，整体 O(总条目数)。给已存在的 key 重新赋值不会改变它的插入位置，所以结果顺序就是商品第一次出现的顺序。全程只写新字典 merged，入参自然不受影响。',
    tests: [
      {
        name: '合并多份购物车并保留首次出现顺序',
        code: `result = entry({'apple': 2, 'banana': 1}, {'banana': 3, 'cherry': 4})
assert_eq(result, {'apple': 2, 'banana': 4, 'cherry': 4})
assert_eq(list(result), ['apple', 'banana', 'cherry'])`,
      },
      {
        name: '数量抵消为 0 或负数时移除',
        code: `assert_eq(entry({'a': 2, 'b': 1}, {'a': -1}), {'a': 1, 'b': 1})
assert_eq(entry({'a': 2}, {'a': -2}, {'c': 0}), {})`,
      },
      {
        name: '不修改传入的字典',
        code: `first = {'a': 2}
second = {'a': 1, 'b': 3}
out = entry(first, second)
assert_eq(first, {'a': 2})
assert_eq(second, {'a': 1, 'b': 3})
assert_true(out is not first)`,
      },
      {
        name: '没有参数或空字典返回空字典',
        code: `assert_eq(entry(), {})
assert_eq(entry({}, {}), {})`,
      },
      {
        name: '校验类型与商品名',
        code: `assert_raises(TypeError, entry, {'a': True})
assert_raises(TypeError, entry, {'a': 1.5})
assert_raises(TypeError, entry, ['a'])
assert_raises(ValueError, entry, {'  ': 1})
assert_raises(ValueError, entry, {123: 1})
assert_raises(ValueError, entry, {None: 1})`,
      },
    ],
  },
]
