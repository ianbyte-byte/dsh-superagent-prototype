## [0.3.0]

### Changed

- The team room's chat and the task tab's member conversation now use Pi Roam's built-in conversation parts: `Transcript` draws messages, images and attachments, member reports and notes, tool cards, queued messages and live answers; `SessionComposer` is the input (file picker, paste and drag-drop attachments via `AttachDrop`, mentions, model and thinking pickers, Stop, read mark, per-device draft). The Trae task pills and artifact cards stand in a compact strip above the composer; the dark semantic tokens are scoped to the app root so the built-in parts match the dark room. "Chat" seeds go through the composer handle's `fill`.
- The model selector's Auto now names the team's Session defaults model explicitly (so the built-in composer shows the model instead of its "no model chosen" notice); Auto off still picks the first offered model.

## [0.2.4]

### Added

- The rail brand menu adds a "Pi Roam · 回到 Pi Roam 主页面" entry (the Pi mark) above the Agent Team entry, going back to Pi Roam's home page (`/?app=pi.home.app`).

## [0.2.3]

### Added

- The rail brand menu follows Trae's layout: an "Agent Team · 你的 AI 团队工作台" entry at the top returns to the app's home page (the teams list), followed by a divider and the teams to switch to (the current team highlighted).

## [0.2.2]

### Added

- Acceptance report (`ACCEPTANCE.md`) validated against the Grok Build article "Reinventing the SDLC around superintelligence" and a real end-to-end development task run by the team.
- Team switcher menu on the rail brand (teams list and All teams); the brand now shows the team's name.
- Collapsible Pinned and Agent team sections on the rail; live working dot on member rows; pin buttons carry `data-agent-team-pin` and `aria-pressed`.
- Flow cards' task titles open the task tab; page tabs, search boxes, view toggles, artifact kind chips, flow tabs and member chips carry stable `data-agent-team-*` attributes.
- Task overview: Queued status option; board card times show Today, Yesterday or a date.

### Fixed

- New team: creating without a model is blocked with "Choose a model." instead of making a team whose sessions have no model.
- Model selector: sets the member's main conversation model (and its session default); Auto clears it back to the team's Session defaults; the Computer tab shows the effective model.
- Add member: a team made before the office kind existed shows "Enable member management" instead of loading forever.
- Capabilities, role setting and team norms: no duplicate things are made while loading or without edit rights; edit and add controls are hidden or disabled when read-only.
- Workbench: the member tab keeps the picked specialist; task-tab member chats use their own composer placeholder; the composer resets its height after sending; report bubbles show the outcome label.
- Chat and task tab: a failed or unavailable conversation feed shows its error instead of an empty pane.
- Server: blank member name/role/duties are rejected; a final task outcome cannot change to another status (same-status re-reports are allowed); `markWorking` only applies to queued or working tasks; a report's artifacts merge with the task's (known paths take the latest action, new paths append).
- Shared tabs show "Nothing has been shared with you yet" instead of a generic empty state.

## [0.2.1]

### Added

- Model selector in the work details tab's "Auto" control, as Trae CN draws it: a popover with the Auto switch (the member session follows the team's Session defaults model, clearing the session's own choice) and the list of models offered to the member session (provider letter mark, model name, context window, check on the chosen one). A pick sets the member session's model through the session agent's Configure control.

## [0.2.0]

### Added

- Member capability configuration (thing kind `dsh.agentteam.member-config`): toolbox (plugins, skills, MCP servers) and knowledge base (links, files) per member, edited in the workbench's Capabilities tab and rendered into the member session's prompt by the worker harness (`team-toolbox-knowledge`).
- Office (thing kind `dsh.agentteam.office`): `addMember` makes a new member with its session, instructions, member thing and capability configuration; the Create Agent sheet fills it.
- Team norms: a fixed instructions thing (团队工作规范) in every team, edited in the workbench's Team Norms tab.
- Per-member instructions split into 角色设定 and 工作方法; each member gets its own capability configuration when the team is set up.
- The Agent Team app rewritten to follow the Trae CN AgentTeam look and copy: rail with pinned members and live state, Trae-style chat (quoted replies, task pills, file cards, rounded composer), workbench tabs (work details, capabilities, team norms, computer), task overview board (four columns with tinted headers, list view, status filter, search), artifact space (card grid, kind filter, search), Agent Flow screen (empty-state illustration, flow cards per task), bilingual UI text.

### Changed

- Task status wording and filters follow Trae CN (全部任务, 进行中, 已完成, 受阻, 失败); artifact tabs use 由我创建 / 共享给我.

## [0.1.0]

### Added

- First version: the Agent Team workspace kind, its team assistant and specialist members in their own sessions, task dispatch and report tools, and the Agent Team app (team chat, task overview, artifact space, agent flow and workbench).
