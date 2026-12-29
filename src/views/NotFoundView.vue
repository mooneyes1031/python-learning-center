<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <section class="section not-found">
    <div class="container">
      <div class="empty-state">
        <span class="empty-state__code">404 / NOT FOUND</span>
        <h1>这个路由不存在</h1>
        <p>页面可能被移动、删除，或者链接拼错了。你可以回到首页，从课程、测验或项目重新开始。</p>
        <div class="not-found__actions">
          <RouterLink class="btn btn--primary" to="/">回到首页</RouterLink>
          <RouterLink class="btn btn--outline" to="/learn">浏览课程</RouterLink>
        </div>
      </div>
    </div>
  </section>
</template>
