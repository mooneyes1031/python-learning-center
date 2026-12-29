import type { QuizQuestion } from '@/types/content'

export const workflowQuizQuestions: QuizQuestion[] = [
  {
    id: 'py-workflow-01',
    moduleId: 'workflow',
    type: 'single',
    difficulty: '入门',
    prompt: '定时任务调用一个 Python 命令行工具时，脚本遇到数据库不可写错误。哪种处理方式最符合自动化工具约定？',
    options: [
      { id: 'a', text: '把错误信息 print 到 stdout，然后正常结束返回 0' },
      { id: 'b', text: '把错误摘要写到 stderr，返回非 0 退出码，并避免继续产出半成品文件' },
      { id: 'c', text: '调用 input() 等待管理员在终端确认' },
      { id: 'd', text: '静默忽略错误，让调度器下次再试' },
    ],
    correct: ['b'],
    explanation:
      '调度器与 CI 依赖进程退出码判断成功与否；失败应返回非 0 并把错误写到 stderr，stdout 留给可被管道消费的正常结果。交互式 input() 在无人值守环境会挂起，静默忽略或返回 0 会让故障被误判为成功。',
  },
  {
    id: 'py-workflow-02',
    moduleId: 'workflow',
    type: 'multiple',
    difficulty: '实战',
    prompt: '关于命令行工具的配置与密钥管理，以下哪些做法正确？（多选）',
    options: [
      { id: 'a', text: '把数据库地址、日志级别等随环境变化的值放在环境变量中读取' },
      { id: 'b', text: '仓库只提交 .env.example，真实 .env 加入 .gitignore' },
      { id: 'c', text: '把生产数据库密码写在 README 里方便同事复制' },
      { id: 'd', text: '把解析配置的逻辑写成接受 env 参数的纯函数，便于测试注入假环境' },
      { id: 'e', text: '报错时打印完整连接串与所有环境变量，方便排障' },
    ],
    correct: ['a', 'b', 'd'],
    explanation:
      '12-Factor 配置通过环境变量注入，仓库只保留示例占位；解析函数接受显式 env 参数让测试无需修改真实进程环境。密码和完整连接串属于敏感信息，不应写入文档、日志或提交到版本库，泄露后必须轮换。',
  },
  {
    id: 'py-workflow-03',
    moduleId: 'workflow',
    type: 'single',
    difficulty: '入门',
    prompt: '一个提交同时包含认证重构、依赖升级和数据库迁移，上线后发现认证有问题需要只撤回认证部分。最直接暴露了什么问题？',
    options: [
      { id: 'a', text: '提交不是原子提交，多个主题混在一起，导致无法安全地单独回滚' },
      { id: 'b', text: '没有使用 git push --force' },
      { id: 'c', text: '提交信息里没有写作者邮箱' },
      { id: 'd', text: '应该把所有改动放在一个叫 update 的提交里更快' },
    ],
    correct: ['a'],
    explanation:
      '原子提交要求一次提交只解决一件事，这样每个提交都能独立解释、测试和回滚。把重构、依赖升级与迁移混在一个提交里，撤回问题时只能整块 revert，连带撤销无关甚至必要的变更。',
  },
  {
    id: 'py-workflow-04',
    moduleId: 'workflow',
    type: 'single',
    difficulty: '进阶',
    prompt: '一个导致线上 bug 的提交已经推送到共享主分支，其他同事也已拉取。应该优先使用哪种方式撤回？',
    options: [
      { id: 'a', text: 'git reset --hard 回到上一个提交并 git push --force 覆盖主分支' },
      { id: 'b', text: 'git revert <commit> 生成反向提交，通过正常 PR 流程推送' },
      { id: 'c', text: '直接删除本地 .git 目录重新初始化' },
      { id: 'd', text: '用 git restore 删除主分支上的所有未提交改动' },
    ],
    correct: ['b'],
    explanation:
      '共享分支的历史不应被改写。git revert 追加一个反向提交抵消问题改动，保留可追溯历史，其他人拉取时不会分叉或丢失提交。reset --hard 加强制推送会让协作者分支分叉，并可能把旧提交重新带回来。',
  },
  {
    id: 'py-workflow-05',
    moduleId: 'workflow',
    type: 'multiple',
    difficulty: '进阶',
    prompt: '为了不让虚拟环境、缓存和密钥进入 Git 仓库，以下哪些做法是正确的？（多选）',
    options: [
      { id: 'a', text: '在 .gitignore 中忽略 .venv/、__pycache__/、.pytest_cache/、.env、reports/ 等' },
      { id: 'b', text: '提交前用 git status --short 与 git diff --staged 检查变更' },
      { id: 'c', text: '已经误提交的 .env 只需从 .gitignore 忽略即可，无需轮换密钥' },
      { id: 'd', text: '用 git rm --cached 从索引移除已跟踪的本地文件并保留工作区文件' },
      { id: 'e', text: '把 requirements-lock.txt 也加入 .gitignore，避免别人安装相同版本' },
    ],
    correct: ['a', 'b', 'd'],
    explanation:
      '忽略规则与提交前检查能减少误提交，git rm --cached 可停止跟踪已误加的文件。但密钥一旦进入 Git 历史或远端，就应视为已泄露并立即轮换，仅补 .gitignore 不能让历史里的密钥消失。锁定文件需要提交以保证可复现，不应忽略。',
  },
  {
    id: 'py-workflow-06',
    moduleId: 'workflow',
    type: 'single',
    difficulty: '进阶',
    prompt: '项目声明 `fastapi>=0.115,<1` 与 `pydantic>=2,<3`，但某同事的 requirements.txt 只写了包名，部署时安装到不兼容的新主版本导致启动失败。最可靠的修复是什么？',
    options: [
      { id: 'a', text: '让所有人记住不要升级依赖' },
      { id: 'b', text: '在直接依赖声明中写清兼容范围，并在干净虚拟环境中生成包含全部传递依赖精确版本的锁定文件，CI 与部署按锁定文件安装' },
      { id: 'c', text: '把虚拟环境 .venv/ 提交到仓库让所有人使用同一份' },
      { id: 'd', text: '只在生产环境手动 pip install 指定版本，不记录到仓库' },
    ],
    correct: ['b'],
    explanation:
      '可复现环境需要直接依赖声明表达兼容范围，锁定文件固定完整解析结果，CI 与部署都按锁定安装。虚拟环境包含平台相关二进制与绝对路径，不应提交；靠记忆或只在生产手改都无法复现和审计。',
  },
  {
    id: 'py-workflow-07',
    moduleId: 'workflow',
    type: 'multiple',
    difficulty: '实战',
    prompt: '关于 CI 流水线设计与 GitHub Actions 安全，以下哪些说法正确？（多选）',
    options: [
      { id: 'a', text: '普通 PR 测试应使用 pull_request 触发，而不是在 pull_request_target 中检出并执行 PR 代码' },
      { id: 'b', text: '缓存键应包含锁文件哈希，依赖变化时缓存自动失效' },
      { id: 'c', text: '顶层 permissions 设为 contents: read，只有确需写入的 job 才单独提升权限' },
      { id: 'd', text: 'flaky 测试失败时反复点重跑直到变绿，不需要记录或修复' },
      { id: 'e', text: '矩阵构建配合 fail-fast: false 可以一次看到所有目标 Python 版本的失败情况' },
    ],
    correct: ['a', 'b', 'c', 'e'],
    explanation:
      'pull_request_target 拥有基础仓库上下文与密钥，绝不能检出并执行不可信 PR 代码；普通验证用 pull_request。最小权限、按锁文件哈希设置缓存键、fail-fast: false 的矩阵都是常见最佳实践。flaky 测试反复重跑会掩盖真实回归，应定位根因并修复。',
  },
  {
    id: 'py-workflow-08',
    moduleId: 'workflow',
    type: 'single',
    difficulty: '实战',
    prompt: '一个 PR 的 CI 全部绿灯，但合并到主分支后主分支 CI 立刻失败。排查发现工作流只在 `push` 到特定路径时触发测试，PR 时必需检查没有真正运行。最直接的修复是什么？',
    options: [
      { id: 'a', text: '把失败的主分支检查删掉，保持绿灯' },
      { id: 'b', text: '确保 pull_request 触发完整的必需检查 job，并在分支保护中把这些 job 设为 required' },
      { id: 'c', text: '要求评审者每次合并前手动在本地跑一遍测试即可' },
      { id: 'd', text: '在失败 job 上加 continue-on-error: true 让流水线通过' },
    ],
    correct: ['b'],
    explanation:
      '必需检查必须覆盖所有合并路径并真正运行，否则绿灯没有意义。应在 pull_request 上触发完整检查，并在分支保护中把 lint、测试、构建等设为 required；删除检查、continue-on-error 或只依赖人工本地验证都会让回归漏进主分支。',
  },
  {
    id: 'py-workflow-09',
    moduleId: 'workflow',
    type: 'single',
    difficulty: '入门',
    prompt: '一个 Python CLI 用 argparse 解析参数，用户输入了不存在的选项或非法的参数值。按照命令行工具惯例，解析失败时应该怎样表现？',
    options: [
      { id: 'a', text: 'argparse 默认把用法与错误输出到 stderr 并以退出码 2 结束；-h/--help 则正常输出帮助并以 0 退出，在库函数里可捕获并转成明确异常' },
      { id: 'b', text: '把错误写进 stdout 并返回退出码 0，方便日志查看' },
      { id: 'c', text: '调用 input() 询问用户是否重试，直到输入合法' },
      { id: 'd', text: '忽略未知参数，直接用默认值继续执行' },
    ],
    correct: ['a'],
    explanation:
      '命令行工具用退出码向脚本和 CI 汇报结果：成功为 0，用法或参数错误为非 0（argparse 惯例是 2），错误信息写到 stderr，stdout 留给可被管道消费的正常输出。未知参数被忽略或失败仍返回 0 会让自动化误判成功；无人值守场景也不能依赖 input() 等待交互。',
  },
  {
    id: 'py-workflow-10',
    moduleId: 'workflow',
    type: 'multiple',
    difficulty: '进阶',
    prompt: '关于应用日志与敏感信息处理，以下哪些做法正确？（多选）',
    options: [
      { id: 'a', text: '通过 logging 获取模块级 logger 并统一配置级别、格式与处理器，而不是到处散落 print' },
      { id: 'b', text: '以 JSON 行输出结构化日志，包含 timestamp、level、event、request_id 等字段，便于采集与检索' },
      { id: 'c', text: '在日志中记录 job_id、attempt 等上下文字段，排障时能把同一任务的多次尝试串起来' },
      { id: 'd', text: '为了排障方便，把完整 Authorization 头、密码和数据库连接串写进日志' },
      { id: 'e', text: '捕获异常后只记录一句 "error" 并吞掉堆栈，避免日志太长' },
    ],
    correct: ['a', 'b', 'c'],
    explanation:
      'logging 能统一控制级别、格式与输出位置，结构化 JSON 行便于日志平台按字段过滤和聚合，job_id/attempt 等上下文能把重试链路串起来。密码、令牌和完整连接串属于敏感信息，必须脱敏或不打印；异常至少应保留类型、消息与堆栈（敏感字段先脱敏），只打一句 "error" 会让排障失去关键线索。',
  },
  {
    id: 'py-workflow-11',
    moduleId: 'workflow',
    type: 'single',
    difficulty: '进阶',
    prompt: '功能分支上有 3 个彼此独立的小提交，其中只有“修复分页边界”这一个提交需要立刻带到 main，其他两个还没准备好合入。最合适的做法是？',
    options: [
      { id: 'a', text: '切到 main 后用 git cherry-pick <该提交哈希>，只把这一笔改动应用到 main' },
      { id: 'b', text: '直接把整个 feature 分支 merge 进 main，再手动删掉不想要的代码' },
      { id: 'c', text: '在 main 上执行 git reset --hard <该提交>' },
      { id: 'd', text: '重新 clone 仓库，手动复制那一个文件并覆盖' },
    ],
    correct: ['a'],
    explanation:
      'git cherry-pick 会把指定提交的改动在当前分支重放成一笔新提交，适合从功能分支精确摘取职责单一的提交；前提是它不依赖同分支上未合入的其他提交。merge 整个分支会夹带未就绪改动；在 main 上 reset --hard 会改写 main 的历史并丢掉已有提交；手动复制文件容易漏掉配套测试或产生冲突。',
  },
  {
    id: 'py-workflow-12',
    moduleId: 'workflow',
    type: 'multiple',
    difficulty: '实战',
    prompt: '关于依赖升级、漏洞修复与部署一致性，以下哪些做法正确？（多选）',
    options: [
      { id: 'a', text: '在独立分支升级依赖并同步更新锁定文件，跑完测试与 CI 后再合并' },
      { id: 'b', text: '定期用 pip-audit 或 Dependabot 等工具扫描已知漏洞，并按风险优先级安排修复' },
      { id: 'c', text: '线上部署直接执行 pip install --upgrade 安装最新版，不需要锁定文件' },
      { id: 'd', text: '引入新依赖前检查许可证、维护活跃度、传递依赖数量与安全记录，而不只看功能' },
      { id: 'e', text: 'CI 中测试因依赖升级失败时，直接关闭该检查并合并即可' },
    ],
    correct: ['a', 'b', 'd'],
    explanation:
      '依赖升级应可审计、可回滚：在独立分支调整直接依赖并更新锁定文件，由 CI 验证后合并；pip-audit、Dependabot 等能持续发现已知漏洞。线上安装必须按锁定文件复现，否则同一份代码可能在不同时间装到不同版本。引入依赖前还要评估许可证、维护状态与传递依赖风险；关闭失败的检查只会把风险带进主分支。',
  },
]
