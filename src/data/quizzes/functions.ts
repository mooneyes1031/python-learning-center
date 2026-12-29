import type { QuizQuestion } from '@/types/content'

export const functionsQuizQuestions: QuizQuestion[] = [
  {
    id: 'py-functions-01',
    moduleId: 'functions',
    type: 'single',
    difficulty: '入门',
    prompt: '连续调用两次 add，第二次的返回值是什么？',
    code: `def add(item, acc=[]):
    acc.append(item)
    return acc

add(1)
print(add(2))`,
    options: [
      { id: 'a', text: '[2]' },
      { id: 'b', text: '[1, 2]' },
      { id: 'c', text: '[1]' },
      { id: 'd', text: '抛出 TypeError' },
    ],
    correct: ['b'],
    explanation:
      '默认参数的值只在 def 执行时求值一次，之后每次调用都复用同一个列表对象。正确写法是把默认值设为 None，在函数体内 new 一个列表。这是函数课里最经典的坑之一。',
  },
  {
    id: 'py-functions-02',
    moduleId: 'functions',
    type: 'single',
    difficulty: '入门',
    prompt: '下面列表推导式的结果是什么？',
    code: `print([x * x for x in range(4) if x % 2 == 1])`,
    options: [
      { id: 'a', text: '[0, 1, 4, 9]' },
      { id: 'b', text: '[1, 9]' },
      { id: 'c', text: '[1, 3]' },
      { id: 'd', text: '[9, 1]' },
    ],
    correct: ['b'],
    explanation:
      'range(4) 产生 0、1、2、3，if 条件只留下奇数 1 和 3，再分别平方得到 1 和 9。推导式把“遍历、筛选、变换”写成一个表达式，结果保持原顺序。',
  },
  {
    id: 'py-functions-03',
    moduleId: 'functions',
    type: 'single',
    difficulty: '进阶',
    prompt: '下面代码打印出的列表是什么？',
    code: `funcs = [lambda: i for i in range(3)]
print([f() for f in funcs])`,
    options: [
      { id: 'a', text: '[0, 1, 2]' },
      { id: 'b', text: '[2, 2, 2]' },
      { id: 'c', text: '[0, 0, 0]' },
      { id: 'd', text: '抛出 NameError' },
    ],
    correct: ['b'],
    explanation:
      '闭包捕获的是变量 i 本身，而不是创建 lambda 时 i 的当前值。三个 lambda 共享同一个外层 i，循环结束时 i 已经是 2（range(3) 最后一次迭代值），所以三次调用都返回 2。需要固定值时可以写 lambda i=i: i 或使用默认参数。',
  },
  {
    id: 'py-functions-04',
    moduleId: 'functions',
    type: 'single',
    difficulty: '进阶',
    prompt: '下面代码中 first 和 second 分别是什么？',
    code: `g = (x for x in [1, 2, 3])
first = list(g)
second = list(g)
print(first, second)`,
    options: [
      { id: 'a', text: '[1, 2, 3] [1, 2, 3]' },
      { id: 'b', text: '[1, 2, 3] []' },
      { id: 'c', text: '[] [1, 2, 3]' },
      { id: 'd', text: '抛出 StopIteration' },
    ],
    correct: ['b'],
    explanation:
      '生成器表达式返回的是一个一次性迭代器。第一次 list(g) 把它耗尽，第二次再迭代时已经没有任何元素，得到空列表。需要重复遍历时应把数据存进列表，或在每次需要时重新调用生成器函数。',
  },
  {
    id: 'py-functions-05',
    moduleId: 'functions',
    type: 'single',
    difficulty: '进阶',
    prompt: '下面代码的输出是什么？',
    code: `x = 10

def show():
    x = 5
    return x

print(show(), x)`,
    options: [
      { id: 'a', text: '5 5' },
      { id: 'b', text: '5 10' },
      { id: 'c', text: '10 10' },
      { id: 'd', text: '抛出 UnboundLocalError' },
    ],
    correct: ['b'],
    explanation:
      '函数体内对 x 的赋值让 x 成为局部变量，show() 里的 x = 5 只在局部作用域生效，不会改到全局的 x。若确实要修改全局变量需要显式声明 global x（但通常更好的做法是传参和返回）。',
  },
  {
    id: 'py-functions-06',
    moduleId: 'functions',
    type: 'single',
    difficulty: '实战',
    prompt: '调用 f(1, 4, 5, c=6, d=7) 后，args 和 kwargs 分别是什么？',
    code: `def f(a, b=2, *args, c=3, **kwargs):
    print(args, kwargs)`,
    options: [
      { id: 'a', text: '(5,) {\'d\': 7}' },
      { id: 'b', text: '(4, 5) {\'d\': 7}' },
      { id: 'c', text: '(5,) {\'c\': 6, \'d\': 7}' },
      { id: 'd', text: '(5, 6) {\'d\': 7}' },
    ],
    correct: ['a'],
    explanation:
      '1 传给 a，4 传给 b；多出来的位置参数 5 进入 *args，所以 args 是元组 (5,)。c=6 匹配 keyword-only 参数 c，不会进入 **kwargs；剩下的 d=7 才进入 kwargs。',
  },
  {
    id: 'py-functions-07',
    moduleId: 'functions',
    type: 'multiple',
    difficulty: '入门',
    prompt: '关于函数定义与调用，以下哪些写法会报错？（多选）',
    options: [
      { id: 'a', text: '定义 def f(a, b=1): ... 后调用 f(1, 2, 3)' },
      { id: 'b', text: '定义 def f(a, b=1): ... 后调用 f(b=2)' },
      { id: 'c', text: '定义 def f(a, b=1): ... 后调用 f(1, b=2)' },
      { id: 'd', text: '定义 def f(a=1, b): ...（默认参数在无默认参数之前）' },
    ],
    correct: ['a', 'b', 'd'],
    explanation:
      'a 多传了位置参数，b 缺少必填参数 a，调用时会抛 TypeError；d 在定义时就会因默认参数后面不能再跟无默认参数而报 SyntaxError。c 是最正常的写法。',
  },
  {
    id: 'py-functions-08',
    moduleId: 'functions',
    type: 'single',
    difficulty: '进阶',
    prompt: '下面代码的输出是什么？',
    code: `print(sum(x for x in range(5) if x % 2 == 0))`,
    options: [
      { id: 'a', text: '10' },
      { id: 'b', text: '6' },
      { id: 'c', text: '4' },
      { id: 'd', text: '抛出 TypeError' },
    ],
    correct: ['b'],
    explanation:
      '生成器表达式依次产出 0、2、4，sum 惰性地逐个累加得到 6。与列表推导式不同，它不会一次性在内存里创建完整列表，适合只遍历一次的聚合计算。',
  },
]
