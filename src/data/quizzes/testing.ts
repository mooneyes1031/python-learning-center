import type { QuizQuestion } from '@/types/content'

export const testingQuizQuestions: QuizQuestion[] = [
  {
    id: 'py-testing-01',
    moduleId: 'testing',
    type: 'single',
    difficulty: '入门',
    prompt: '在 pytest 中，要断言一段代码会抛出 ZeroDivisionError，应该怎么写？',
    options: [
      { id: 'a', text: 'assert 1 / 0' },
      { id: 'b', text: 'with pytest.raises(ZeroDivisionError): 1 / 0' },
      { id: 'c', text: 'try: 1 / 0 except: pass' },
      { id: 'd', text: '@pytest.mark.raises(ZeroDivisionError)' },
    ],
    correct: ['b'],
    explanation:
      'pytest.raises 是上下文管理器：代码块内抛出指定类型的异常才算通过，没有抛异常则测试失败。还可以写 as exc_info 再断言异常消息。直接 assert 1 / 0 只会让测试因未捕获异常而报错，不能精确验证预期。',
  },
  {
    id: 'py-testing-02',
    moduleId: 'testing',
    type: 'single',
    difficulty: '入门',
    prompt: 'pytest fixture 不写 scope 参数时，默认作用域是什么？',
    options: [
      { id: 'a', text: 'function：每个测试函数都会重新执行一次 fixture' },
      { id: 'b', text: 'class：每个测试类执行一次' },
      { id: 'c', text: 'module：每个模块执行一次' },
      { id: 'd', text: 'session：整个测试会话只执行一次' },
    ],
    correct: ['a'],
    explanation:
      '默认的 function 作用域保证测试之间互相隔离：每个测试拿到全新状态，不会相互污染。数据库连接、临时目录等准备成本高的资源可按需提升到 module 或 session，但要注意共享可变状态带来的顺序依赖。',
  },
  {
    id: 'py-testing-03',
    moduleId: 'testing',
    type: 'single',
    difficulty: '进阶',
    prompt: '下面的参数化测试会生成几个测试用例？',
    code: `@pytest.mark.parametrize('a, b, expected', [(1, 2, 3), (2, 3, 5)])
def test_add(a, b, expected):
    assert a + b == expected`,
    options: [
      { id: 'a', text: '1 个' },
      { id: 'b', text: '2 个' },
      { id: 'c', text: '4 个' },
      { id: 'd', text: '0 个，因为没有写循环' },
    ],
    correct: ['b'],
    explanation:
      'parametrize 会为参数列表中的每一组数据生成一个独立的测试用例，并分别报告通过或失败。这样第一组通过、第二组失败时能立刻看出是哪组数据出问题，比在测试里写 for 循环加 assert 的诊断价值高得多。',
  },
  {
    id: 'py-testing-04',
    moduleId: 'testing',
    type: 'single',
    difficulty: '进阶',
    prompt: '使用 yield 的 fixture 中，yield 之后的代码什么时候执行？',
    code: `@pytest.fixture
def resource():
    setup()
    yield value
    teardown()`,
    options: [
      { id: 'a', text: '在 yield 的同时立即执行，与测试并行' },
      { id: 'b', text: '在测试函数执行结束之后执行，即使测试失败也会执行' },
      { id: 'c', text: '只有测试通过时才执行' },
      { id: 'd', text: '永远不会执行，yield 之后是死代码' },
    ],
    correct: ['b'],
    explanation:
      'yield 之前的代码是准备阶段，yield 把值交给测试函数，测试结束后 pytest 回到 fixture 继续执行 yield 之后的清理代码——无论测试成功还是失败。这样资源释放逻辑只写一次，也不会因为断言失败而被跳过。',
  },
  {
    id: 'py-testing-05',
    moduleId: 'testing',
    type: 'single',
    difficulty: '进阶',
    prompt: '相比用 mock 替换模块内部的私有函数，更推荐的测试替身做法是什么？',
    options: [
      { id: 'a', text: '把所有函数都 patch 一遍，确保测试不碰任何真实代码' },
      { id: 'b', text: '把时间、网络、数据库、第三方 SDK 等外部边界做成可注入依赖，测试时注入 fake 实现' },
      { id: 'c', text: '在测试里复制一份业务逻辑来对比结果' },
      { id: 'd', text: '直接连接生产数据库验证最真实' },
    ],
    correct: ['b'],
    explanation:
      '只 mock 系统边界，测试就不依赖内部函数名和调用顺序，重构内部实现不会破测试。把边界依赖通过参数或依赖注入传进来，再提供小型、行为真实的 fake，比层层 patch 更容易理解和维护，也更能暴露真实的协作问题。',
  },
  {
    id: 'py-testing-06',
    moduleId: 'testing',
    type: 'single',
    difficulty: '进阶',
    prompt: '关于测试金字塔，哪项描述最准确？',
    options: [
      { id: 'a', text: '每一层测试的数量应该完全相同' },
      { id: 'b', text: '大量快速单元测试定位逻辑，适量集成测试验证真实边界协作，少量端到端测试覆盖关键用户路径' },
      { id: 'c', text: '只写端到端测试就够了，单元测试没有价值' },
      { id: 'd', text: '只要覆盖率达到 100%，就不需要集成测试和端到端测试' },
    ],
    correct: ['b'],
    explanation:
      '不同层次回答不同问题：单元测试快而精准，集成测试验证数据库、HTTP 客户端等真实边界配合，E2E 证明关键路径整体可用。端到端测试更真实但更慢、更脆弱，成本决定了它应该少而精；覆盖率只说明哪些代码被执行过，不代表断言有效或场景完整。',
  },
  {
    id: 'py-testing-07',
    moduleId: 'testing',
    type: 'multiple',
    difficulty: '进阶',
    prompt: '关于测试替身、覆盖率与可重复性，以下哪些说法正确？（多选）',
    options: [
      { id: 'a', text: '过度 mock 内部实现可能导致测试全部通过，但真实集成仍然失败' },
      { id: 'b', text: '覆盖率 100% 只说明每行代码都执行过，不能证明没有缺陷' },
      { id: 'c', text: '把时钟、随机数等注入为可控替身，可以让超时和重试逻辑稳定可重复地测试' },
      { id: 'd', text: '单元测试中应该尽量访问真实外部网络，这样最真实' },
      { id: 'e', text: '测试数量越多越好，不需要区分层次和目的' },
    ],
    correct: ['a', 'b', 'c'],
    explanation:
      '测试替身的关键是“替换边界、保留真实逻辑”，替身过多会让测试验证的是 mock 而不是业务。覆盖率是发现遗漏的工具，不是质量证明。单元测试访问真实网络会变慢且不稳定，外部边界应替换为 fake 或由集成测试专门覆盖。',
  },
  {
    id: 'py-testing-08',
    moduleId: 'testing',
    type: 'single',
    difficulty: '实战',
    prompt: '“排序后的列表长度不变、元素集合不变、且相邻元素有序”这类断言，最适合用哪种测试方法验证？',
    options: [
      { id: 'a', text: '只用一个手工挑选的示例验证' },
      { id: 'b', text: '属性测试（property-based testing）：生成大量随机输入验证对所有输入都应成立的性质' },
      { id: 'c', text: '用 mock 替换排序函数' },
      { id: 'd', text: '检查函数源码里是否包含 sort 关键字' },
    ],
    correct: ['b'],
    explanation:
      '属性测试描述的是对所有合法输入都成立的不变量，再让框架自动生成并缩小反例，能发现手工示例想不到的边界组合。单个示例只能证明“这一组输入对”，mock 掉排序函数则什么也没验证。',
  },
]
