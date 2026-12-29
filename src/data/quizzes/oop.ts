import type { QuizQuestion } from '@/types/content'

export const oopQuizQuestions: QuizQuestion[] = [
  {
    id: 'py-oop-01',
    moduleId: 'oop',
    type: 'single',
    difficulty: '入门',
    prompt: '@dataclass 默认会在类上生成哪些方法？',
    options: [
      { id: 'a', text: '只有 __init__' },
      { id: 'b', text: '__init__、__repr__ 和 __eq__' },
      { id: 'c', text: '包括 __lt__ 在内的所有比较运算符方法' },
      { id: 'd', text: '__init__ 和始终可用的 __hash__' },
    ],
    correct: ['b'],
    explanation:
      '@dataclass 默认生成 __init__、__repr__ 和 __eq__，但不会自动生成排序方法（需要 order=True）。当 eq=True 且 frozen=False 时 __hash__ 会被设为 None，所以默认可变 dataclass 实例不可哈希，放进 set 会报 TypeError。',
  },
  {
    id: 'py-oop-02',
    moduleId: 'oop',
    type: 'single',
    difficulty: '进阶',
    prompt: '下面 dataclass 定义哪里有问题？',
    code: `from dataclasses import dataclass

@dataclass
class Cart:
    items: list = []`,
    options: [
      { id: 'a', text: '没有问题，每个 Cart 实例都会得到独立的列表' },
      { id: 'b', text: '会抛 ValueError：不允许用可变对象作为默认值，应改用 field(default_factory=list)' },
      { id: 'c', text: '只有继承时才会报错' },
      { id: 'd', text: 'list 不能用作类型注解' },
    ],
    correct: ['b'],
    explanation:
      '@dataclass 检测到 list 这样的可变默认值会直接抛 ValueError，因为所有实例共享同一个默认对象会互相污染。正确写法是 items: list = field(default_factory=list)，让每个实例调用工厂函数得到自己的列表。',
  },
  {
    id: 'py-oop-03',
    moduleId: 'oop',
    type: 'single',
    difficulty: '进阶',
    prompt: '一个类定义了 __eq__ 但没有定义 __hash__，它的实例会怎样？',
    options: [
      { id: 'a', text: '仍然可以用默认的 id() 作为哈希值放入 set' },
      { id: 'b', text: '__hash__ 会被设为 None，实例不可哈希，放进 set 或作为字典键会抛 TypeError' },
      { id: 'c', text: '解释器会自动根据所有属性生成哈希值' },
      { id: 'd', text: '每次调用 hash() 都会抛 SyntaxError' },
    ],
    correct: ['b'],
    explanation:
      '相等的对象必须有相等的哈希值。Python 一旦发现你自定义了 __eq__ 却没定义 __hash__，就默认把 __hash__ 设为 None，避免出现 a == b 但 hash(a) != hash(b) 的矛盾。需要作为键时请同时实现与 __eq__ 一致的 __hash__。',
  },
  {
    id: 'py-oop-04',
    moduleId: 'oop',
    type: 'single',
    difficulty: '进阶',
    prompt: '关于 with 语句与上下文管理器，哪项描述是正确的？',
    options: [
      { id: 'a', text: 'with obj as x 中的 x 一定是 obj 本身' },
      { id: 'b', text: 'x 是 __enter__ 的返回值；__exit__ 返回 True 时异常会被吞掉，不再向外传播' },
      { id: 'c', text: '__exit__ 返回 True 时异常仍会继续向上抛出' },
      { id: 'd', text: '__exit__ 无论是否发生异常，收到的三个参数都是 None' },
    ],
    correct: ['b'],
    explanation:
      '__enter__ 的返回值赋给 as 后的变量（可以返回 self，也可以返回文件对象、连接等任意对象）。with 块异常时会把 (exc_type, exc_value, traceback) 传给 __exit__；返回真值表示异常已处理，否则继续向外抛出。',
  },
  {
    id: 'py-oop-05',
    moduleId: 'oop',
    type: 'single',
    difficulty: '进阶',
    prompt: '下面代码的输出是什么？',
    code: `class A:
    def hi(self):
        return 'A'

class B(A):
    def hi(self):
        return 'B' + super().hi()

class C(A):
    def hi(self):
        return 'C' + super().hi()

class D(B, C):
    pass

print(D().hi())`,
    options: [
      { id: 'a', text: 'BCA' },
      { id: 'b', text: 'CBA' },
      { id: 'c', text: 'BA' },
      { id: 'd', text: '抛出 TypeError' },
    ],
    correct: ['a'],
    explanation:
      'D 的方法解析顺序（MRO）是 D → B → C → A。B.hi 里的 super() 不是“父类 A”，而是 MRO 中 B 的下一个类 C，所以继续拼出 C 和 A，得到 BCA。mixin 协作继承正是依赖这一行为。',
  },
  {
    id: 'py-oop-06',
    moduleId: 'oop',
    type: 'single',
    difficulty: '入门',
    prompt: '关于继承与组合的取舍，哪项最符合工程实践？',
    options: [
      { id: 'a', text: '只要两个类有相同方法，就应该让一个继承另一个' },
      { id: 'b', text: '“是一种”关系用继承，“有一个”关系用组合，外部依赖放在可替换的适配器后面' },
      { id: 'c', text: '要使用 Protocol 必须显式继承它并重写全部方法' },
      { id: 'd', text: '组合会让类之间必然强耦合，应尽量少用' },
    ],
    correct: ['b'],
    explanation:
      '继承表达“是一种”（Dog 是 Animal），组合表达“有一个”（Service 有一个 Repository）。结构化 Protocol 是隐式接口，不需要显式继承，类型检查器按方法签名判断；组合反而更容易替换依赖、编写测试。',
  },
  {
    id: 'py-oop-07',
    moduleId: 'oop',
    type: 'multiple',
    difficulty: '进阶',
    prompt: '要让自定义对象支持对应的语法，以下哪些魔术方法配对是正确的？（多选）',
    options: [
      { id: 'a', text: '__len__ → len(obj) 以及真值判断' },
      { id: 'b', text: '__getitem__ → obj[key]、切片以及按索引的旧式迭代' },
      { id: 'c', text: '__iter__ → for x in obj' },
      { id: 'd', text: '__enter__ 与 __exit__ → with obj' },
      { id: 'e', text: '__init__ → with obj' },
    ],
    correct: ['a', 'b', 'c', 'd'],
    explanation:
      '__init__ 只负责创建实例时的初始化，与 with 语句无关；with 协议由 __enter__ / __exit__ 提供。实现 __len__ 后，len(obj) 为 0 时对象在布尔上下文中为假；实现 __getitem__ 就能用下标访问，且没有 __iter__ 时 Python 也会退化为按整数索引迭代。',
  },
  {
    id: 'py-oop-08',
    moduleId: 'oop',
    type: 'single',
    difficulty: '实战',
    prompt: '下面代码会打印什么？为什么？',
    code: `class Dog:
    tricks = []

    def __init__(self, name):
        self.name = name

a = Dog('A')
b = Dog('B')
a.tricks.append('sit')
print(b.tricks)`,
    options: [
      { id: 'a', text: '[]，每个实例有自己的 tricks 列表' },
      { id: 'b', text: "['sit']，tricks 是类属性，两个实例共享同一个列表" },
      { id: 'c', text: '抛出 AttributeError' },
      { id: 'd', text: "['sit']，因为 append 会自动创建实例属性" },
    ],
    correct: ['b'],
    explanation:
      'tricks = [] 写在类体里只创建一次，属于类属性。a.tricks.append 没有给 a 赋值，而是修改了共享的那个列表，所以 b.tricks 也看得到。要让每个实例独立，应在 __init__ 里写 self.tricks = []。',
  },
]
