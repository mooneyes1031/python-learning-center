<script setup lang="ts">
import { computed, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { findProject, projects } from '@/data/projects'
import { useProgressStore } from '@/stores/progress'
import CodeBlock from '@/components/CodeBlock.vue'
import ProgressRing from '@/components/ProgressRing.vue'

const route = useRoute()
const progress = useProgressStore()
const slug = computed(() => String(route.params.slug ?? ''))
const project = computed(() => findProject(slug.value))
const stats = computed(() => (project.value ? progress.projectStats(project.value) : null))
const index = computed(() => projects.findIndex((item) => item.slug === slug.value))
const previous = computed(() => (index.value > 0 ? projects[index.value - 1] : null))
const next = computed(() => (index.value >= 0 && index.value < projects.length - 1 ? projects[index.value + 1] : null))

watch(
  project,
  (value) => {
    if (value) document.title = `${value.title} · 项目实战 · Python 学习中心`
  },
  { immediate: true },
)

function toggleStep(stepIndex: number) {
  if (!project.value) return
  progress.toggleStep(project.value.slug, stepIndex)
}

function isStepDone(stepIndex: number) {
  return progress.state.projectSteps[project.value?.slug ?? '']?.includes(stepIndex) ?? false
}
</script>

<template>
  <div v-if="project && stats" class="project-page">
    <div class="container project-breadcrumb">
      <RouterLink to="/projects">项目实战</RouterLink>
      <span aria-hidden="true">/</span>
      <span>PROJECT {{ String(index + 1).padStart(2, '0') }}</span>
      <span aria-hidden="true">/</span>
      <span aria-current="page">{{ project.title }}</span>
    </div>

    <header class="project-hero">
      <div class="container project-hero__grid">
        <div>
          <div class="project-hero__meta">
            <span>{{ project.level }}</span>
            <span>{{ project.duration }}</span>
            <span>{{ project.steps.length }} 个步骤</span>
            <span
              class="run-chip"
              :class="`run-chip--${project.runnable.status}`"
            >{{ project.runnable.label }}</span>
          </div>
          <h1>{{ project.title }}</h1>
          <p class="project-hero__subtitle">{{ project.subtitle }}</p>
          <p class="project-hero__summary">{{ project.summary }}</p>
          <p
            class="project-runnable"
            :class="`project-runnable--${project.runnable.status}`"
          >
            <strong>{{ project.runnable.label }}</strong>
            <span>{{ project.runnable.detail }}</span>
          </p>
          <div class="tag-row">
            <span v-for="tech in project.stack" :key="tech">{{ tech }}</span>
          </div>
        </div>
        <div class="project-hero__progress">
          <ProgressRing :value="stats.percent" :size="104" />
          <div>
            <span class="eyebrow">PROJECT PROGRESS</span>
            <strong>{{ stats.completed }} / {{ stats.total }}</strong>
            <p>个步骤已完成</p>
          </div>
        </div>
      </div>
    </header>

    <div class="container project-layout">
      <article class="project-article">
        <section class="project-section">
          <div class="project-section__head">
            <span class="eyebrow">OUTCOMES / 完成后你会得到</span>
            <h2>可验证的产出</h2>
          </div>
          <ul class="outcome-list">
            <li v-for="outcome in project.outcomes" :key="outcome">
              <span aria-hidden="true">✓</span>{{ outcome }}
            </li>
          </ul>
        </section>

        <section class="project-section">
          <div class="project-section__head">
            <span class="eyebrow">ARCHITECTURE / 架构与边界</span>
            <h2>先把路径画清楚</h2>
          </div>
          <div class="architecture-card">
            <ol>
              <li v-for="(line, lineIndex) in project.architecture" :key="line">
                <span>{{ String(lineIndex + 1).padStart(2, '0') }}</span>
                <p>{{ line }}</p>
              </li>
            </ol>
          </div>
        </section>

        <section class="project-section">
          <div class="project-section__head">
            <span class="eyebrow">DATA MODEL / 数据模型</span>
            <h2>每个字段和边界都要有理由</h2>
          </div>
          <div class="prose-table-wrap" role="region" tabindex="0" aria-label="项目数据模型">
            <table class="prose-table">
              <thead>
                <tr><th scope="col">名称</th><th scope="col">类型</th><th scope="col">示例</th><th scope="col">用途</th></tr>
              </thead>
              <tbody>
                <tr v-for="row in project.dataModel" :key="row.name">
                  <td><code>{{ row.name }}</code></td>
                  <td>{{ row.kind }}</td>
                  <td><code>{{ row.example }}</code></td>
                  <td>{{ row.purpose }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section v-if="project.localRun" id="local-run" class="project-section project-local">
          <div class="project-section__head">
            <span class="eyebrow">LOCAL RUN / 本地真实运行</span>
            <h2>不只读代码，在本机把它跑起来</h2>
          </div>
          <p class="project-local__path">
            <span>项目目录</span>
            <code>{{ project.localRun.path }}</code>
          </p>
          <CodeBlock
            :code="project.localRun.commands"
            lang="powershell"
            title="在项目目录下依次执行（Windows PowerShell）"
          />
          <p class="project-local__note">{{ project.localRun.note }}</p>
          <div class="project-local__outputs">
            <span class="eyebrow">EXPECTED OUTPUTS / 运行后生成</span>
            <ul>
              <li v-for="output in project.localRun.outputs" :key="output">
                <code>{{ output }}</code>
              </li>
            </ul>
          </div>
        </section>

        <section class="project-section">
          <div class="project-section__head">
            <span class="eyebrow">BUILD / 分步实现</span>
            <h2>从最小可用版本开始</h2>
          </div>
          <div class="project-steps">
            <section
              v-for="(step, stepIndex) in project.steps"
              :id="`step-${stepIndex + 1}`"
              :key="step.title"
              class="project-step"
              :class="{ 'is-done': isStepDone(stepIndex) }"
            >
              <header class="project-step__head">
                <span>STEP {{ String(stepIndex + 1).padStart(2, '0') }}</span>
                <button type="button" class="step-toggle" :aria-pressed="isStepDone(stepIndex)" @click="toggleStep(stepIndex)">
                  {{ isStepDone(stepIndex) ? '✓ 已完成' : '标记完成' }}
                </button>
              </header>
              <h3>{{ step.title }}</h3>
              <p>{{ step.text }}</p>
              <CodeBlock
                v-if="step.code"
                :code="step.code.code"
                :lang="step.code.lang"
                :title="step.code.title"
              />
            </section>
          </div>
        </section>

        <section class="project-section">
          <div class="project-section__head">
            <span class="eyebrow">ACCEPTANCE / 验收清单</span>
            <h2>逐项确认，而不是“感觉差不多”</h2>
          </div>
          <ul class="acceptance-list">
            <li v-for="item in project.checklist" :key="item"><span aria-hidden="true">□</span>{{ item }}</li>
          </ul>
        </section>

        <section class="project-section project-section--split">
          <div>
            <div class="project-section__head">
              <span class="eyebrow">PITFALLS / 常见坑</span>
              <h2>这些错误最容易出现在面试里</h2>
            </div>
            <ul class="pitfall-list">
              <li v-for="item in project.pitfalls" :key="item">{{ item }}</li>
            </ul>
          </div>
          <div>
            <div class="project-section__head">
              <span class="eyebrow">EXTEND / 继续扩展</span>
              <h2>做完之后还能往哪走</h2>
            </div>
            <ul class="extend-list">
              <li v-for="item in project.extensions" :key="item">{{ item }}</li>
            </ul>
          </div>
        </section>

        <nav class="project-pager" aria-label="项目翻页">
          <RouterLink v-if="previous" class="project-pager__link" :to="`/projects/${previous.slug}`">
            <span>← 上一个项目</span>
            <strong>{{ previous.title }}</strong>
          </RouterLink>
          <span v-else />
          <RouterLink v-if="next" class="project-pager__link project-pager__link--next" :to="`/projects/${next.slug}`">
            <span>下一个项目 →</span>
            <strong>{{ next.title }}</strong>
          </RouterLink>
          <RouterLink v-else class="project-pager__link project-pager__link--next" to="/quiz">
            <span>项目结束 →</span>
            <strong>回到测验巩固知识</strong>
          </RouterLink>
        </nav>
      </article>

      <aside class="project-aside">
        <div class="project-aside__card">
          <ProgressRing :value="stats.percent" :size="62" />
          <div>
            <span class="eyebrow">YOUR CHECKLIST</span>
            <strong>{{ stats.percent }}%</strong>
            <p>{{ stats.completed }} / {{ stats.total }} 步</p>
          </div>
        </div>
        <nav class="project-step-nav" aria-label="项目步骤">
          <span class="eyebrow">STEPS</span>
          <a
            v-for="(step, stepIndex) in project.steps"
            :key="step.title"
            :href="`#step-${stepIndex + 1}`"
            :class="{ 'is-done': isStepDone(stepIndex) }"
          >
            <span>{{ isStepDone(stepIndex) ? '✓' : String(stepIndex + 1).padStart(2, '0') }}</span>
            {{ step.title.replace(/^\d+\.\s*/, '') }}
          </a>
        </nav>
        <nav v-if="project.localRun" class="project-aside__note project-aside__local">
          <span class="eyebrow">LOCAL PROJECT</span>
          <strong>完整源码与测试已就绪</strong>
          <p>源码、样例数据与 pytest 用例都在仓库的 <code>{{ project.localRun.path }}</code>，按「本地真实运行」一节的命令即可复现报告。</p>
          <a class="text-link" href="#local-run">查看本地运行命令 →</a>
        </nav>
        <div class="project-aside__note">
          <strong>需要语法帮助？</strong>
          <p>速查表收录了推导式、上下文管理器、pytest、asyncio、FastAPI 与数据分析常用写法，可以边看边试。</p>
          <RouterLink class="text-link" to="/cheatsheet">打开语法速查表 →</RouterLink>
        </div>
      </aside>
    </div>
  </div>

  <section v-else class="section">
    <div class="container empty-state">
      <span class="empty-state__code">404 / PROJECT</span>
      <h1>没有找到这个项目</h1>
      <p>请回到项目列表，选择记账 API、任务队列、文件服务、实时看板或零售经营分析。</p>
      <RouterLink class="btn btn--primary" to="/projects">回到项目列表</RouterLink>
    </div>
  </section>
</template>
