import type { Lesson } from '@/types/content'

export const workflowLessons: Lesson[] = [
  {
    slug: 'python-cli-env',
    moduleId: 'workflow',
    order: 1,
    title: '命令行与环境变量：写出可自动化的 Python 工具',
    summary:
      '用 argparse 设计子命令、参数校验与退出码，用环境变量注入配置与密钥，让脚本既能人工运行，也能被 CI、定时任务和其他程序可靠调用。',
    minutes: 13,
    level: '实战',
    tags: ['CLI', 'argparse', '环境变量', '12-Factor'],
    objectives: [
      '用 argparse 子命令、类型函数与互斥参数设计清晰的命令行入口',
      '区分退出码 0、1、2 的语义，并让错误信息写到 stderr 而不是 stdout',
      '用环境变量与 .env.example 管理配置，不把密钥提交进仓库',
      '保证命令行工具可重复运行、无交互输入、输出可被管道消费',
    ],
    context: {
      scene:
        '数据修复脚本写成了“运行时 input() 问用户确认、把日期和数据库密码硬编码在文件里、出错只 print 一行然后退出 0”。接入定时任务后，夜间调度器把日期参数当成脚本名、失败也被标记成功，密钥还随着提交进入了 Git 历史。',
      why: '真实工作中的 Python 脚本很少只由作者在终端里手动点一下：它会被 CI、cron 或上游任务调用。参数、配置、退出码和输出流是工具的接口，设计不好就无法组合与排障。',
      where: '数据回填、迁移包装脚本、批量对账、部署前检查、定时任务与内部 CLI 工具。',
      role: 'CLI 是自动化流水线的入口边界：把不可信的用户输入转换成显式参数，把环境差异隔离到环境变量，再用退出码告诉调用方成功还是失败。',
    },
    plain: {
      oneLiner: '命令行工具要像自动售货机：参数是按钮，退出码是成不成功，屏幕不能要求人再聊两句。',
      analogy: 'argparse 像餐厅点餐单：菜名、份量、忌口都有固定格子；环境变量像店里张贴的当日营业设置，换店时改牌子就行，不用重印菜单。',
      misconception:
        '以为参数校验只是体验问题，或者返回 0 就代表成功、用 print 报错也行。CI 与调度器只看退出码，错误写到 stdout 还会污染下游要解析的数据。',
    },
    blocks: [
      {
        type: 'p',
        text: '一个可靠的命令行入口要同时处理三件事：**参数**（用户显式传入什么）、**配置**（部署环境决定什么）和**结果**（成功输出到哪里、失败如何告诉调用方）。把三类信息混在一起，脚本就只能在作者自己的电脑上运行。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '用 argparse 子命令与配置解析器搭出 CLI',
          code: `import argparse
import json
import os
import sys


def parse_env(default_path: str = "ledger.db") -> dict[str, str]:
    env = os.environ
    return {
        "database_path": env.get("LEDGER_DATABASE_PATH", default_path),
        "log_level": env.get("LEDGER_LOG_LEVEL", "INFO").upper(),
        "owner_id": env.get("LEDGER_OWNER_ID", "local"),
    }


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="ledger-tool", description="LedgerFlow 运维工具")
    parser.add_argument("--verbose", action="store_true", help="在 stderr 输出调试信息")
    sub = parser.add_subparsers(dest="command", required=True)

    reconcile = sub.add_parser("reconcile", help="检查账本是否平衡")
    reconcile.add_argument("--month", required=True, help="月份，格式 YYYY-MM")
    reconcile.add_argument("--fail-on-unbalanced", action="store_true")

    export = sub.add_parser("export", help="导出账户流水")
    export.add_argument("--account-id", type=int, required=True)
    export.add_argument("--format", choices=["json", "csv"], default="json")
    return parser


def run(argv: list[str], env: dict[str, str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    config = parse_env() if env is None else env
    if args.command == "reconcile":
        payload = {"month": args.month, "database": config["database_path"], "balanced": True}
        print(json.dumps(payload, ensure_ascii=False))
        return 0
    if args.command == "export":
        print(json.dumps({"account_id": args.account_id, "format": args.format}))
        return 0
    print("unknown command", file=sys.stderr)
    return 2


if __name__ == "__main__":
    exit_code = run(["reconcile", "--month", "2026-12"], {"database_path": "/data/ledger.db"})
    print("exit_code", exit_code)`,
        },
      },
      {
        type: 'plain',
        focus: '为什么生产脚本不要用 input() 等用户回答？',
        text: '自动化和 CI 环境没有人在键盘前，交互式确认会让任务永久挂起直到超时。需要防误操作时，用显式参数（例如 `--yes`、`--dry-run`）或环境变量开关，并把默认值设计成安全的那一侧。',
        terms: [
          { term: '退出码 (exit code)', meaning: '进程结束时返回给调用方的整数；0 表示成功，非 0 表示失败，调度器与 CI 据此决定后续动作。' },
          { term: 'stdout / stderr', meaning: '标准输出用于正常结果，标准错误用于日志与报错；分开后管道才能把 stdout 当数据继续处理。' },
          { term: '12-Factor 配置', meaning: '把随环境变化的值（数据库地址、密钥、开关）放在环境变量中，而不是写死在代码或提交的配置文件里。' },
          { term: '幂等参数', meaning: '重复执行同一命令得到同一结果的设计；例如按主键区间回填而不是每次从“上次中断处”靠内存记忆。' },
        ],
        example: 'LEDGER_DATABASE_PATH=/data/ledger.db python -m ledger_flow demo > /tmp/out.json',
      },
      {
        type: 'h2',
        text: '环境变量、密钥与 .env.example',
      },
      {
        type: 'code',
        snippet: {
          lang: 'bash',
          title: '启动前注入配置，而不是提交 .env',
          code: `# .env.example 只放变量名与示例占位值，提交到仓库
cat .env.example
# LEDGER_DATABASE_PATH=./ledger.db
# LEDGER_LOG_LEVEL=INFO

# 本地运行时临时注入，绝不写进代码
export LEDGER_DATABASE_PATH=./ledger.db
python -m ledger_flow demo

# CI / 容器中由平台密钥注入 DATABASE_URL
python -m pytest -q`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '不要用 print 报错，也不要 sys.exit("错误")',
        text: '报错请写到 `sys.stderr` 并返回非 0 退出码；`argparse` 遇到参数错误会以退出码 2 退出，业务或运行时失败用 1，成功用 0。`sys.exit("消息")` 虽然退出码是 1，但异常式控制流难以在测试里直接断言，推荐让 `main()` 返回整数退出码。',
      },
      {
        type: 'table',
        head: ['场景', '推荐退出码', '输出位置'],
        rows: [
          ['任务完成', '0', '结果写 stdout（或文件），日志写 stderr'],
          ['参数缺失、格式错误', '2（argparse 默认）', '用法与错误写 stderr'],
          ['运行时失败（数据库不可写、校验不通过）', '1', '错误摘要写 stderr'],
          ['仅做检查、发现差异', '1 或自定义非 0', '差异明细写 stdout，便于重定向留档'],
        ],
      },
      {
        type: 'steps',
        items: [
          { title: '先定接口', text: '列出子命令、必填与可选参数、默认值和安全开关；像设计 HTTP API 一样先写清契约，再写实现。' },
          { title: '把配置从环境读入', text: '提供 `parse_config(env)` 之类的纯函数，让测试可以传入假的环境变量，不必真的修改进程环境。' },
          { title: '返回退出码而非直接退出', text: '核心逻辑写成 `run(argv, env) -> int`，入口处只做 `raise SystemExit(main())`，这样单元测试可以直接调用。' },
          { title: '用管道和重定向验收', text: '在终端验证 `tool > result.json` 仍只有干净结果、`tool 2> err.log` 只包含日志，且失败时 `echo $LASTEXITCODE` 或 `$?` 非 0。' },
        ],
      },
    ],
    exercise: {
      question: '一个定时任务调用 `python report.py --date 2026-12-01`，日志里出现参数错误，但调度器仍显示“任务成功”。最可能的原因是什么？',
      hint: '从脚本入口的退出码与异常处理方式考虑。',
      answer:
        '常见原因是脚本捕获了所有异常甚至 `SystemExit` 后只打印错误而没有返回非 0 退出码，或者入口没有把 `argparse` 的解析失败传播为失败状态；也可能脚本没有真正使用 `--date` 参数。调度器只看进程退出码，因此必须在参数错误或业务异常时返回非 0，把错误写到 stderr，并提供 dry-run 或本地直接执行同一命令来核对实际收到的参数。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '团队把一次性数据修复脚本放进定时任务：脚本用 `input()` 要求确认、从当前目录读 `config.json`、遇到失败捕获异常后 `return`，并直接 `sys.exit("done")` 导致退出码一直是 0。迁移到新环境后，工作目录变化让配置找不到、任务挂起直到超时，失败还被标记为成功。重构后改用显式 CLI 参数与环境变量、`main() -> int` 返回退出码、错误写 stderr，并加上 `--dry-run`，问题全部暴露在预发环境。',
      troubleshooting: [
        {
          symptom: '调度器或 CI 显示成功，但实际上没有产出文件',
          likelyCause: '脚本吞掉异常后没有返回非 0 退出码，或者用 print 报错仍走到正常结束。',
          action: '检查入口是否以 `raise SystemExit(main())` 返回真实状态；异常路径返回 1 并写 stderr；在 CI 中显式断言产物存在与内容非空。',
        },
        {
          symptom: '参数在本地能识别，到了容器或 Windows 调度器就报 unrecognized arguments',
          likelyCause: '命令包装器、引号转义或参数顺序不一致；Windows 与 POSIX 的引号规则不同。',
          action: '让参数尽量简单、避免依赖 shell 展开；把命令写成 argv 列表而非拼接字符串；打印解析后的参数并加入 `--dry-run` 预演。',
        },
        {
          symptom: '密钥出现在日志或 Git 历史里',
          likelyCause: '把真实 `.env` 提交到仓库，或在报错时打印完整环境变量与连接串。',
          action: '立即轮换泄露的密钥；把 `.env` 加入 `.gitignore`，只提交 `.env.example`；日志只记录变量名或脱敏后的主机信息，不打印完整 URL 与请求头。',
        },
      ],
      checklist: [
        { text: '入口支持 --help 且参数错误返回非 0', note: 'argparse 默认以 2 退出；自定义校验失败也返回 2 或 1，而不是继续执行。' },
        { text: '正常结果与错误日志分流', note: 'stdout 只放可解析数据，stderr 放进度与错误，管道与重定向才能可靠工作。' },
        { text: '配置全部可追溯且密钥不入库', note: '代码只读环境变量或显式参数；仓库提供 .env.example，密钥由部署平台注入。' },
        { text: '提供 --dry-run 或安全默认值', note: '破坏性操作必须显式确认参数，默认行为不能误删数据或重置数据库。' },
      ],
      exercises: [
        {
          question: '为什么把核心逻辑写成 `run(argv, env) -> int` 比在脚本顶层直接 `parser.parse_args()` 和 `sys.exit()` 更好测试？',
          hint: '想想测试函数如何捕获退出码与避免进程真的退出。',
          answer:
            '把解析、执行和退出分离后，测试可以直接传入 argv 列表和假 env 字典，断言返回值、stdout/stderr 与副作用，而不会让 pytest 进程被 `SystemExit` 中断，也不依赖真实进程环境。入口处再统一 `raise SystemExit(main())` 即可保留真实 CLI 行为。',
        },
        {
          question: '一个命令需要删除旧报告，如何设计参数让误操作风险最低？',
          hint: '考虑默认行为和显式确认。',
          answer:
            '默认只列出将被删除的文件或执行 dry-run，真正删除要求同时传入明确的范围参数和 `--yes`（或 `--apply`），并校验路径位于允许目录内；不要让“不带参数直接运行”就执行破坏性操作。删除前输出清单，删除后返回实际删除数量与退出码。',
        },
      ],
      references: [
        { label: 'Python 文档：argparse', url: 'https://docs.python.org/3/library/argparse.html' },
        { label: 'Python 文档：sys.exit 与退出码', url: 'https://docs.python.org/3/library/sys.html#sys.exit' },
        { label: 'The Twelve-Factor App：Config', url: 'https://12factor.net/config' },
      ],
    },
  },
  {
    slug: 'python-git-workflow',
    moduleId: 'workflow',
    order: 2,
    title: 'Git 工作流：小步提交、约定式提交与安全回滚',
    summary:
      '把每次改动拆成可审查、可回滚的小提交：写清分支与提交规范、用 .gitignore 隔离产物与密钥、在合并前检查差异，并掌握 reset、revert 与冲突处理的安全边界。',
    minutes: 12,
    level: '入门',
    tags: ['Git', '提交规范', '代码审查', '回滚'],
    objectives: [
      '解释工作区、暂存区与提交历史的关系，用精确的 diff 与 hunk 暂存组织提交',
      '使用约定式提交和原子提交，让历史可读、可审查、可按版本回滚',
      '正确使用 .gitignore 与 git revert / reset / restore，知道哪些操作会改写历史',
      '在多人协作中同步主分支、处理冲突并用小型 PR 获得有效评审',
    ],
    context: {
      scene:
        '一位开发者把三天的改动——重构、修 bug、升级依赖和一份误提交的 `.env`——塞进一个叫 “update” 的提交，直接推到 main。上线后需要回滚修复，却因为提交里混着数据库迁移而无法整块撤销；评审者面对两千行 diff 也只能点通过。',
      why: '面试官和同事都会看你的提交历史：它展示你如何拆分问题、写清变更原因、控制风险。会用 Git 不只是背命令，而是能把每次变更做成可审查、可回滚的小单元。',
      where: '日常开发、开源贡献、团队 PR 评审、上线回滚、排查“哪次改动引入了问题”以及发布说明生成。',
      role: '版本历史是工程交付的审计日志：它连接需求、代码、测试与发布，让定位、评审和回滚都有据可依。',
    },
    plain: {
      oneLiner: '提交像拍快照：一次只拍一件完整的事，并在背面写清为什么拍。',
      analogy: '暂存区是拍照前的取景框：你可以先把想入镜的文件或代码片段放进框里，确认后再按快门；没放进框的改动留在工作区。',
      misconception:
        '以为提交越大越省事、历史可以随便改写，或者把 `git reset --hard` 当撤销键。已经推送并被他人拉取的历史改写会制造分叉和覆盖风险；撤回公共提交通常应使用 `git revert`。',
    },
    blocks: [
      {
        type: 'p',
        text: 'Git 有三个你每天都会打交道的区域：工作区（正在编辑的文件）、暂存区（下一次提交要包含的快照）和仓库历史（已经提交的快照）。提交不是“保存文件”，而是记录一个可以独立解释、测试和回滚的变更单元。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'bash',
          title: '原子提交与约定式提交的日常节奏',
          code: `# 1. 先看全局状态与差异，确认没有把密钥或产物带进来
git status --short
git diff --stat
git diff -- . ':!package-lock.json'

# 2. 按主题分块暂存（同一文件里只暂存一部分用 -p）
git add ledger_flow/services.py tests/test_api.py
git diff --staged

# 3. 提交信息：类型(范围): 一句话说清做了什么
git commit -m "fix(ledger): reject overdraft inside immediate transaction"

# 4. 推送功能分支，开 PR 前先同步主分支并重跑测试
git push -u origin feat/ledger-idempotency`,
        },
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '用一个小脚本校验约定式提交标题',
          code: `import re

PATTERN = re.compile(
    r"^(feat|fix|docs|test|refactor|chore|build|ci|perf)(\\([a-z0-9_/-]+\\))?: .{8,72}$"
)


def validate_subject(subject: str) -> tuple[bool, str]:
    if subject.endswith("."):
        return False, "标题末尾不要加句号"
    if not PATTERN.match(subject):
        return False, "格式应为 type(scope): 至少 8 个字符的说明"
    return True, "ok"


for line in [
    "fix(ledger): reject overdraft inside immediate transaction",
    "update",
    "feat: add sql window lesson.",
]:
    print(line[:24], validate_subject(line))`,
        },
      },
      {
        type: 'plain',
        focus: '约定式提交的 type 到底怎么选？',
        text: '类型表达改动的意图，而不是改了哪些文件。新增用户能感知的能力用 feat，修复错误行为用 fix，只调整结构不改行为用 refactor，只补测试用 test，CI 或构建脚本变化用 ci/build，文档用 docs。拿不准时先问：这个提交合入后，发布说明里应该怎么描述它？',
        terms: [
          { term: '原子提交', meaning: '一次提交只解决一件事，单独检出该提交时测试仍应通过、意图仍清晰。' },
          { term: '约定式提交 (Conventional Commits)', meaning: '用 `type(scope): subject` 描述变更，可自动生成变更日志和语义化版本。' },
          { term: 'revert', meaning: '生成一个新提交来反向抵消旧提交，不改写历史，适合已推送的公共分支。' },
          { term: 'reset --hard', meaning: '把分支、暂存区和工作区一起强制移到某个提交并丢弃未提交改动，只应在本地私有分支谨慎使用。' },
          { term: 'restore', meaning: '恢复工作区或暂存区的文件内容，不会移动分支或删除提交。' },
        ],
        example: 'git add -p ledger_flow/services.py  # 逐块选择要进入本次提交的改动',
      },
      {
        type: 'h2',
        text: '.gitignore、密钥与生成产物',
      },
      {
        type: 'code',
        snippet: {
          lang: 'bash',
          title: '提交前挡住不该进版本库的文件',
          code: `# .gitignore：虚拟环境、缓存、测试与构建产物、本地数据库与真实环境变量
.venv/
__pycache__/
.pytest_cache/
.env
*.db
reports/
reports-failed/
dist/

# 已经误提交的文件：先从索引移除，再提交忽略规则
git rm --cached .env
git commit -m "chore: stop tracking local env file"

# 如果 .env 曾进入远端历史：轮换其中所有密钥，再按团队流程清理历史`,
        },
      },
      {
        type: 'table',
        head: ['想做什么', '安全命令', '注意点'],
        rows: [
          ['撤销工作区未暂存修改', 'git restore path/to/file', '不可恢复，先确认 diff'],
          ['把文件移出暂存区但保留修改', 'git restore --staged path', '不会丢代码'],
          ['撤回已推送的某次提交', 'git revert <sha>', '生成反向提交，保留历史'],
          ['整理本地未推送的提交', 'git rebase -i main', '只改私有分支，不重写公共历史'],
          ['丢弃本地全部改动', 'git reset --hard（慎用）', '未提交内容永久丢失，先 git stash 或建分支'],
        ],
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '不要在公共分支上强行推送',
        text: '`git push --force` 覆盖远端历史，会让已经拉取旧提交的同事下次推送时重新引入旧代码或覆盖你的提交。整理个人 PR 分支时若必须更新历史，使用 `--force-with-lease`，并在合并后让主分支只通过 PR 追加提交。',
      },
      {
        type: 'steps',
        items: [
          { title: '先建短生命周期分支', text: '从最新主分支切出 `feat/`、`fix/` 等分支，目标是一两天内可合并的小改动，避免长期分叉。' },
          { title: '边写边提交', text: '完成一个可验证的小步骤就提交一次；WIP 提交可在推送前用交互式 rebase 整理，但本地测试必须通过。' },
          { title: '推送前自审 diff', text: '检查是否混入格式化噪音、调试代码、密钥或无关文件；确认 PR 描述里有变更原因、验证方式与风险。' },
          { title: '评审后压缩或合并', text: '按团队策略 squash 或保留原子提交；合并后删除分支并确认 CI 在主分支通过。' },
        ],
      },
    ],
    exercise: {
      question: '你发现一个已经推送到共享主分支的提交导致线上 bug，最合适的回滚方式是什么？为什么不是 `git reset --hard` 后强推？',
      hint: '考虑其他同事已经拉取过该提交，以及审计与协作。',
      answer:
        '应使用 `git revert <commit>` 生成一个反向提交来抵消问题改动，再通过正常 PR 或合并流程推送到主分支。这样历史保持线性可追溯，其他人拉取时不会分叉或丢失提交，也方便之后重新提交修复。`reset --hard` 加 `--force` 会改写公共历史，导致他人本地分支分叉、重复引入旧提交，还可能丢失未推送的工作。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '一次名为 “update” 的提交把认证重构、依赖升级和数据库迁移混在一起，上线后登录失败。团队想只撤回认证改动，却发现它们在同一个提交里，只能整块 revert，连带把依赖升级也回退了。复盘后规定：每个 PR 只做一件事，提交遵循约定式格式，涉及迁移与代码的变更拆成可独立回滚的提交，并启用分支保护与必需检查。',
      troubleshooting: [
        {
          symptom: '合并后才发现把 .env 或本地数据库提交进了仓库',
          likelyCause: '.gitignore 不完整，或使用了 `git add .` 未检查状态。',
          action: '立即轮换泄露的密钥；用 `git rm --cached` 停止跟踪并补忽略规则；如果已推送，按团队流程清理历史并强制所有协作者重新克隆。',
        },
        {
          symptom: 'git pull 后出现大量冲突，或者提交历史里出现奇怪的合并提交往返',
          likelyCause: '长期不同步主分支，或混用了 rebase 与 merge 两种同步策略。',
          action: '固定团队策略：功能分支用小步合并或 rebase 更新主分支；解决冲突后运行测试再提交；用 `git log --graph --oneline --decorate` 理解分叉来源。',
        },
        {
          symptom: '同一个修复提交反复出现，代码却还是旧的',
          likelyCause: '对公共分支执行了 force push，其他人基于旧历史继续推送把旧代码带回。',
          action: '停止在共享分支强推；用 `git revert` 追加修正；要求所有人重新同步主分支，并开启分支保护禁止 force push。',
        },
      ],
      checklist: [
        { text: '每个提交只做一个主题且测试通过', note: '单一职责的提交能单独 revert；不要把重构、功能与依赖升级混在一起。' },
        { text: '提交标题符合约定式格式并说明原因', note: 'type 与 scope 准确，正文解释为什么改、影响什么，而不是重复代码。' },
        { text: '.gitignore 覆盖环境、密钥与生成产物', note: '本地数据库、虚拟环境、reports/、.env 不应进入版本库；提交前检查 git status。' },
        { text: '公共分支只通过 PR 与小步提交更新', note: '开启必需检查与评审；回滚使用 revert，不强推共享历史。' },
      ],
      exercises: [
        {
          question: '什么情况下可以在功能分支上使用 `git rebase` 或 force-with-lease，而不适合在主分支上这样做？',
          hint: '从“是否有人基于这些提交继续工作”判断。',
          answer:
            '功能分支只有你或小范围协作者在推、尚未合并进主分支时，可以用交互式 rebase 整理提交，并用 `--force-with-lease` 安全更新远端；主分支是共享基线，许多人已拉取并基于它开发，改写历史会让他们的分支分叉、重复引入旧提交，因此主分支应只追加提交，撤回用 revert。',
        },
        {
          question: '为什么说“提交前先跑测试”不仅是为了质量，也是为了让 `git bisect` 有用？',
          hint: 'bisect 假设每个被检查的提交要么好要么坏。',
          answer:
            '`git bisect` 通过二分查找定位引入 bug 的提交，前提是每个候选提交都能正常构建和运行测试。如果历史里混入无法运行的 WIP 提交，二分结果就可能落在无关的坏提交上，甚至无法验证。保持原子且可测试的提交历史，才能可靠地自动定位回归。',
        },
      ],
      references: [
        { label: 'Conventional Commits 规范', url: 'https://www.conventionalcommits.org/zh-hans/v1.0.0/' },
        { label: 'Pro Git：Git 基础与分支', url: 'https://git-scm.com/book/zh/v2' },
        { label: 'Git 文档：git revert', url: 'https://git-scm.com/docs/git-revert' },
      ],
    },
  },
  {
    slug: 'python-venv-deps',
    moduleId: 'workflow',
    order: 3,
    title: '虚拟环境与依赖锁定：让“我这能跑”变成“到处能跑”',
    summary:
      '用虚拟环境隔离项目依赖，区分直接依赖与锁定文件，理解语义化版本约束与冲突原因；把安装、锁定、复现和升级写成可重复的流程。',
    minutes: 13,
    level: '实战',
    tags: ['venv', 'pip', '依赖锁定', 'pyproject.toml'],
    objectives: [
      '创建并激活虚拟环境，解释为什么不能把依赖装进系统 Python',
      '区分 pyproject.toml 的直接依赖与 requirements-lock.txt 的完整锁定',
      '读懂版本约束（~=、>=、<、==）并在冲突时定位依赖链',
      '制定可复现安装、依赖升级与安全更新的流程，避免“昨天还能跑”',
    ],
    context: {
      scene:
        '本地开发时直接 `pip install fastapi pandas pytest` 装进系统 Python，项目能跑；CI 上装到最新版本后，某次小版本升级改变了默认行为，测试大面积失败。更糟的是 `requirements.txt` 只写了顶层包，没人知道半年前到底装了哪个传递依赖版本。',
      why: '依赖是代码的一部分，却常常被当作环境噪音。就业后你会频繁面对新机器初始化、CI 缓存、安全漏洞修复与版本冲突，能把环境锁住并解释冲突原因，才能让问题可复现。',
      where: '新项目初始化、CI 安装依赖、Docker 构建、同事复现 bug、依赖安全升级与发布前锁定。',
      role: '虚拟环境隔离运行时，依赖声明表达“需要什么”，锁定文件记录“实际装了哪些精确版本”，三者共同保证开发、测试与生产环境一致。',
    },
    plain: {
      oneLiner: '虚拟环境是给每个项目单独的抽屉，锁定文件是抽屉里每样东西的精确清单。',
      analogy: 'requirements.txt 像菜谱上写“需要面粉和鸡蛋”，requirements-lock.txt 像采购单精确到品牌、规格和批次，照着买才能每次做出同一个味道。',
      misconception:
        '以为 `pip freeze` 出来的文件可以长期当作唯一依赖清单，或者以为版本号写 `>=` 更安全。没有上限的约束会在未来悄悄装进不兼容的新主版本；完全锁死则让安全更新无法进入，应该分开展示直接依赖与可再生成的锁定。',
    },
    blocks: [
      {
        type: 'p',
        text: '一个可复现的 Python 环境有三层：**虚拟环境**提供隔离的解释器与 site-packages；**直接依赖声明**说明你的代码直接 import 了哪些包、接受哪些版本范围；**锁定文件**记录本次验证过的一整套精确版本。前两者面向人，后者面向机器。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'bash',
          title: '从零初始化并锁定环境',
          code: `# 1. 用项目目录创建独立虚拟环境
python -m venv .venv
# Windows PowerShell: .venv\\Scripts\\Activate.ps1
# macOS / Linux: source .venv/bin/activate
.venv/Scripts/python -m pip install --upgrade pip

# 2. 安装声明的直接依赖（开发期也包含测试工具）
.venv/Scripts/python -m pip install -r requirements.txt
.venv/Scripts/python -m pip install pytest

# 3. 导出完整锁定并记录 Python 版本，提交到仓库
.venv/Scripts/python -m pip freeze > requirements-lock.txt
.venv/Scripts/python --version

# 4. 在干净环境中严格按锁定安装并验证
python -m venv /tmp/verify-venv
/tmp/verify-venv/Scripts/python -m pip install -r requirements-lock.txt
/tmp/verify-venv/Scripts/python -m pytest -q`,
        },
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '用标准库小函数判断版本是否满足约束',
          code: `import re


def parse_version(text: str) -> tuple[int, int, int]:
    parts = text.strip().split(".")
    if not 2 <= len(parts) <= 3 or not all(part.isdigit() for part in parts):
        raise ValueError(f"invalid version: {text}")
    numbers = [int(part) for part in parts] + [0]
    return numbers[0], numbers[1], numbers[2]


def satisfies(version: str, constraint: str) -> bool:
    current = parse_version(version)
    match = re.fullmatch(r"(==|>=|<=|~=)\\s*(\\d+(?:\\.\\d+){1,2})", constraint.strip())
    if not match:
        raise ValueError(f"unsupported constraint: {constraint}")
    operator, target_text = match.groups()
    target = parse_version(target_text)
    if operator == "==":
        return current == target
    if operator == ">=":
        return current >= target
    if operator == "<=":
        return current <= target
    # ~=1.4.2 等价于 >=1.4.2, <1.5.0；~=1.4 等价于 >=1.4, <2.0
    if "~=" == operator:
        upper = (target[0], target[1] + 1, 0) if target_text.count(".") == 2 else (target[0] + 1, 0, 0)
        return target <= current < upper
    return False


print(satisfies("2.14.4", ">=2.10"), satisfies("3.0.0", "~=2.14.0"))
print(satisfies("2.14.9", "~=2.14.0"), satisfies("2.16.0", "~=2.14"))`,
        },
      },
      {
        type: 'plain',
        focus: 'requirements.txt 与 requirements-lock.txt 到底差在哪？',
        text: '直接依赖文件回答“我的代码需要哪些库”，可以写兼容范围，方便升级；锁定文件回答“这次验证过的环境到底装了哪些包”，必须包含全部传递依赖与精确版本。部署和 CI 安装锁定文件，升级时重新解析并生成新的锁定文件，再通过测试证明兼容。',
        terms: [
          { term: '直接依赖', meaning: '你的代码直接 import 的包，例如 fastapi、pytest；需要人决定版本范围。' },
          { term: '传递依赖', meaning: '直接依赖自己依赖的包，例如 Starlette、pydantic-core；由解析器自动选择。' },
          { term: '版本约束', meaning: '如 `>=2.10,<3`、`~=2.14.0`、`==2.14.4`，表达可接受的版本集合。' },
          { term: '锁定 (lock)', meaning: '记录完整解析结果并固定版本，使不同机器安装出相同依赖集合。' },
          { term: 'pyproject.toml', meaning: 'PEP 621 项目元数据与依赖声明的标准文件，现代工具如 uv、pip-tools 可据此生成锁文件。' },
        ],
        example: 'requirements.txt: fastapi>=0.115,<1\\nrequirements-lock.txt: fastapi==0.168.4',
      },
      {
        type: 'h2',
        text: '版本冲突怎么定位',
      },
      {
        type: 'code',
        snippet: {
          lang: 'bash',
          title: '冲突排查与可复现升级',
          code: `# 让 pip 打印完整依赖解析过程，找到谁要求了不兼容版本
python -m pip install --dry-run "fastapi>=0.110" "pydantic<2"
# 输出会说明 fastapi 某版本要求 pydantic>=2.x，导致无法同时满足

# 查看已安装包的依赖树与反向依赖
python -m pip show fastapi
python -m pip check

# 升级某个直接依赖：先改声明，再重新生成本地锁定并跑测试
python -m pip install --upgrade "fastapi>=0.115,<1"
python -m pip freeze > requirements-lock.txt
python -m pytest -q`,
        },
      },
      {
        type: 'callout',
        tone: 'warn',
        title: '锁定文件要提交，虚拟环境不要提交',
        text: '`.venv/` 包含平台相关二进制与绝对路径，必须加入 `.gitignore`；`requirements-lock.txt` 与 `pyproject.toml` 必须提交，否则别人和 CI 无法复现。`pip freeze` 在已装了很多无关包的系统环境里执行会混入噪音，务必在干净的项目虚拟环境中生成。',
      },
      {
        type: 'table',
        head: ['约束写法', '含义', '适用场景'],
        rows: [
          ['fastapi>=0.115,<1', '不低于 0.115 且低于 1.0', '声明兼容主版本范围，最常用的直接依赖'],
          ['pydantic~=2.14.0', '>=2.14.0 且 <2.15.0', '允许补丁升级但不要次版本变化'],
          ['pytest==9.2.0', '只接受该精确版本', '锁定文件，或已知存在兼容问题的包'],
          ['pandas>=2.2', '没有上限', '风险较高：未来主版本可能直接破坏构建'],
        ],
      },
    ],
    exercise: {
      question: '同事说“我按你的 requirements.txt 装了最新版，为什么测试挂了？”你的 requirements.txt 只写了 `fastapi` 和 `pandas`，没有任何版本范围或锁文件。问题出在哪，应该怎样改？',
      hint: '从直接依赖、传递依赖与可复现性的角度回答。',
      answer:
        '无约束的包名会让 pip 每次安装当时最新的版本，主版本升级可能带来不兼容变更，而传递依赖也完全不可控，因此无法复现作者当时的环境。应在虚拟环境中声明带主版本上限的直接依赖（如 `fastapi>=0.115,<1`、`pandas>=2.2,<3`），并在测试通过后生成包含全部传递依赖精确版本的 `requirements-lock.txt` 提交；CI、Docker 与新同事都按锁定文件安装，升级时重新生成锁定并跑完测试再提交。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '一个服务在本地运行正常，Docker 构建却报依赖冲突；同时 CI 缓存让每次安装越来越慢。排查发现 requirements.txt 既没有上限，又把测试工具和运行依赖混在一起；有人把 `.venv/` 一并提交导致仓库巨大。重构后拆成运行与开发依赖声明，用干净环境生成锁定文件，Docker 只安装锁定依赖并利用缓存层，CI 在锁文件或声明变化时才重装。',
      troubleshooting: [
        {
          symptom: 'ImportError 或 pydantic 相关报错只在新机器出现，本地正常',
          likelyCause: '两处安装的依赖版本不同，通常是锁文件未提交或未按锁文件安装。',
          action: '确认 CI 与部署都使用 `pip install -r requirements-lock.txt`；打印 `pip freeze` 与 Python 版本比对；把锁文件纳入版本控制并在发布说明中记录。',
        },
        {
          symptom: 'pip 解析依赖长时间卡住或报 ResolutionImpossible',
          likelyCause: '两个直接依赖对同一个传递依赖提出互斥的版本约束，或同时混用 conda 与 pip。',
          action: '用 `pip install --dry-run` 逐条减少包定位冲突来源；查看冲突包要求；在同一个虚拟环境管理工具中升级不兼容的包，必要时选择兼容的主版本组合。',
        },
        {
          symptom: 'Docker 每次改一行代码都重新安装全部依赖，构建很慢',
          likelyCause: 'Dockerfile 先 COPY 整个项目再 pip install，导致依赖层缓存频繁失效。',
          action: '先只 COPY 依赖声明文件并安装依赖，再 COPY 源码；使用 `.dockerignore` 排除 `.venv`、缓存、测试报告与本地数据库。',
        },
      ],
      checklist: [
        { text: '每个项目有独立虚拟环境且 .venv 已忽略', note: '不要把依赖装进系统 Python，也不要把虚拟环境提交进仓库。' },
        { text: '直接依赖带合理版本范围，锁文件精确可复现', note: 'CI、Docker 与新机器都按锁定文件安装，升级通过重新生成锁定完成。' },
        { text: '锁定文件在干净环境中生成并验证', note: '在项目虚拟环境中执行 pip freeze，并另建干净环境按锁定安装后跑 pytest。' },
        { text: 'Docker 与 CI 利用缓存但不会跳过锁定', note: '依赖层先于源码层复制；缓存键包含依赖声明与锁文件。' },
      ],
      exercises: [
        {
          question: '为什么不应该把 `pip freeze > requirements-lock.txt` 当成“生成直接依赖声明”的方式？',
          hint: '想想直接依赖与传递依赖的区别，以及升级时怎么改。',
          answer:
            'pip freeze 输出当前环境所有已安装包（包括传递依赖）的精确版本，无法看出哪些是代码直接使用的，也无法表达兼容范围；直接拿它当声明会让升级只能靠手工删改大量精确锁。应单独维护直接依赖及其约束（requirements.txt / pyproject.toml），再在干净环境解析并冻结完整版本作为锁定文件。',
        },
        {
          question: '生产部署是否应该安装 pytest、ruff 等开发依赖？说明理由与做法。',
          hint: '考虑镜像体积、攻击面与构建阶段。',
          answer:
            '生产运行时通常不应安装开发与测试工具，它们增大镜像、增加漏洞面。可把依赖拆成运行依赖与开发依赖文件，运行镜像只安装运行依赖（或使用多阶段构建，在构建阶段安装测试依赖执行测试，再把运行所需内容复制到精简镜像），并在 CI 中保留完整开发环境跑测试。',
        },
      ],
      references: [
        { label: 'Python 文档：venv — 创建虚拟环境', url: 'https://docs.python.org/3/library/venv.html' },
        { label: 'pip 文档：Requirements File Format', url: 'https://pip.pypa.io/en/stable/reference/requirements-file-format/' },
        { label: 'PEP 621：项目元数据', url: 'https://peps.python.org/pep-0621/' },
      ],
    },
  },
  {
    slug: 'python-ci-collab',
    moduleId: 'workflow',
    order: 4,
    title: 'CI 与团队协作：把检查写成流水线，让合并可信任',
    summary:
      '把 lint、类型检查、测试、数据校验与构建串成持续集成流水线；理解缓存、矩阵、必需检查、密钥权限与失败诊断，让每次推送都得到可复现的反馈。',
    minutes: 13,
    level: '实战',
    tags: ['CI', 'GitHub Actions', '质量门禁', '协作'],
    objectives: [
      '画出一条从检出代码、安装依赖到 lint、测试与构建的 CI 流水线',
      '用矩阵与并行 job 覆盖多个 Python 版本和项目，并用缓存加速而不牺牲可复现性',
      '正确管理 CI 密钥与权限，识别 pull_request 与 pull_request_target 的安全差异',
      '把失败日志、产物与分支保护配置成团队可执行的合并规则',
    ],
    context: {
      scene:
        '仓库的 CI 只跑了一个 `pytest`，而且只在主分支上触发。一个 PR 把测试从一个模块里删掉让流水线变绿，合并后才发现 lint 和类型检查早已失败；另一次 PR 使用了 `pull_request_target` 并执行了来自 fork 的脚本，差点泄露仓库密钥。',
      why: '团队里“我本地过了”不是可验证的证据，CI 才是所有合并请求共同认可的检查环境。会写流水线、读失败日志、处理缓存和密钥，是几乎所有 Python 岗位的日常协作要求。',
      where: 'GitHub Actions、GitLab CI 等托管流水线；每次推送、PR、合并到主分支与发布前检查。',
      role: 'CI 是自动化的质量门禁：它把本地命令固化为可复现步骤，在合并前阻止回归，并把测试报告、构建产物和失败上下文交给评审者。',
    },
    plain: {
      oneLiner: 'CI 就是每次有人交作业，机器都按同一张检查清单重新批改一遍。',
      analogy: '像机场安检：不管谁来，随身物品都要过同一台机器；检查项目写清楚、机器状态同步，才不会漏掉违禁品或把正常乘客卡住。',
      misconception:
        '以为 CI 只要能跑通就行、失败时点重跑就好。CI 的价值在于可复现和阻断问题：依赖不锁、缓存键错误、只跑部分测试或忽略失败，都会让绿灯失去意义。',
    },
    blocks: [
      {
        type: 'p',
        text: '一条可信的 CI 流水线要回答三个问题：**跑什么**（lint、类型检查、测试、内容校验、构建）、**在什么环境跑**（Python 版本矩阵、依赖锁定、操作系统）、**什么时候算通过**（所有必需检查成功且产物存在）。先保证每一步可复现，再谈缓存和并行。',
      },
      {
        type: 'code',
        snippet: {
          lang: 'python',
          title: '在本地先展开 CI 矩阵并检查必跑步骤',
          code: `from dataclasses import dataclass


@dataclass(frozen=True)
class Job:
    name: str
    python: str
    steps: tuple[str, ...]


def build_matrix(python_versions: list[str], projects: list[str]) -> list[Job]:
    jobs: list[Job] = []
    for project in projects:
        for version in python_versions:
            steps = ("checkout", "setup-python", "install-deps", "lint", "typecheck", "test", "build")
            if project == "web":
                steps = tuple(step for step in steps if step != "build") + ("npm-build",)
            jobs.append(Job(name=f"{project}-py{version}", python=version, steps=steps))
    return jobs


def missing_required(jobs: list[Job], required: set[str]) -> dict[str, list[str]]:
    result: dict[str, list[str]] = {}
    for job in jobs:
        missing = sorted(required - set(job.steps))
        if missing:
            result[job.name] = missing
    return result


matrix = build_matrix(["3.12", "3.13"], ["ledger-flow", "retail-analytics"])
required = {"checkout", "install-deps", "lint", "test"}
print(len(matrix), matrix[0].name, matrix[-1].python)
print(missing_required(matrix, required))`,
        },
      },
      {
        type: 'code',
        snippet: {
          lang: 'yaml',
          title: '.github/workflows/ci.yml：最小可复现示例',
          code: `name: ci
on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        python-version: ["3.12", "3.13"]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: \${{ matrix.python-version }}
          cache: pip
          cache-dependency-path: requirements-lock.txt
      - run: python -m pip install -r requirements-lock.txt
      - run: python -m ruff check .
      - run: python -m pytest -q
      - run: python -m mypy src`,
        },
      },
      {
        type: 'plain',
        focus: '为什么失败时不要只点“重新运行”？',
        text: '重跑只能解决基础设施偶发故障。如果失败是代码或测试不稳定导致，盲目重跑会掩盖真实回归，甚至让有问题的 PR 在第二次侥幸变绿。先读日志定位失败步骤；确认为 flaky 测试时记录 issue 并修复不稳定的来源，而不是把重跑当作绿灯开关。',
        terms: [
          { term: '矩阵构建 (matrix)', meaning: '用一组变量组合并行生成多个 job，例如同时验证 Python 3.12 与 3.13、多个子项目。' },
          { term: '缓存键 (cache key)', meaning: '决定缓存是否命中的标识，通常包含锁文件哈希；键不含锁文件会导致安装旧依赖。' },
          { term: '必需检查 (required checks)', meaning: '分支保护要求合并前必须通过的 CI job；即使管理员也不能随意绕过。' },
          { term: '最小权限 (least privilege)', meaning: 'workflow 只申请完成任务所需的权限，默认 contents: read，不随意授予写权限或密钥。' },
          { term: 'pull_request_target', meaning: '在基础仓库上下文运行且可访问密钥的触发方式；绝不能检出并执行不可信 PR 的代码。' },
        ],
        example: 'on: pull_request  # 来自 fork 的 PR 在受限令牌下运行，不能读取仓库 secrets',
      },
      {
        type: 'h2',
        text: '密钥、权限与 Fork PR 安全',
      },
      {
        type: 'table',
        head: ['风险做法', '后果', '更安全的做法'],
        rows: [
          ['在 PR 工作流里打印全部环境变量', '密钥进入公开日志', '只打印变量名，使用平台掩码机制，报错时脱敏'],
          ['用 pull_request_target 并检出 PR 代码执行测试', '恶意 PR 可执行脚本窃取密钥', '普通测试用 pull_request；需要密钥的发布任务只允许受保护分支/标签触发'],
          ['全局权限写成 write-all', '被攻陷的依赖或脚本可推送代码', '顶层 permissions: contents: read，按 job 需要单独提升'],
          ['只在一个 Python 版本上测试却声明支持 3.11–3.14', '低版本或高版本兼容问题上线才暴露', '用矩阵覆盖声明支持的关键版本，并让测试真实跑在对应解释器上'],
          ['缓存所有文件且不设恢复键', '依赖未更新或缓存污染导致构建异常', '按锁文件哈希设缓存键，依赖变化即失效，不缓存虚拟环境外的敏感内容'],
        ],
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'CI 变绿不等于可以合并',
        text: '还要确认它运行的是最新提交、必需检查全部覆盖（包括 lint、类型检查、数据校验与构建），并且没有用 `continue-on-error: true` 或只跑部分路径来伪装通过。评审者应在 PR 描述中看到本地验证命令、风险点和回滚方式。',
      },
      {
        type: 'steps',
        items: [
          { title: '把本地命令先跑通', text: 'CI 只重复你本地已经能跑通的命令；不要在流水线里发明本地没有验证过的脚本。' },
          { title: '按失败成本拆 job', text: '快速 lint 与测试可并行，耗时的构建或端到端测试放在必要检查之后；使用 fail-fast: false 看全量失败。' },
          { title: '固定并缓存依赖安装', text: '安装使用锁定文件，缓存键包含锁文件哈希，并确保全新缓存也能跑通。' },
          { title: '配置分支保护与产物', text: '主分支要求 PR、评审与必需检查；测试失败时上传诊断报告，合并后清理旧缓存策略。' },
        ],
      },
    ],
    exercise: {
      question: '一个开源仓库使用 `pull_request_target` 触发 CI，并在 job 中 checkout PR 的代码后运行 `pytest`，同时配置了发布用的 `PYPI_TOKEN` 密钥。这有什么安全风险？应该如何改？',
      hint: 'pull_request_target 运行在基础仓库上下文，fork 作者能控制 PR 里的代码与测试。',
      answer:
        '`pull_request_target` 会以基础仓库的上下文运行并可能提供密钥，如果随后检出并执行 PR 作者提交的代码（包括测试与依赖安装脚本），恶意 PR 就能读取 `PYPI_TOKEN` 或向仓库写入内容。普通 PR 验证应改用 `pull_request` 触发器，它不暴露仓库密钥且令牌只读；需要密钥的发布流程应只在受保护分支或标签推送时运行，并限制权限与审批环境，绝不能执行来自 fork 的未审查代码。',
    },
    deepDive: {
      extraMinutes: 6,
      scenario:
        '团队发现 CI 经常绿灯但主分支偶发失败：依赖版本没有锁定，矩阵只跑一个 Python 版本，缓存键是整个仓库路径导致依赖从未更新；一个 flaky 测试总被手动重跑直到通过。重构后按锁文件安装、缓存键加入锁文件哈希、矩阵覆盖 3.12/3.13/3.14，并把 lint、测试、内容校验与构建都设为必需检查，flaky 测试被隔离修复而不是重跑掩盖。',
      troubleshooting: [
        {
          symptom: '本地测试通过，CI 安装依赖时报错或测试行为不同',
          likelyCause: 'CI 与本地 Python 版本或依赖版本不一致，或依赖锁文件未提交/未使用。',
          action: '在 CI 日志中打印 Python 版本并确认按 requirements-lock.txt 安装；用矩阵覆盖目标版本；把环境差异写进 README 与 pyproject 的 requires-python。',
        },
        {
          symptom: '改了依赖锁文件，CI 仍使用旧缓存或安装后行为异常',
          likelyCause: '缓存键没有包含锁文件哈希，或缓存了不该缓存的虚拟环境与构建目录。',
          action: '让 setup-python 的 cache-dependency-path 指向锁文件，自定义缓存键加入 lockfile 哈希；验证删除缓存后全新安装也能通过。',
        },
        {
          symptom: 'PR 检查显示通过，但主分支合并后马上失败',
          likelyCause: '检查只在部分路径/分支触发，必需检查未覆盖所有 job，或使用了路径过滤让关键检查被跳过。',
          action: '确保 pull_request 事件触发完整必需 job；在分支保护中把这些 job 设为 required；避免对必需 job 设置 paths-ignore，或在跳过时提供明确的占位成功任务需谨慎评估。',
        },
      ],
      checklist: [
        { text: '每次 PR 自动运行 lint、测试与构建', note: '必需检查覆盖主要风险，不依赖人工记得在本地运行；失败必须阻断合并。' },
        { text: '依赖按锁文件安装，缓存键包含锁文件哈希', note: '新缓存也能通过；矩阵覆盖声明支持的 Python 版本。' },
        { text: '工作流权限最小化且密钥不暴露给 Fork', note: '顶层只读，敏感任务只在受保护分支或受审批环境运行；不在不可信 PR 上执行脚本。' },
        { text: '失败日志与诊断产物可追溯', note: '失败时上传必要报告并保留清晰步骤名；修复 flaky 测试而不是靠反复重跑。' },
      ],
      exercises: [
        {
          question: '为什么矩阵构建里通常建议 `fail-fast: false`，而不是默认的尽快取消其他 job？',
          hint: '想想你需要从一次 CI 运行里获得哪些反馈。',
          answer:
            '默认 fail-fast 会在某个矩阵任务失败后取消其他任务，你只能看到第一个失败环境，可能隐藏其他 Python 版本或项目上的问题，修复后又要再跑一轮。设置 false 可以一次看到全部失败组合，便于一次修完；代价是失败时消耗更多运行时间，可按团队成本权衡。',
        },
        {
          question: '如何在不泄露密钥的前提下，让 CI 中的集成测试使用数据库密码？',
          hint: '考虑服务容器、环境变量与日志脱敏。',
          answer:
            '在 CI 平台中把密码保存为受保护的 secret，只在可信触发（主分支、受保护 PR 或环境审批）时通过环境变量注入；不在脚本和日志中回显，不把密钥写进仓库文件。使用服务容器提供数据库并在 job 内生成独立测试凭据，测试结束后销毁；fork PR 只运行不需要密钥的单元测试。',
        },
      ],
      references: [
        { label: 'GitHub Actions：工作流语法', url: 'https://docs.github.com/zh/actions/writing-workflows/workflow-syntax-for-github-actions' },
        { label: 'GitHub Actions：安全加固', url: 'https://docs.github.com/zh/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions' },
        { label: 'pytest 文档：持续集成', url: 'https://docs.pytest.org/en/stable/how-to/ci.html' },
      ],
    },
  },
]
