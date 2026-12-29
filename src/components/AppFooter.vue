<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { allLessons } from '@/data/courses'
import { projects } from '@/data/projects'
import { quizQuestions } from '@/data/quizzes'
import { engineeringTopics } from '@/data/topics'
import { allCheatEntries } from '@/data/cheatsheet'
import { pyLabTasks } from '@/data/pyLabs'
import BrandMark from './BrandMark.vue'
</script>

<template>
  <footer class="site-footer">
    <div class="site-footer__top">
      <div class="site-footer__brand">
        <RouterLink class="brand brand--footer" to="/">
          <BrandMark />
          <span class="brand__text">
            <span class="brand__name">Python 学习中心</span>
            <span class="brand__sub">从语言内功到生产服务</span>
          </span>
        </RouterLink>
        <p>一套中文、可交互、面向真实业务场景的 Python 自学路线。先理解，再动手，最后用项目证明。</p>
      </div>

      <nav class="site-footer__col" aria-label="学习链接">
        <h2>学习</h2>
        <RouterLink to="/paths">学习路线</RouterLink>
        <RouterLink to="/learn">全部课程</RouterLink>
        <RouterLink to="/practice">Python 练习场</RouterLink>
        <RouterLink to="/quiz">测验与错题本</RouterLink>
        <RouterLink to="/projects">项目实战</RouterLink>
        <RouterLink to="/topics">工程专题</RouterLink>
        <RouterLink to="/cheatsheet">语法速查表</RouterLink>
        <RouterLink to="/progress">学习进度</RouterLink>
      </nav>

      <nav class="site-footer__col" aria-label="工具链接">
        <h2>工具</h2>
        <RouterLink to="/practice">浏览器内运行 Python</RouterLink>
        <RouterLink to="/paths">按目标选学习路线</RouterLink>
        <RouterLink to="/progress">导出学习进度</RouterLink>
      </nav>

      <div class="site-footer__col site-footer__note">
        <h2>说明</h2>
        <p>练习场在浏览器内通过 Pyodide 运行 Python 3，代码只在当前标签页的 Web Worker 中执行，不会上传到服务器。</p>
        <p>非官方学习项目，与 Python 软件基金会（PSF）无关联。Python 是其权利人的商标。</p>
      </div>
    </div>
    <div class="site-footer__bottom">
      <span>© 2026 Python 学习中心 · 独立学习项目</span>
      <span>{{ allLessons.length }} 节课 · {{ quizQuestions.length }} 道题 · {{ projects.length }} 个实战项目 · {{ engineeringTopics.length }} 个工程专题 · {{ pyLabTasks.length }} 道可运行练习 · {{ allCheatEntries.length }} 条速查</span>
    </div>
  </footer>
</template>
