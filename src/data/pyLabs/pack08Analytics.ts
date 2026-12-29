import type { PyLabTask } from '@/types/content'

export const pack08Analytics: PyLabTask[] = [
  {
    id: 'select-paid-rows',
    packId: 'data-analytics',
    lessonSlug: 'python-pandas-model',
    title: '像 DataFrame 一样筛选并派生列',
    level: '入门',
    minutes: 6,
    prompt:
      '浏览器里没有 pandas，但数据模型是相通的。写 select_paid_rows(rows, min_quantity, region=None)：模拟 `df.loc[mask, cols].assign(...).reset_index(drop=True)` 的行为——不修改传入的 rows，筛选出 status 为 paid 且 quantity >= min_quantity 的行，可选按地区过滤，为每行派生 amount_cents 与从 0 开始的新行号 index，返回新列表。',
    requirements: [
      'rows 是字典列表，每行包含 order_id、status、region、quantity、unit_price_cents；不得修改 rows 或其中的字典。',
      'min_quantity 必须是 int（bool 不算）且 >= 1，否则抛 ValueError；region 为 None 表示不过滤地区，否则按 region 精确匹配。',
      '只保留 status == "paid" 且 quantity >= min_quantity 的行；quantity 不是 int（bool 不算）或 <= 0 的数据行直接跳过，不抛错。',
      '每行输出新字典，包含原行全部字段，再派生 amount_cents = unit_price_cents * quantity，以及从 0 递增的 index。',
      '输出顺序与输入顺序一致；没有匹配行时返回空列表。',
    ],
    entry: 'select_paid_rows',
    starter: `def select_paid_rows(rows, min_quantity, region=None):
    # 校验 min_quantity
    # 逐个检查数据行，构造新字典，不要修改原行
    pass`,
    hint:
      "先校验 min_quantity：isinstance(min_quantity, bool) or not isinstance(min_quantity, int) or min_quantity < 1 时抛 ValueError。遍历 rows 时用 dict(row) 复制，再检查 status == 'paid'、quantity 是否为合法 int、region 条件。用 len(result) 作为 index，append 新字典。",
    solution: `def select_paid_rows(rows, min_quantity, region=None):
    if isinstance(min_quantity, bool) or not isinstance(min_quantity, int) or min_quantity < 1:
        raise ValueError('min_quantity 必须是大于等于 1 的整数')

    result = []
    for raw in rows:
        row = dict(raw)
        quantity = row.get('quantity')
        if row.get('status') != 'paid':
            continue
        if isinstance(quantity, bool) or not isinstance(quantity, int) or quantity <= 0:
            continue
        if quantity < min_quantity:
            continue
        if region is not None and row.get('region') != region:
            continue
        row['amount_cents'] = int(row['unit_price_cents']) * quantity
        row['index'] = len(result)
        result.append(row)
    return result`,
    explanation:
      'pandas 里 `df.loc[mask].assign(...).reset_index(drop=True)` 的关键是：不修改原表、按条件筛选、派生新列、重置行号。这里用 dict(row) 显式复制，对应 Copy-on-Write 下“修改发生在副本上”；用 len(result) 生成新行号，对应 reset_index(drop=True)。校验 min_quantity 抛错、脏数据行跳过，则分别对应参数边界与数据边界。',
    tests: [
      {
        name: '筛选 paid 且数量达标，并派生金额与新行号',
        code: `rows = [
    {'order_id': 'A', 'status': 'paid', 'region': '华东', 'quantity': 2, 'unit_price_cents': 1500},
    {'order_id': 'B', 'status': 'refunded', 'region': '华东', 'quantity': 3, 'unit_price_cents': 1000},
    {'order_id': 'C', 'status': 'paid', 'region': '华南', 'quantity': 1, 'unit_price_cents': 500},
    {'order_id': 'D', 'status': 'paid', 'region': '华东', 'quantity': 3, 'unit_price_cents': 200},
]
result = entry(rows, 2)
assert_eq([r['order_id'] for r in result], ['A', 'D'])
assert_eq([r['amount_cents'] for r in result], [3000, 600])
assert_eq([r['index'] for r in result], [0, 1])
assert_eq(result[0]['region'], '华东')`,
      },
      {
        name: '不修改输入行，且可叠加地区过滤',
        code: `rows = [
    {'order_id': 'A', 'status': 'paid', 'region': '华东', 'quantity': 2, 'unit_price_cents': 1500},
    {'order_id': 'D', 'status': 'paid', 'region': '华东', 'quantity': 3, 'unit_price_cents': 200},
]
snapshot = [dict(row) for row in rows]
result = entry(rows, 1, region='华东')
assert_eq([r['order_id'] for r in result], ['A', 'D'])
assert_eq(rows, snapshot)
assert_true(all('amount_cents' not in row and 'index' not in row for row in rows))
assert_eq(entry(rows, 1, region='华北'), [])`,
      },
      {
        name: '脏数据行跳过，空输入返回空列表',
        code: `rows = [
    {'order_id': 'A', 'status': 'paid', 'region': '华东', 'quantity': True, 'unit_price_cents': 100},
    {'order_id': 'B', 'status': 'paid', 'region': '华东', 'quantity': 0, 'unit_price_cents': 100},
    {'order_id': 'C', 'status': 'paid', 'region': '华东', 'quantity': '2', 'unit_price_cents': 100},
    {'order_id': 'D', 'status': 'cancelled', 'region': '华东', 'quantity': 2, 'unit_price_cents': 100},
    {'order_id': 'E', 'status': 'paid', 'region': '华东', 'quantity': 2, 'unit_price_cents': 100},
]
result = entry(rows, 1)
assert_eq([r['order_id'] for r in result], ['E'])
assert_eq(result[0]['index'], 0)
assert_eq(entry([], 1), [])`,
      },
      {
        name: '非法 min_quantity 抛 ValueError',
        code: `rows = [{'order_id': 'A', 'status': 'paid', 'region': '华东', 'quantity': 2, 'unit_price_cents': 100}]
assert_raises(ValueError, entry, rows, 0)
assert_raises(ValueError, entry, rows, -1)
assert_raises(ValueError, entry, rows, True)
assert_raises(ValueError, entry, rows, '2')`,
      },
    ],
  },
  {
    id: 'clean-order-row',
    packId: 'data-analytics',
    lessonSlug: 'python-data-cleaning',
    title: '清洗一行订单并只报第一个拒绝原因',
    level: '进阶',
    minutes: 8,
    prompt:
      '写 clean_order_row(raw, valid_skus)：按固定顺序校验并规范化一行原始订单字典。全部通过时返回 {"ok": True, "row": 清洗后的字典}；任何一项失败立即返回 {"ok": False, "reason": 第一个拒绝代码}，后续规则不再覆盖。金额用 Decimal 精确转成整数“分”，缺失地区或渠道填“未知”，渠道统一小写。',
    requirements: [
      '校验顺序固定为：order_id → order_date → updated_at → sku → quantity → unit_price → status。',
      'order_id 去空白转大写，必须匹配 ORD- 加 5 位数字，否则 invalid_order_id；order_date 只接受零填充 YYYY-MM-DD 或 YYYY/MM/DD，合法时统一为 YYYY-MM-DD，否则 invalid_order_date。',
      'updated_at 只接受 YYYY-MM-DDTHH:MM:SS，合法时保留原字符串，否则 invalid_updated_at。',
      'sku 去空白转大写：为空 missing_sku，不在 valid_skus unknown_sku；quantity 去空白后必须是纯 ASCII 数字且 > 0，否则 invalid_quantity。',
      'unit_price 去掉 ¥、￥、$ 与合法千分位逗号后，必须是最多两位小数的非负十进制数（拒绝科学计数法、负数、NaN、Infinity），否则 invalid_unit_price；成功时 row["unit_price_cents"] 为整数分，不再保留 unit_price 原键。',
      'status 去空白转小写并映射 refund→refunded、canceled→cancelled，只允许 paid/refunded/cancelled，否则 invalid_status。',
      'region 去空白为空填“未知”；channel 去空白转小写，为空填“未知”。返回的 row 键为 order_id、order_date、sku、quantity、unit_price_cents、region、channel、status、updated_at。',
    ],
    entry: 'clean_order_row',
    starter: `from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
import re


def clean_order_row(raw, valid_skus):
    # 按固定顺序逐项校验，失败立刻 return {'ok': False, 'reason': ...}
    # 全部通过后返回 {'ok': True, 'row': {...}}
    pass`,
    hint:
      "用 raw.get(字段, '') 取值并 str(...).strip()。日期用 datetime.strptime 并配合 re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}') 等正则拒绝非零填充写法；正则里的数字一律写 [0-9] 而不是 \\d，避免全角数字混入。价格先删货币符号，再用正则 r'^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\\.[0-9]{1,2})?$' 校验，之后 Decimal 去掉逗号乘 100。每个 if 不满足就立刻 return，保证只报第一个原因。",
    solution: `from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
import re


ORDER_ID = re.compile(r'^ORD-[0-9]{5}$')
DATE_DASH = re.compile(r'^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
DATE_SLASH = re.compile(r'^[0-9]{4}/[0-9]{2}/[0-9]{2}$')
UPDATED_AT = re.compile(r'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}$')
PRICE = re.compile(r'^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\\.[0-9]{1,2})?$')
STATUS = {
    'paid': 'paid',
    'refunded': 'refunded',
    'refund': 'refunded',
    'cancelled': 'cancelled',
    'canceled': 'cancelled',
}


def _text(raw, key):
    value = raw.get(key, '')
    return '' if value is None else str(value).strip()


def clean_order_row(raw, valid_skus):
    order_id = _text(raw, 'order_id').upper()
    if not ORDER_ID.fullmatch(order_id):
        return {'ok': False, 'reason': 'invalid_order_id'}

    date_text = _text(raw, 'order_date')
    order_date = None
    for pattern, fmt in ((DATE_DASH, '%Y-%m-%d'), (DATE_SLASH, '%Y/%m/%d')):
        if pattern.fullmatch(date_text):
            try:
                order_date = datetime.strptime(date_text, fmt).date().isoformat()
            except ValueError:
                order_date = None
            break
    if order_date is None:
        return {'ok': False, 'reason': 'invalid_order_date'}

    updated_at = _text(raw, 'updated_at')
    if not UPDATED_AT.fullmatch(updated_at):
        return {'ok': False, 'reason': 'invalid_updated_at'}
    try:
        datetime.strptime(updated_at, '%Y-%m-%dT%H:%M:%S')
    except ValueError:
        return {'ok': False, 'reason': 'invalid_updated_at'}

    sku = _text(raw, 'sku').upper()
    if not sku:
        return {'ok': False, 'reason': 'missing_sku'}
    if sku not in {str(item).upper() for item in valid_skus}:
        return {'ok': False, 'reason': 'unknown_sku'}

    quantity_text = _text(raw, 'quantity')
    if not quantity_text.isascii() or not quantity_text.isdigit() or int(quantity_text) <= 0:
        return {'ok': False, 'reason': 'invalid_quantity'}
    quantity = int(quantity_text)

    price_text = _text(raw, 'unit_price')
    for symbol in ('¥', '￥', '$'):
        price_text = price_text.replace(symbol, '')
    price_text = price_text.strip()
    if not PRICE.fullmatch(price_text):
        return {'ok': False, 'reason': 'invalid_unit_price'}
    value = Decimal(price_text.replace(',', ''))
    if value < 0:
        return {'ok': False, 'reason': 'invalid_unit_price'}
    unit_price_cents = int((value * 100).to_integral_value(rounding=ROUND_HALF_UP))

    status = STATUS.get(_text(raw, 'status').lower())
    if status is None:
        return {'ok': False, 'reason': 'invalid_status'}

    region = _text(raw, 'region') or '未知'
    channel = _text(raw, 'channel').lower() or '未知'
    return {
        'ok': True,
        'row': {
            'order_id': order_id,
            'order_date': order_date,
            'sku': sku,
            'quantity': quantity,
            'unit_price_cents': unit_price_cents,
            'region': region,
            'channel': channel,
            'status': status,
            'updated_at': updated_at,
        },
    }`,
    explanation:
      '清洗函数最重要的是“顺序固定、只报第一个原因、失败不继续”。每个字段先规范化再校验，价格用正则限制十进制写法、再用 Decimal 转整数分，避免浮点误差和科学计数法混入。缺失维度不拒绝，而是填充“未知”；渠道统一小写，避免 ONLINE 与 online 在透视表里被当成两个渠道。',
    tests: [
      {
        name: '规范化合法订单并转换为整数分',
        code: `raw = {
    'order_id': ' ord-00042 ',
    'order_date': '2026/02/09',
    'updated_at': '2026-02-09T10:30:00',
    'sku': ' sku-1001 ',
    'quantity': ' 2 ',
    'unit_price': '¥1,234.50',
    'region': '  ',
    'channel': ' ONLINE ',
    'status': 'PAID',
}
result = entry(raw, {'SKU-1001'})
assert_eq(result['ok'], True)
assert_eq(result['row'], {
    'order_id': 'ORD-00042',
    'order_date': '2026-02-09',
    'sku': 'SKU-1001',
    'quantity': 2,
    'unit_price_cents': 123450,
    'region': '未知',
    'channel': 'online',
    'status': 'paid',
    'updated_at': '2026-02-09T10:30:00',
})`,
      },
      {
        name: '状态别名与空渠道、零单价、千分位价格',
        code: `base = {
    'order_id': 'ORD-00007',
    'order_date': '2026-01-05',
    'updated_at': '2026-01-05T09:00:00',
    'sku': 'SKU-2001',
    'quantity': '3',
    'unit_price': '1,000',
    'region': '华东',
    'channel': '',
    'status': 'Refund',
}
result = entry(base, {'SKU-2001'})
assert_eq(result['ok'], True)
assert_eq(result['row']['unit_price_cents'], 100000)
assert_eq(result['row']['status'], 'refunded')
assert_eq(result['row']['channel'], '未知')
free = dict(base, unit_price='0', status='canceled')
assert_eq(entry(free, {'SKU-2001'})['row']['unit_price_cents'], 0)
assert_eq(entry(free, {'SKU-2001'})['row']['status'], 'cancelled')
big = dict(base, unit_price='123456789.99')
assert_eq(entry(big, {'SKU-2001'})['ok'], True)
assert_eq(entry(big, {'SKU-2001'})['row']['unit_price_cents'], 12345678999)
huge = dict(base, unit_price='100000000')
assert_eq(entry(huge, {'SKU-2001'})['row']['unit_price_cents'], 10000000000)`,
      },
      {
        name: '按固定顺序只返回第一个拒绝原因',
        code: `valid = {
    'order_id': 'ORD-00001',
    'order_date': '2026-01-05',
    'updated_at': '2026-01-05T10:00:00',
    'sku': 'SKU-1001',
    'quantity': '2',
    'unit_price': '19.90',
    'region': '华东',
    'channel': 'online',
    'status': 'paid',
}
skus = {'SKU-1001'}
assert_eq(entry({**valid, 'order_id': 'BAD', 'order_date': 'x', 'status': 'weird'}, skus), {'ok': False, 'reason': 'invalid_order_id'})
assert_eq(entry({**valid, 'order_date': '2026-02-30', 'updated_at': 'bad'}, skus), {'ok': False, 'reason': 'invalid_order_date'})
assert_eq(entry({**valid, 'updated_at': '2026-01-05 10:00:00', 'sku': ''}, skus), {'ok': False, 'reason': 'invalid_updated_at'})
assert_eq(entry({**valid, 'sku': '  ', 'quantity': '0'}, skus), {'ok': False, 'reason': 'missing_sku'})
assert_eq(entry({**valid, 'sku': 'SKU-9999', 'quantity': '0'}, skus), {'ok': False, 'reason': 'unknown_sku'})
assert_eq(entry({**valid, 'quantity': '1.5', 'unit_price': 'abc'}, skus), {'ok': False, 'reason': 'invalid_quantity'})
assert_eq(entry({**valid, 'unit_price': '-1', 'status': 'weird'}, skus), {'ok': False, 'reason': 'invalid_unit_price'})
assert_eq(entry({**valid, 'status': 'pending'}, skus), {'ok': False, 'reason': 'invalid_status'})`,
      },
      {
        name: '严格拒绝非法日期与非法价格格式',
        code: `base = {
    'order_id': 'ORD-00001',
    'order_date': '2026-1-5',
    'updated_at': '2026-01-05T10:00:00',
    'sku': 'SKU-1001',
    'quantity': '1',
    'unit_price': '19.90',
    'region': '华东',
    'channel': 'online',
    'status': 'paid',
}
skus = {'SKU-1001'}
assert_eq(entry(base, skus)['reason'], 'invalid_order_date')
for bad_price in ('12.345', '1.005', '1e3', '12,34', '¥', 'NaN', 'Infinity', '１９.９０'):
    result = entry({**base, 'order_date': '2026-01-05', 'unit_price': bad_price}, skus)
    assert_eq(result, {'ok': False, 'reason': 'invalid_unit_price'})
for bad_quantity in ('0', '-1', '1.5', '２', ''):
    result = entry({**base, 'order_date': '2026-01-05', 'quantity': bad_quantity}, skus)
    assert_eq(result, {'ok': False, 'reason': 'invalid_quantity'})
for bad_id in ('ORD-００００１', 'ORD-１２３４５'):
    result = entry({**base, 'order_date': '2026-01-05', 'order_id': bad_id}, skus)
    assert_eq(result, {'ok': False, 'reason': 'invalid_order_id'})
for bad_date in ('２０２６-01-05', '２０２６/０１/０５'):
    result = entry({**base, 'order_date': bad_date}, skus)
    assert_eq(result, {'ok': False, 'reason': 'invalid_order_date'})
result = entry({**base, 'order_date': '2026-01-05', 'updated_at': '２０２６-01-05T10:00:00'}, skus)
assert_eq(result, {'ok': False, 'reason': 'invalid_updated_at'})`,
      },
    ],
  },
  {
    id: 'aggregate-kpis',
    packId: 'data-analytics',
    lessonSlug: 'python-groupby-merge',
    title: '用整数分计算经营 KPI 与品类汇总',
    level: '进阶',
    minutes: 8,
    prompt:
      '写 aggregate_kpis(orders)：输入是已经清洗并连接好商品成本的订单列表，每行包含 status、quantity、unit_price_cents、unit_cost_cents、category。按统一口径返回整体 KPI 与按品类净收入降序的明细：paid 计入收入/成本/销量，refunded 冲减，cancelled 只计订单数；所有金额用整数分，AOV 与比率用 Decimal 四舍五入（AOV 到分，比率保留 4 位小数）。',
    requirements: [
      '返回 {"kpis": {...}, "by_category": [...]}；遇到未知 status 抛 ValueError。',
      'kpis 必须包含 valid_orders、paid_orders、refunded_orders、cancelled_orders、gross_units、net_units、paid_revenue_cents、refunded_amount_cents、gross_revenue_cents、net_revenue_cents、gross_profit_cents、net_profit_cents、aov_cents、refund_rate、net_margin。',
      '成交额 gross_revenue_cents = paid 订单金额 + refunded 订单原成交金额；净收入 = paid 金额 − refunded 金额；成交销量 gross_units 只含 paid 与 refunded，净销量 = paid 数量 − refunded 数量。',
      'gross_profit_cents 是 paid 与 refunded 订单的（成交金额 − 成本）之和；net_profit_cents 是 paid 毛利 − refunded 毛利。',
      'aov_cents = 成交额 ÷ 成交订单数（paid + refunded），用 Decimal ROUND_HALF_UP 到整数分；分母为 0 时为 0。refund_rate = 已退款金额 ÷ 成交额，net_margin = 净毛利 ÷ 净收入，均用 Decimal ROUND_HALF_UP 保留 4 位小数，分母为 0 时为 0.0。',
      'by_category 每项包含 category、orders、sale_orders、gross_units、net_units、gross_revenue_cents、refunded_amount_cents、net_revenue_cents、net_profit_cents、net_margin；按 net_revenue_cents 降序、category 升序排序；空输入返回空列表。',
    ],
    entry: 'aggregate_kpis',
    starter: `from decimal import Decimal, ROUND_HALF_UP


def aggregate_kpis(orders):
    # 按 status 分别累计金额、成本与销量
    # 用 Decimal 计算 aov_cents、refund_rate、net_margin
    # 按品类汇总并按净收入降序、品类名升序排序
    pass`,
    hint:
      "先遍历一遍校验 status 并累计整体金额与销量；sign 映射 {'paid': 1, 'refunded': -1, 'cancelled': 0}。成本与毛利只对 is_sale（paid/refunded）累计。比率用 Decimal(分子) / Decimal(分母) 再 quantize(Decimal('0.0001'), rounding=ROUND_HALF_UP)。品类字典按 category 累加，最后用 sorted(..., key=lambda item: (-item['net_revenue_cents'], item['category']))。",
    solution: `from decimal import Decimal, ROUND_HALF_UP


SIGN = {'paid': 1, 'refunded': -1, 'cancelled': 0}


def _ratio(numerator, denominator, places='0.0001'):
    if denominator == 0:
        return 0.0
    value = (Decimal(numerator) / Decimal(denominator)).quantize(Decimal(places), rounding=ROUND_HALF_UP)
    return float(value)


def aggregate_kpis(orders):
    totals = {
        'valid_orders': 0,
        'paid_orders': 0,
        'refunded_orders': 0,
        'cancelled_orders': 0,
        'gross_units': 0,
        'net_units': 0,
        'paid_revenue_cents': 0,
        'refunded_amount_cents': 0,
        'gross_profit_cents': 0,
        'net_profit_cents': 0,
    }
    categories = {}
    for order in orders:
        status = order.get('status')
        if status not in SIGN:
            raise ValueError(f'未知订单状态：{status!r}')
        quantity = int(order['quantity'])
        gross = int(order['unit_price_cents']) * quantity
        cost = int(order['unit_cost_cents']) * quantity
        profit = gross - cost
        sign = SIGN[status]
        is_sale = status != 'cancelled'

        totals['valid_orders'] += 1
        totals[f'{status}_orders'] += 1
        totals['net_units'] += quantity * sign
        totals['net_profit_cents'] += profit * sign
        if is_sale:
            totals['gross_units'] += quantity
            totals['gross_profit_cents'] += profit
        if status == 'paid':
            totals['paid_revenue_cents'] += gross
        elif status == 'refunded':
            totals['refunded_amount_cents'] += gross

        bucket = categories.setdefault(order['category'], {
            'category': order['category'],
            'orders': 0,
            'sale_orders': 0,
            'gross_units': 0,
            'net_units': 0,
            'gross_revenue_cents': 0,
            'refunded_amount_cents': 0,
            'net_revenue_cents': 0,
            'net_profit_cents': 0,
        })
        bucket['orders'] += 1
        bucket['net_units'] += quantity * sign
        bucket['net_profit_cents'] += profit * sign
        if is_sale:
            bucket['sale_orders'] += 1
            bucket['gross_units'] += quantity
            bucket['gross_revenue_cents'] += gross
        if status == 'refunded':
            bucket['refunded_amount_cents'] += gross
        bucket['net_revenue_cents'] += gross * sign

    paid_revenue = totals['paid_revenue_cents']
    refunded_amount = totals['refunded_amount_cents']
    gross_revenue = paid_revenue + refunded_amount
    net_revenue = paid_revenue - refunded_amount
    sale_orders = totals['paid_orders'] + totals['refunded_orders']

    kpis = {
        'valid_orders': totals['valid_orders'],
        'paid_orders': totals['paid_orders'],
        'refunded_orders': totals['refunded_orders'],
        'cancelled_orders': totals['cancelled_orders'],
        'gross_units': totals['gross_units'],
        'net_units': totals['net_units'],
        'paid_revenue_cents': paid_revenue,
        'refunded_amount_cents': refunded_amount,
        'gross_revenue_cents': gross_revenue,
        'net_revenue_cents': net_revenue,
        'gross_profit_cents': totals['gross_profit_cents'],
        'net_profit_cents': totals['net_profit_cents'],
        'aov_cents': 0 if sale_orders == 0 else int(
            (Decimal(gross_revenue) / Decimal(sale_orders)).quantize(Decimal('1'), rounding=ROUND_HALF_UP)
        ),
        'refund_rate': _ratio(refunded_amount, gross_revenue),
        'net_margin': _ratio(totals['net_profit_cents'], net_revenue),
    }

    by_category = []
    for bucket in categories.values():
        bucket['net_margin'] = _ratio(bucket['net_profit_cents'], bucket['net_revenue_cents'])
        by_category.append(bucket)
    by_category.sort(key=lambda item: (-item['net_revenue_cents'], item['category']))
    return {'kpis': kpis, 'by_category': by_category}`,
    explanation:
      '把状态映射成符号后，“已取消不计、退款冲减”就统一成乘法；成交额与成交订单数只统计曾经成交的 paid + refunded，因此 AOV 不会把取消订单算进分母。所有金额保持整数分，只有比率在最后一步用 Decimal 做除法并显式四舍五入。品类表按净收入降序、品类名升序稳定排序，与 pandas 版本的 sort_values 规则一致。',
    tests: [
      {
        name: '样例 KPI 与品类排序、守恒',
        code: `orders = [
    {'status': 'paid', 'quantity': 2, 'unit_price_cents': 20000, 'unit_cost_cents': 10000, 'category': '数码'},
    {'status': 'cancelled', 'quantity': 1, 'unit_price_cents': 6000, 'unit_cost_cents': 3000, 'category': '家居'},
    {'status': 'refunded', 'quantity': 1, 'unit_price_cents': 20000, 'unit_cost_cents': 10000, 'category': '数码'},
    {'status': 'paid', 'quantity': 3, 'unit_price_cents': 6000, 'unit_cost_cents': 3000, 'category': '家居'},
]
result = entry(orders)
k = result['kpis']
assert_eq(k['valid_orders'], 4)
assert_eq((k['paid_orders'], k['refunded_orders'], k['cancelled_orders']), (2, 1, 1))
assert_eq(k['paid_revenue_cents'], 58000)
assert_eq(k['refunded_amount_cents'], 20000)
assert_eq(k['gross_revenue_cents'], 78000)
assert_eq(k['net_revenue_cents'], 38000)
assert_eq(k['gross_profit_cents'], 39000)
assert_eq(k['net_profit_cents'], 19000)
assert_eq((k['gross_units'], k['net_units']), (6, 4))
assert_eq(k['aov_cents'], 26000)
assert_eq(k['refund_rate'], 0.2564)
assert_eq(k['net_margin'], 0.5)
by = result['by_category']
assert_eq([item['category'] for item in by], ['数码', '家居'])
assert_eq([item['net_revenue_cents'] for item in by], [20000, 18000])
assert_eq(sum(item['net_revenue_cents'] for item in by), k['net_revenue_cents'])`,
      },
      {
        name: '空输入与分母为零不报错',
        code: `empty = entry([])
assert_eq(empty['by_category'], [])
assert_eq(empty['kpis']['valid_orders'], 0)
assert_eq(empty['kpis']['aov_cents'], 0)
assert_eq(empty['kpis']['refund_rate'], 0.0)
assert_eq(empty['kpis']['net_margin'], 0.0)
only_cancelled = entry([
    {'status': 'cancelled', 'quantity': 2, 'unit_price_cents': 500, 'unit_cost_cents': 200, 'category': '服饰'},
])
assert_eq(only_cancelled['kpis']['net_revenue_cents'], 0)
assert_eq(only_cancelled['kpis']['aov_cents'], 0)
assert_eq(only_cancelled['kpis']['net_margin'], 0.0)
assert_eq(only_cancelled['by_category'][0]['sale_orders'], 0)`,
      },
      {
        name: 'ROUND_HALF_UP 处理 .5 分与 4 位小数',
        code: `orders = [
    {'status': 'paid', 'quantity': 1, 'unit_price_cents': 101, 'unit_cost_cents': 0, 'category': 'A'},
    {'status': 'paid', 'quantity': 1, 'unit_price_cents': 100, 'unit_cost_cents': 0, 'category': 'A'},
    {'status': 'refunded', 'quantity': 1, 'unit_price_cents': 1, 'unit_cost_cents': 0, 'category': 'B'},
]
k = entry(orders)['kpis']
# 成交额 = 202，成交订单 3 笔：202 / 3 = 67.333... -> 67
assert_eq(k['aov_cents'], 67)
# 净收入 = 200，净毛利 = 200 -> 1.0
assert_eq(k['net_margin'], 1.0)
orders2 = [
    {'status': 'paid', 'quantity': 1, 'unit_price_cents': 3, 'unit_cost_cents': 1, 'category': 'A'},
    {'status': 'paid', 'quantity': 1, 'unit_price_cents': 3, 'unit_cost_cents': 1, 'category': 'A'},
    {'status': 'paid', 'quantity': 1, 'unit_price_cents': 3, 'unit_cost_cents': 1, 'category': 'A'},
    {'status': 'refunded', 'quantity': 1, 'unit_price_cents': 2, 'unit_cost_cents': 1, 'category': 'B'},
]
k2 = entry(orders2)['kpis']
# 净收入 = 7，净毛利 = 5 -> 0.714285... -> 0.7143
assert_eq(k2['net_margin'], 0.7143)
# 成交额 = 11，成交订单 4 笔 -> 2.75 -> 3
assert_eq(k2['aov_cents'], 3)
orders3 = [
    {'status': 'paid', 'quantity': 1, 'unit_price_cents': 3, 'unit_cost_cents': 0, 'category': 'A'},
    {'status': 'paid', 'quantity': 1, 'unit_price_cents': 2, 'unit_cost_cents': 0, 'category': 'A'},
]
k3 = entry(orders3)['kpis']
# 成交额 = 5，成交订单 2 笔：5 / 2 = 2.5，ROUND_HALF_UP -> 3（银行家舍入会得 2）
assert_eq(k3['aov_cents'], 3)
margin_orders = [
    {'status': 'paid', 'quantity': 1, 'unit_price_cents': 32, 'unit_cost_cents': 31, 'category': 'A'},
]
k4 = entry(margin_orders)['kpis']
# 净收入 = 32，净毛利 = 1：1 / 32 = 0.03125，ROUND_HALF_UP -> 0.0313（银行家舍入会得 0.0312）
assert_eq(k4['net_margin'], 0.0313)
tie_orders = [
    {'status': 'paid', 'quantity': 1, 'unit_price_cents': 31, 'unit_cost_cents': 0, 'category': 'A'},
    {'status': 'refunded', 'quantity': 1, 'unit_price_cents': 1, 'unit_cost_cents': 0, 'category': 'B'},
]
k5 = entry(tie_orders)['kpis']
# 成交额 = 32，退款额 = 1：退款率 1 / 32 = 0.03125，ROUND_HALF_UP -> 0.0313
assert_eq(k5['refund_rate'], 0.0313)`,
      },
      {
        name: '未知状态抛 ValueError',
        code: `assert_raises(ValueError, entry, [
    {'status': 'pending', 'quantity': 1, 'unit_price_cents': 100, 'unit_cost_cents': 50, 'category': 'A'},
])
assert_raises(ValueError, entry, [
    {'status': 'paid', 'quantity': 1, 'unit_price_cents': 100, 'unit_cost_cents': 50, 'category': 'A'},
    {'status': 'refund', 'quantity': 1, 'unit_price_cents': 100, 'unit_cost_cents': 50, 'category': 'A'},
])`,
      },
    ],
  },
  {
    id: 'weekly-rolling',
    packId: 'data-analytics',
    lessonSlug: 'python-time-series',
    title: '补齐自然周并计算 4 周滚动均值',
    level: '进阶',
    minutes: 8,
    prompt:
      '写 weekly_rolling(records)：输入是 [{"date": "YYYY-MM-DD", "net_revenue_cents": int}, ...] 的订单记录（日期可以是任意一天，可能无序、可能有重复周、可能缺周）。按自然周（周一至周日）汇总净收入，补齐从最早周到最晚周之间的所有空周（净收入 0），再计算含当周的 4 周滚动均值（不足 4 周按实际周数），金额用 Decimal ROUND_HALF_UP 到整数分。',
    requirements: [
      'date 必须是合法的零填充 YYYY-MM-DD 字符串，否则抛 ValueError；net_revenue_cents 必须是 int（bool 不算），否则抛 ValueError；空列表返回 []。',
      '每条记录归入它所在自然周的周一（周一为 week_start），同一周的多条记录金额相加；记录顺序不影响结果。',
      '补齐最早周与最晚周之间的每一个周一，空周 net_revenue_cents 为 0；返回按 week_start 升序的列表，每项包含 week_start、net_revenue_cents、rolling_4w_revenue_cents。',
      'rolling_4w_revenue_cents[i] 是第 i 周及之前最多 4 个自然周（含当周）净收入的算术平均，用 Decimal 除法并 ROUND_HALF_UP 到整数分；负数与 .5 分也要正确舍入。',
    ],
    entry: 'weekly_rolling',
    starter: `from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP


def weekly_rolling(records):
    # 1) 解析日期并归到所在周的周一，汇总金额
    # 2) 生成完整周网格并补 0
    # 3) 计算含当周的 4 周滚动均值
    pass`,
    hint:
      "用 datetime.strptime(text, '%Y-%m-%d').date() 解析日期，先用正则 r'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' 检查格式（不要用 \\d，避免全角数字被 strptime 接受）。周一 = d - timedelta(days=d.weekday())。把汇总放进 dict[date, int]；用 while 循环从最早周一逐周加 7 天直到最晚周一生成完整序列。滚动均值用 sum(window) / Decimal(len(window)) 后 quantize(Decimal('1'), rounding=ROUND_HALF_UP)。",
    solution: `from datetime import date, datetime, timedelta
from decimal import Decimal, ROUND_HALF_UP
import re


DATE_PATTERN = re.compile(r'^[0-9]{4}-[0-9]{2}-[0-9]{2}$')


def weekly_rolling(records):
    totals = {}
    for record in records:
        text = record.get('date')
        amount = record.get('net_revenue_cents')
        if not isinstance(text, str) or not DATE_PATTERN.fullmatch(text):
            raise ValueError(f'日期非法：{text!r}')
        try:
            day = datetime.strptime(text, '%Y-%m-%d').date()
        except ValueError as exc:
            raise ValueError(f'日期非法：{text!r}') from exc
        if isinstance(amount, bool) or not isinstance(amount, int):
            raise ValueError(f'金额必须是整数分：{amount!r}')
        week_start = day - timedelta(days=day.weekday())
        totals[week_start] = totals.get(week_start, 0) + amount

    if not totals:
        return []

    first = min(totals)
    last = max(totals)
    weeks = []
    current = first
    while current <= last:
        weeks.append(current)
        current += timedelta(days=7)

    values = [totals.get(week, 0) for week in weeks]
    result = []
    for index, week in enumerate(weeks):
        window = values[max(0, index - 3) : index + 1]
        average = (Decimal(sum(window)) / Decimal(len(window))).quantize(Decimal('1'), rounding=ROUND_HALF_UP)
        result.append({
            'week_start': week.isoformat(),
            'net_revenue_cents': values[index],
            'rolling_4w_revenue_cents': int(average),
        })
    return result`,
    explanation:
      '滚动均值错得最多的地方是“先分组再 rolling”：缺失的周没有行，窗口会跨过空周去拿更早的数据。这里先生成从最早周到最晚周的完整周一序列，再按周取值补 0，窗口就严格对应连续的自然周。金额用整数分、均值用 Decimal 并 ROUND_HALF_UP，避免浮点误差与银行家舍入。',
    tests: [
      {
        name: '补齐空周并计算前 4 周滚动均值',
        code: `records = [
    {'date': '2026-01-05', 'net_revenue_cents': 40000},
    {'date': '2026-01-13', 'net_revenue_cents': -20000},
    {'date': '2026-01-27', 'net_revenue_cents': 18000},
]
result = entry(records)
assert_eq([item['week_start'] for item in result], ['2026-01-05', '2026-01-12', '2026-01-19', '2026-01-26'])
assert_eq([item['net_revenue_cents'] for item in result], [40000, -20000, 0, 18000])
assert_eq([item['rolling_4w_revenue_cents'] for item in result], [40000, 10000, 6667, 9500])`,
      },
      {
        name: '同一周多条记录合并，输入无序不影响结果',
        code: `records = [
    {'date': '2026-01-11', 'net_revenue_cents': 5000},
    {'date': '2026-01-05', 'net_revenue_cents': 10000},
    {'date': '2026-01-07', 'net_revenue_cents': 5000},
]
result = entry(records)
assert_eq(len(result), 1)
assert_eq(result[0]['week_start'], '2026-01-05')
assert_eq(result[0]['net_revenue_cents'], 20000)
assert_eq(result[0]['rolling_4w_revenue_cents'], 20000)
reordered = entry(list(reversed(records)))
assert_eq(reordered, result)`,
      },
      {
        name: '超过 4 周后窗口只保留最近 4 周，并正确舍入 .5 分与负数',
        code: `records = [
    {'date': '2026-01-05', 'net_revenue_cents': 1},
    {'date': '2026-01-12', 'net_revenue_cents': 1},
    {'date': '2026-01-19', 'net_revenue_cents': 1},
    {'date': '2026-01-26', 'net_revenue_cents': 2},
    {'date': '2026-02-02', 'net_revenue_cents': 0},
]
result = entry(records)
assert_eq([item['rolling_4w_revenue_cents'] for item in result], [1, 1, 1, 1, 1])
# 第 4 周 (1+1+1+2)/4 = 1.25 -> 1；第 5 周 (1+1+2+0)/4 = 1.0 -> 1
records = [
    {'date': '2026-01-05', 'net_revenue_cents': 2},
    {'date': '2026-01-12', 'net_revenue_cents': 0},
    {'date': '2026-01-19', 'net_revenue_cents': 0},
    {'date': '2026-01-26', 'net_revenue_cents': 0},
    {'date': '2026-02-02', 'net_revenue_cents': 0},
]
result = entry(records)
# 第 1 周 2；第 2 周 2/2=1；第 3 周 2/3=0.666->1；第 4 周 2/4=0.5->1；第 5 周窗口只剩 4 个 0 -> 0
assert_eq([item['rolling_4w_revenue_cents'] for item in result], [2, 1, 1, 1, 0])
neg = entry([
    {'date': '2026-01-05', 'net_revenue_cents': -1},
    {'date': '2026-01-12', 'net_revenue_cents': 0},
])
# -1/2 = -0.5，ROUND_HALF_UP 远离零 -> -1
assert_eq(neg[1]['rolling_4w_revenue_cents'], -1)`,
      },
      {
        name: '空输入返回空列表，非法日期或金额抛 ValueError',
        code: `assert_eq(entry([]), [])
assert_raises(ValueError, entry, [{'date': '2026-02-30', 'net_revenue_cents': 1}])
assert_raises(ValueError, entry, [{'date': '2026-1-5', 'net_revenue_cents': 1}])
assert_raises(ValueError, entry, [{'date': '２０２６-01-05', 'net_revenue_cents': 1}])
assert_raises(ValueError, entry, [{'date': '2026-01-05', 'net_revenue_cents': 1.5}])
assert_raises(ValueError, entry, [{'date': '2026-01-05', 'net_revenue_cents': True}])`,
      },
    ],
  },
  {
    id: 'reproducible-checks',
    packId: 'data-analytics',
    lessonSlug: 'python-analytics-delivery',
    title: '实现五项质量门禁与独立复算比对',
    level: '实战',
    minutes: 8,
    prompt:
      '写 run_quality_checks(kpis, categories, weekly, regions, duckdb_net_revenue_cents)：模拟 RetailPulse 流水线的质量门禁。校验品类、周度、地区渠道三个维度净收入合计等于整体 KPI，收入恒等式成立，DuckDB 独立复算的净收入与 pandas KPI 一致，返回 {"checks": {...}, "all_passed": bool, "failed": [...]}，失败项按名称升序排列。',
    requirements: [
      '五个校验键固定为 category_net_revenue_matches_kpi、weekly_net_revenue_matches_kpi、region_channel_net_revenue_matches_kpi、revenue_identity_holds、duckdb_matches_pandas。',
      'kpis 至少包含 paid_revenue_cents、refunded_amount_cents、net_revenue_cents；维度列表元素是含 net_revenue_cents 的字典；缺少必需键时抛 KeyError 或 ValueError。',
      '所有金额必须是 int（bool 不算），否则抛 TypeError；duckdb_net_revenue_cents 同样要求 int（bool 不算）。',
      '每个校验项为严格布尔值：维度净收入合计 == kpi net_revenue_cents；paid_revenue_cents - refunded_amount_cents == net_revenue_cents；duckdb_net_revenue_cents == net_revenue_cents。',
      'all_passed 为所有校验结果都为 True；failed 是失败项名称列表并按字母升序排序；全部通过时 failed 为 []。',
    ],
    entry: 'run_quality_checks',
    starter: `def run_quality_checks(kpis, categories, weekly, regions, duckdb_net_revenue_cents):
    # 校验参数类型与必需字段
    # 计算五项布尔校验，汇总 all_passed 与 failed
    pass`,
    hint:
      "先定义 _require_int(value, name)：isinstance(value, bool) or not isinstance(value, int) 时抛 TypeError。用 kpis['net_revenue_cents'] 取基准，如果键缺失自然抛 KeyError 也满足要求；也可以用显式检查抛 ValueError。维度合计用 sum(_require_int(row['net_revenue_cents'], ...) for row in items)。最后 failed = sorted(name for name, ok in checks.items() if not ok)。",
    solution: `def _require_int(value, name):
    if isinstance(value, bool) or not isinstance(value, int):
        raise TypeError(f'{name} 必须是整数分')
    return value


def _dimension_total(rows, name):
    total = 0
    for index, row in enumerate(rows):
        if 'net_revenue_cents' not in row:
            raise ValueError(f'{name}[{index}] 缺少 net_revenue_cents')
        total += _require_int(row['net_revenue_cents'], f'{name}[{index}].net_revenue_cents')
    return total


def run_quality_checks(kpis, categories, weekly, regions, duckdb_net_revenue_cents):
    for key in ('paid_revenue_cents', 'refunded_amount_cents', 'net_revenue_cents'):
        if key not in kpis:
            raise ValueError(f'kpis 缺少 {key}')
        _require_int(kpis[key], f'kpis.{key}')
    duckdb_net = _require_int(duckdb_net_revenue_cents, 'duckdb_net_revenue_cents')

    net = kpis['net_revenue_cents']
    checks = {
        'category_net_revenue_matches_kpi': _dimension_total(categories, 'categories') == net,
        'weekly_net_revenue_matches_kpi': _dimension_total(weekly, 'weekly') == net,
        'region_channel_net_revenue_matches_kpi': _dimension_total(regions, 'regions') == net,
        'revenue_identity_holds': kpis['paid_revenue_cents'] - kpis['refunded_amount_cents'] == net,
        'duckdb_matches_pandas': duckdb_net == net,
    }
    failed = sorted(name for name, passed in checks.items() if not passed)
    return {
        'checks': checks,
        'all_passed': all(checks.values()),
        'failed': failed,
    }`,
    explanation:
      '质量门禁的价值在于“全部通过才算通过”：任何维度合计对不上、收入恒等式不成立或 DuckDB 复算不一致，都必须让 all_passed 为 False 并列出失败项，让流水线抛出错误而不是发布错误报告。严格区分 bool 与 int、先校验类型再计算，可以避免 True == 1 这种隐蔽的假通过。',
    tests: [
      {
        name: '全部一致时五项通过',
        code: `kpis = {'paid_revenue_cents': 3824480, 'refunded_amount_cents': 475775, 'net_revenue_cents': 3348705}
result = entry(
    kpis,
    [{'category': '数码', 'net_revenue_cents': 2672550}, {'category': '家居', 'net_revenue_cents': 676155}],
    [{'week_start': '2026-01-05', 'net_revenue_cents': 3348705}],
    [{'region': '华东', 'net_revenue_cents': 3348705}],
    3348705,
)
assert_eq(result['all_passed'], True)
assert_eq(result['failed'], [])
assert_eq(sorted(result['checks']), [
    'category_net_revenue_matches_kpi',
    'duckdb_matches_pandas',
    'region_channel_net_revenue_matches_kpi',
    'revenue_identity_holds',
    'weekly_net_revenue_matches_kpi',
])
assert_true(all(value is True for value in result['checks'].values()))`,
      },
      {
        name: '单项失败时列出失败名称并按字母排序',
        code: `kpis = {'paid_revenue_cents': 100, 'refunded_amount_cents': 20, 'net_revenue_cents': 80}
result = entry(
    kpis,
    [{'net_revenue_cents': 80}],
    [{'net_revenue_cents': 81}],
    [{'net_revenue_cents': 80}],
    79,
)
assert_eq(result['all_passed'], False)
assert_eq(result['failed'], ['duckdb_matches_pandas', 'weekly_net_revenue_matches_kpi'])
assert_eq(result['checks']['category_net_revenue_matches_kpi'], True)
assert_eq(result['checks']['duckdb_matches_pandas'], False)
assert_eq(result['checks']['weekly_net_revenue_matches_kpi'], False)`,
      },
      {
        name: '收入恒等式与地区合计失败都能被抓住',
        code: `kpis = {'paid_revenue_cents': 100, 'refunded_amount_cents': 20, 'net_revenue_cents': 90}
result = entry(kpis, [{'net_revenue_cents': 90}], [{'net_revenue_cents': 90}], [], 90)
assert_eq(result['all_passed'], False)
assert_eq(result['failed'], ['region_channel_net_revenue_matches_kpi', 'revenue_identity_holds'])
assert_eq(result['checks']['duckdb_matches_pandas'], True)
assert_eq(result['checks']['category_net_revenue_matches_kpi'], True)`,
      },
      {
        name: '拒绝非整数金额与缺失字段，空维度合计为 0',
        code: `kpis = {'paid_revenue_cents': 100, 'refunded_amount_cents': 20, 'net_revenue_cents': 80}
assert_raises(TypeError, entry, kpis, [], [], [], True)
assert_raises(TypeError, entry, kpis, [{'net_revenue_cents': 80.0}], [], [], 80)
assert_raises(TypeError, entry, {**kpis, 'net_revenue_cents': False}, [], [], [], 0)
assert_raises(ValueError, entry, {'paid_revenue_cents': 100}, [], [], [], 80)
assert_raises(ValueError, entry, kpis, [{'net_revenue': 80}], [], [], 80)
empty = entry({'paid_revenue_cents': 0, 'refunded_amount_cents': 0, 'net_revenue_cents': 0}, [], [], [], 0)
assert_eq(empty['all_passed'], True)`,
      },
    ],
  },
  {
    id: 'fill-missing-values',
    packId: 'data-analytics',
    lessonSlug: 'python-missing-values-dtypes',
    title: '按列策略处理缺失值并审计影响行数',
    level: '进阶',
    minutes: 6,
    prompt:
      '写 fill_missing_values(rows, rules)：模拟清洗层按列处理缺失值。rules 是 {列名: 策略}，策略只能是 drop、unknown、zero、keep。缺失定义为：键不存在、值为 None、float 的 NaN、或去掉空白后为空字符串。先统计每个配置列的缺失数量，再决定是否丢弃整行；其余缺失按策略填充，返回 {"rows": 新行列表, "dropped": 丢弃行数, "missing": {列名: 缺失数}}，不得修改传入行。',
    requirements: [
      'rows 必须是 list 或 tuple，元素必须是 dict；rules 必须是非空 dict，键为非空字符串，策略只能是 drop / unknown / zero / keep，否则抛 ValueError 或 TypeError。',
      'missing 需要统计输入所有行中每个规则列的缺失次数（在丢弃之前统计），顺序无关；即使该行因 drop 被丢弃，其缺失也计入 missing。',
      '只要某行在任意 drop 策略列上缺失，整行丢弃并计入 dropped，不再出现在结果 rows 中；其他行即使 keep 保持原值也保留。',
      '非丢弃行对缺失列填充：unknown → "未知"，zero → 0，keep → 保持原值，drop 列不会在保留行中出现缺失。',
      '输出每行是新 dict，不修改 rows 或其中字典；结果 rows 保持输入顺序；空输入返回 rows=[]、dropped=0 且每个规则列 missing 为 0。',
    ],
    entry: 'fill_missing_values',
    starter: `def fill_missing_values(rows, rules):
    # 校验 rules，统计缺失并按策略处理
    pass`,
    hint:
      "先写 _is_missing(value)：value is None，或 isinstance(value, float) and math.isnan(value)，或 isinstance(value, str) and not value.strip()。规则校验通过后先别急着改行：遍历一次统计所有列的缺失次数，然后逐行判断是否有 drop 列缺失；决定保留后再按 unknown/zero 填充并构造新字典。",
    solution: `import math

POLICIES = {'drop', 'unknown', 'zero', 'keep'}


def _is_missing(value):
    if value is None:
        return True
    if isinstance(value, float) and math.isnan(value):
        return True
    if isinstance(value, str) and not value.strip():
        return True
    return False


def fill_missing_values(rows, rules):
    if not isinstance(rows, list | tuple):
        raise TypeError('rows 必须是列表或元组')
    if not isinstance(rules, dict):
        raise TypeError('rules 必须是字典')
    if not rules:
        raise ValueError('rules 必须是非空字典')
    for column, policy in rules.items():
        if not isinstance(column, str) or not column.strip():
            raise ValueError('规则列名必须是非空字符串')
        if policy not in POLICIES:
            raise ValueError(f'未知缺失策略：{policy}')
    for row in rows:
        if not isinstance(row, dict):
            raise TypeError('每一行必须是字典')

    missing = {column: 0 for column in rules}
    for row in rows:
        for column in rules:
            if _is_missing(row.get(column)):
                missing[column] += 1

    kept = []
    dropped = 0
    for row in rows:
        copied = dict(row)
        if any(rules[column] == 'drop' and _is_missing(row.get(column)) for column in rules):
            dropped += 1
            continue
        for column, policy in rules.items():
            if not _is_missing(row.get(column)):
                continue
            if policy == 'unknown':
                copied[column] = '未知'
            elif policy == 'zero':
                copied[column] = 0
        kept.append(copied)

    return {'rows': kept, 'dropped': dropped, 'missing': missing}`,
    explanation:
      '缺失处理的关键是“先审计、再决定”，而且审计计数应基于输入全量，不能因为丢弃行就悄悄改变统计。对每一行复制后再修改，对应 pandas 的 assign / 副本思路，避免副作用；区分 drop 与 keep，也对应维度列填“未知”、度量列保留缺失的业务语义，不能一律 fillna(0)。',
    tests: [
      {
        name: '按列填充 unknown 与 zero，并统计缺失行数',
        code: `rows = [
    {'order_id': 'A1', 'region': None, 'channel': '  ', 'quantity': None, 'amount': float('nan')},
    {'order_id': 'A2', 'region': '华东', 'channel': 'online', 'quantity': 2, 'amount': 100},
]
snapshot = [dict(row) for row in rows]
result = entry(rows, {'region': 'unknown', 'channel': 'unknown', 'quantity': 'zero', 'amount': 'keep'})
assert_eq(result['dropped'], 0)
assert_eq(result['missing'], {'region': 1, 'channel': 1, 'quantity': 1, 'amount': 1})
first = result['rows'][0]
assert_eq(first['region'], '未知')
assert_eq(first['channel'], '未知')
assert_eq(first['quantity'], 0)
assert_true(first['amount'] != first['amount'])
assert_eq(result['rows'][1]['region'], '华东')
assert_eq(rows, snapshot)`,
      },
      {
        name: 'drop 策略丢弃整行，但缺失仍按全量计数',
        code: `rows = [
    {'id': 'A', 'region': None, 'amount': None},
    {'id': 'B', 'region': '华南', 'amount': 50},
    {'id': 'C', 'region': '华北', 'amount': 20},
]
result = entry(rows, {'region': 'drop', 'amount': 'zero'})
assert_eq([row['id'] for row in result['rows']], ['B', 'C'])
assert_eq(result['dropped'], 1)
assert_eq(result['missing'], {'region': 1, 'amount': 1})
assert_eq([row['amount'] for row in result['rows']], [50, 20])`,
      },
      {
        name: 'keep 保留原值，空输入的 missing 全部为 0',
        code: `rows = [{'id': 'A', 'region': '', 'note': None}]
result = entry(rows, {'region': 'keep', 'note': 'unknown'})
assert_eq(result['rows'][0]['region'], '')
assert_eq(result['rows'][0]['note'], '未知')
assert_eq(entry([], {'region': 'unknown'})['rows'], [])
assert_eq(entry([], {'region': 'unknown'})['missing'], {'region': 0})
assert_eq(entry((), {'region': 'keep'})['dropped'], 0)`,
      },
      {
        name: '非法规则与非法行类型报错',
        code: `assert_raises(ValueError, entry, [], {})
assert_raises(ValueError, entry, [], {'region': 'median'})
assert_raises(ValueError, entry, [], {'': 'keep'})
assert_raises(TypeError, entry, [], [])
assert_raises(TypeError, entry, ['not-a-dict'], {'region': 'keep'})`,
      },
    ],
  },
  {
    id: 'audit-merge-keys',
    packId: 'data-analytics',
    lessonSlug: 'python-merge-validation',
    title: '模拟 left merge 并审计重复键与行膨胀',
    level: '进阶',
    minutes: 8,
    prompt:
      '写 audit_merge(left_rows, right_rows, key, validate="many_to_one")：模拟 pandas 的左连接并审计连接质量。右表同一非缺失键有多行时，左表每行会与这些右行各生成一行（行膨胀）；缺失键（None、空串或纯空白）永远不匹配。返回 {"merged": [...], "unmatched_left": [...], "duplicate_right_keys": [...], "duplicate_left_keys": [...], "validation_errors": [...], "row_delta": int}，不修改输入行。',
    requirements: [
      'key 必须是非空字符串，validate 只能是 many_to_one 或 one_to_one；left_rows / right_rows 必须是 list 或 tuple 且元素为 dict，否则抛 ValueError 或 TypeError。',
      '缺失键定义：键不存在、值为 None、或字符串去掉空白后为空。缺失键不参与匹配；右表缺失键不会命中任何左行，也不算重复键。',
      'merged 按左行顺序输出左连接结果：每个左行是 dict 副本；若匹配 k 个右行则生成 k 个 {**左行, **右行, "_matched": True}；k=0 时生成 {**左行, "_matched": False}。',
      'unmatched_left 记录没有匹配到任何右行的左行键值，保持左行顺序；缺失键统一记为 None。duplicate_right_keys / duplicate_left_keys 分别是在各自表非缺失键中出现次数 >= 2 的去重键，按字符串升序排列。',
      'validation_errors 按字母升序：validate="many_to_one" 时若右表有重复键报 ["right_duplicate_keys"]；validate="one_to_one" 时额外检查左表，可能为 ["left_duplicate_keys", "right_duplicate_keys"] 等；row_delta 必须等于 len(merged) - len(left_rows)。',
    ],
    entry: 'audit_merge',
    starter: `def audit_merge(left_rows, right_rows, key, validate='many_to_one'):
    # 校验参数、建立右表索引、模拟左连接并返回审计结果
    pass`,
    hint:
      "先写 _missing(value) 统一识别空键。分别用 dict 统计左右表非缺失键出现次数，找出 >=2 的键 sorted。把右表按非缺失键分组为 key -> [row, ...]。遍历左行：缺失键或无匹配时生成一条 _matched=False 并记录 unmatched_left 键值（缺失记 None）；匹配时对每个右行生成 {**left, **right, '_matched': True}。最后按 validate 生成 validation_errors 并计算 row_delta。",
    solution: `def _is_missing_key(value):
    if value is None:
        return True
    if isinstance(value, str) and not value.strip():
        return True
    return False


def _duplicates(rows, key):
    counts = {}
    for row in rows:
        value = row.get(key)
        if _is_missing_key(value):
            continue
        counts[value] = counts.get(value, 0) + 1
    return sorted(str(value) for value, count in counts.items() if count >= 2)


def audit_merge(left_rows, right_rows, key, validate='many_to_one'):
    if not isinstance(key, str) or not key.strip():
        raise ValueError('key 必须是非空字符串')
    if validate not in {'many_to_one', 'one_to_one'}:
        raise ValueError('validate 只能是 many_to_one 或 one_to_one')
    if not isinstance(left_rows, list | tuple) or not isinstance(right_rows, list | tuple):
        raise TypeError('left_rows 与 right_rows 必须是列表或元组')
    if any(not isinstance(row, dict) for row in left_rows):
        raise TypeError('left_rows 的元素必须是字典')
    if any(not isinstance(row, dict) for row in right_rows):
        raise TypeError('right_rows 的元素必须是字典')

    duplicate_right = _duplicates(right_rows, key)
    duplicate_left = _duplicates(left_rows, key)
    index = {}
    for row in right_rows:
        value = row.get(key)
        if _is_missing_key(value):
            continue
        index.setdefault(value, []).append(row)

    merged = []
    unmatched_left = []
    for left in left_rows:
        value = left.get(key)
        matches = [] if _is_missing_key(value) else index.get(value, [])
        if not matches:
            merged.append({**left, '_matched': False})
            unmatched_left.append(None if _is_missing_key(value) else value)
            continue
        for right in matches:
            merged.append({**left, **right, '_matched': True})

    errors = []
    if duplicate_right:
        errors.append('right_duplicate_keys')
    if validate == 'one_to_one' and duplicate_left:
        errors.append('left_duplicate_keys')
    errors.sort()
    return {
        'merged': merged,
        'unmatched_left': unmatched_left,
        'duplicate_right_keys': duplicate_right,
        'duplicate_left_keys': duplicate_left,
        'validation_errors': errors,
        'row_delta': len(merged) - len(left_rows),
    }`,
    explanation:
      '普通 left merge 不做基数校验时，右表重复键会把一条左行复制成多行，金额随之被重复计算；缺失键如果参与匹配还可能把两个“不知道”连在一起。审计结果把行膨胀（row_delta）、重复键与未命中分开暴露，对应 pandas 的 validate、indicator=True 与连接前后行数对账。验证失败时应该在流水线里中止，而不是留给下游报表去猜。',
    tests: [
      {
        name: '右表重复键导致行膨胀并给出校验错误',
        code: `left = [
    {'order_id': 'A1', 'sku': 'SKU-1', 'amount': 100},
    {'order_id': 'A2', 'sku': 'SKU-2', 'amount': 200},
    {'order_id': 'A3', 'sku': 'SKU-3', 'amount': 300},
]
right = [
    {'sku': 'SKU-1', 'category': '数码'},
    {'sku': 'SKU-1', 'category': '家居'},
    {'sku': 'SKU-2', 'category': '家居'},
]
snapshot = [dict(row) for row in left]
result = entry(left, right, 'sku', 'many_to_one')
assert_eq(result['row_delta'], 1)
assert_eq(len(result['merged']), 4)
assert_eq(result['duplicate_right_keys'], ['SKU-1'])
assert_eq(result['duplicate_left_keys'], [])
assert_eq(result['validation_errors'], ['right_duplicate_keys'])
assert_eq(result['unmatched_left'], ['SKU-3'])
assert_eq([row['order_id'] for row in result['merged']], ['A1', 'A1', 'A2', 'A3'])
assert_eq(result['merged'][0]['category'], '数码')
assert_eq(result['merged'][1]['category'], '家居')
assert_eq(result['merged'][3]['_matched'], False)
assert_eq(left, snapshot)`,
      },
      {
        name: '缺失键不参与匹配且记入 unmatched_left',
        code: `left = [
    {'id': 'A', 'key': 'K1'},
    {'id': 'B', 'key': None},
    {'id': 'C', 'key': '  '},
]
right = [
    {'key': 'K1', 'label': '命中'},
    {'key': '', 'label': '缺失右键'},
    {'key': None, 'label': '空右键'},
]
result = entry(left, right, 'key')
assert_eq(result['row_delta'], 0)
assert_eq(len(result['merged']), 3)
assert_eq(result['unmatched_left'], [None, None])
assert_eq(result['duplicate_right_keys'], [])
assert_eq(result['merged'][0]['label'], '命中')
assert_eq(result['merged'][1]['_matched'], False)
assert_eq(result['merged'][2]['_matched'], False)`,
      },
      {
        name: 'one_to_one 同时检查左表重复键',
        code: `left = [{'id': 'A', 'key': 'K1'}, {'id': 'B', 'key': 'K1'}]
right = [{'key': 'K1', 'label': 'x'}]
result = entry(left, right, 'key', 'one_to_one')
assert_eq(result['duplicate_left_keys'], ['K1'])
assert_eq(result['validation_errors'], ['left_duplicate_keys'])
assert_eq(result['row_delta'], 0)
assert_eq(result['merged'][1]['id'], 'B')
assert_true(all(row['_matched'] is True for row in result['merged']))`,
      },
      {
        name: '非法参数与非字典行报错',
        code: `assert_raises(ValueError, entry, [], [], '')
assert_raises(ValueError, entry, [], [], 'key', 'many_to_many')
assert_raises(TypeError, entry, {}, [], 'key')
assert_raises(TypeError, entry, ['row'], [], 'key')`,
      },
    ],
  },
  {
    id: 'monthly-period-comparison',
    packId: 'data-analytics',
    lessonSlug: 'python-timezone-comparisons',
    title: '补齐月份网格并计算环比与同比',
    level: '进阶',
    minutes: 8,
    prompt:
      '写 compare_monthly(records)：records 是 [{"period": "YYYY-MM", "value": int}]。先补齐最早到最晚月份之间的所有自然月（缺失月份 value=0 且 is_gap=True），再按月份升序输出 [{"period", "value", "is_gap", "mom", "yoy", "prev_value", "prev_year_value"}]。环比与上一个月比较，同比与 12 个月前的同月比较；基期为 None、缺失或 <= 0 时变化率为 None，否则四舍五入到 4 位小数。',
    requirements: [
      'records 必须是 list 或 tuple，元素为 dict；period 必须匹配 YYYY-MM 且月份在 01..12，value 必须是 int（bool 不算），否则抛 ValueError 或 TypeError。',
      '输入同一个 period 重复出现必须抛 ValueError；空输入返回空列表 []；输入顺序可以乱序，输出按 period 升序排列。',
      '自动补齐最早到最后一个月之间的所有月份，缺失月份输出 value=0、is_gap=True；真实记录 is_gap=False，包括显式写了 value=0 的月份。',
      'prev_value 是完整网格中上个月的值（第一个月为 None，之前月份是缺失月则为 0）；prev_year_value 是完整网格中 12 个月前对应月份的值（网格内不足 12 个月为 None，12 个月前是缺失月则为 0）。mom 仅在 prev_value 不为 None 且 > 0 时计算 round((value - prev_value) / prev_value, 4)，否则 None。',
      'yoy 仅在 prev_year_value 不为 None 且 > 0 时计算 round((value - prev_year_value) / prev_year_value, 4)，否则 None；显式写 value=0 的月份 is_gap=False，但作为基期时变化率为 None。',
    ],
    entry: 'compare_monthly',
    starter: `def compare_monthly(records):
    # 校验输入、解析年月、补齐月份网格并计算 mom / yoy
    pass`,
    hint:
      "用 re.fullmatch(r'[0-9]{4}-(0[1-9]|1[0-2])', period) 校验格式（不要用 \\d，避免全角数字混入）；把 period 转成总月数 index = year*12 + (month-1)，范围循环生成每个月份。用字典 values 保存真实值，另一个集合 real 记录真实月份。按顺序遍历完整月份列表，计算 prev = grid[i-1] 的值和 prev_year = grid[i-12] 的值（只取已有槽位），再根据基期 > 0 计算比率并用 round(..., 4)。",
    solution: `import re

PERIOD = re.compile(r'^([0-9]{4})-(0[1-9]|1[0-2])$')


def _to_index(period):
    if not isinstance(period, str):
        raise ValueError('period 必须是 YYYY-MM 字符串')
    match = PERIOD.fullmatch(period)
    if not match:
        raise ValueError(f'非法月份：{period}')
    return int(match.group(1)) * 12 + int(match.group(2)) - 1


def _to_label(index):
    year, month = divmod(index, 12)
    return f'{year:04d}-{month + 1:02d}'


def compare_monthly(records):
    if not isinstance(records, list | tuple):
        raise TypeError('records 必须是列表或元组')
    values = {}
    for record in records:
        if not isinstance(record, dict):
            raise TypeError('每条记录必须是字典')
        index = _to_index(record.get('period'))
        value = record.get('value')
        if isinstance(value, bool) or not isinstance(value, int):
            raise TypeError('value 必须是整数（bool 不算）')
        if index in values:
            raise ValueError(f'月份重复：{record["period"]}')
        values[index] = value
    if not values:
        return []

    present = set(values)
    start, end = min(values), max(values)
    result = []
    for index in range(start, end + 1):
        value = values.get(index, 0)
        prev_value = result[-1]['value'] if result else None
        prev_year_value = result[-12]['value'] if len(result) >= 12 else None
        mom = None
        if prev_value is not None and prev_value > 0:
            mom = round((value - prev_value) / prev_value, 4)
        yoy = None
        if prev_year_value is not None and prev_year_value > 0:
            yoy = round((value - prev_year_value) / prev_year_value, 4)
        result.append({
            'period': _to_label(index),
            'value': value,
            'is_gap': index not in present,
            'mom': mom,
            'yoy': yoy,
            'prev_value': prev_value,
            'prev_year_value': prev_year_value,
        })
    return result`,
    explanation:
      '时间序列对比必须先保证时间轴完整：缺失月份补 0 后，环比才是真正的“上个月”，同比才是 12 个月前的同月，而不是行数上的前一/十二行。基期 <= 0 时输出 None，避免 inf 和符号反转；把 is_gap、prev_value 与 prev_year_value 一并返回，报告可以明确标注缺失月份与样本不足。',
    tests: [
      {
        name: '补齐缺失月份并计算环比、同比',
        code: `records = [
    {'period': '2025-12', 'value': 100},
    {'period': '2026-01', 'value': 125},
    {'period': '2026-02', 'value': 100},
    {'period': '2026-04', 'value': 150},
]
result = entry(records)
assert_eq([row['period'] for row in result], ['2025-12', '2026-01', '2026-02', '2026-03', '2026-04'])
assert_eq([row['value'] for row in result], [100, 125, 100, 0, 150])
assert_eq([row['is_gap'] for row in result], [False, False, False, True, False])
jan = result[1]
assert_eq(jan['mom'], 0.25)
assert_eq(jan['yoy'], None)
assert_eq(jan['prev_value'], 100)
assert_eq(jan['prev_year_value'], None)
feb = result[2]
assert_eq(feb['mom'], -0.2)
assert_eq(feb['yoy'], None)
mar = result[3]
assert_eq(mar['prev_value'], 100)
assert_eq(mar['mom'], -1.0)
assert_eq(mar['is_gap'], True)
apr = result[4]
assert_eq(apr['prev_value'], 0)
assert_eq(apr['mom'], None)
assert_eq(apr['yoy'], None)`,
      },
      {
        name: '缺失基期与负基期输出 None，乱序输入会排序',
        code: `records = [
    {'period': '2026-03', 'value': -50},
    {'period': '2026-01', 'value': 0},
    {'period': '2026-04', 'value': 80},
]
result = entry(records)
assert_eq([row['period'] for row in result], ['2026-01', '2026-02', '2026-03', '2026-04'])
assert_eq(result[0]['value'], 0)
assert_eq(result[0]['is_gap'], False)
assert_eq(result[0]['mom'], None)
assert_eq(result[1]['is_gap'], True)
assert_eq(result[2]['value'], -50)
assert_eq(result[2]['mom'], None)
assert_eq(result[3]['mom'], None)
assert_eq(result[3]['prev_value'], -50)
explicit_zero = entry([
    {'period': '2026-01', 'value': 0},
    {'period': '2026-02', 'value': 10},
])
assert_eq([row['is_gap'] for row in explicit_zero], [False, False])
assert_eq(explicit_zero[1]['prev_value'], 0)
assert_eq(explicit_zero[1]['mom'], None)
assert_eq(entry([]), [])`,
      },
      {
        name: '整年数据可计算同比并保留 4 位小数',
        code: `records = []
for index in range(1, 13):
    records.append({'period': f'2025-{index:02d}', 'value': 100 + index})
records.append({'period': '2026-01', 'value': 130})
result = entry(records)
assert_eq(len(result), 13)
last = result[-1]
assert_eq(last['period'], '2026-01')
assert_eq(last['prev_value'], 112)
assert_eq(last['prev_year_value'], 101)
assert_eq(last['yoy'], round((130 - 101) / 101, 4))
assert_eq(last['mom'], round((130 - 112) / 112, 4))
assert_eq(result[12]['is_gap'], False)`,
      },
      {
        name: '非法月份、重复月份与非法值报错',
        code: `assert_raises(ValueError, entry, [{'period': '2026-13', 'value': 1}])
assert_raises(ValueError, entry, [{'period': '2026-1', 'value': 1}])
assert_raises(ValueError, entry, [{'period': '２０２６-01', 'value': 1}])
assert_raises(ValueError, entry, [{'period': '2026-01', 'value': 1}, {'period': '2026-01', 'value': 2}])
assert_raises(TypeError, entry, [{'period': '2026-01', 'value': True}])
assert_raises(TypeError, entry, [{'period': '2026-01', 'value': 1.5}])
assert_raises(TypeError, entry, {'period': '2026-01', 'value': 1})`,
      },
    ],
  },
  {
    id: 'proportion-confidence-interval',
    packId: 'data-analytics',
    lessonSlug: 'python-experiments-stats',
    title: '计算比例的标准误与置信区间',
    level: '进阶',
    minutes: 6,
    prompt:
      '写 proportion_ci(successes, trials, z=1.96)：返回 {"rate", "se", "low", "high"}，rate = successes / trials，se = sqrt(rate * (1 - rate) / trials)，置信区间为 rate ± z * se 并截断到 [0, 1]，四个值都四舍五入到 4 位小数。用于检验 A/B 实验单组转化率的不确定性。',
    requirements: [
      'successes、trials 都必须是 int（bool 不算），且 trials > 0、0 <= successes <= trials，否则抛 ValueError。',
      'z 必须是 int 或 float（bool 不算）、有限且 > 0，不接受 NaN / infinity，否则抛 ValueError。',
      'se 用总体比例公式 sqrt(rate * (1 - rate) / trials) 计算；0 成功或全部成功时 se 为 0，区间端点应恰好为 0 或 1。',
      'low = max(0.0, rate - z * se)，high = min(1.0, rate + z * se)；rate、se、low、high 均使用 round(value, 4) 输出为 float。',
      '不修改任何入参；非法参数不能靠返回 None，必须抛 ValueError。',
    ],
    entry: 'proportion_ci',
    starter: `def proportion_ci(successes, trials, z=1.96):
    # 校验参数并计算比例、标准误与区间
    pass`,
    hint:
      "先用 isinstance(value, bool) or not isinstance(value, int) 拦掉布尔与非整数；z 用 isinstance(z, bool) or not isinstance(z, int | float) 或 math.isfinite(z) / z <= 0 校验。计算 rate 后若 rate 为 0 或 1，se 自然为 0；用 max/min 截断区间，最后统一 round(..., 4)。",
    solution: `import math


def proportion_ci(successes, trials, z=1.96):
    if isinstance(successes, bool) or not isinstance(successes, int):
        raise ValueError('successes 必须是整数')
    if isinstance(trials, bool) or not isinstance(trials, int):
        raise ValueError('trials 必须是整数')
    if trials <= 0 or successes < 0 or successes > trials:
        raise ValueError('需要 0 <= successes <= trials 且 trials > 0')
    if isinstance(z, bool) or not isinstance(z, int | float) or not math.isfinite(z) or z <= 0:
        raise ValueError('z 必须是有限正数')

    rate = successes / trials
    se = math.sqrt(rate * (1 - rate) / trials)
    low = max(0.0, rate - z * se)
    high = min(1.0, rate + z * se)
    return {
        'rate': round(rate, 4),
        'se': round(se, 4),
        'low': round(low, 4),
        'high': round(high, 4),
    }`,
    explanation:
      '转化率是一个样本比例，点估计几乎不可能刚好等于真实值。标准误衡量抽样波动，置信区间把不确定性写成可沟通的范围：样本越小、区间越宽。边界情况要特别处理：0 或全部成功时 se=0，区间端点 0 或 1，不能让上限超过 1；这些规则用测试固定下来，才能在上线决策中正确解释“证据强度”。',
    tests: [
      {
        name: '常规比例计算区间并四舍五入',
        code: `result = entry(50, 500)
se = (0.1 * 0.9 / 500) ** 0.5
assert_eq(result['rate'], 0.1)
assert_eq(result['se'], round(se, 4))
expected_low = round(max(0.0, 0.1 - 1.96 * se), 4)
expected_high = round(min(1.0, 0.1 + 1.96 * se), 4)
assert_eq(result['low'], expected_low)
assert_eq(result['high'], expected_high)
assert_true(result['low'] < result['rate'] < result['high'])
wide = entry(1, 3, z=1.645)
raw_se = (1 / 3 * (1 - 1 / 3) / 3) ** 0.5
assert_eq(wide['se'], 0.2722)
# 置信区间必须用未舍入的 se 计算：1/3 + 1.645 * 0.2721655... = 0.78104... -> 0.781（先舍入 se 会得 0.7811）
assert_eq(wide['low'], 0.0)
assert_eq(wide['high'], round(1 / 3 + 1.645 * raw_se, 4))
assert_eq(wide['high'], 0.781)`,
      },
      {
        name: '边界：0 成功与全部成功时截断到 [0, 1]',
        code: `zero = entry(0, 200)
assert_eq(zero['rate'], 0.0)
assert_eq(zero['se'], 0.0)
assert_eq(zero['low'], 0.0)
assert_eq(zero['high'], 0.0)
full = entry(200, 200)
assert_eq(full['rate'], 1.0)
assert_eq(full['low'], 1.0)
assert_eq(full['high'], 1.0)
mid = entry(1, 2, z=1.0)
assert_true(mid['low'] >= 0 and mid['high'] <= 1)`,
      },
      {
        name: '参数支持 int 与 float 的 z，样本更大区间更窄',
        code: `small = entry(40, 400)
large = entry(400, 4000)
assert_eq(small['rate'], large['rate'])
assert_eq(small['se'], 0.015)
assert_eq(large['se'], 0.0047)
assert_true(small['high'] - small['low'] > large['high'] - large['low'])
custom = entry(45, 300, z=2.58)
assert_true(custom['low'] <= entry(45, 300, z=1.96)['low'])
assert_true(custom['high'] >= entry(45, 300, z=1.96)['high'])`,
      },
      {
        name: '非法计数与非法 z 抛 ValueError',
        code: `assert_raises(ValueError, entry, 10, 0)
assert_raises(ValueError, entry, -1, 10)
assert_raises(ValueError, entry, 11, 10)
assert_raises(ValueError, entry, True, 10)
assert_raises(ValueError, entry, 1.0, 10)
assert_raises(ValueError, entry, 5, 10, 0)
assert_raises(ValueError, entry, 5, 10, True)
assert_raises(ValueError, entry, 5, 10, float('nan'))
assert_raises(ValueError, entry, 5, 10, float('inf'))
assert_raises(ValueError, entry, 5, 10, '1.96')`,
      },
    ],
  },
  {
    id: 'window-sales-metrics',
    packId: 'data-analytics',
    lessonSlug: 'python-analytics-delivery',
    title: '模拟窗口函数：累计、分区累计与密集排名',
    level: '实战',
    minutes: 8,
    prompt:
      '写 window_sales_metrics(rows)：模拟 DuckDB / SQL 窗口函数对按日期升序的销售明细逐行计算。rows 元素包含 date（YYYY-MM-DD）、region（非空字符串）、amount_cents（int，bool 不算）。返回新列表，每行在原字段基础上增加 running_total_cents（全局累计）、region_running_total_cents（同地区按输入顺序累计）、region_rank（同地区内金额降序的密集排名，并列同名次）、prev_amount_cents（全局上一行金额，首行为 None）。不修改输入。',
    requirements: [
      'rows 必须是 list 或 tuple、每个元素必须是 dict，否则抛 TypeError；date 必须是零填充的 YYYY-MM-DD 字符串（先用正则 [0-9] 校验再解析，不接受 20260101、2026-W01-1 等写法），否则抛 ValueError；日期还必须按输入顺序非递减，否则抛 ValueError。',
      'region 必须是去掉空白后非空的字符串，否则抛 ValueError；amount_cents 必须是 int（bool 不算），否则抛 TypeError。',
      '输出每行是新字典，保留原字段（至少 date、region、amount_cents）并添加：running_total_cents、region_running_total_cents、region_rank、prev_amount_cents。',
      'running_total_cents 与 prev_amount_cents 按输入行顺序累计；region_running_total_cents 只累计当前行同 region 的金额，换地区后重新计数；地区内顺序仍是输入顺序。',
      'region_rank 在每个 region 内按 amount_cents 降序做密集排名：最大值 rank=1，并列金额 rank 相同，下一个更小金额的 rank 只加 1（例如 300, 300, 100 → 1, 1, 2）。空输入返回 []。',
    ],
    entry: 'window_sales_metrics',
    starter: `def window_sales_metrics(rows):
    # 校验日期顺序与类型，模拟 running total / partition total / dense_rank / lag
    pass`,
    hint:
      "先用正则 r'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' 校验日期字符串，再解析 date.fromisoformat；Python 3.11+ 的 fromisoformat 还接受 20260101、2026-W01-1 等写法，不能只靠它。检查 new_date < previous_date 抛 ValueError。计算 dense rank 可以按 region 收集去重金额，降序排序后建立 amount -> 名次（enumerate 从 1 开始）；再维护全局累计和 region 累计字典，逐行生成新字典，prev 取上一行 amount（首行 None）。",
    solution: `from datetime import date
import re

DATE_PATTERN = re.compile(r'^[0-9]{4}-[0-9]{2}-[0-9]{2}$')


def window_sales_metrics(rows):
    if not isinstance(rows, list | tuple):
        raise TypeError('rows 必须是列表或元组')
    cleaned = []
    previous_date = None
    for index, row in enumerate(rows):
        if not isinstance(row, dict):
            raise TypeError(f'第 {index} 行必须是字典')
        raw_date = row.get('date')
        if not isinstance(raw_date, str) or not DATE_PATTERN.fullmatch(raw_date):
            raise ValueError('date 必须是 YYYY-MM-DD 字符串')
        try:
            parsed = date.fromisoformat(raw_date)
        except ValueError as exc:
            raise ValueError(f'第 {index} 行日期非法：{raw_date}') from exc
        if previous_date is not None and parsed < previous_date:
            raise ValueError('rows 必须按日期升序排列')
        previous_date = parsed
        region = row.get('region')
        if not isinstance(region, str) or not region.strip():
            raise ValueError('region 必须是非空字符串')
        amount = row.get('amount_cents')
        if isinstance(amount, bool) or not isinstance(amount, int):
            raise TypeError('amount_cents 必须是整数（bool 不算）')
        cleaned.append((row, parsed.isoformat(), region, amount))

    region_amounts = {}
    for _, _, region, amount in cleaned:
        region_amounts.setdefault(region, set()).add(amount)
    rank_maps = {
        region: {amount: rank for rank, amount in enumerate(sorted(values, reverse=True), start=1)}
        for region, values in region_amounts.items()
    }

    result = []
    running = 0
    region_running = {}
    for index, (row, _, region, amount) in enumerate(cleaned):
        running += amount
        region_running[region] = region_running.get(region, 0) + amount
        previous_amount = None if index == 0 else cleaned[index - 1][3]
        result.append({
            **row,
            'running_total_cents': running,
            'region_running_total_cents': region_running[region],
            'region_rank': rank_maps[region][amount],
            'prev_amount_cents': previous_amount,
        })
    return result`,
    explanation:
      'SQL 窗口函数把“保留明细行”和“跨行计算”放在一起：running total 对应 SUM() OVER (ORDER BY ...)，分区累计对应 PARTITION BY region，密集排名对应 DENSE_RANK() OVER (PARTITION BY region ORDER BY amount DESC)，lag 对应 LAG(amount, 1)。落到 pandas/DuckDB 流水线时，窗口必须显式指定排序键与分区键，并先把数据按顺序排好；并列排名与空分区行为要由测试固定，避免不同引擎默认差异。',
    tests: [
      {
        name: '累计、分区累计、密集排名与 lag 全部正确',
        code: `rows = [
    {'date': '2026-01-01', 'region': '华东', 'amount_cents': 100},
    {'date': '2026-01-01', 'region': '华南', 'amount_cents': 50},
    {'date': '2026-01-02', 'region': '华东', 'amount_cents': 300},
    {'date': '2026-01-02', 'region': '华东', 'amount_cents': 300},
    {'date': '2026-01-03', 'region': '华南', 'amount_cents': 20},
]
original = [dict(row) for row in rows]
result = entry(rows)
assert_eq([row['running_total_cents'] for row in result], [100, 150, 450, 750, 770])
assert_eq([row['region_running_total_cents'] for row in result], [100, 50, 400, 700, 70])
assert_eq([row['region_rank'] for row in result], [2, 1, 1, 1, 2])
assert_eq([row['prev_amount_cents'] for row in result], [None, 100, 50, 300, 300])
assert_eq(result[0]['date'], '2026-01-01')
assert_eq(rows, original)
assert_eq(entry([]), [])`,
      },
      {
        name: '金额全相同则密集排名都为 1，换地区后局部排名重置',
        code: `rows = [
    {'date': '2026-02-01', 'region': '华北', 'amount_cents': 50},
    {'date': '2026-02-01', 'region': '华北', 'amount_cents': 50},
    {'date': '2026-02-02', 'region': '西南', 'amount_cents': 90},
]
result = entry(rows)
assert_eq([row['region_rank'] for row in result], [1, 1, 1])
assert_eq([row['region_running_total_cents'] for row in result], [50, 100, 90])
assert_eq(result[0]['prev_amount_cents'], None)
assert_eq(result[1]['prev_amount_cents'], 50)`,
      },
      {
        name: '非法日期顺序、地区和金额报错',
        code: `assert_raises(ValueError, entry, [
    {'date': '2026-01-02', 'region': '华东', 'amount_cents': 1},
    {'date': '2026-01-01', 'region': '华东', 'amount_cents': 1},
])
assert_raises(ValueError, entry, [{'date': '2026-02-30', 'region': '华东', 'amount_cents': 1}])
for bad_date in ['20260101', '2026-W01-1', '２０２６-01-01', '2026-1-1']:
    assert_raises(ValueError, entry, [{'date': bad_date, 'region': '华东', 'amount_cents': 1}])
assert_raises(ValueError, entry, [{'date': '2026-01-01', 'region': '  ', 'amount_cents': 1}])
assert_raises(ValueError, entry, [{'date': '2026-01-01', 'region': None, 'amount_cents': 1}])
assert_raises(TypeError, entry, [{'date': '2026-01-01', 'region': '华东', 'amount_cents': True}])
assert_raises(TypeError, entry, [{'date': '2026-01-01', 'region': '华东', 'amount_cents': 1.5}])
assert_raises(TypeError, entry, ['not-a-row'])`,
      },
    ],
  },
  {
    id: 'ab-test-decision',
    packId: 'data-analytics',
    lessonSlug: 'python-experiments-stats',
    title: '用置信证据与护栏指标做 A/B 决策',
    level: '实战',
    minutes: 8,
    prompt:
      '写 ab_test_decision(control, treatment, guardrails_ok=True, min_relative_lift=0.05)：control / treatment 均为 (successes, visitors)。计算两组比例、绝对提升、相对提升、合并标准误下 z 值，并给出决策：护栏不通过 → "rollback"；护栏通过且 z >= 1.96、control_rate > 0 且 relative_lift >= min_relative_lift → "rollout"；其余 → "continue"。所有阈值比较使用未舍入的原始值，返回字典里的数值再四舍五入到 4 位小数。',
    requirements: [
      'control / treatment 必须是长度为 2 的 tuple 或 list，两个值都是 int（bool 不算），visitors > 0 且 0 <= successes <= visitors，否则抛 ValueError。',
      'guardrails_ok 必须是 bool，min_relative_lift 必须是 int 或 float（bool 不算）、有限且 >= 0，否则抛 ValueError。',
      '返回 dict 键固定：control_rate、treatment_rate、absolute_lift、relative_lift、z_score、significant、guardrails_ok、decision。',
      'control_rate / treatment_rate = successes / visitors；absolute_lift = treatment_rate - control_rate；相对提升 = absolute_lift / control_rate（control_rate 为 0 时 relative_lift=None）；z_score 用合并比例 pooled = 总成功/总访客，se = sqrt(pooled*(1-pooled)*(1/nc + 1/nt))，(treatment_rate - control_rate)/se（se 为 0 时 z_score=0.0）。',
      'significant 是严格布尔：用未舍入的原始 z_score >= 1.96 且 treatment_rate > control_rate；返回字典里的数值统一 round 到 4 位小数（relative_lift 为 None 时保留 None），阈值比较与决策一律使用未舍入的原始值。decision 规则：if not guardrails_ok -> rollback；elif control_rate > 0 and significant and 原始 relative_lift >= min_relative_lift -> rollout；else continue。',
    ],
    entry: 'ab_test_decision',
    starter: `def ab_test_decision(control, treatment, guardrails_ok=True, min_relative_lift=0.05):
    # 校验参数，计算转化率、z 值与护栏，按规则返回决策
    pass`,
    hint:
      "先写 _parse_group(group)：检查是 list/tuple 且长度 2，两个数都是 int 且非 bool、visitors > 0、0 <= successes <= visitors。z 计算注意 se 可能为 0（两组都 0% 或都 100%）。significant 必须用 and 保证是真布尔；z_score 与 relative_lift 在比较 1.96 / min_relative_lift 时都用未舍入的原始值，只在返回字典里 round，避免 1.95996 被舍入成 1.96 而误判显著；计算 relative_lift 前先判断 c_rate > 0，最后按 guardrails_ok 优先判断 rollback。",
    solution: `import math


def _parse_group(group, name):
    if not isinstance(group, list | tuple) or len(group) != 2:
        raise ValueError(f'{name} 必须是 (successes, visitors)')
    successes, visitors = group
    if isinstance(successes, bool) or not isinstance(successes, int):
        raise ValueError(f'{name} successes 必须是整数')
    if isinstance(visitors, bool) or not isinstance(visitors, int):
        raise ValueError(f'{name} visitors 必须是整数')
    if visitors <= 0 or successes < 0 or successes > visitors:
        raise ValueError(f'{name} 需要 0 <= successes <= visitors 且 visitors > 0')
    return successes, visitors


def ab_test_decision(control, treatment, guardrails_ok=True, min_relative_lift=0.05):
    if not isinstance(guardrails_ok, bool):
        raise ValueError('guardrails_ok 必须是布尔值')
    if (
        isinstance(min_relative_lift, bool)
        or not isinstance(min_relative_lift, int | float)
        or not math.isfinite(min_relative_lift)
        or min_relative_lift < 0
    ):
        raise ValueError('min_relative_lift 必须是有限非负数')
    c_conv, c_n = _parse_group(control, 'control')
    t_conv, t_n = _parse_group(treatment, 'treatment')
    c_rate = c_conv / c_n
    t_rate = t_conv / t_n
    absolute_lift = t_rate - c_rate
    relative_lift = absolute_lift / c_rate if c_rate > 0 else None
    pooled = (c_conv + t_conv) / (c_n + t_n)
    se = math.sqrt(pooled * (1 - pooled) * (1 / c_n + 1 / t_n))
    z_score = (t_rate - c_rate) / se if se > 0 else 0.0
    significant = bool(z_score >= 1.96 and t_rate > c_rate)
    if not guardrails_ok:
        decision = 'rollback'
    elif c_rate > 0 and significant and relative_lift is not None and relative_lift >= min_relative_lift:
        decision = 'rollout'
    else:
        decision = 'continue'
    return {
        'control_rate': round(c_rate, 4),
        'treatment_rate': round(t_rate, 4),
        'absolute_lift': round(absolute_lift, 4),
        'relative_lift': round(relative_lift, 4) if relative_lift is not None else None,
        'z_score': round(z_score, 4),
        'significant': significant,
        'guardrails_ok': guardrails_ok,
        'decision': decision,
    }`,
    explanation:
      'A/B 决策不能只看“新版更高”：先把两组比例差换算成合并标准误下的 z 值，再同时检查业务阈值（最小相对提升）与护栏指标。护栏不通过直接 rollback；证据足且达到业务阈值才 rollout；样本不足或提升太小继续收集数据。把 significant 与 decision 分开返回，能避免把统计显著误当成一定上线。',
    tests: [
      {
        name: '大样本且提升过阈值时 rollout',
        code: `result = entry((400, 4000), (500, 4000), True, 0.05)
assert_eq(result['control_rate'], 0.1)
assert_eq(result['treatment_rate'], 0.125)
assert_eq(result['absolute_lift'], 0.025)
assert_eq(result['relative_lift'], 0.25)
assert_eq(result['guardrails_ok'], True)
assert_eq(result['significant'], True)
assert_true(result['z_score'] > 1.96)
assert_eq(result['decision'], 'rollout')
pooled = 900 / 8000
se = (pooled * (1 - pooled) * (1 / 4000 + 1 / 4000)) ** 0.5
assert_close(result['z_score'], round((0.125 - 0.1) / se, 4), tol=1e-9)`,
      },
      {
        name: '样本不足、低于业务阈值与临界值按原始值判断时 continue',
        code: `small = entry((45, 400), (48, 400))
assert_eq(small['significant'], False)
assert_eq(small['decision'], 'continue')
assert_eq(small['absolute_lift'], 0.0075)
assert_eq(small['relative_lift'], 0.0667)
below = entry((400, 4000), (420, 4000), True, 0.1)
assert_eq(below['significant'], False)
assert_eq(below['decision'], 'continue')
high_bar = entry((400, 4000), (500, 4000), True, 0.3)
assert_eq(high_bar['significant'], True)
assert_eq(high_bar['decision'], 'continue')
# 原始 z = 1.95998... < 1.96：返回的 z_score 四舍五入为 1.96，但按原始值判断不显著
edge_z = entry((135, 300), (159, 300))
assert_eq(edge_z['z_score'], 1.96)
assert_eq(edge_z['significant'], False)
assert_eq(edge_z['decision'], 'continue')
# 原始 relative_lift = 0.04996 < 0.05：返回的 relative_lift 四舍五入为 0.05，但按原始值不达阈值
edge_lift = entry((100000, 1000000), (104996, 1000000), True, 0.05)
assert_eq(edge_lift['relative_lift'], 0.05)
assert_eq(edge_lift['significant'], True)
assert_eq(edge_lift['decision'], 'continue')`,
      },
      {
        name: '护栏失败优先 rollback，零基线相对提升为 None',
        code: `guarded = entry((400, 4000), (500, 4000), False, 0.05)
assert_eq(guarded['guardrails_ok'], False)
assert_eq(guarded['significant'], True)
assert_eq(guarded['decision'], 'rollback')
zero = entry((0, 500), (20, 500), True, 0.0)
assert_eq(zero['relative_lift'], None)
assert_eq(zero['control_rate'], 0.0)
assert_eq(zero['treatment_rate'], 0.04)
assert_eq(zero['decision'], 'continue')
same = entry((100, 1000), (100, 1000))
assert_eq(same['z_score'], 0.0)
assert_eq(same['significant'], False)
assert_eq(same['decision'], 'continue')
# 两组都为 0% 或都为 100% 时 se = 0，z_score 为 0.0 且不能除零
zero_zero = entry((0, 500), (0, 500))
assert_eq(zero_zero['z_score'], 0.0)
assert_eq(zero_zero['relative_lift'], None)
assert_eq(zero_zero['significant'], False)
assert_eq(zero_zero['decision'], 'continue')
full_full = entry((500, 500), (500, 500))
assert_eq(full_full['z_score'], 0.0)
assert_eq(full_full['relative_lift'], 0.0)
assert_eq(full_full['absolute_lift'], 0.0)
assert_eq(full_full['significant'], False)
assert_eq(full_full['decision'], 'continue')`,
      },
      {
        name: '非法组、访客数、护栏与阈值抛 ValueError',
        code: `assert_raises(ValueError, entry, (10,), (10, 100))
assert_raises(ValueError, entry, (10, 100), (10, 100, 1))
assert_raises(ValueError, entry, (10, 0), (10, 100))
assert_raises(ValueError, entry, (11, 10), (1, 10))
assert_raises(ValueError, entry, (True, 10), (1, 10))
assert_raises(ValueError, entry, (1, 10), (1.5, 10))
assert_raises(ValueError, entry, (1, 10), (2, 10), 1)
assert_raises(ValueError, entry, (1, 10), (2, 10), True, -0.1)
assert_raises(ValueError, entry, (1, 10), (2, 10), True, float('inf'))
assert_raises(ValueError, entry, (1, 10), (2, 10), True, True)`,
      },
    ],
  },
]
