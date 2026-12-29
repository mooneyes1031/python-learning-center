<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { allLessons, courseModules, totalLessonMinutes } from '@/data/courses'
import { quizQuestions, quizSets } from '@/data/quizzes'
import { projects } from '@/data/projects'
import { engineeringTopics, topicActionCount } from '@/data/topics'
import { learningPaths } from '@/data/learningPaths'
import { allCheatEntries, cheatCategories, cheatEntryCount } from '@/data/cheatsheet'
import { pyLabPacks, pyLabTasks, tasksForPack } from '@/data/pyLabs'
import { useProgressStore } from '@/stores/progress'
import ModuleCard from '@/components/ModuleCard.vue'
import LearningPathExplorer from '@/components/LearningPathExplorer.vue'
import ProgressRing from '@/components/ProgressRing.vue'

const progress = useProgressStore()

const startLesson = computed(() => progress.nextLesson ?? allLessons[0])
const startLink = computed(() => (startLesson.value ? `/learn/${startLesson.value.slug}` : '/learn'))
const startLabel = computed(() => {
  if (progress.course.completed === 0) return '从第一课开始'
  if (progress.nextLesson) return '继续下一节'
  return '回到课程复习'
})
const hours = computed(() => Math.round(totalLessonMinutes / 60))
const moduleCount = computed(() => String(courseModules.length).padStart(2, '0'))
const projectCount = computed(() => String(projects.length).padStart(2, '0'))

const questionCount = quizQuestions.length
const mixedQuizCount = quizSets.find((set) => set.id === 'mixed')?.count ?? 0
const routeCount = learningPaths.length
const routeTitles = learningPaths.map((path) => path.shortTitle).join('、')
const samplePool = quizQuestions.filter((question) => question.type === 'single')
const sampleIndex = ref(0)
const sample = computed(() => samplePool[sampleIndex.value] ?? quizQuestions[0])
const sampleChoice = ref('')
const sampleRevealed = ref(false)

function chooseSample(optionId: string) {
  if (sampleRevealed.value) return
  sampleChoice.value = optionId
  sampleRevealed.value = true
}

function nextSample() {
  sampleIndex.value = (sampleIndex.value + 1) % samplePool.length
  sampleChoice.value = ''
  sampleRevealed.value = false
}

function sampleOptionClass(optionId: string) {
  if (!sampleRevealed.value) return ''
  if (sample.value?.correct.includes(optionId)) return 'is-correct'
  if (sampleChoice.value === optionId) return 'is-wrong'
  return 'is-muted'
}

function projectStats(project: (typeof projects)[number]) {
  return progress.projectStats(project)
}

const labPassed = computed(() => pyLabTasks.filter((task) => progress.isPyLabPassed(task.id)).length)
const firstLabLink = computed(() => {
  const next = pyLabTasks.find((task) => !progress.isPyLabPassed(task.id)) ?? pyLabTasks[0]
  return next ? `/practice?task=${next.id}` : '/practice'
})
const labStartLabel = computed(() => {
  if (labPassed.value === 0) return '开始第一道练习'
  if (labPassed.value === pyLabTasks.length) return '回到练习场复习'
  return '继续未通过的题'
})
const labLessonCount = computed(() => new Set(pyLabTasks.map((task) => task.lessonSlug)).size)

function packLabStats(packId: string) {
  const tasks = tasksForPack(packId)
  return { done: tasks.filter((task) => progress.isPyLabPassed(task.id)).length, total: tasks.length }
}
</script>

<template>
  <div class="home">
    <section class="home-hero">
      <div class="container home-hero__grid">
        <div class="home-hero__copy">
          <p class="eyebrow"><span class="eyebrow__dot" /> 非官方 · 中文 Python 学习中心</p>
          <h1>把 Python 学成<br /><em>可交付的工程能力</em></h1>
          <p class="home-hero__lede">
            不只背语法。先把对象模型、函数、类、数据与事务练成能通过测试的小函数，再走过并发、异步、测试、类型与 Web
            契约，补齐 SQL 建模、CLI/Git/CI 与 Docker 交付，最后用 pandas 与 DuckDB 做一条本地可运行的零售分析流水线，在真实业务项目里做出能解释取舍的服务与报告。
          </p>
          <div class="home-hero__cta">
            <RouterLink class="btn btn--primary" :to="startLink">
              {{ startLabel }}
              <span aria-hidden="true">→</span>
            </RouterLink>
            <RouterLink class="btn btn--outline" to="/cheatsheet">打开语法速查</RouterLink>
          </div>

          <RouterLink class="resume-strip" to="/progress">
            <ProgressRing :value="progress.course.percent" :size="42" />
            <span class="resume-strip__copy">
              <span>{{ progress.course.completed === 0 ? '你的学习路线' : '当前进度' }}</span>
              <strong>{{ progress.nextLesson?.title ?? `${allLessons.length} 节课程已全部完成` }}</strong>
            </span>
            <span class="resume-strip__meta">
              {{ progress.course.completed }} / {{ progress.course.total }} 节
              <span aria-hidden="true">↗</span>
            </span>
          </RouterLink>
        </div>

        <div class="home-hero__visual" aria-label="Python 代码与测试输出示例">
          <div class="hero-orbit" aria-hidden="true">
            <span>PYODIDE</span><span>PANDAS</span><span>ASYNCIO</span><span>DUCKDB</span>
          </div>
          <div class="hero-terminal">
            <div class="hero-terminal__bar">
              <span class="hero-terminal__dots" aria-hidden="true"><i /><i /><i /></span>
              <span>python-lab — ~/workspace</span>
              <span class="hero-terminal__live"><i /> LIVE</span>
            </div>
            <pre class="hero-terminal__code"><span class="hero-terminal__prompt">$</span> pytest -q -k "safe_path or idempotent"
<span class="tok-ok">6 passed, 19 deselected in 0.21s</span>
<span class="hero-terminal__prompt">&gt;&gt;&gt;</span> from decimal import Decimal
<span class="hero-terminal__prompt">&gt;&gt;&gt;</span> Decimal("19.90") * 3
<span class="tok-number">Decimal('59.70')</span>
<span class="hero-terminal__prompt">&gt;&gt;&gt;</span> safe_join("/srv/uploads", "../etc/passwd")
<span class="tok-keyword">ValueError</span>: path escapes base directory
<span class="hero-terminal__prompt">&gt;&gt;&gt;</span> (x * x for x in range(4))
<span class="tok-string">&lt;generator object &lt;genexpr&gt; at 0x…&gt;</span>
<span class="hero-terminal__cursor" aria-hidden="true">▍</span></pre>
            <div class="hero-terminal__foot">
              <span>浏览器 Pyodide 练习 + 本地 Python 数据项目</span>
              <span>REPL / LOCAL</span>
            </div>
          </div>
          <div class="hero-note">
            <span class="hero-note__index">01</span>
            <p><strong>不是背语法。</strong><br />是知道什么时候用哪种写法、为什么。</p>
          </div>
        </div>
      </div>

      <div class="container home-stats">
        <div><strong>{{ moduleCount }}</strong><span>学习模块</span></div>
        <div><strong>{{ allLessons.length }}</strong><span>节系统课程</span></div>
        <div><strong>{{ questionCount }}</strong><span>道带解析习题</span></div>
        <div><strong>{{ projectCount }}</strong><span>个业务实战</span></div>
        <div><strong>{{ hours }}h</strong><span>预计学习时长</span></div>
      </div>
    </section>

    <section id="learning-paths" class="section section--path">
      <div class="container">
        <header class="section-head">
          <div>
            <p class="eyebrow">LEARNING PATH / 学习路线</p>
            <h2>{{ routeCount }} 条路线，<br />按你的目标往前走</h2>
          </div>
          <p>
            不再是所有人都从第一课顺序读到最后一课：先选一条路线，查看每个阶段的目标、产出物与下一项任务，再按模块补齐细节。{{ routeTitles }}共 {{ routeCount }} 条路线共享同一份学习进度，随时可以切换。
          </p>
        </header>
        <LearningPathExplorer />
        <div class="path-syllabus">
          <div class="path-syllabus__head">
            <div>
              <p class="eyebrow">ALL MODULES / 全部课程模块</p>
              <h3>也可以按模块自由组合</h3>
            </div>
            <div class="path-syllabus__aside">
              <p>{{ courseModules.length }} 个模块共 {{ allLessons.length }} 节课，每节包含目标、示例、检查点、生产排障与动手练习；选好路线后可以按模块跳读或补课。</p>
              <RouterLink class="text-link" to="/paths">打开学习路线详情页 <span aria-hidden="true">→</span></RouterLink>
            </div>
          </div>
          <div class="module-grid">
            <ModuleCard
              v-for="module in courseModules"
              :key="module.id"
              :module="module"
              :stats="progress.moduleStats(module)"
            />
          </div>
        </div>
        <div class="section-more">
          <RouterLink class="text-link" to="/learn">查看全部 {{ allLessons.length }} 节课 <span aria-hidden="true">→</span></RouterLink>
          <span>每节包含目标、示例、检查点与一道动手题</span>
        </div>
      </div>
    </section>

    <section class="section section--practice">
      <div class="container home-practice">
        <div class="home-practice__copy">
          <p class="eyebrow">PY LAB / Python 练习场</p>
          <h2>看懂不算会，<br /><em>让测试跑绿。</em></h2>
          <p>
            {{ pyLabTasks.length }} 道可在浏览器直接运行测试的 Python 任务，分成 {{ pyLabPacks.length }} 个题包，覆盖
            {{ labLessonCount }} 节课程；从安全路径、sqlite3 原子事务、幂等键与指数退避，到订单清洗、整数分 KPI、自然周滚动均值与质量门禁。写函数、点运行，Pyodide
            在 Web Worker 里逐条断言并给出期望与实际；需要 pandas、matplotlib 与 DuckDB 的真实分析流水线，可在本机运行配套项目。
          </p>
          <div class="home-practice__meter">
            <div>
              <span>Python 练习场通过进度</span>
              <b>{{ labPassed }} / {{ pyLabTasks.length }}</b>
            </div>
            <div
              class="progress-bar"
              role="progressbar"
              :aria-valuenow="progress.pyLabs.percent"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-label="Python 练习场完成度"
            >
              <i :style="{ width: `${progress.pyLabs.percent}%` }" />
            </div>
          </div>
          <div class="home-practice__actions">
            <RouterLink class="btn btn--dark" :to="firstLabLink">
              {{ labStartLabel }} <span aria-hidden="true">→</span>
            </RouterLink>
            <RouterLink class="text-link" to="/practice">全部 {{ pyLabTasks.length }} 题 →</RouterLink>
          </div>
        </div>

        <div class="home-practice__packs">
          <RouterLink
            v-for="pack in pyLabPacks"
            :key="pack.id"
            class="home-practice-pack"
            :style="{ '--pack-accent': pack.accent }"
            :to="`/practice?pack=${pack.id}`"
          >
            <span class="home-practice-pack__label">{{ pack.label }}</span>
            <span class="home-practice-pack__copy">
              <strong>{{ pack.title }}</strong>
              <small>{{ pack.description }}</small>
            </span>
            <span class="home-practice-pack__count">
              <i>{{ packLabStats(pack.id).done }}/{{ packLabStats(pack.id).total }}</i> 已通过
            </span>
          </RouterLink>
        </div>
      </div>
    </section>

    <section class="section section--muted">
      <div class="container">
        <header class="section-head section-head--split">
          <div>
            <p class="eyebrow">CHEAT SHEET / 语法速查</p>
            <h2>忘了写法，<br /><em>先查，再跑一遍</em></h2>
          </div>
          <p>
            {{ cheatEntryCount }} 条高频写法，分成 {{ cheatCategories.length }} 类：从解包、推导式、dataclass 和生成器，到
            Decimal、sqlite3 事务、pytest、FastAPI 依赖，以及 pandas 清洗聚合、rolling 与 DuckDB 复算。每条都有语法、示例、输出和一句使用提醒。
          </p>
        </header>
        <div class="home-topics">
          <RouterLink
            v-for="(category, index) in cheatCategories"
            :key="category.id"
            class="home-topic"
            to="/cheatsheet"
          >
            <span class="home-topic__num">{{ String(index + 1).padStart(2, '0') }}</span>
            <span class="home-topic__copy">
              <span class="home-topic__category">{{ category.label }} · {{ category.entries.length }} 条</span>
              <strong>{{ category.name }}</strong>
              <small>{{ category.description }}</small>
            </span>
            <span class="home-topic__arrow" aria-hidden="true">→</span>
          </RouterLink>
        </div>
        <div class="section-more">
          <RouterLink class="text-link" to="/cheatsheet">打开全部 {{ allCheatEntries.length }} 条速查 <span aria-hidden="true">→</span></RouterLink>
          <span>示例可以直接复制到练习场或本机 Python 验证</span>
        </div>
      </div>
    </section>

    <section class="section section--projects">
      <div class="container">
        <header class="section-head section-head--split">
          <div>
            <p class="eyebrow">PROJECTS / 真实业务场景</p>
            <h2>把知识放进项目里</h2>
          </div>
          <RouterLink class="text-link" to="/projects">全部项目 <span aria-hidden="true">→</span></RouterLink>
        </header>
        <div class="project-grid">
          <RouterLink
            v-for="(project, index) in projects"
            :key="project.slug"
            class="project-card"
            :to="`/projects/${project.slug}`"
          >
            <div class="project-card__top">
              <span>PROJECT {{ String(index + 1).padStart(2, '0') }}</span>
              <span>{{ project.level }} · {{ project.duration }}<template v-if="project.runnable.status === 'ready'"> · 本地可运行</template></span>
            </div>
            <h3>{{ project.title }}</h3>
            <p>{{ project.subtitle }}</p>
            <div class="tag-row">
              <span v-for="tech in project.stack.slice(0, 3)" :key="tech">{{ tech }}</span>
            </div>
            <div class="project-card__progress">
              <span><i :style="{ width: `${projectStats(project).percent}%` }" /></span>
              <small>{{ projectStats(project).completed }} / {{ project.steps.length }} 步</small>
            </div>
            <div class="project-card__foot">
              <span>{{ project.stack.length }} 项技术 · {{ project.outcomes.length }} 个产出</span>
              <span aria-hidden="true">开始实战 ↗</span>
            </div>
          </RouterLink>
        </div>
        <div class="section-more">
          <RouterLink class="text-link" to="/projects">打开两个本地可运行项目 <span aria-hidden="true">→</span></RouterLink>
          <span>RetailPulse 与 LedgerFlow 附带完整源码、样例数据与 pytest 用例（57 个与 50 个），可直接在本机 Python 环境运行；3 个规范驱动项目的验收测试包在 <code>local-projects/project-acceptance/</code></span>
        </div>
      </div>
    </section>

    <section class="section section--topics">
      <div class="container">
        <header class="section-head section-head--split">
          <div>
            <p class="eyebrow">ENGINEERING TOPICS / 工程专题</p>
            <h2>课程没讲透的，<br />去生产现场补</h2>
          </div>
          <p>
            {{ engineeringTopics.length }} 个专题，覆盖 Python 对象模型、类型与运行时、并发模型、异步韧性、打包与质量、数据完整性、API
            契约、可观测性、交付运维、Docker 与生产部署、pandas 性能与内存、分析可复现交付、pandas 数据质量、时间口径与实验统计，以及求职冲刺。每个专题都有现场问题、做法和验收标准，合计 {{ topicActionCount }} 项可勾选动作。
          </p>
        </header>
        <div class="home-topics">
          <RouterLink
            v-for="topic in engineeringTopics"
            :key="topic.slug"
            class="home-topic"
            :to="`/topics/${topic.slug}`"
          >
            <span class="home-topic__num">{{ String(topic.order).padStart(2, '0') }}</span>
            <span class="home-topic__copy">
              <span class="home-topic__category">{{ topic.category }} · {{ topic.minutes }} 分钟</span>
              <strong>{{ topic.title }}</strong>
              <small>{{ topic.subtitle }}</small>
            </span>
            <span class="home-topic__arrow" aria-hidden="true">→</span>
          </RouterLink>
        </div>
        <div class="section-more">
          <div class="section-more__links">
            <RouterLink class="text-link" to="/topics">查看全部 {{ engineeringTopics.length }} 个专题 <span aria-hidden="true">→</span></RouterLink>
            <RouterLink class="text-link" to="/learn">回到全部课程 <span aria-hidden="true">→</span></RouterLink>
          </div>
          <span>先选和你当前项目最相关的一个，不要一次全读</span>
        </div>
      </div>
    </section>

    <section class="quiz-band">
      <div class="container quiz-band__grid">
        <div class="quiz-band__copy">
          <p class="eyebrow eyebrow--light">CHECK YOURSELF / 自测</p>
          <h2>你以为你懂了，<br />直到选项开始相似。</h2>
          <p>
            {{ questionCount }} 道单选题与多选题，覆盖 Python 基础、函数与迭代器、类与协议、数据与持久化、并发与异步、测试与质量、Web
            契约、数据分析与可复现交付、SQL 建模与迁移、工程协作与 CI，另有 {{ mixedQuizCount }} 题混合测验。每题都有解析，错题自动进入错题本，可以按错题重练。
          </p>
          <div class="quiz-band__stats">
            <div><strong>{{ questionCount }}</strong><span>道题</span></div>
            <div><strong>80%</strong><span>及格线</span></div>
            <div><strong>{{ progress.quiz.attempts }}</strong><span>次已完成</span></div>
          </div>
          <RouterLink class="btn btn--light" to="/quiz">进入测验 <span aria-hidden="true">→</span></RouterLink>
        </div>

        <div v-if="sample" class="quick-question">
          <div class="quick-question__head">
            <span>今日一题 · {{ sample.difficulty }}</span>
            <button type="button" @click="nextSample">换一题 ↻</button>
          </div>
          <h3>{{ sample.prompt }}</h3>
          <div class="quick-question__options">
            <button
              v-for="(option, index) in sample.options"
              :key="option.id"
              type="button"
              :class="sampleOptionClass(option.id)"
              :disabled="sampleRevealed"
              :aria-pressed="sampleChoice === option.id"
              @click="chooseSample(option.id)"
            >
              <span>{{ String.fromCharCode(65 + index) }}</span>
              {{ option.text }}
            </button>
          </div>
          <div v-if="sampleRevealed" class="quick-question__answer" aria-live="polite">
            <strong>{{ sample.correct.includes(sampleChoice) ? '答对了。' : '这次没选对。' }}</strong>
            <p>{{ sample.explanation }}</p>
          </div>
          <p v-else class="quick-question__hint">选择一个答案后立即显示解析。不计入正式测验成绩。</p>
        </div>
      </div>
    </section>

    <section class="section section--method">
      <div class="container">
        <header class="section-head">
          <div>
            <p class="eyebrow">HOW IT WORKS / 怎么学</p>
            <h2>读完，测完，再做出来</h2>
          </div>
          <p>这个站点不是语法字典。每一层都有明确的输出物，帮你判断自己是真的会了，还是只是看懂了。</p>
        </header>
        <div class="method-grid">
          <article>
            <span>01</span>
            <h3>按路线读</h3>
            <p>{{ allLessons.length }} 节课分成 {{ courseModules.length }} 个模块和 {{ routeCount }} 条学习路线。每条路线拆成阶段并写清产出物，每节先给场景、可运行代码和通俗解释，再进入深挖、排错与练习。</p>
            <RouterLink class="text-link" to="/learn">开始课程 →</RouterLink>
          </article>
          <article>
            <span>02</span>
            <h3>用测验找盲点</h3>
            <p>每道题都有解析，答错自动进入错题本。觉得自己会写，就去 Python 练习场让测试判定，而不是凭感觉。</p>
            <RouterLink class="text-link" to="/quiz">去做题 →</RouterLink>
          </article>
          <article>
            <span>03</span>
            <h3>用项目留证据</h3>
            <p>五个业务场景：记账 API、后台任务队列、文件服务、实时看板，以及带样例数据、完整源码和 DuckDB 复算的零售经营分析；其中 LedgerFlow 记账 API 与 RetailPulse 分析项目都可在本地 Python 直接运行。按步骤完成，用验收清单和故障演练自查。</p>
            <RouterLink class="text-link" to="/projects">做项目 →</RouterLink>
          </article>
        </div>
      </div>
    </section>
  </div>
</template>
