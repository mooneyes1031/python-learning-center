import { createRouter, createWebHistory } from 'vue-router'

const HomeView = () => import('@/views/HomeView.vue')
const PathsView = () => import('@/views/PathsView.vue')
const LearnView = () => import('@/views/LearnView.vue')
const LessonView = () => import('@/views/LessonView.vue')
const PracticeView = () => import('@/views/PracticeView.vue')
const QuizView = () => import('@/views/QuizView.vue')
const QuizPlayView = () => import('@/views/QuizPlayView.vue')
const ProjectsView = () => import('@/views/ProjectsView.vue')
const ProjectView = () => import('@/views/ProjectView.vue')
const TopicsView = () => import('@/views/TopicsView.vue')
const TopicView = () => import('@/views/TopicView.vue')
const CheatsheetView = () => import('@/views/CheatsheetView.vue')
const ProgressView = () => import('@/views/ProgressView.vue')
const NotFoundView = () => import('@/views/NotFoundView.vue')

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
      meta: { title: '从语言内功到生产服务' },
    },
    {
      path: '/paths',
      name: 'paths',
      component: PathsView,
      meta: { title: '学习路线' },
    },
    {
      path: '/learn',
      name: 'learn',
      component: LearnView,
      meta: { title: '全部课程' },
    },
    {
      path: '/learn/:slug',
      name: 'lesson',
      component: LessonView,
      meta: { title: '课程' },
    },
    {
      path: '/practice',
      name: 'practice',
      component: PracticeView,
      meta: { title: 'Python 练习场' },
    },
    {
      path: '/quiz',
      name: 'quiz',
      component: QuizView,
      meta: { title: '测验中心' },
    },
    {
      path: '/quiz/:setId',
      name: 'quiz-play',
      component: QuizPlayView,
      meta: { title: '答题' },
    },
    {
      path: '/projects',
      name: 'projects',
      component: ProjectsView,
      meta: { title: '项目实战' },
    },
    {
      path: '/projects/:slug',
      name: 'project',
      component: ProjectView,
      meta: { title: '项目实战' },
    },
    {
      path: '/topics',
      name: 'topics',
      component: TopicsView,
      meta: { title: '工程专题' },
    },
    {
      path: '/topics/:slug',
      name: 'topic',
      component: TopicView,
      meta: { title: '工程专题' },
    },
    {
      path: '/cheatsheet',
      name: 'cheatsheet',
      component: CheatsheetView,
      meta: { title: '语法速查表' },
    },
    {
      path: '/progress',
      name: 'progress',
      component: ProgressView,
      meta: { title: '学习进度' },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: NotFoundView,
      meta: { title: '页面不存在' },
    },
  ],
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) {
      return { el: to.hash, top: 96, behavior: 'smooth' }
    }
    // 在学习路线页切换路线只更新 ?path=，不打断当前阅读位置。
    if (to.path === '/paths' && from.path === '/paths') return false
    return { top: 0 }
  },
})

router.afterEach((to) => {
  const title = typeof to.meta.title === 'string' ? to.meta.title : ''
  document.title = title
    ? `${title} · Python 学习中心`
    : 'Python 学习中心 · 从语言内功到生产服务'
})

export default router
