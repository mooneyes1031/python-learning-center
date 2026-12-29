import type { QuizQuestion } from '@/types/content'

export const basicsQuizQuestions: QuizQuestion[] = [
  {
    id: 'py-basics-01',
    moduleId: 'basics',
    type: 'single',
    difficulty: '入门',
    prompt: '执行下面的代码，最后打印出的 a 是什么？',
    code: `a = [1, 2]
b = a
b.append(3)
print(a)`,
    options: [
      { id: 'a', text: '[1, 2]' },
      { id: 'b', text: '[1, 2, 3]' },
      { id: 'c', text: '[3]' },
      { id: 'd', text: '抛出 TypeError' },
    ],
    correct: ['b'],
    explanation:
      'b = a 没有复制列表，只是让 b 这个新名字也指向同一个列表对象。通过 b 调用 append 修改的是那唯一的列表，所以 a 看到的内容也变成了 [1, 2, 3]。',
  },
  {
    id: 'py-basics-02',
    moduleId: 'basics',
    type: 'single',
    difficulty: '入门',
    prompt: '下面代码执行后，a 的值是什么？',
    code: `a = [1, 2]
b = a[:]
b.append(3)
print(a)`,
    options: [
      { id: 'a', text: '[1, 2]' },
      { id: 'b', text: '[1, 2, 3]' },
      { id: 'c', text: '[3]' },
      { id: 'd', text: '抛出异常' },
    ],
    correct: ['a'],
    explanation:
      '切片 a[:] 会创建一个新列表，里面装着与 a 相同的元素引用（浅拷贝）。b.append(3) 只修改新列表，所以 a 仍然是 [1, 2]。',
  },
  {
    id: 'py-basics-03',
    moduleId: 'basics',
    type: 'single',
    difficulty: '进阶',
    prompt: '下面代码会打印出什么？',
    code: `print(True + True, isinstance(True, int))`,
    options: [
      { id: 'a', text: '2 True' },
      { id: 'b', text: '2 False' },
      { id: 'c', text: 'True False' },
      { id: 'd', text: '抛出 TypeError' },
    ],
    correct: ['a'],
    explanation:
      'bool 是 int 的子类，True 在算术运算中等价于 1，所以 True + True 等于 2；isinstance(True, int) 也为 True。也正因为如此，做类型判断时要先处理 bool，再处理 int。',
  },
  {
    id: 'py-basics-04',
    moduleId: 'basics',
    type: 'single',
    difficulty: '进阶',
    prompt: '关于表达式 0.1 + 0.2 == 0.3，哪项描述是正确的？',
    options: [
      { id: 'a', text: '结果为 True，浮点数总是精确的' },
      { id: 'b', text: '结果为 False，因为 0.1、0.2、0.3 在二进制浮点中大多无法精确表示' },
      { id: 'c', text: '结果为 False，因为 Python 把小数默认当成 Decimal' },
      { id: 'd', text: '运行时抛出 TypeError' },
    ],
    correct: ['b'],
    explanation:
      '0.1 + 0.2 的结果是 0.30000000000000004。浮点比较应使用 math.isclose()，金额等需要精确十进制的场景应使用 decimal.Decimal 并传入字符串构造。',
  },
  {
    id: 'py-basics-05',
    moduleId: 'basics',
    type: 'single',
    difficulty: '入门',
    prompt: '下面 f-string 的输出是什么？',
    code: `value = 1234.5
print(f"{value:,.2f}")`,
    options: [
      { id: 'a', text: '1,234.50' },
      { id: 'b', text: '1234.50' },
      { id: 'c', text: '1,234.5' },
      { id: 'd', text: '12,345.00' },
    ],
    correct: ['a'],
    explanation:
      '格式说明符 , 启用千分位分隔，.2f 表示保留两位小数并四舍五入，所以 1234.5 被格式化为 1,234.50。',
  },
  {
    id: 'py-basics-06',
    moduleId: 'basics',
    type: 'single',
    difficulty: '进阶',
    prompt: '下面代码中 nums 和 nums2 分别是什么？',
    code: `nums = [3, 1, 2]
nums2 = sorted(nums)
print(nums, nums2)`,
    options: [
      { id: 'a', text: '[3, 1, 2] [1, 2, 3]' },
      { id: 'b', text: '[1, 2, 3] [1, 2, 3]' },
      { id: 'c', text: '[3, 1, 2] [3, 1, 2]' },
      { id: 'd', text: '[1, 2, 3] [3, 1, 2]' },
    ],
    correct: ['a'],
    explanation:
      'sorted() 返回一个新的已排序列表，不修改原列表；只有 list.sort() 才是在原列表上原地排序并返回 None。',
  },
  {
    id: 'py-basics-07',
    moduleId: 'basics',
    type: 'multiple',
    difficulty: '进阶',
    prompt: '关于字典与集合，以下哪些说法是正确的？（多选）',
    options: [
      { id: 'a', text: '字典的键必须可哈希，例如数字、字符串、元组' },
      { id: 'b', text: 'Python 3.7+ 的字典保持键的插入顺序' },
      { id: 'c', text: '集合会自动去重，元素查找平均接近 O(1)' },
      { id: 'd', text: '遍历字典时可以直接删除当前键，不会出错' },
    ],
    correct: ['a', 'b', 'c'],
    explanation:
      '字典和集合都基于哈希表：键必须可哈希，查找平均 O(1)，set 的元素唯一；字典保留插入顺序。遍历字典时直接删除键会触发 RuntimeError，应先收集要删除的键或遍历 list(d) 的副本。',
  },
  {
    id: 'py-basics-08',
    moduleId: 'basics',
    type: 'single',
    difficulty: '进阶',
    prompt: '下面代码的输出是什么？',
    code: `from collections import Counter
print(Counter('banana')['a'])`,
    options: [
      { id: 'a', text: '1' },
      { id: 'b', text: '2' },
      { id: 'c', text: '3' },
      { id: 'd', text: '抛出 KeyError' },
    ],
    correct: ['c'],
    explanation:
      "Counter 是 dict 的子类，用于计数；'banana' 中字母 a 出现 3 次。访问不存在的键时 Counter 返回 0 而不是抛 KeyError。",
  },
]
