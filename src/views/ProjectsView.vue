<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { projects } from '@/data/projects'
import { courseModules } from '@/data/courses'
import { pyLabPacks, pyLabTasks } from '@/data/pyLabs'
import { useProgressStore } from '@/stores/progress'

const progress = useProgressStore()
const nextProject = computed(
  () => projects.find((project) => progress.projectStats(project).percent < 100) ?? projects[0],
)

function stats(project: (typeof projects)[number]) {
  return progress.projectStats(project)
}
</script>

<template>
  <div class="projects-page">
    <section class="page-hero page-hero--projects">
      <div class="container page-hero__grid">
        <div>
          <p class="eyebrow">PROJECT LAB / 项目实战</p>
          <h1>用五个项目，<br /><em>证明你真的会了</em></h1>
          <p class="page-hero__lede">
            每个项目都从一个真实业务问题开始：复式记账与对账 API、可恢复的后台任务队列、文件上传与访问控制服务、实时看板与 WebSocket 通知，以及零售经营分析流水线。其中 LedgerFlow 记账 API 与 RetailPulse 零售分析附带完整源码、样例数据与 pytest 用例，可以直接在本机 Python 环境运行。按步骤实现、用清单验收，最后留下测试、对账 SQL、日志、图表、复算结果和取舍说明。
          </p>
          <div class="page-hero__actions">
            <RouterLink v-if="nextProject" class="btn btn--primary" :to="`/projects/${nextProject.slug}`">
              开始 {{ nextProject.title }} <span aria-hidden="true">→</span>
            </RouterLink>
            <RouterLink class="btn btn--outline" to="/cheatsheet">先看语法速查</RouterLink>
          </div>
        </div>
        <div class="project-hero-note">
          <span class="eyebrow">WHAT YOU'LL BUILD</span>
          <ul>
            <li>带复式记账、幂等入账与对账 SQL 的记账 API（可运行仓库）</li>
            <li>可恢复、带租约、指数退避与死信的后台任务队列</li>
            <li>流式上传、内容去重与访问控制的文件服务</li>
            <li>支持房间、背压与断线重连的 WebSocket 实时看板</li>
            <li>带样例数据、完整源码与 DuckDB 复算的本地零售分析项目</li>
          </ul>
          <small>所有业务、用户和订单数据均为教学场景虚构，不代表真实客户项目。</small>
        </div>
      </div>
    </section>

    <section class="section section--muted real-lab-section">
      <div class="container project-method">
        <div>
          <p class="eyebrow">WARM-UP LAB / 先热身</p>
          <h2>先在练习场<br /><em>把关键函数跑通</em></h2>
        </div>
        <div class="real-lab__body">
          <p>
            前三个项目是规范驱动，每个步骤都写清契约、代码骨架和验收口径；LedgerFlow 与 RetailPulse 两个项目附带完整源码、样例数据与 pytest 用例，可以直接在你本机的 Python 环境里运行。动手之前，先在浏览器练习场完成与项目直接相关的小任务：它们把项目里最容易写错的事务、幂等、分页、路径校验、退避、SQL 与数据清洗逻辑拆成了可独立验证的函数。
          </p>
          <div class="real-lab__grid">
            <div><strong>{{ pyLabTasks.length }}</strong><span>道可运行任务</span></div>
            <div><strong>{{ pyLabPacks.length }}</strong><span>个题包</span></div>
            <div><strong>{{ courseModules.length }}</strong><span>个课程模块</span></div>
            <div><strong>0</strong><span>浏览器练习额外依赖</span></div>
          </div>
          <pre class="real-lab__commands"><code>safe-join         → 文件服务：拦住路径穿越
apply-transfer    → 记账 API：sqlite3 原子事务
idempotent-store  → 记账与队列：幂等键与请求哈希
parse-pagination  → 列表接口：limit 校验与游标
retry-delays      → 任务队列：指数退避与上限
clean-order-row   → 零售分析：清洗订单与拒绝原因</code></pre>
          <p class="real-lab__note">
            浏览器练习场只使用 Python 标准库与同步测试，不依赖第三方包；代码在 Web Worker 中由 Pyodide 执行。LedgerFlow 可运行仓库位于 <code>local-projects/ledger-flow/</code>，包含 50 条 pytest 用例、SQLAlchemy 2.0 / Alembic 迁移演示与 CLI 演示（SQLAlchemy 2.0 / Alembic 已在本地 SQLite 上实测；本机验证环境未提供 Docker 与 PostgreSQL，无法实测镜像构建与 PostgreSQL 迁移）；RetailPulse 需要 pandas、NumPy、matplotlib 与 DuckDB，在 <code>local-projects/retail-analytics/</code> 按项目页命令执行即可。3 个规范驱动项目（QueuePilot / VaultDrop / PulseBoard）的验收测试包与最小参考实现位于 <code>local-projects/project-acceptance/</code>，共 55 条 pytest 用例（本机实测 54 通过、1 条符号链接用例在无权限的 Windows 上自动跳过），可直接用同一套测试验收自己的实现；Docker、PostgreSQL、真实 Redis 多实例与 TLS/压测不在本机验证范围。
          </p>
          <div class="page-hero__actions">
            <RouterLink class="btn btn--outline btn--small" to="/practice">打开 Python 练习场 →</RouterLink>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <header class="section-head section-head--split">
          <div>
            <p class="eyebrow">CHOOSE A PROJECT / 选择项目</p>
            <h2>建议按顺序做，也可以直接挑感兴趣的</h2>
          </div>
          <p>项目之间不共享代码，但共享同一套方法：先定义边界，再写测试，最后做故障演练。</p>
        </header>

        <div class="project-list">
          <RouterLink
            v-for="(project, index) in projects"
            :key="project.slug"
            class="project-feature"
            :class="{ 'is-complete': stats(project).percent === 100 }"
            :to="`/projects/${project.slug}`"
          >
            <div class="project-feature__index">
              <span>{{ String(index + 1).padStart(2, '0') }}</span>
              <i aria-hidden="true" />
            </div>
            <div class="project-feature__body">
              <div class="project-feature__meta">
                <span>{{ project.level }}</span>
                <span>{{ project.duration }}</span>
                <span>{{ project.steps.length }} 个步骤</span>
                <span
                  class="run-chip"
                  :class="`run-chip--${project.runnable.status}`"
                  :title="project.runnable.detail"
                >{{ project.runnable.label }}</span>
                <span v-if="stats(project).percent === 100" class="done-chip">已完成</span>
              </div>
              <h2>{{ project.title }}</h2>
              <p class="project-feature__subtitle">{{ project.subtitle }}</p>
              <p>{{ project.summary }}</p>
              <p class="project-feature__runnable">{{ project.runnable.detail }}</p>
              <div class="tag-row">
                <span v-for="tech in project.stack" :key="tech">{{ tech }}</span>
              </div>
              <div class="project-feature__progress">
                <div class="progress-bar" aria-hidden="true">
                  <i :style="{ width: `${stats(project).percent}%` }" />
                </div>
                <span>{{ stats(project).completed }} / {{ project.steps.length }} 步 · {{ stats(project).percent }}%</span>
              </div>
            </div>
            <div class="project-feature__cta">
              <span>{{ stats(project).percent === 100 ? '回看项目' : stats(project).completed > 0 ? '继续项目' : '打开项目' }}</span>
              <b aria-hidden="true">↗</b>
            </div>
          </RouterLink>
        </div>
      </div>
    </section>

    <section class="section section--muted">
      <div class="container project-method">
        <div>
          <p class="eyebrow">PRACTICE RULES / 实践方式</p>
          <h2>不要只复制代码</h2>
        </div>
        <div class="project-method__grid">
          <article>
            <span>01</span>
            <h3>先画时序</h3>
            <p>写代码前先画清请求路径、事务边界、失败重试和关闭顺序。画不出来，说明边界还没想清楚。</p>
          </article>
          <article>
            <span>02</span>
            <h3>先写测试</h3>
            <p>把越权访问、重复创建、并发更新、任务重复执行等规则先写成测试，再实现业务逻辑。</p>
          </article>
          <article>
            <span>03</span>
            <h3>再做故障</h3>
            <p>停掉数据库、让 WebSocket 连接断开、让任务重复投递。能解释系统怎么坏，比只展示成功路径更有价值。</p>
          </article>
        </div>
      </div>
    </section>
  </div>
</template>
